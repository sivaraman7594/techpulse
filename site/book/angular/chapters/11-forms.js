BOOK.add({
  id: 'forms-approaches', part: 11, order: 1, icon: '📝', minutes: 40,
  title: 'Forms: the three approaches',
  tagline: 'Template-driven, reactive and Signal Forms: how each one keeps value and status in sync, and which to pick.',
  summary: 'Angular ships three ways to build forms. <b>Template-driven</b> (<code>ngModel</code>) builds the control objects for you from the template. <b>Reactive</b> (<code>FormControl</code>, <code>FormGroup</code>) makes you build the control tree in TypeScript. <b>Signal Forms</b> (<code>@angular/forms/signals</code>) keep the data in a plain model signal and derive state from it. All three end at the same place: a DOM element wired to a value and a validity status.',
  analogy: 'A form is a paper application with a clerk. <b>Template-driven</b>: you hand the paper over and the clerk makes the folder behind the counter. <b>Reactive</b>: you build the folder system yourself and the paper just points at it. <b>Signal Forms</b>: the data is one sheet on the wall (the model); the folder tabs (valid, touched, errors) are just coloured stickers that follow it automatically.',
  points: [
    'All approaches need a <b>bridge</b> between a DOM element and a value. In classic forms that bridge is the <b>ControlValueAccessor</b> (CVA). Signal Forms use the <code>[formField]</code> directive, which can also reuse a CVA.',
    '<b>Template-driven</b>: <code>FormsModule</code> + <code>ngModel</code>. Directives create <code>FormControl</code> objects for you, <b>asynchronously</b>. Good for tiny forms, weak for logic and tests.',
    '<b>Reactive</b>: <code>ReactiveFormsModule</code> + <code>FormGroup</code>. The model is explicit, typed, synchronous and easy to unit test. Still the safest default for big, existing apps.',
    '<b>Signal Forms</b>: <code>form(model)</code> returns a tree of fields; validators are declared in a <b>schema function</b>; state (<code>valid()</code>, <code>errors()</code>, <code>touched()</code>) is signals. Newer API: check its stability label on angular.dev before betting a product on it.',
    'Value and status flow <b>up</b> the tree: a child changes, the parent recomputes (in classic forms by calling <code>updateValueAndValidity</code>, in Signal Forms by computed signals).',
    'You can mix: the <code>@angular/forms/signals</code> compat helpers (<code>compatForm</code>, <code>SignalFormControl</code>) exist to migrate step by step.',
    'Recommended: <b>new code with a recent Angular (v22) and an accepting team → try Signal Forms</b>; <b>existing or risk-averse code → typed Reactive Forms</b>; template-driven only for a 1–3 field form.',
  ],
  read: [
    { h: 'Why Angular has three form systems', p: `
      <p>Forms came first in AngularJS (<code>ng-model</code>, two-way binding). Angular 2 added two models: <b>template-driven</b> (close to AngularJS) and <b>reactive</b> (explicit objects and RxJS). A decade later signals changed how state is modelled, so a third system was added that uses signals instead of RxJS observables and instead of a hidden control tree.</p>
      <table><tr><th></th><th>Template-driven</th><th>Reactive</th><th>Signal Forms</th></tr>
      <tr><td>Import</td><td><code>FormsModule</code></td><td><code>ReactiveFormsModule</code></td><td><code>Field</code> directive from <code>@angular/forms/signals</code></td></tr>
      <tr><td>Source of truth</td><td>Your component field, mirrored into hidden controls</td><td>The <code>FormGroup</code> tree</td><td>A <b>model signal</b> you own</td></tr>
      <tr><td>Validation lives in</td><td>Template attributes (<code>required</code>, <code>minlength</code>)</td><td>TypeScript (<code>Validators</code>, functions)</td><td>A schema function: <code>required(p.name)</code></td></tr>
      <tr><td>Reactivity</td><td>Change detection</td><td>RxJS (<code>valueChanges</code>, <code>events</code>)</td><td>Signals (<code>computed</code>, <code>effect</code>)</td></tr>
      <tr><td>Typing</td><td>Weak</td><td>Typed (v14+)</td><td>Types come from your model interface</td></tr></table>` },
    { h: 'How it works inside: the control tree and the DOM bridge', p: `
      <p>Every classic form is a tree of <code>AbstractControl</code> objects: <code>FormControl</code> (a leaf: one value), <code>FormGroup</code> (named children), <code>FormArray</code> (indexed children). Each control stores <code>value</code>, <code>status</code> (<code>VALID</code>, <code>INVALID</code>, <code>PENDING</code>, <code>DISABLED</code>), <code>errors</code>, and the flags <code>pristine/dirty</code>, <code>touched/untouched</code>.</p>
      <p>A control does not know about the DOM. The link is a directive: <code>formControlName</code>, <code>[formControl]</code> or <code>ngModel</code>. The directive injects a <b>ControlValueAccessor</b> (CVA) chosen by the element type (<code>DefaultValueAccessor</code> for text inputs, <code>CheckboxControlValueAccessor</code>, <code>SelectControlValueAccessor</code>, <code>NumberValueAccessor</code>, ...) through the <code>NG_VALUE_ACCESSOR</code> token. The CVA has four jobs:</p>
      <ul>
        <li><code>writeValue(v)</code>: model to view (set the DOM <code>value</code> property).</li>
        <li><code>registerOnChange(fn)</code>: Angular gives it a function; the CVA calls it on the DOM <code>input</code> event with the new value (view to model).</li>
        <li><code>registerOnTouched(fn)</code>: called on <code>blur</code>, which marks the control touched.</li>
        <li><code>setDisabledState(bool)</code>: reflect <code>disable()</code> / <code>enable()</code>.</li>
      </ul>
      <p>When the user types: DOM <code>input</code> event → CVA's <code>onChange</code> → <code>control.setValue(v, {emitModelToViewChange:false})</code> → run validators → compute <code>status</code> → emit <code>valueChanges</code> / <code>statusChanges</code> → <b>propagate to the parent</b> (<code>updateValueAndValidity</code> walks up, so the group's value and validity change) → the status CSS classes (<code>ng-valid</code>, <code>ng-touched</code>, ...) are bound by <code>NgControlStatus</code> on the next change detection.</p>
      <p class="note">That walk up the tree is why one big <code>FormGroup</code> with 200 controls can feel slow: every keystroke re-validates the ancestors. Group related fields, use <code>updateOn: 'blur'</code> for expensive validators, and avoid subscribing to the root <code>valueChanges</code> to do heavy work.</p>` },
    { h: 'Template-driven forms in detail', p: `
      <p>You write <code>&lt;input name="email" [(ngModel)]="email" required email #e="ngModel"&gt;</code>. Behind the scenes <code>NgModel</code> creates a <code>FormControl</code> and registers it with the parent <code>NgForm</code> (found automatically on every <code>&lt;form&gt;</code>). Two details surprise people:</p>
      <ul>
        <li><b>Asynchronous setup.</b> <code>NgModel</code> writes the initial value in a resolved promise (a microtask), so the control does not exist or hold the value on the first synchronous read. Tests need <code>await fixture.whenStable()</code>.</li>
        <li><b>The <code>name</code> attribute is required</b> inside a <code>&lt;form&gt;</code> (the name is the key in the hidden <code>FormGroup</code>), otherwise you get an error unless you set <code>[ngModelOptions]="{standalone: true}"</code>.</li>
      </ul>
      <p>Validators are directives matching attributes: <code>required</code>, <code>minlength</code>, <code>maxlength</code>, <code>pattern</code>, <code>email</code>, <code>min</code>, <code>max</code>. Custom validators need a directive providing <code>NG_VALIDATORS</code>. That is the ceiling: cross-field and async rules turn into directive boilerplate, which is why teams outgrow this approach.</p>` },
    { h: 'Reactive forms in detail', p: `
      <p>You build the model in the class and bind with <code>[formGroup]</code> and <code>formControlName</code>. Everything is synchronous: after <code>new FormControl('a')</code> the value is there immediately. Validators are plain functions <code>(control) =&gt; ValidationErrors | null</code>, so you unit-test them without a DOM. Observables (<code>valueChanges</code>, <code>statusChanges</code>, and the unified <code>events</code>) let you react to changes. The next chapter goes deep.</p>
<pre><code>form = inject(NonNullableFormBuilder).group({
  email: ['', [Validators.required, Validators.email]],
  age: [18, Validators.min(18)],
});
// form.value is typed: { email?: string; age?: number }</code></pre>` },
    { h: 'Signal Forms in detail', p: `
      <p>You keep a <b>model</b> as a normal signal, wrap it with <code>form(model, schema)</code>, and bind fields with <code>[formField]</code>. There is no hand-built control tree: the field tree is <b>derived from the model's shape</b> (object keys become child fields, array items become element fields). The schema declares rules with functions such as <code>required(path.email)</code>, <code>email(path.email)</code>, <code>validate(...)</code>, <code>applyEach(...)</code>. State per field is signals: <code>f.email().value()</code>, <code>.valid()</code>, <code>.errors()</code>, <code>.touched()</code>.</p>
<pre><code>model = signal({ email: '', age: 18 });
f = form(this.model, (p) =&gt; {
  required(p.email);
  email(p.email);
  min(p.age, 18);
});
// template: &lt;input [formField]="f.email" /&gt;</code></pre>
      <p>Because the model is a signal, anything that reads it (a <code>computed</code>, a template, a <code>resource</code>) updates automatically with no subscriptions. The details, and the honest caveats about maturity, are in the <b>Signal Forms</b> chapter.</p>` },
    { h: 'Choosing: what the codebase and team need', p: `
      <ul>
        <li><b>Greenfield app on a current Angular, signals everywhere, zoneless:</b> Signal Forms fit the rest of your code (no RxJS bridge to render a form). Check the stability label in the official docs first and keep forms behind a small wrapper so you can adapt if the API still moves.</li>
        <li><b>Large existing app, many forms, shared custom controls:</b> typed Reactive Forms. Every Angular library (Material, PrimeNG, Taiga UI, NG-ZORRO) supports CVA controls; you lose nothing.</li>
        <li><b>A search box, a one-field dialog:</b> <code>ngModel</code> with a signal, or no form library at all (a signal and an <code>(input)</code> handler).</li>
        <li><b>Dynamic, server-described forms (a form builder UI):</b> Reactive Forms (<code>FormGroup</code> can be assembled at runtime) or a signal model plus a schema that is built from metadata.</li>
      </ul>
      <p class="note">Do not mix <code>ngModel</code> and <code>formControlName</code> on the same element. The old warning about this was removed as a feature, but the behaviour is still confusing.</p>` },
    { h: 'Migrating and interoperating', p: `
      <p>Signal Forms export compatibility helpers from <code>@angular/forms/signals/compat</code> (<code>compatForm</code>, <code>SignalFormControl</code>, <code>extractValue</code>). The idea: use an existing <code>FormControl</code> as a field inside a signal form, or expose a signal-form field as an <code>AbstractControl</code> to old code (a Material control that only accepts a <code>FormControl</code>). These helpers are newer than the rest of the API; confirm names and limits (for example they reject <code>disable()</code> and <code>updateOn</code> in some cases) in the current docs before planning a migration around them.</p>
      <p>Pragmatic migration path: (1) new forms in Signal Forms, old ones untouched, (2) shared CVA components keep working because <code>[formField]</code> can bind to a CVA, (3) convert old forms one at a time when you touch them.</p>` },
  ],
  terms: [
    ['AbstractControl', 'Base class of <code>FormControl</code>, <code>FormGroup</code> and <code>FormArray</code>. Holds value, status, errors, pristine/touched flags and the parent link.'],
    ['FormControl', 'A leaf control that stores one value (a string, a number, a Date, an object).'],
    ['FormGroup', 'A control with named children. Its value is an object of the children\'s values.'],
    ['FormArray', 'A control with indexed children, used for repeating rows.'],
    ['ControlValueAccessor (CVA)', 'The interface that connects a DOM element or a custom component to a control: <code>writeValue</code>, <code>registerOnChange</code>, <code>registerOnTouched</code>, <code>setDisabledState</code>.'],
    ['NG_VALUE_ACCESSOR', 'Injection token under which a CVA registers itself so that <code>ngModel</code> or <code>formControl</code> can find it.'],
    ['ngModel', 'Template-driven directive that creates a <code>FormControl</code> for you and binds it. Supports <code>[(ngModel)]</code> two-way binding, also with signals.'],
    ['Status', 'One of <code>VALID</code>, <code>INVALID</code>, <code>PENDING</code> (async validator running) or <code>DISABLED</code>.'],
    ['Pristine / dirty', 'Pristine: the user has not changed the value. Dirty: the user changed it (programmatic <code>setValue</code> does not make it dirty).'],
    ['Touched / untouched', 'Touched: the control was blurred at least once.'],
    ['Field tree (Signal Forms)', 'The tree of field objects returned by <code>form()</code>; its shape follows the model. Calling a field (<code>f.email()</code>) returns its state.'],
    ['Schema (Signal Forms)', 'A function that receives a path object and declares validators and logic (<code>required(p.name)</code>). Can be reused with <code>apply</code>, <code>applyEach</code>, <code>applyWhen</code>.'],
    ['formField directive', 'The Signal Forms directive (<code>[formField]="f.name"</code>) that binds a field to an input or a CVA component.'],
    ['updateValueAndValidity', 'Method on every control that recomputes value and status, emits events and walks up to the parent.'],
    ['Cross-field validator', 'A validator placed on a group (reactive) or on a parent field (signal) because it compares several children.'],
  ],
  links: [
    ['Angular forms overview', 'https://angular.dev/guide/forms'],
    ['Reactive forms guide', 'https://angular.dev/guide/forms/reactive-forms'],
    ['Template-driven forms guide', 'https://angular.dev/guide/forms/template-driven-forms'],
    ['Signal forms guide', 'https://angular.dev/guide/forms/signals/overview'],
    ['ControlValueAccessor API', 'https://angular.dev/api/forms/ControlValueAccessor'],
  ],
  related: ['reactive-forms', 'signal-forms', 'signals', 'directives'],

  arch: [
    {
      id: 'keystroke', title: 'Keystroke to status', vb: [360, 540],
      labels: { sent: 'keystrokes', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'error states', failed: 'dropped' },
      desc: 'Typing in a field of a <b>reactive form</b>. The DOM event goes through the ControlValueAccessor into the control, validators run, the parent group recomputes, and in parallel an async validator calls an API. Tap a box to see what it does.',
      normal: 'Normal typing: each keystroke updates the control, the group and the UI; the async username check keeps up.',
      zones: [{ label: 'DOM', x: 8, y: 8, w: 344, h: 150, tone: 'net' }, { label: 'Forms control tree', x: 8, y: 166, w: 344, h: 270, tone: 'sec' }, { label: 'Server', x: 8, y: 444, w: 344, h: 86, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'User types', sub: 'input event', icon: '⌨️', x: 180, y: 46, kind: 'source', rate: 1.2,
          info: { what: 'Each key press fires a DOM <code>input</code> event on the element.', breaks: ['Fast typists fire many events: debounce async checks'] } },
        { id: 'cva', label: 'Value accessor', sub: 'ControlValueAccessor', icon: '🔌', x: 180, y: 122, w: 130, conc: 8, cap: 30,
          info: { what: 'The DOM bridge. A host listener on the input calls the function that <code>registerOnChange</code> gave it.', how: ['<code>DefaultValueAccessor</code> listens to <code>input</code> and <code>blur</code>', 'Handles IME composition so half-typed characters are not validated'], see: 'reactive-forms' } },
        { id: 'ctl', label: 'FormControl', sub: 'value + status', icon: '🎛️', x: 90, y: 206, fanout: true, conc: 6, cap: 20,
          info: { what: 'Stores the new value, marks the control dirty, then runs validators.', how: ['<code>setValue</code> internally', 'emits <code>valueChanges</code> and <code>events</code>'] } },
        { id: 'sync', label: 'Sync validators', sub: 'required, pattern', icon: '✔️', x: 90, y: 286, conc: 6, cap: 20,
          info: { what: 'Pure functions returning an error object or <code>null</code>. They run on every change.', breaks: ['A heavy validator runs on every keystroke: use <code>updateOn: \'blur\'</code>'] } },
        { id: 'grp', label: 'FormGroup', sub: 'parent recompute', icon: '🗂️', x: 90, y: 366, conc: 6, cap: 20,
          info: { what: '<code>updateValueAndValidity</code> bubbles up: the group\'s value object and status are recomputed, and cross-field validators run here.' } },
        { id: 'async', label: 'Async validator', sub: 'is name free?', icon: '⏳', x: 270, y: 286, queue: true, qmax: 20, conc: 2, cap: 2, maxDelivery: 2, lock: 1,
          info: { what: 'Only runs if the sync validators passed. Status becomes <code>PENDING</code> while it runs; a newer value cancels the previous run (the observable is unsubscribed).', how: ['Debounce with <code>timer(300)</code> then <code>switchMap</code>'], breaks: ['Without debounce every key makes an HTTP call'] } },
        { id: 'api', label: 'Name API', sub: 'GET /names', icon: '🌐', x: 270, y: 490, kind: 'ext', sync: true, conc: 3, cap: 3,
          info: { what: 'Server check that the username is free.', breaks: ['Slow or down: the control stays <code>PENDING</code> and the submit button stays disabled'] } },
        { id: 'ui', label: 'Template', sub: 'classes, errors', icon: '🖼️', x: 270, y: 366, kind: 'store', conc: 20, cap: 60,
          info: { what: 'Change detection runs; <code>NgControlStatus</code> puts <code>ng-valid</code> / <code>ng-invalid</code> / <code>ng-touched</code> classes on the element and your <code>@if</code> shows the error text.' } },
        { id: 'err', label: 'Error state', sub: 'could not verify', icon: '⚠️', x: 90, y: 490, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'What the user sees when the async check fails: a message or a "could not verify, try again" state.' } },
      ],
      links: [
        { from: 'user', to: 'cva', label: 'input' },
        { from: 'cva', to: 'ctl', label: 'onChange' },
        { from: 'ctl', to: 'sync' },
        { from: 'ctl', to: 'async', label: 'if valid', bend: 20 },
        { from: 'sync', to: 'grp' },
        { from: 'grp', to: 'ui', label: 'render' },
        { from: 'async', to: 'api', sync: true, label: 'HTTP' },
        { from: 'async', to: 'err', fail: true, label: 'failed', via: [[270, 330], [180, 330], [180, 450], [90, 450]] },
      ],
      scenarios: [
        { id: 'fast', label: 'Fast typing ×4', load: 4, desc: '<b>Fast typist.</b> The async validator queue grows because every key starts a check. Debounce and <code>switchMap</code> keep only the latest.' },
        { id: 'slow', label: 'API slow', slow: { api: 0.15 }, desc: '<b>The username API is slow.</b> The async stage backs up and the control stays <code>PENDING</code> longer; the submit button should wait or show a spinner.' },
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>The API is unreachable.</b> The async validator errors (red counter). Decide: treat as valid and let the server decide, or show "could not verify".' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when a user types in a reactive form field', diagram: 'keystroke',
      steps: [
        { t: 'DOM event', links: ['user>cva'], d: '<p>The browser fires <code>input</code> on the element. A host listener of <code>DefaultValueAccessor</code> receives it (it is a directive on the same element as <code>formControlName</code>).</p>' },
        { t: 'CVA calls onChange', links: ['cva>ctl'], d: '<p>The accessor calls the function registered by <code>registerOnChange</code>. Angular\'s function does <code>control.setValue(value, { emitModelToViewChange: false })</code> and marks the control dirty.</p>', tip: 'emitModelToViewChange false prevents writing the same value back into the input (the cursor would jump).' },
        { t: 'Validators run', links: ['ctl>sync'], nodes: ['sync'], d: '<p>Sync validators run first and their errors are merged. If there are errors the status is <code>INVALID</code> and async validators are skipped.</p>' },
        { t: 'Async validator starts', links: ['ctl>async', 'async>api'], d: '<p>If sync validators pass, async validators run. Status is <code>PENDING</code>. A previous pending run is cancelled by unsubscribing.</p>', warn: 'A validator that returns a Promise cannot be cancelled. Prefer observables.' },
        { t: 'Bubble up to the parent', links: ['sync>grp'], d: '<p><code>updateValueAndValidity</code> calls the parent\'s <code>updateValueAndValidity</code>. The group\'s <code>value</code> is rebuilt and its own validators (cross-field) run.</p>' },
        { t: 'Events and view', links: ['grp>ui'], d: '<p><code>valueChanges</code>, <code>statusChanges</code> and <code>events</code> emit. The event listener marked the view dirty, so change detection updates classes and your error messages.</p>' },
        { t: 'Async result arrives', links: ['api>async', 'async>err'], d: '<p>The result sets the control errors (or clears them) and status changes from <code>PENDING</code> to <code>VALID</code> or <code>INVALID</code>. A failed call should map to a clear state, not an unhandled error.</p>' },
      ],
    },
  ],

  options: {
    intro: 'All three are supported and can live in one app. Pick per form, not per company.',
    cols: ['', 'Template-driven', 'Reactive (typed)', 'Signal Forms'],
    rows: [
      ['Where the model lives', 'Component field, mirrored to hidden controls', '<code>FormGroup</code> in the class', 'A model <code>signal</code> you own'],
      ['Validation', 'Attribute directives', '<code>Validators</code> and functions', 'Schema function (<code>required</code>, <code>validate</code>)'],
      ['Sync/async access', 'Control appears after a microtask', 'Immediate', 'Immediate (signals)'],
      ['Reactivity', 'Change detection', 'RxJS observables', 'Signals (<code>computed</code>, <code>effect</code>)'],
      ['Type safety', 'Weak', 'Typed forms (v14+)', 'Derived from the model type'],
      ['Dynamic rows', 'Clumsy', '<code>FormArray</code>', 'Array in the model + <code>@for</code>'],
      ['Custom controls', 'CVA', 'CVA', 'CVA or a field-aware component'],
      ['Unit testing', 'Needs DOM and <code>whenStable</code>', 'Pure TS tests', 'Pure TS tests (signals)'],
      ['Maturity (Dec 2026)', 'Stable, legacy-feeling', 'Stable, the safe default', 'Newer, check the stability label'],
      ['Best for', '1–3 field forms', 'Large and existing apps', 'New signal-first apps'],
    ],
    best: [
      { name: 'Template-driven', when: 'A tiny form (login, search, a 2-field dialog) with only HTML validation attributes.' },
      { name: 'Reactive (typed)', when: 'Business forms, dynamic fields, shared CVA controls, UI kits, an existing codebase, anything where you want maximum stability. The default recommendation today for production risk.' },
      { name: 'Signal Forms', when: 'A new app or feature on a recent Angular where everything else is signals; you want no RxJS in the form layer and you accept a newer API (verify its stability).' },
      { name: 'No form library', when: 'One input with a signal and an <code>(input)</code> handler. Not everything needs a form tree.' },
    ],
  },
  decide: {
    title: 'Which forms approach?', start: 'q1',
    nodes: {
      q1: { q: 'How big is the form?', a: [['1–3 simple fields', 'q2'], ['Business form with rules', 'q3']] },
      q2: { q: 'Do you need validity state or only the value?', a: [['Only the value', 'rPlain'], ['Validity and messages', 'rTpl']] },
      q3: { q: 'Is it an existing app full of reactive forms and shared CVA controls?', a: [['Yes', 'rReact'], ['No, new work', 'q4']] },
      q4: { q: 'Are you on a recent Angular, mostly signals, and comfortable with a newer API?', a: [['Yes', 'rSignal'], ['No, risk-averse', 'rReact']] },
      rPlain: { r: 'A signal and an event handler', why: 'No form library needed. Keep it simple.' },
      rTpl: { r: 'Template-driven (ngModel with a signal)', why: 'Small and quick. Move to reactive when rules grow.' },
      rReact: { r: 'Typed Reactive Forms', why: 'The most proven and best documented, with the widest library support.' },
      rSignal: { r: 'Signal Forms', why: 'Fits a signal-first codebase, no RxJS plumbing. Wrap it thinly and follow the release notes.' },
    },
  },

  cost: {
    measure: { suffix: ' ms', per: ' of validation work per form fill', unit: 'ms' },
    tipsTitle: 'Keeping big forms fast',
    note: 'Simple model: every control re-validates its ancestors on every change. Real numbers depend on your validators; profile with the Angular DevTools profiler.',
    intro: 'In classic forms each keystroke calls <code>updateValueAndValidity</code> up the tree and runs the group-level validators. See how the work grows with form size and how <code>updateOn: \'blur\'</code> reduces it.',
    inputs: [
      { id: 'fields', label: 'Controls in one FormGroup', min: 2, max: 200, val: 40, unit: 'controls' },
      { id: 'vms', label: 'Cost of group-level validators', min: 0.01, max: 3, val: 0.2, log: true, unit: 'ms' },
      { id: 'keys', label: 'Keystrokes to fill the form', min: 20, max: 2000, val: 300, log: true, unit: 'keys' },
    ],
    plans: [
      { name: 'One flat group, updateOn change', note: 'every key re-runs group validators and emits for all subscribers', items: [
        { label: 'Group validators per keystroke', unit: 'ms', price: 1, qty: v => v.keys * v.vms * (1 + v.fields / 20) } ] },
      { name: 'Nested groups', note: 'only the touched section re-validates', items: [
        { label: 'Section validators per keystroke', unit: 'ms', price: 1, qty: v => v.keys * v.vms * 1.3 } ] },
      { name: 'updateOn: blur', note: 'validation once per field, not per key', items: [
        { label: 'Validators per blur', unit: 'ms', price: 1, qty: v => Math.min(v.keys, v.fields) * v.vms * 1.3 } ] },
    ],
    tips: [
      'Group controls into nested <code>FormGroup</code>s so cross-field validators only see what they need.',
      'Use <code>updateOn: \'blur\'</code> or \'submit\' for expensive or server validators.',
      'Do not subscribe to <code>form.valueChanges</code> of a large form to do heavy work; subscribe to one control or use a debounce.',
      'In Signal Forms, validators are computeds: only the fields whose inputs changed recompute.',
    ],
  },

  playground: [
    {
      title: 'Template-driven: ngModel with signals',
      desc: 'The hidden <code>FormControl</code> is created by <code>NgModel</code>. <code>#email="ngModel"</code> exposes it so the template can read <code>invalid</code> and <code>errors</code>.',
      try: ['Type a bad email: the error appears only after you blur (touched).', 'Add <code>minlength="5"</code> to the name input and show its error.', 'Read <code>f.value</code> via <code>#f="ngForm"</code> and print it.'],
      code: `import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: \`
    <form #f="ngForm" (ngSubmit)="sent.set(true)">
      <label>Name <input name="name" [(ngModel)]="name" required></label><br>
      <label>Email <input name="email" type="email" [(ngModel)]="email" required email #e="ngModel"></label>
      @if (e.invalid && e.touched) { <small style="color:crimson">Enter a valid email</small> }
      <br><button [disabled]="f.invalid">Send</button>
    </form>
    <p>Form valid: {{ f.valid }} | model: {{ name() }} / {{ email() }}</p>
    @if (sent()) { <b>Sent {{ name() }}</b> }
  \`,
})
export class App {
  name = signal('');
  email = signal('');
  sent = signal(false);
}` },
    {
      title: 'Reactive: typed group, live value and status',
      desc: 'A typed <code>FormGroup</code> built with <code>NonNullableFormBuilder</code>. The unified <code>events</code> stream is logged so you can see exactly what Angular emits for one keystroke.',
      try: ['Open the Console and type one letter: see <code>ValueChangeEvent</code>, then <code>StatusChangeEvent</code>.', 'Click Blur the name field and watch <code>TouchedChangeEvent</code>.', 'Add a <code>Validators.minLength(3)</code> to name.'],
      code: `import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { JsonPipe } from '@angular/common';
import { ReactiveFormsModule, NonNullableFormBuilder, Validators } from '@angular/forms';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule, JsonPipe],
  template: \`
    <form [formGroup]="form">
      <input formControlName="name" placeholder="name">
      <input formControlName="email" placeholder="email">
    </form>
    <p>status: {{ status() }} | value: {{ value() | json }}</p>
    <p>name errors: {{ form.controls.name.errors | json }}</p>
  \`,
})
export class App {
  form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });
  value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  status = toSignal(this.form.statusChanges, { initialValue: this.form.status });
  constructor() {
    this.form.events.subscribe(e => console.log(e.constructor.name));
  }
}` },
    {
      title: 'The ControlValueAccessor bridge (rating control)',
      desc: 'A custom component that <b>is</b> a form control. The console logs each of the four CVA calls so you see who calls whom. The same component works with <code>formControl</code> and <code>ngModel</code>.',
      try: ['Click a star: <code>onChange</code> runs, the control value updates.', 'Click "Set to 5 from code": <code>writeValue</code> is logged (model to view).', 'Click "Disable": <code>setDisabledState</code> runs and the stars stop reacting.'],
      code: `import { Component, signal, forwardRef } from '@angular/core';
import { ReactiveFormsModule, FormControl, NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';

@Component({
  selector: 'app-stars',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Stars), multi: true }],
  template: \`@for (n of [1,2,3,4,5]; track n) {
    <button type="button" [disabled]="off()" (click)="pick(n)">{{ n <= value() ? '★' : '☆' }}</button> }\`,
})
export class Stars implements ControlValueAccessor {
  value = signal(0);
  off = signal(false);
  private onChange: (v: number) => void = () => {};
  private onTouched: () => void = () => {};
  writeValue(v: number) { console.log('writeValue', v); this.value.set(v ?? 0); }
  registerOnChange(fn: (v: number) => void) { this.onChange = fn; }
  registerOnTouched(fn: () => void) { this.onTouched = fn; }
  setDisabledState(d: boolean) { console.log('setDisabledState', d); this.off.set(d); }
  pick(n: number) { this.value.set(n); this.onChange(n); this.onTouched(); console.log('onChange', n); }
}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule, Stars],
  template: \`
    <app-stars [formControl]="rating" />
    <p>rating = {{ rating.value }}</p>
    <button (click)="rating.setValue(5)">Set to 5 from code</button>
    <button (click)="rating.disable()">Disable</button>
  \`,
})
export class App {
  rating = new FormControl(3, { nonNullable: true });
}` },
    {
      title: 'Signal Forms: the same form, no control tree',
      desc: 'A model signal, a schema and <code>[formField]</code>. State is read as signals.',
      try: ['Type in the email box and watch <code>valid()</code> change.', 'Add <code>minLength(p.name, 3)</code> to the schema.', 'Set the model from code with <code>model.set(...)</code> and see the inputs update.'],
      code: `import { Component, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { form, FormField, required, email } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField, JsonPipe],
  template: \`
    <input [formField]="f.name" placeholder="name">
    <input [formField]="f.email" placeholder="email">
    @if (f.email().touched() && f.email().invalid()) { <small>{{ f.email().errors()[0].message }}</small> }
    <p>valid: {{ f().valid() }} | {{ model() | json }}</p>
    <button (click)="model.set({ name: 'Asha', email: 'asha@example.com' })">Fill from code</button>
  \`,
})
export class App {
  model = signal({ name: '', email: '' });
  f = form(this.model, (p) => {
    required(p.name, { message: 'Name is required' });
    required(p.email, { message: 'Email is required' });
    email(p.email, { message: 'Not a valid email' });
  });
}` },
  ],

  build: {
    intro: 'Build the same small "contact request" form three ways and compare the code.',
    arch: 'An Angular CLI project with three standalone components: <code>ContactTemplate</code>, <code>ContactReactive</code>, <code>ContactSignal</code>, shown on one page.',
    verify: [
      'All three show an error for an empty name and an invalid email after blur.',
      'Submit is blocked while invalid in each version.',
      'You can read the current value in a unit test without a DOM for the reactive and signal versions.',
    ],
    steps: [
      { t: 'Create the project', d: 'The default for new projects is standalone and zoneless in current versions; check the prompts.', shell: 'ng new forms-lab --style=css\ncd forms-lab\nng generate component contact-template\nng generate component contact-reactive\nng generate component contact-signal' },
      { t: 'Template-driven version', d: 'Few lines, but rules live in HTML attributes.', code: `// contact-template.ts
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-contact-template',
  imports: [FormsModule],
  template: \`
    <form #f="ngForm" (ngSubmit)="send()">
      <input name="name" [(ngModel)]="name" required placeholder="Name">
      <input name="email" type="email" [(ngModel)]="email" required email placeholder="Email">
      <button [disabled]="f.invalid">Send</button>
    </form>\`,
})
export class ContactTemplate {
  name = signal(''); email = signal('');
  send() { console.log({ name: this.name(), email: this.email() }); }
}` },
      { t: 'Reactive version', d: 'The model is explicit and testable.', code: `// contact-reactive.ts
import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-contact-reactive',
  imports: [ReactiveFormsModule],
  template: \`
    <form [formGroup]="form" (ngSubmit)="send()">
      <input formControlName="name" placeholder="Name">
      <input formControlName="email" placeholder="Email">
      <button [disabled]="form.invalid">Send</button>
    </form>\`,
})
export class ContactReactive {
  form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });
  send() { console.log(this.form.getRawValue()); }
}` },
      { t: 'Signal Forms version', d: 'Check the exact exports on your installed version; the directive is <code>FormField</code> with the selector <code>[formField]</code> in the 22.x sources this book vendors.', code: `// contact-signal.ts
import { Component, signal } from '@angular/core';
import { form, FormField, required, email, submit } from '@angular/forms/signals';

@Component({
  selector: 'app-contact-signal',
  imports: [FormField],
  template: \`
    <form (submit)="onSubmit($event)">
      <input [formField]="f.name" placeholder="Name">
      <input [formField]="f.email" placeholder="Email">
      <button [disabled]="f().invalid()">Send</button>
    </form>\`,
})
export class ContactSignal {
  model = signal({ name: '', email: '' });
  f = form(this.model, (p) => { required(p.name); required(p.email); email(p.email); });
  onSubmit(e: Event) {
    e.preventDefault();
    submit(this.f, async (field) => { console.log(field().value()); });
  }
}` },
      { t: 'Test without a DOM', d: 'Reactive and signal forms are plain objects; a unit test does not need to render.', test: `import { TestBed } from '@angular/core/testing';
import { NonNullableFormBuilder, Validators } from '@angular/forms';

it('rejects an empty name', () => {
  const form = TestBed.inject(NonNullableFormBuilder).group({ name: ['', Validators.required] });
  expect(form.valid).toBe(false);
  form.controls.name.setValue('Asha');
  expect(form.valid).toBe(true);
});` },
    ],
  },

  pitfalls: [
    { t: 'ngModel inside a form without name', symptom: 'Console error: "If ngModel is used within a form tag, either the name attribute must be set or the form control must be defined as standalone."', cause: 'The <code>name</code> is the key in the hidden <code>FormGroup</code>.', fix: 'Add <code>name="..."</code> or <code>[ngModelOptions]="{standalone: true}"</code>.' },
    { t: 'Reading an ngModel control too early', symptom: 'The control is null or empty right after init, tests are flaky.', cause: 'ngModel sets up in a microtask.', fix: 'Read it after a tick, use reactive forms, or in tests <code>await fixture.whenStable()</code>.' },
    { t: 'Typed form value has optional keys', symptom: '<code>form.value.name</code> is <code>string | undefined</code>.', cause: 'Disabled controls are omitted from <code>value</code>.', fix: 'Use <code>getRawValue()</code> or keep controls enabled.' },
    { t: 'Resetting gives null', symptom: 'After <code>reset()</code> values are <code>null</code> and the type is wrong.', cause: '<code>new FormControl(\'\')</code> resets to <code>null</code> by default.', fix: 'Use <code>nonNullable: true</code> or <code>NonNullableFormBuilder</code>.' },
    { t: 'Mixing ngModel and formControlName', symptom: 'Values overwrite each other, odd cursor jumps.', cause: 'Two directives writing to the same DOM element.', fix: 'Pick one approach per control.' },
    { t: 'No error is shown', symptom: 'The field is invalid but the message is hidden.', cause: 'Your template shows errors only when <code>touched</code> and the user never blurred (for example a programmatic submit).', fix: 'On submit call <code>form.markAllAsTouched()</code> (reactive) or <code>submit()</code> which touches all fields (Signal Forms).' },
    { t: 'Updating forms from a setTimeout in zoneless apps', symptom: 'The model changed but the form did not refresh.', cause: 'No signal or template event told Angular to re-render.', fix: 'Use signals or the <code>async</code> pipe; classic controls change via events and are usually fine.' },
  ],

  checklist: [
    'Each form picks one approach and sticks to it (no ngModel + formControlName on one element).',
    'Every control has a visible label and an error message linked with <code>aria-describedby</code>.',
    'Types: forms are typed (<code>NonNullableFormBuilder</code> or a typed model); no <code>any</code>.',
    'Errors appear after touched, and <code>markAllAsTouched</code> (or <code>submit</code>) runs on submit.',
    'Heavy or server validators use debounce or <code>updateOn: \'blur\'</code>.',
    'Custom controls implement the CVA (or the field contract) and handle <code>setDisabledState</code>.',
    'Validation is repeated on the server.',
    'Signal Forms usage is wrapped thinly and the stability status was checked for your Angular version.',
  ],
  quiz: [
    { q: 'What is the job of a ControlValueAccessor?', a: ['Validate the form', 'Connect a DOM element or custom component to a form control (write value, report changes, touched, disabled)', 'Send the form to the server', 'Create the FormGroup'], c: 1, why: 'The CVA is the bridge between the control tree and the element.' },
    { q: 'In template-driven forms, who creates the FormControl?', a: ['You, in the constructor', 'The NgModel directive', 'The router', 'The compiler at build time only'], c: 1, why: 'NgModel creates and registers a control with the parent NgForm, asynchronously.' },
    { q: 'Which statement about reactive forms is true?', a: ['The control tree is built in the template only', 'They are synchronous and easy to unit test', 'They cannot be typed', 'They require zone.js'], c: 1, why: 'Controls exist immediately after construction; validators are plain functions.' },
    { q: 'In Signal Forms, where does the data live?', a: ['In a hidden FormGroup', 'In a model signal that you own; the field tree is derived from its shape', 'In localStorage', 'In the router state'], c: 1, why: '<code>form(model)</code> wraps your signal.' },
    { q: 'Why can <code>form.value.name</code> be undefined in a typed form?', a: ['Typed forms are broken', 'Disabled controls are excluded from <code>value</code>', 'Strings are never stored', 'Validators remove it'], c: 1, why: 'Use <code>getRawValue()</code> for all controls including disabled.' },
    { q: 'Which approach fits a large existing app with many shared custom controls?', a: ['Template-driven only', 'Typed reactive forms', 'No forms at all', 'A custom RxJS store'], c: 1, why: 'Reactive forms and CVA controls are the proven, best-supported combination.' },
    { q: 'What does status PENDING mean?', a: ['The control is disabled', 'An async validator is running', 'The form was submitted', 'The value is null'], c: 1, why: 'While an async validator runs the control is PENDING; it later becomes VALID or INVALID.' },
  ],
});

BOOK.add({
  id: 'reactive-forms', part: 11, order: 2, icon: '🧩', minutes: 45,
  title: 'Reactive forms in depth',
  tagline: 'Typed controls, FormArray, validators (sync, async, cross-field), updateOn, the events stream and custom controls.',
  summary: 'Reactive forms are the mature, explicit way to build forms in Angular: a typed tree of <code>FormControl</code>, <code>FormGroup</code> and <code>FormArray</code> you create in code and bind to the template. This chapter covers the typed API, dynamic rows, every kind of validator, when validation runs (<code>updateOn</code>), the RxJS and <code>events</code> streams, writing your own <code>ControlValueAccessor</code>, showing errors well and handling submit and server errors.',
  analogy: 'A reactive form is a <b>circuit board</b>. Each control is a component with an input and a status light. Validators are checkers soldered on; the group is the board that lights "ready" only when every part is OK. You can probe any wire (<code>valueChanges</code>) and unit-test the board without a screen.',
  points: [
    '<b>Typed forms</b> (v14+): <code>FormControl&lt;string&gt;</code>, <code>FormGroup&lt;{...}&gt;</code>. Prefer <code>NonNullableFormBuilder</code> so <code>reset()</code> returns the initial value, not <code>null</code>.',
    '<code>form.value</code> omits disabled controls and is partial; <code>form.getRawValue()</code> includes everything. Use the raw value to build a request.',
    '<b>FormArray</b> holds repeating rows. Add with <code>push</code>, remove with <code>removeAt</code>; track rows in <code>@for</code> by the control object.',
    'Validators are functions <code>(control) =&gt; ValidationErrors | null</code>. <b>Cross-field</b> rules go on the <b>group</b>. <b>Async</b> validators return an observable and only run when sync ones pass.',
    '<code>updateOn</code> (<code>change</code> | <code>blur</code> | <code>submit</code>) decides <b>when</b> the view writes into the model and validators run.',
    '<code>control.events</code> (v18+) is one stream with <code>ValueChangeEvent</code>, <code>StatusChangeEvent</code>, <code>PristineChangeEvent</code>, <code>TouchedChangeEvent</code>, <code>FormSubmittedEvent</code>, <code>FormResetEvent</code>.',
    'On submit: <code>markAllAsTouched()</code> then bail if invalid; map server errors with <code>setErrors</code> on the right control.',
    'In a zoneless app, a status that changes from a timer or HTTP does not refresh the view by itself: bridge it into a signal with <code>toSignal(control.statusChanges)</code>.',
  ],
  read: [
    { h: 'Typed forms and NonNullableFormBuilder', p: `
      <p>Since Angular 14 every control has a type parameter. The classic trap is the <b>null on reset</b>: <code>new FormControl('')</code> is typed <code>FormControl&lt;string | null&gt;</code> because <code>reset()</code> sets it to <code>null</code>. The fix is non-nullable controls:</p>
<pre><code>// three equivalent ways
const a = new FormControl('', { nonNullable: true });          // FormControl&lt;string&gt;
const fb = inject(NonNullableFormBuilder);
const form = fb.group({
  email: ['', [Validators.required, Validators.email]],        // FormControl&lt;string&gt;
  age:   [18, Validators.min(18)],                             // FormControl&lt;number&gt;
  tags:  fb.array&lt;string&gt;([]),                                // FormArray&lt;FormControl&lt;string&gt;&gt;
});
form.controls.email.value;      // string, never null
form.value;                     // Partial&lt;{ email: string; age: number; tags: string[] }&gt;
form.getRawValue();             // full type, includes disabled controls</code></pre>
      <p>The typed API has "untyped escape hatches" for migrations: <code>UntypedFormGroup</code>, <code>UntypedFormControl</code>, <code>UntypedFormBuilder</code>. Use them only while migrating. For maps with dynamic keys use <code>FormRecord</code>.</p>
      <p class="note"><code>FormBuilder.nonNullable</code> is a property that returns the same builder with non-nullable controls, and <code>NonNullableFormBuilder</code> is an injectable alias, both in the sources of this book.</p>` },
    { h: 'How it works inside: setValue, status and propagation', p: `
      <p>All three control types extend <code>AbstractControl</code>. The heart of it is <code>updateValueAndValidity()</code>:</p>
      <ol>
        <li>(group/array) recompute <code>value</code> from the children (excluding disabled ones).</li>
        <li>Run the sync validator (the array of validators is composed into one function by <code>Validators.compose</code>) and store <code>errors</code>.</li>
        <li>Compute <code>status</code>: <code>DISABLED</code> if disabled, <code>INVALID</code> if errors, <code>PENDING</code> if any child is pending, else <code>VALID</code>.</li>
        <li>If the status is <code>VALID</code> or <code>PENDING</code>, run the async validator and subscribe; the previous subscription is cancelled.</li>
        <li>Emit <code>valueChanges</code>, <code>statusChanges</code> and the matching <code>events</code> entries.</li>
        <li>Call the parent\'s <code>updateValueAndValidity</code> (unless <code>onlySelf: true</code>).</li>
      </ol>
      <p>Options on <code>setValue</code>/<code>patchValue</code>/<code>reset</code>: <code>emitEvent: false</code> (no events), <code>onlySelf: true</code> (do not touch parents). <code>setValue</code> demands every key; <code>patchValue</code> accepts a partial object. Use <code>reset(value)</code> to set a value <b>and</b> clear dirty/touched.</p>
      <p>The status CSS classes (<code>ng-valid</code>, <code>ng-invalid</code>, <code>ng-pending</code>, <code>ng-dirty</code>, <code>ng-touched</code>, ...) are applied by <code>NgControlStatus</code> / <code>NgControlStatusGroup</code> directives that read the control during change detection.</p>` },
    { h: 'FormArray: dynamic rows', p: `
      <p>A <code>FormArray</code> is a control whose children are indexed. Typical use: invoice lines, phone numbers, tags. Build a row factory and push and remove:</p>
<pre><code>type Line = FormGroup&lt;{ name: FormControl&lt;string&gt;; qty: FormControl&lt;number&gt;; price: FormControl&lt;number&gt; }&gt;;

private fb = inject(NonNullableFormBuilder);
lines = this.fb.array&lt;Line&gt;([this.newLine()]);

newLine(): Line {
  return this.fb.group({
    name: ['', Validators.required],
    qty: [1, [Validators.required, Validators.min(1)]],
    price: [0, Validators.min(0)],
  });
}
add() { this.lines.push(this.newLine()); }
remove(i: number) { this.lines.removeAt(i); }</code></pre>
<pre><code>&lt;div formArrayName="lines"&gt;   &lt;!-- or [formArray]="lines" in recent versions --&gt;
  @for (row of lines.controls; track row; let i = $index) {
    &lt;div [formGroupName]="i"&gt;
      &lt;input formControlName="name"&gt; &lt;input type="number" formControlName="qty"&gt;
      &lt;button type="button" (click)="remove(i)"&gt;Remove&lt;/button&gt;
    &lt;/div&gt;
  }
&lt;/div&gt;</code></pre>
      <p><b>Track by the control object</b> (<code>track row</code>), not by <code>$index</code>: the control already has stable identity, so DOM nodes and focus stay with the right row when you delete a middle one. The <code>FormArrayDirective</code> (<code>[formArray]</code>) also exists in the 22.x sources for a standalone array without a parent group.</p>` },
    { h: 'Validators: sync, cross-field and async', p: `
      <p>A sync validator is a function: <code>(c: AbstractControl) =&gt; ValidationErrors | null</code>. Return an object (the key is the error name, the value is any detail) or <code>null</code>.</p>
<pre><code>// factory: a validator with a parameter
export function noSpaces(): ValidatorFn {
  return c =&gt; /\\s/.test(c.value ?? '') ? { noSpaces: true } : null;
}

// cross-field: placed on the GROUP
export const passwordsMatch: ValidatorFn = group =&gt; {
  const p = group.get('password')?.value, c = group.get('confirm')?.value;
  return p === c ? null : { mismatch: true };
};
form = fb.group({ password: '', confirm: '' }, { validators: passwordsMatch });</code></pre>
      <p class="note">The group error is on the <b>group</b> (<code>form.errors?.[\'mismatch\']</code>), not on the confirm field. To show it next to the field, read <code>form.hasError(\'mismatch\')</code> in the template or set the error on the child in a custom group validator.</p>
      <p><b>Async validators</b> return <code>Observable&lt;ValidationErrors | null&gt;</code> (or a Promise). They only run when sync validators pass. A new value cancels the previous run because Angular unsubscribes. Add your own debounce with <code>timer</code>:</p>
<pre><code>usernameFree(): AsyncValidatorFn {
  return c =&gt; timer(400).pipe(                              // debounce: cancelled by the next keystroke
    switchMap(() =&gt; this.http.get&lt;{ free: boolean }&gt;('/api/names/' + c.value)),
    map(r =&gt; r.free ? null : { taken: true }),
    catchError(() =&gt; of(null)),                              // decide what an API failure means
  );
}</code></pre>
      <p>Directive validators (for template use or reuse in templates) provide <code>NG_VALIDATORS</code> / <code>NG_ASYNC_VALIDATORS</code>. Built-ins: <code>Validators.required</code>, <code>requiredTrue</code>, <code>min</code>, <code>max</code>, <code>minLength</code>, <code>maxLength</code>, <code>email</code>, <code>pattern</code>, <code>compose</code>, <code>composeAsync</code>, <code>nullValidator</code>.</p>` },
    { h: 'updateOn: when does validation run', p: `
      <p>By default the view value is copied into the control on every <code>input</code> event (<code>updateOn: 'change'</code>). Two other modes:</p>
      <table><tr><th>updateOn</th><th>Model updates on</th><th>Use for</th></tr>
      <tr><td><code>'change'</code> (default)</td><td>every keystroke</td><td>live search, instant feedback</td></tr>
      <tr><td><code>'blur'</code></td><td>the CVA\'s touched callback (blur)</td><td>expensive or async validators, "do not scold me while typing"</td></tr>
      <tr><td><code>'submit'</code></td><td>the form\'s <code>submit</code> event</td><td>login forms, avoid noise</td></tr></table>
<pre><code>new FormControl('', { nonNullable: true, updateOn: 'blur', validators: [Validators.required] });
fb.group({ ... }, { updateOn: 'submit' });       // children inherit from the group</code></pre>
      <p>With <code>blur</code> the control\'s <code>value</code> does not change until blur, so a "live preview" of the value will lag. Programmatic <code>setValue</code> is always immediate.</p>` },
    { h: 'valueChanges, statusChanges and the unified events stream', p: `
      <p>Every control exposes <code>valueChanges</code> and <code>statusChanges</code> observables. Since v18 there is <code>control.events</code>, one stream of <code>ControlEvent</code> subclasses; each carries <code>source</code> (the control that originated it):</p>
      <table><tr><th>Event</th><th>When</th></tr>
      <tr><td><code>ValueChangeEvent</code></td><td>value changed</td></tr>
      <tr><td><code>StatusChangeEvent</code></td><td>VALID / INVALID / PENDING / DISABLED changed</td></tr>
      <tr><td><code>PristineChangeEvent</code></td><td>pristine flag changed</td></tr>
      <tr><td><code>TouchedChangeEvent</code></td><td>touched flag changed</td></tr>
      <tr><td><code>FormSubmittedEvent</code></td><td>a <code>FormGroupDirective</code> was submitted (the root form)</td></tr>
      <tr><td><code>FormResetEvent</code></td><td>the form was reset</td></tr></table>
<pre><code>this.form.events.pipe(
  filter((e): e is ValueChangeEvent&lt;any&gt; =&gt; e instanceof ValueChangeEvent),
  debounceTime(300),
  takeUntilDestroyed(),
).subscribe(e =&gt; this.saveDraft(e.value));

// bridge to signals (needed in zoneless for non-event updates)
value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
status = toSignal(this.form.statusChanges, { initialValue: this.form.status });</code></pre>
      <p>Always unsubscribe (<code>takeUntilDestroyed</code>, or <code>toSignal</code>, which ties to the injection context). Never put <code>valueChanges.subscribe</code> logic that calls <code>setValue</code> on the same control without <code>emitEvent: false</code>: it loops.</p>` },
    { h: 'Custom ControlValueAccessor (and a validator on it)', p: `
      <p>Any component can become a form control by implementing <code>ControlValueAccessor</code> and registering <code>NG_VALUE_ACCESSOR</code> (see the playground in the previous chapter). A complete skeleton that also validates:</p>
<pre><code>@Component({
  selector: 'app-money-input',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() =&gt; MoneyInput), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() =&gt; MoneyInput), multi: true },
  ],
  template: \`&lt;input [value]="text()" [disabled]="disabled()" (input)="onInput($any($event.target).value)" (blur)="touched()" /&gt;\`,
})
export class MoneyInput implements ControlValueAccessor, Validator {
  text = signal(''); disabled = signal(false);
  private changeFn: (v: number | null) =&gt; void = () =&gt; {};
  touched = () =&gt; this.touchFn();
  private touchFn = () =&gt; {};
  writeValue(v: number | null) { this.text.set(v == null ? '' : String(v)); }
  registerOnChange(fn: any) { this.changeFn = fn; }
  registerOnTouched(fn: any) { this.touchFn = fn; }
  setDisabledState(d: boolean) { this.disabled.set(d); }
  onInput(s: string) { this.text.set(s); this.changeFn(s === '' ? null : Number(s)); }
  validate(): ValidationErrors | null { return Number.isNaN(Number(this.text())) ? { money: true } : null; }
}</code></pre>
      <ul>
        <li><b>Call <code>onTouched</code> on blur</b>, otherwise error messages gated on <code>touched</code> never show.</li>
        <li><b>Do not call <code>onChange</code> inside <code>writeValue</code></b>: it creates a loop and marks the form dirty.</li>
        <li>Use <code>useExisting: forwardRef(...)</code>, not <code>useClass</code>, so Angular reuses your component instance.</li>
        <li>With signals, <code>setDisabledState</code> can set a <code>disabled</code> signal as above.</li>
      </ul>` },
    { h: 'Showing errors and handling submit', p: `
      <p>Show an error when the control is <b>invalid and (touched or the form was submitted)</b>. A small reusable pattern:</p>
<pre><code>const MESSAGES: Record&lt;string, (e: any) =&gt; string&gt; = {
  required: () =&gt; 'This field is required',
  minlength: e =&gt; 'At least ' + e.requiredLength + ' characters',
  email: () =&gt; 'Enter a valid email',
  taken: () =&gt; 'That name is taken',
  server: e =&gt; e,                          // message set by setErrors
};

@Component({ selector: 'app-errors', template: \`
  @if (control().invalid &amp;&amp; (control().touched || control().dirty)) {
    @for (k of keys(); track k) { &lt;p class="err" role="alert"&gt;{{ msg(k) }}&lt;/p&gt; }
  }\` })
export class Errors {
  control = input.required&lt;AbstractControl&gt;();
  keys = computed(() =&gt; Object.keys(this.control().errors ?? {}));
  msg(k: string) { return MESSAGES[k]?.(this.control().errors![k]) ?? 'Invalid value'; }
}</code></pre>
      <p>Note that <code>control().errors</code> is not a signal, so inside <code>computed</code> it will not update by itself in a signal-based component. Read it in the template or via <code>toSignal(control.statusChanges)</code>.</p>
<pre><code>submit() {
  this.form.markAllAsTouched();                 // reveal every error
  if (this.form.invalid) return;                // or focus the first invalid field
  this.saving.set(true);
  this.api.save(this.form.getRawValue()).subscribe({
    next: () =&gt; this.form.reset(),
    error: (e: HttpErrorResponse) =&gt; {
      if (e.status === 422) this.form.controls.email.setErrors({ server: e.error.message });
      this.saving.set(false);
    },
  });
}</code></pre>
      <p>Server errors set with <code>setErrors</code> are cleared automatically the next time that control runs validation (the user edits it). Disable the button while <code>saving()</code> to prevent a double submit.</p>` },
    { h: 'Approaches and recommendations', p: `
      <ul>
        <li><b>Builder or constructors?</b> <code>NonNullableFormBuilder</code> is shortest. Use <code>new FormControl</code> when you need options like <code>updateOn</code> per control (builder accepts them too).</li>
        <li><b>Validators:</b> reuse small functions; put cross-field logic on groups; keep async validators cancellable and debounced; keep server-only rules on the server and map the response.</li>
        <li><b>Subscribing:</b> prefer <code>toSignal</code> for display; use <code>events</code> with operators for side effects (autosave); always <code>takeUntilDestroyed</code>.</li>
        <li><b>Big forms:</b> split into child components that receive a sub-<code>FormGroup</code> as an <code>input()</code> and bind with <code>[formGroup]</code>. Alternatively inject the parent <code>ControlContainer</code> in the child with <code>viewProviders</code> to reuse the parent\'s group by name.</li>
      </ul>` },
  ],
  terms: [
    ['Typed forms', 'Forms API (v14+) where controls carry generic types, so <code>form.value</code> and <code>controls.x</code> are type-checked.'],
    ['NonNullableFormBuilder', 'Injectable builder whose controls reset to their initial value instead of <code>null</code>.'],
    ['getRawValue()', 'Returns the value of all controls including disabled ones; <code>value</code> omits disabled controls.'],
    ['FormRecord', 'A <code>FormGroup</code> whose keys are dynamic and whose children all share one type.'],
    ['ValidatorFn', 'Function <code>(control) =&gt; ValidationErrors | null</code>. A returned object is the error set.'],
    ['AsyncValidatorFn', 'Function returning an Observable or Promise of errors. Runs only if sync validators pass; status is <code>PENDING</code> meanwhile.'],
    ['Cross-field validator', 'A validator attached to a group that compares its children (password and confirm).'],
    ['updateOn', 'Option (<code>change</code>, <code>blur</code>, <code>submit</code>) deciding when the view value is written into the control.'],
    ['ControlEvent', 'Base class for the events in <code>control.events</code>: value, status, pristine, touched, submitted, reset.'],
    ['markAllAsTouched', 'Marks a control and all descendants touched so touched-gated error messages appear.'],
    ['setErrors', 'Sets the control\'s errors manually (for example a server message). Cleared at the next validation run.'],
    ['emitEvent: false', 'Option on <code>setValue</code>/<code>patchValue</code>/<code>reset</code> that suppresses <code>valueChanges</code> emission, used to avoid loops.'],
    ['FormGroupDirective', 'Directive on <code>[formGroup]</code> that tracks submit state and emits <code>ngSubmit</code>.'],
    ['ControlContainer', 'DI token for the parent group/array; child components can inject it to share a parent form.'],
    ['Validator (interface)', 'An interface with <code>validate(control)</code> that a directive or CVA can implement and provide through <code>NG_VALIDATORS</code>.'],
  ],
  links: [
    ['Reactive forms', 'https://angular.dev/guide/forms/reactive-forms'],
    ['Typed forms', 'https://angular.dev/guide/forms/typed-forms'],
    ['Form validation', 'https://angular.dev/guide/forms/form-validation'],
    ['Dynamic forms', 'https://angular.dev/guide/forms/dynamic-forms'],
    ['AbstractControl API', 'https://angular.dev/api/forms/AbstractControl'],
  ],
  related: ['forms-approaches', 'signal-forms', 'rxjs-interop', 'http-client'],

  arch: [
    {
      id: 'submit', title: 'Submit with server validation', vb: [360, 470],
      labels: { sent: 'submits', done: 'saved', waiting: 'waiting', retry: 'retries', dlq: 'errors shown', failed: 'dropped' },
      desc: 'A user presses Save. <code>ngSubmit</code> runs <code>markAllAsTouched()</code>; invalid forms stop at the validity check and show errors. Valid forms go to the API; a rejection is mapped back to a control with <code>setErrors</code>.',
      normal: 'Normal day: valid forms are saved, nothing is shown as an error.',
      zones: [{ label: 'Component', x: 8, y: 8, w: 344, h: 250, tone: 'net' }, { label: 'Server', x: 8, y: 266, w: 344, h: 196, tone: 'sec' }],
      nodes: [
        { id: 'click', label: 'Click Save', sub: 'Enter key too', icon: '👆', x: 180, y: 46, kind: 'source', rate: 0.9,
          info: { what: 'A real <code>&lt;form&gt;</code> with a submit button, so Enter also works.', breaks: ['A button with only (click) ignores Enter and the FormSubmittedEvent'] } },
        { id: 'sub', label: 'ngSubmit', sub: 'markAllAsTouched', icon: '📨', x: 180, y: 118, conc: 4, cap: 10,
          info: { what: '<code>FormGroupDirective</code> emits <code>ngSubmit</code> and a <code>FormSubmittedEvent</code>. Your handler touches all fields so errors appear.' } },
        { id: 'chk', label: 'Validity', sub: 'form.invalid?', icon: '🔎', x: 90, y: 196, conc: 6, cap: 20,
          info: { what: 'If any sync or async validator fails (or a control is PENDING) stop here.', how: ['<code>form.invalid</code>', 'Wait for <code>PENDING</code> to finish, e.g. with <code>statusChanges</code> and <code>filter</code>'] } },
        { id: 'show', label: 'Show errors', sub: 'focus 1st invalid', icon: '💬', x: 270, y: 196, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Error messages next to each field, an error summary and focus on the first invalid control.' } },
        { id: 'api', label: 'API POST', sub: 'server rules', icon: '🌐', x: 90, y: 316, kind: 'ext', sync: true, conc: 3, cap: 3, retries: 1, retryDelay: 1,
          info: { what: 'The server validates again. It can reject with 422 and field messages, or fail with 5xx.', breaks: ['Trusting only client validation'] }, },
        { id: 'saved', label: 'Saved', sub: 'reset + toast', icon: '✅', x: 90, y: 410, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Success: <code>form.reset()</code> clears values and the dirty/touched flags; show a confirmation.' } },
        { id: 'map', label: 'setErrors', sub: 'map to controls', icon: '🏷️', x: 270, y: 410, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Put the server messages on the right controls: <code>controls.email.setErrors({ server: msg })</code>. Keep what the user typed.' } },
      ],
      links: [
        { from: 'click', to: 'sub' },
        { from: 'sub', to: 'chk', label: 'handler' },
        { from: 'chk', to: 'api', label: 'valid', sync: true },
        { from: 'api', to: 'saved', label: '201' },
        { from: 'sub', to: 'show', fail: true, label: 'invalid', via: [[270, 118]] },
        { from: 'api', to: 'map', fail: true, label: '422 / 5xx', via: [[180, 316], [180, 360], [270, 360]] },
      ],
      scenarios: [
        { id: 'invalid', label: 'Invalid input', down: ['chk'], desc: '<b>The validity check stops the submit.</b> Items bounce to the handler and end up as visible errors (red counter) with no network call.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The server fails.</b> After one retry the error is mapped back onto the form; the user\'s input stays.' },
        { id: 'slowapi', label: 'API slow', slow: { api: 0.2 }, desc: '<b>A slow server.</b> The saving flag must disable the button, or double clicks queue up duplicate requests.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A submit, from click to server error on a field', diagram: 'submit',
      steps: [
        { t: 'Submit event', links: ['click>sub'], d: '<p>The native <code>submit</code> event reaches <code>FormGroupDirective</code>, which marks the form submitted, emits <code>FormSubmittedEvent</code> on <code>form.events</code> and then <code>ngSubmit</code>.</p>' },
        { t: 'Touch everything', links: ['click>sub'], nodes: ['sub'], d: '<p>Call <code>this.form.markAllAsTouched()</code>. Error blocks gated on <code>touched</code> now render for every invalid field.</p>' },
        { t: 'Stop if invalid', links: ['sub>chk', 'sub>show'], d: '<p>If <code>form.invalid</code>, return. Optionally focus the first element with <code>.ng-invalid</code>. Remember a <code>PENDING</code> form is neither valid nor invalid: wait for the async validator.</p>', warn: 'Checking only form.valid treats PENDING as "not valid" and silently ignores the click.' },
        { t: 'Send the raw value', links: ['chk>api'], d: '<p>Build the request from <code>getRawValue()</code> (disabled controls included) or <code>value</code>, convert types, and set <code>saving</code> to true.</p>' },
        { t: 'Server validates', nodes: ['api'], d: '<p>The server repeats validation. Typical answers: <code>201</code>, <code>409</code> (already exists), <code>422</code> with field messages, <code>5xx</code>.</p>' },
        { t: 'Success', links: ['api>saved'], d: '<p><code>form.reset()</code> restores initial values (non-nullable controls) and clears dirty/touched. Navigate or show a message.</p>' },
        { t: 'Failure mapped to controls', links: ['api>map'], d: '<p><code>setErrors({ server: message })</code> on the right control. It disappears when the user edits that control. A network error becomes a form-level banner, not a field error.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Choices inside reactive forms, and the usual answer for each.',
    cols: ['', 'Option A', 'Option B', 'Recommended'],
    rows: [
      ['Build controls', '<code>new FormControl()</code> everywhere', '<code>NonNullableFormBuilder</code>', 'The builder with non-nullable controls'],
      ['Validation timing', 'On every keystroke', '<code>updateOn: \'blur\'</code> / \'submit\'', 'Change for cheap rules, blur for async or noisy rules'],
      ['Error display', 'Inline <code>@if</code> per field', 'A reusable <code>&lt;app-errors&gt;</code> component', 'The reusable component with a message map'],
      ['Reacting to changes', '<code>valueChanges.subscribe</code>', '<code>events</code> + operators', '<code>toSignal</code> for display, <code>events</code> for side effects'],
      ['Cross-field rules', 'Component method on submit', 'Group validator', 'Group validator (visible in <code>invalid</code>)'],
      ['Async uniqueness', 'Async validator', 'Server check on submit only', 'Async validator with debounce, server also checks'],
      ['Custom control', 'Wrap the DOM input in the template', 'Implement the CVA', 'CVA for anything reused'],
      ['Big forms', 'One flat group', 'Nested groups per section component', 'Nested groups, one component per section'],
    ],
    best: [
      { name: 'Builder + typed groups', when: 'Most business forms.' },
      { name: 'Group validators', when: 'Password match, date ranges, "at least one of".' },
      { name: 'Async validator', when: 'Availability checks, with a debounce and a defined failure behaviour.' },
      { name: 'CVA component', when: 'A control used in more than one form (money, phone, date range).' },
    ],
  },
  decide: {
    title: 'Where should this rule live?', start: 'q1',
    nodes: {
      q1: { q: 'Does the rule involve one field only?', a: [['Yes', 'q2'], ['No, several fields', 'rGroup']] },
      q2: { q: 'Does it need the server?', a: [['Yes', 'q3'], ['No', 'rSync']] },
      q3: { q: 'Must the user know before submitting?', a: [['Yes', 'rAsync'], ['No, only on submit', 'rSubmit']] },
      rGroup: { r: 'Validator on the FormGroup', why: 'Cross-field rules need to see all children; show the message from <code>form.hasError</code>.' },
      rSync: { r: 'Sync validator function', why: 'Pure, instant and unit-testable. Reuse a built-in when possible.' },
      rAsync: { r: 'Async validator, debounced', why: 'Use <code>timer(400)</code> + <code>switchMap</code>, handle errors, and still validate on the server.' },
      rSubmit: { r: 'Check on submit and use setErrors', why: 'The server is the single source of truth; map its answer to the field.' },
    },
  },

  cost: {
    measure: { suffix: ' calls', per: ' to the validation API per form fill', unit: 'requests' },
    tipsTitle: 'Reducing validator traffic',
    note: 'Counts API calls made by an async username validator while the user types a name. Each key triggers a validator run; a debounce and updateOn cut the count.',
    intro: 'An async validator on every keystroke can flood your API. See how debounce and <code>updateOn</code> change the number of requests.',
    inputs: [
      { id: 'len', label: 'Characters typed in the field', min: 3, max: 40, val: 14, unit: 'chars' },
      { id: 'users', label: 'Users filling the form per day', min: 10, max: 100000, val: 2000, log: true, unit: 'users' },
      { id: 'burst', label: 'Typing pauses longer than the debounce (per fill)', min: 1, max: 10, val: 2, unit: 'pauses' },
    ],
    plans: [
      { name: 'No debounce (change)', note: 'a request per keystroke; old ones are cancelled but still sent', items: [{ label: 'Requests per day', unit: 'request', price: 1, qty: v => v.users * v.len }] },
      { name: 'Debounce 400 ms', note: 'timer + switchMap', items: [{ label: 'Requests per day', unit: 'request', price: 1, qty: v => v.users * v.burst }] },
      { name: 'updateOn: blur', note: 'one request per field per fill', items: [{ label: 'Requests per day', unit: 'request', price: 1, qty: v => v.users * 1.2 }] },
    ],
    tips: ['Debounce between 300 and 500 ms.', 'Skip the request when sync validators already fail (Angular does this for you).', 'Cache recent answers in the validator service.', 'Rate limit the endpoint; it is public.'],
  },

  playground: [
    {
      title: 'FormArray rows with a cross-field total rule',
      desc: 'Add and remove invoice lines. Rows are tracked by their control object. A <b>group validator</b> rejects totals above a limit.',
      try: ['Add several rows and delete the first: text stays with its row.', 'Change the limit to 500.', 'Add a <code>Validators.required</code> on <code>name</code> and show its error.'],
      code: `import { Component, inject, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, NonNullableFormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';

const maxTotal = (limit: number) => (g: AbstractControl): ValidationErrors | null => {
  const t = (g.get('lines')?.getRawValue() ?? []).reduce((s: number, l: any) => s + l.qty * l.price, 0);
  return t > limit ? { overLimit: { limit, total: t } } : null;
};

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`
    <form [formGroup]="form">
      <div formArrayName="lines">
        @for (row of lines.controls; track row; let i = $index) {
          <div [formGroupName]="i">
            <input formControlName="name" placeholder="item" style="width:90px">
            <input type="number" formControlName="qty" style="width:50px">
            x <input type="number" formControlName="price" style="width:60px">
            <button type="button" (click)="lines.removeAt(i)">x</button>
          </div>
        }
      </div>
      <button type="button" (click)="add()">Add row</button>
    </form>
    <p>Total: {{ total() }} | form {{ status() }}</p>
    @if (form.hasError('overLimit')) { <p style="color:crimson">Total is over 1000</p> }
  \`,
})
export class App {
  private fb = inject(NonNullableFormBuilder);
  lines = this.fb.array([this.row()]);
  form = this.fb.group({ lines: this.lines }, { validators: maxTotal(1000) });
  status = toSignal(this.form.statusChanges, { initialValue: this.form.status });
  val = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  total = computed(() => (this.val().lines ?? []).reduce((s, l) => s + (l.qty ?? 0) * (l.price ?? 0), 0));
  row() { return this.fb.group({ name: [''], qty: [1, Validators.min(1)], price: [100] }); }
  add() { this.lines.push(this.row()); }
}` },
    {
      title: 'Async validator, PENDING and updateOn',
      desc: 'Two fields with the same async "is this name taken?" validator. The left one validates on every change, the right one on blur. The counters show how often the validator really ran. Try <code>admin</code> or <code>root</code>.',
      try: ['Type "admin" slowly: the status shows PENDING then INVALID.', 'Type fast: previous runs are cancelled by Angular, but the counter still counts starts.', 'Change the delay to 1500 ms.'],
      code: `import { Component, signal, WritableSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, FormControl, AsyncValidatorFn, Validators } from '@angular/forms';
import { timer, map } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`
    <p>updateOn change: <input [formControl]="a"> {{ aStatus() }} (runs: {{ runsA() }})
       @if (a.hasError('taken')) { <b style="color:crimson">taken</b> }</p>
    <p>updateOn blur: <input [formControl]="b"> {{ bStatus() }} (runs: {{ runsB() }})
       @if (b.hasError('taken')) { <b style="color:crimson">taken</b> }</p>
  \`,
})
export class App {
  runsA = signal(0); runsB = signal(0);
  private free = (runs: WritableSignal<number>): AsyncValidatorFn => (c) => {
    runs.update(n => n + 1);
    return timer(500).pipe(map(() => ['admin', 'root'].includes(String(c.value).toLowerCase()) ? { taken: true } : null));
  };
  a = new FormControl('', { nonNullable: true, validators: [Validators.required], asyncValidators: [this.free(this.runsA)] });
  b = new FormControl('', { nonNullable: true, updateOn: 'blur', validators: [Validators.required], asyncValidators: [this.free(this.runsB)] });
  aStatus = toSignal(this.a.statusChanges, { initialValue: this.a.status });
  bStatus = toSignal(this.b.statusChanges, { initialValue: this.b.status });
}` },
    {
      title: 'Submit, touched-gated errors and a server error',
      desc: 'Submitting an empty form touches all fields and reveals messages. A fake server rejects the email <code>taken@example.com</code> and the message is put on the control with <code>setErrors</code>.',
      try: ['Click Save with empty fields: both errors appear at once.', 'Type taken@example.com and save: a server error appears on email.', 'Edit the email: the server error disappears.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, NonNullableFormBuilder, Validators, AbstractControl } from '@angular/forms';
import { of, delay, throwError } from 'rxjs';

const MSG: Record<string, (e: any) => string> = {
  required: () => 'This field is required',
  email: () => 'Enter a valid email',
  server: (e) => e,
};

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  template: \`
    <form [formGroup]="form" (ngSubmit)="save()">
      <input formControlName="name" placeholder="name"> {{ err(form.controls.name) }}<br>
      <input formControlName="email" placeholder="email"> {{ err(form.controls.email) }}<br>
      <button [disabled]="saving()">{{ saving() ? 'Saving...' : 'Save' }}</button>
      @if (done()) { <b>Saved</b> }
    </form>
  \`,
})
export class App {
  private fb = inject(NonNullableFormBuilder);
  form = this.fb.group({ name: ['', Validators.required], email: ['', [Validators.required, Validators.email]] });
  saving = signal(false); done = signal(false);

  err(c: AbstractControl) {
    if (!c.errors || !(c.touched || c.dirty)) return '';
    const k = Object.keys(c.errors)[0];
    return MSG[k]?.(c.errors[k]) ?? 'Invalid';
  }
  save() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.saving.set(true); this.done.set(false);
    const v = this.form.getRawValue();
    (v.email === 'taken@example.com' ? throwError(() => ({ status: 422 })) : of(v)).pipe(delay(600)).subscribe({
      next: () => { this.saving.set(false); this.done.set(true); },
      error: () => { this.form.controls.email.setErrors({ server: 'Already registered' }); this.saving.set(false); },
    });
  }
}` },
  ],

  build: {
    intro: 'Build a "new booking" form: typed group, a dynamic guests array, a date-range cross-field validator, an async reference check and proper submit handling.',
    arch: 'A standalone <code>BookingForm</code> component, a <code>BookingApi</code> service and a reusable <code>FieldError</code> component.',
    verify: [
      'Submitting empty shows all errors and focuses the first invalid field.',
      'An end date before the start date shows a group-level message.',
      'Deleting a middle guest row keeps the other rows\' text.',
      'A 422 from the API appears under the right field and clears when edited.',
    ],
    steps: [
      { t: 'Generate files', shell: 'ng generate component booking-form\nng generate service booking-api\nng generate component field-error' },
      { t: 'Reusable error component', d: 'Shows messages for any control once touched.', code: `// field-error.ts
import { Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

const MSG: Record<string, (e: any) => string> = {
  required: () => 'Required',
  minlength: e => 'At least ' + e.requiredLength + ' characters',
  server: e => String(e),
};

@Component({
  selector: 'app-field-error',
  template: \`@if (control().invalid && (control().touched || control().dirty)) {
    @for (k of keys(); track k) { <p class="err" role="alert">{{ text(k) }}</p> } }\`,
})
export class FieldError {
  control = input.required<AbstractControl>();
  keys() { return Object.keys(this.control().errors ?? {}); }
  text(k: string) { return MSG[k]?.(this.control().errors![k]) ?? 'Invalid'; }
}` },
      { t: 'The typed form with a group validator', code: `// booking-form.ts (class part)
import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators, ValidatorFn } from '@angular/forms';
import { FieldError } from './field-error';

const rangeOk: ValidatorFn = g => {
  const s = g.get('start')?.value, e = g.get('end')?.value;
  return s && e && e < s ? { range: true } : null;
};

@Component({ selector: 'app-booking-form', imports: [ReactiveFormsModule, FieldError], templateUrl: './booking-form.html' })
export class BookingForm {
  private fb = inject(NonNullableFormBuilder);
  form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    start: ['', Validators.required],
    end: ['', Validators.required],
    guests: this.fb.array([this.guest()]),
  }, { validators: rangeOk });
  guest() { return this.fb.group({ name: ['', Validators.required] }); }
  add() { this.form.controls.guests.push(this.guest()); }
  remove(i: number) { this.form.controls.guests.removeAt(i); }
}` },
      { t: 'Template', code: `<!-- booking-form.html -->
<form [formGroup]="form" (ngSubmit)="submit()">
  <label for="name">Name</label>
  <input id="name" formControlName="name" [attr.aria-invalid]="form.controls.name.invalid && form.controls.name.touched">
  <app-field-error [control]="form.controls.name" />

  <input type="date" formControlName="start"> <input type="date" formControlName="end">
  @if (form.hasError('range') && form.controls.end.touched) { <p class="err">End must be after start</p> }

  <div formArrayName="guests">
    @for (g of form.controls.guests.controls; track g; let i = $index) {
      <div [formGroupName]="i">
        <input formControlName="name" placeholder="Guest name">
        <button type="button" (click)="remove(i)">Remove</button>
      </div>
    }
  </div>
  <button type="button" (click)="add()">Add guest</button>
  <button>Book</button>
</form>` },
      { t: 'Submit with server error mapping', code: `// inside BookingForm
private api = inject(BookingApi);
saving = signal(false);

submit() {
  this.form.markAllAsTouched();
  if (this.form.invalid) { document.querySelector<HTMLElement>('.ng-invalid[formControlName]')?.focus(); return; }
  this.saving.set(true);
  this.api.create(this.form.getRawValue()).subscribe({
    next: () => this.form.reset(),
    error: (e) => {
      for (const [field, message] of Object.entries<string>(e.error?.fields ?? {})) {
        this.form.get(field)?.setErrors({ server: message });
      }
      this.saving.set(false);
    },
  });
}` },
      { t: 'Unit test the form', test: `import { TestBed } from '@angular/core/testing';
import { BookingForm } from './booking-form';

it('flags an end before a start', () => {
  const c = TestBed.createComponent(BookingForm).componentInstance;
  c.form.patchValue({ name: 'Asha', start: '2026-12-10', end: '2026-12-01' });
  expect(c.form.hasError('range')).toBe(true);
});` },
    ],
  },

  pitfalls: [
    { t: 'Cannot find control with name', symptom: 'Error: NG01203 / "Cannot find control with name: x".', cause: 'The <code>formControlName</code> has no matching key, or the element is outside its <code>[formGroup]</code>.', fix: 'Check the key spelling and that the element is inside the <code>[formGroup]</code> (or <code>formArrayName</code>/<code>formGroupName</code>) element.' },
    { t: 'Form value missing disabled fields', symptom: 'The request lacks a field that is disabled.', cause: '<code>form.value</code> excludes disabled controls.', fix: 'Use <code>getRawValue()</code>.' },
    { t: 'Infinite loop in valueChanges', symptom: 'Browser freezes or the stack overflows.', cause: 'Calling <code>setValue</code> on a control inside its own <code>valueChanges</code> subscription.', fix: 'Pass <code>{ emitEvent: false }</code> or use <code>distinctUntilChanged</code>.' },
    { t: 'Async validator never finishes', symptom: 'Control stays PENDING and Save stays disabled.', cause: 'The observable never completes (for example a <code>Subject</code> or <code>valueChanges</code>).', fix: 'Return a completing observable; add <code>first()</code> or <code>take(1)</code> and <code>catchError</code>.' },
    { t: 'Status in the template does not update (zoneless)', symptom: 'PENDING never turns into INVALID on screen.', cause: 'The change came from a timer/HTTP, not a template event, so nothing marked the view for check.', fix: 'Expose it as a signal: <code>toSignal(control.statusChanges)</code>, or use <code>markForCheck</code>.' },
    { t: 'Error shows only after reload', symptom: 'Group error does not appear next to the field.', cause: 'The cross-field error is on the group, not the field.', fix: 'Read <code>form.hasError(\'range\')</code> or set errors on the child in the validator.' },
    { t: 'Reset gives null', symptom: '<code>reset()</code> sets inputs to null and types break.', cause: 'Controls were not created non-nullable.', fix: '<code>NonNullableFormBuilder</code> or <code>nonNullable: true</code>.' },
    { t: 'CVA never marked touched', symptom: 'Custom control errors never display.', cause: '<code>registerOnTouched</code> callback was never called.', fix: 'Call it on blur.' },
  ],

  checklist: [
    'All controls are typed and non-nullable; there is no <code>any</code> or <code>Untyped*</code> left.',
    'Requests use <code>getRawValue()</code> or an explicit mapping, not <code>form.value</code> by accident.',
    'Error messages come from one shared component and are linked with <code>aria-describedby</code>.',
    'Submit calls <code>markAllAsTouched()</code>, handles <code>PENDING</code> and prevents double submit.',
    'Async validators are debounced, cancellable, complete, and have a defined failure behaviour.',
    'Every <code>valueChanges</code>/<code>events</code> subscription is ended (<code>takeUntilDestroyed</code> or <code>toSignal</code>).',
    'FormArray rows are tracked by control and removed with <code>removeAt</code>.',
    'Server errors are mapped to controls and the server also validates.',
  ],
  quiz: [
    { q: 'How do you make <code>reset()</code> return controls to their initial value instead of null?', a: ['Use <code>patchValue</code>', 'Use <code>NonNullableFormBuilder</code> or <code>nonNullable: true</code>', 'Call <code>markAsPristine</code>', 'It always does'], c: 1, why: 'Non-nullable controls reset to their initial value and have non-null types.' },
    { q: 'Where should a "password and confirm match" rule live?', a: ['On the password control', 'On the FormGroup as a validator', 'In the template only', 'In an async validator'], c: 1, why: 'It needs to read two children, so the group is the right place.' },
    { q: 'When do async validators run?', a: ['Always, in parallel with sync ones', 'Only after all sync validators pass', 'Only on submit', 'Only if updateOn is blur'], c: 1, why: 'If sync validators fail the status is INVALID and async validators are skipped.' },
    { q: 'What does <code>updateOn: \'blur\'</code> change?', a: ['It disables validation', 'The control value updates (and validators run) on blur instead of each keystroke', 'It makes the control read-only', 'It moves validation to the server'], c: 1, why: 'The view-to-model write happens on blur.' },
    { q: 'What does <code>form.value</code> exclude?', a: ['Invalid controls', 'Disabled controls', 'Untouched controls', 'Nested groups'], c: 1, why: '<code>getRawValue()</code> includes them.' },
    { q: 'Why track FormArray rows with the control object (<code>track row</code>)?', a: ['It is faster than anything else', 'The control has a stable identity, so DOM and focus stay with the right row when rows are removed', 'Because index tracking is a compile error', 'To avoid using <code>push</code>'], c: 1, why: 'Index tracking reuses DOM nodes by position, which mismatches after a removal.' },
    { q: 'In a zoneless app, an async validator finishes but the status text does not change. Why?', a: ['Async validators are not supported', 'Nothing notified Angular; read the status through a signal (<code>toSignal(statusChanges)</code>)', 'Zoneless disables forms', 'You must call <code>detectChanges</code> in the validator'], c: 1, why: 'Timer or HTTP completion does not mark the view; a signal read in the template does.' },
    { q: 'How do you show a server validation message on a field?', a: ['<code>alert()</code>', '<code>control.setErrors({ server: message })</code>', 'Reload the page', 'Throw inside the template'], c: 1, why: 'setErrors puts the error on that control; it clears at the next validation.' },
  ],
});


BOOK.add({
  id: 'signal-forms', part: 11, order: 3, icon: '🚦', minutes: 45,
  title: 'Signal Forms',
  tagline: 'The signal-based forms API: a model signal, a field tree, a schema of rules, and the formField directive.',
  summary: 'Signal Forms (<code>@angular/forms/signals</code>) let you keep form data in an ordinary <b>model signal</b>. <code>form(model, schema)</code> builds a <b>field tree</b> that mirrors the model, validators are declared once in a <b>schema function</b>, and every piece of state (<code>value</code>, <code>valid</code>, <code>errors</code>, <code>touched</code>, <code>pending</code>) is a signal. The <code>[formField]</code> directive binds a field to an input. <b>Stability note:</b> this API is newer than Reactive Forms; its exact labels (experimental / developer preview / stable) and names have changed between releases, so verify against the API pages for your version.',
  analogy: 'Reactive forms are a wiring board you build next to your data. Signal Forms are <b>sticky notes on the data itself</b>: the data sits in one signal, and each field has computed notes ("is it valid?", "was it touched?") that update by themselves when the data changes. You never copy values into a second structure.',
  points: [
    '<b>Model first:</b> <code>model = signal({ name: \'\', email: \'\' })</code>. The form edits this signal, so <code>model()</code> is always the current data (no <code>getRawValue()</code>).',
    '<code>form(model, schema?)</code> returns a <b>FieldTree</b>. Child fields are properties (<code>f.email</code>); calling a field returns its <b>state</b> (<code>f.email()</code>); <code>f.email().value()</code> is a writable signal.',
    '<b>Schema function:</b> <code>(p) =&gt; { required(p.name); email(p.email); }</code>. <code>p</code> is a <b>path</b> object, not a value; rules are declarations, computed lazily.',
    'Built-in rules exported by the vendored 22.3 package: <code>required</code>, <code>email</code>, <code>min</code>, <code>max</code>, <code>minLength</code>, <code>maxLength</code>, <code>pattern</code>, <code>minDate</code>, <code>maxDate</code>, <code>validate</code>, <code>validateTree</code>, <code>validateAsync</code>, <code>validateHttp</code>, <code>validateStandardSchema</code>, <code>disabled</code>, <code>hidden</code>, <code>readonly</code>, <code>debounce</code>.',
    'Bind with <code>[formField]="f.name"</code> on a native input, a CVA component, or a custom control that has a <code>value</code> (or <code>checked</code>) <code>model()</code>.',
    '<code>submit(f, action)</code> touches all fields, runs your action only if the form is valid, and lets you return server errors that are attached to fields.',
    'Reuse rules with <code>schema()</code>, <code>apply</code>, <code>applyEach</code> (array items) and <code>applyWhen</code> (conditional). Interop with old forms through <code>@angular/forms/signals/compat</code>.',
  ],
  read: [
    { h: 'The mental model: model, field tree, schema', p: `
      <p>Three things, each a plain concept:</p>
      <ol>
        <li><b>Model</b>: your data in a <code>signal</code> (a <code>WritableSignal&lt;T&gt;</code>). You own it and may set it from anywhere.</li>
        <li><b>Field tree</b>: built by <code>form()</code> from the <b>shape of the current value</b>. An object key becomes a child field; each array element becomes an element field. A field is a function: call it to get the state object (<code>FieldState</code>).</li>
        <li><b>Schema</b>: a function run once at creation. It receives a <b>path tree</b> with the same shape and declares logic against paths. Rules are stored, not executed; they become <code>computed</code> signals per field when state is read.</li>
      </ol>
<pre><code>import { signal } from '@angular/core';
import { form, FormField, required, email, minLength, validate } from '@angular/forms/signals';

interface Signup { name: string; email: string; password: string; confirm: string }

export class SignupForm {
  model = signal&lt;Signup&gt;({ name: '', email: '', password: '', confirm: '' });
  f = form(this.model, (p) =&gt; {
    required(p.name, { message: 'Enter your name' });
    required(p.email); email(p.email, { message: 'Not an email' });
    minLength(p.password, 8);
    validate(p.confirm, ({ value, valueOf }) =&gt;
      value() === valueOf(p.password) ? undefined : { kind: 'mismatch', message: 'Passwords differ' });
  });
}</code></pre>
      <p>Template: <code>&lt;input [formField]="f.name"&gt;</code> and <code>@if (f.name().touched() &amp;&amp; f.name().invalid()) {...}</code>. Because <code>model</code> is a signal, <code>computed(() =&gt; this.model().name.trim())</code> just works.</p>` },
    { h: 'How it works inside', p: `
      <p>This section follows the real 22.3 implementation (internal names may change; the behaviour is what matters).</p>
      <ul>
        <li><b>Field nodes are created lazily from the value.</b> <code>form()</code> creates a root <code>FieldNode</code> around the model. Child nodes are materialised when you access them (<code>f.name</code>) and are keyed by property name. For arrays, nodes are tracked by <b>object identity</b> (a hidden tracking symbol), so reordering or removing an item keeps each row\'s state (touched, dirty) with the right item.</li>
        <li><b>Child values are <code>deepSignal</code>s of the parent value.</b> Reading <code>f.name().value()</code> reads <code>model().name</code> through a projection; writing it updates the model immutably. There is exactly one source of truth.</li>
        <li><b>Schema compiles to a logic tree.</b> Each call such as <code>required(p.name)</code> registers a <b>rule</b> on the path node. Rules are grouped by kind: sync errors, tree errors, async errors, <code>hidden</code>, <code>disabled</code>, <code>readonly</code>, metadata. When state is read, Angular builds <code>computed</code> values that run those rules with a context (<code>value</code>, <code>valueOf(path)</code>, <code>state</code>, <code>stateOf(path)</code>, <code>fieldTree</code>, <code>key</code>, <code>index</code>).</li>
        <li><b>State is derived.</b> <code>errors()</code> = parse errors + sync errors + settled async errors. <code>status</code> is <code>invalid</code> if errors exist, <code>pending</code> if any async rule is loading, else <code>valid</code>. A parent aggregates its children (<code>reduceChildren</code>), so <code>f().valid()</code> means "every field valid".</li>
        <li><b>Hidden, disabled and readonly fields skip validation</b> (<code>shouldSkipValidation</code>), like disabled controls in reactive forms.</li>
        <li><b>Async rules are resources.</b> <code>validateAsync</code> stores a managed resource per field; it only gets a request while sync rules pass. <code>loading</code> becomes the <code>pending</code> state automatically; old requests are replaced when the request changes.</li>
        <li><b>The DOM bridge is the <code>[formField]</code> directive.</b> Its host is one of: a CVA component (reuses <code>NG_VALUE_ACCESSOR</code>, so existing custom controls work), a <b>custom control</b> exposing a <code>value</code> or <code>checked</code> <code>model()</code>, or a native <code>input/select/textarea</code>. It sets up effects that push the field value and flags (<code>disabled</code>, <code>required</code>, <code>min</code>, <code>maxlength</code>, ...) into the element and write user input back with <code>value.set</code>. Native number/date inputs parse text; parse failures become <code>NativeInputParseError</code> errors.</li>
        <li><b>Writes are batched.</b> Writing into the model marks the field <b>dirty</b>; blur marks it <b>touched</b>. The <code>debounce(path, ms)</code> rule delays model writes from the UI.</li>
      </ul>
      <p class="note">There is no <code>valueChanges</code> and no <code>updateValueAndValidity</code>. Do work with <code>computed</code>, <code>effect</code> or <code>resource</code> that read the model or a field state.</p>` },
    { h: 'The field state API', p: `
      <p>Calling a field returns an object. The members present in the 22.3 sources:</p>
      <table><tr><th>Member</th><th>Meaning</th></tr>
      <tr><td><code>value</code></td><td>writable signal of the field value</td></tr>
      <tr><td><code>errors()</code>, <code>errorSummary()</code></td><td>errors for this field; the summary includes descendants</td></tr>
      <tr><td><code>valid()</code>, <code>invalid()</code>, <code>pending()</code></td><td>validation status (children included)</td></tr>
      <tr><td><code>touched()</code>, <code>dirty()</code></td><td>interaction flags; <code>markAsTouched()</code>, <code>markAsDirty()</code>, <code>markAsPristine()</code>, <code>markAsUntouched()</code></td></tr>
      <tr><td><code>disabled()</code>, <code>disabledReasons()</code>, <code>hidden()</code>, <code>readonly()</code></td><td>logic flags declared in the schema</td></tr>
      <tr><td><code>submitting()</code></td><td>true while a <code>submit()</code> action is running</td></tr>
      <tr><td><code>required()</code>, <code>min()</code>, <code>max()</code>, <code>minLength()</code>, <code>maxLength()</code>, <code>pattern()</code></td><td>the constraint values from the rules (useful for <code>aria-required</code>)</td></tr>
      <tr><td><code>reset(value?)</code></td><td>reset flags (and optionally the value)</td></tr>
      <tr><td><code>getError(kind)</code>, <code>metadata(key)</code></td><td>find an error by kind, read custom metadata</td></tr></table>
      <p>An error is an object with a <code>kind</code> and optional <code>message</code>; built-in kinds are <code>required</code>, <code>email</code>, <code>min</code>, <code>max</code>, <code>minLength</code>, <code>maxLength</code>, <code>pattern</code>, plus errors from the parsing of native inputs. Your own errors are plain objects such as <code>{ kind: 'taken', message: '...' }</code>; the helper functions (<code>requiredError()</code>, <code>minLengthError(n)</code>) create built-in kinds.</p>` },
    { h: 'Validation: sync, cross-field, tree and async', p: `
<pre><code>f = form(this.model, (p) =&gt; {
  required(p.email);                                           // built-in
  validate(p.age, ({ value }) =&gt; value() &lt; 18 ? { kind: 'minor', message: 'Must be 18+' } : undefined);

  // cross-field: read another field with valueOf(path)
  validate(p.end, ({ value, valueOf }) =&gt; value() &lt; valueOf(p.start) ? { kind: 'range', message: 'End before start' } : undefined);

  // tree validation: attach errors to child fields from a parent
  validateTree(p, ({ value, fieldTreeOf }) =&gt; value().a === value().b ? undefined
    : { kind: 'same', fieldTree: fieldTreeOf(p.b), message: 'Must match a' });

  // async: needs a resource
  validateAsync(p.username, {
    params: ({ value }) =&gt; value() || undefined,              // undefined means idle
    factory: (params) =&gt; resource({ params, loader: ({ params }) =&gt; api.isTaken(params) }),
    onSuccess: (taken) =&gt; taken ? { kind: 'taken', message: 'Name taken' } : undefined,
    onError: () =&gt; ({ kind: 'unavailable', message: 'Could not check' }),
    debounce: 300,
  });
});</code></pre>
      <p><code>validateHttp(path, { request, options, onSuccess, onError })</code> is the same idea with <code>httpResource</code> built in. <code>validateStandardSchema(path, schema)</code> accepts any library that implements the Standard Schema interface (<code>~standard</code>), for example Zod or Valibot, so you can reuse one schema on client and server (verify your library version supports Standard Schema).</p>
      <p>Options on built-ins: <code>message</code> (string or function) or <code>error</code> (a custom error object/function), and <code>when</code> to make the rule conditional.</p>` },
    { h: 'Logic: hidden, disabled, readonly, conditional and reusable schemas', p: `
<pre><code>f = form(this.model, (p) =&gt; {
  hidden(p.company, ({ valueOf }) =&gt; valueOf(p.type) !== 'business');
  disabled(p.discount, ({ valueOf }) =&gt; valueOf(p.total) &lt; 100 ? 'Spend 100 to unlock' : false);
  readonly(p.id);
  applyWhen(p.company, ({ valueOf }) =&gt; valueOf(p.type) === 'business', (c) =&gt; required(c));
  applyEach(p.lines, lineSchema);                               // each array item
});

const lineSchema = schema&lt;Line&gt;((l) =&gt; { required(l.name); min(l.qty, 1); });</code></pre>
      <ul>
        <li><b><code>hidden</code> does not remove the DOM</b>: you must render with <code>@if (!f.company().hidden())</code>. In dev mode Angular warns if a hidden field is still bound.</li>
        <li><code>disabled(path, reasonOrFn)</code> can return a string reason, exposed in <code>disabledReasons()</code> for tooltips.</li>
        <li>A <code>schema()</code> is a reusable fragment; <code>apply(path, schema)</code> merges it.</li>
      </ul>` },
    { h: 'Arrays and dynamic rows', p: `
      <p>Put the array in the model and render the field tree. Add or remove by updating the model (immutably):</p>
<pre><code>model = signal({ lines: [{ name: '', qty: 1 }] });
f = form(this.model, (p) =&gt; applyEach(p.lines, (l) =&gt; { required(l.name); min(l.qty, 1); }));

add()      { this.model.update(m =&gt; ({ ...m, lines: [...m.lines, { name: '', qty: 1 }] })); }
remove(i)  { this.model.update(m =&gt; ({ ...m, lines: m.lines.filter((_, k) =&gt; k !== i) })); }
total = computed(() =&gt; this.model().lines.reduce((s, l) =&gt; s + l.qty, 0));</code></pre>
<pre><code>@for (line of f.lines; track line; let i = $index) {
  &lt;input [formField]="line.name"&gt; &lt;input type="number" [formField]="line.qty"&gt;
  &lt;button type="button" (click)="remove(i)"&gt;x&lt;/button&gt;
}</code></pre>
      <p>Compared with <code>FormArray</code>: no builder, no <code>push</code>; the array is just data, so server-loaded data fits directly (<code>model.set(response)</code> rebuilds the tree).</p>` },
    { h: 'Submit and server errors', p: `
<pre><code>async onSubmit(event: Event) {
  event.preventDefault();
  await submit(this.f, async (field) =&gt; {
    try { await firstValueFrom(this.api.save(field().value())); return; }
    catch (e: any) {
      return e.status === 422 ? { fieldTree: field.email, kind: 'server', message: e.error.message } : undefined;
    }
  });
}</code></pre>
      <p><code>submit()</code> marks the form touched, then runs the action only if the form is <b>not invalid</b> (a pending async rule does not block by default; the <code>ignoreValidators</code> option can be <code>'none'</code> to require fully valid, or <code>'all'</code> to always run). Returned errors (one or an array) are attached to the field named by <code>fieldTree</code>, or to the submitted field by default. A second submit while the first runs is ignored (<code>submitting()</code> is true). You can also pass <code>submission: { action }</code> to <code>form()</code> and use the <code>&lt;form [formRoot]="f"&gt;</code> directive, which prevents the native submit, sets <code>novalidate</code> and calls <code>submit()</code> for you.</p>` },
    { h: 'Custom controls, CSS classes and interop', p: `
      <ul>
        <li><b>Custom control:</b> a component with a <code>value = model&lt;T&gt;()</code> (or <code>checked = model(false)</code> for toggles) can be used as <code>&lt;app-stars [formField]="f.rating" /&gt;</code>. Optional signal inputs named like the state members (for example <code>disabled</code>, <code>errors</code>, <code>touched</code>) let the control show them. Existing <code>ControlValueAccessor</code> components also work.</li>
        <li><b>Status CSS classes:</b> Signal Forms do not add <code>ng-valid</code>/<code>ng-touched</code> by default. <code>provideSignalFormsConfig({ classes: NG_STATUS_CLASSES })</code> (the constant is exported from <code>@angular/forms/signals/compat</code>) adds them, or you can provide your own map of class name to a function of the field state.</li>
        <li><b>Interop:</b> <code>compatForm()</code> lets a signal form contain old <code>FormControl</code>s, <code>SignalFormControl</code> exposes a signal-form field as an <code>AbstractControl</code>, and <code>extractValue()</code> reads a plain value from a mixed tree. These are the newest part of the package; check the docs for restrictions.</li>
        <li><b>Experimental extras:</b> <code>provideExperimentalWebMcpForms()</code> in the package is explicitly named experimental. Treat the package as moving: pin your Angular version, read the changelog on upgrade.</li>
      </ul>` },
    { h: 'Stability and when to adopt', p: `
      <p>What is certain from the 22.3 sources vendored here: the package exists and is rich (above). What I cannot confirm from source alone: its official stability label for your version. The official guide and API pages (and the Angular roadmap) are the source of truth. Earlier preview releases used different names (for example a <code>Field</code> directive with the <code>[field]</code> selector); in 22.3 it is <code>FormField</code> with <code>[formField]</code>, which is a good reason to keep usage behind a thin wrapper.</p>
      <table><tr><th>Adopt now when</th><th>Wait or keep Reactive Forms when</th></tr>
      <tr><td>New app on current Angular, signal-first code, you accept reading release notes</td><td>A large app with many existing forms and shared Reactive-Forms-only libraries</td></tr>
      <tr><td>The form is a self-contained feature you can rewrite</td><td>Your UI kit requires <code>FormControl</code> everywhere and compat limits you hit</td></tr>
      <tr><td>You want the model to be a signal shared with <code>computed</code>/<code>resource</code></td><td>You need long-term API stability guarantees today</td></tr></table>` },
  ],
  terms: [
    ['Model signal', 'The <code>WritableSignal</code> that holds the form data. Signal Forms read and write it directly.'],
    ['form()', 'Function that builds a field tree from a model signal and an optional schema.'],
    ['FieldTree', 'The tree of fields returned by <code>form()</code>. Children are properties; calling a node returns its state.'],
    ['Field state', 'The object returned by calling a field: <code>value</code>, <code>errors</code>, <code>valid</code>, <code>touched</code>, <code>dirty</code>, <code>pending</code>, <code>hidden</code>, <code>disabled</code>, ...'],
    ['Schema function', 'A function that receives a path tree and declares validators and logic; the rules become computed signals per field.'],
    ['Path', 'The argument of a schema (<code>p</code>): a stand-in for a field used to attach rules (<code>required(p.name)</code>), not a value.'],
    ['formField directive', '<code>[formField]="f.name"</code>; binds a field to a native input, a CVA component or a custom control. Class <code>FormField</code> in 22.x.'],
    ['formRoot directive', '<code>form[formRoot]="f"</code>: sets <code>novalidate</code>, prevents the native submit and calls <code>submit()</code> when a submission action was configured.'],
    ['validate()', 'Declares a custom sync validator returning an error object or undefined.'],
    ['validateAsync()', 'Declares an async rule backed by a resource; its loading state is the field\'s <code>pending</code>.'],
    ['validateTree()', 'Declares a rule on a parent that can attach errors to descendant fields.'],
    ['applyEach()', 'Applies a schema to every element of an array field.'],
    ['applyWhen()', 'Applies a schema only while a condition (reading other fields) is true.'],
    ['submit()', 'Marks touched, runs your action if the form is valid enough, and maps returned errors onto fields.'],
    ['Standard Schema', 'A common interface (<code>~standard</code>) implemented by schema libraries; <code>validateStandardSchema</code> consumes it.'],
    ['Compat (signals/compat)', 'Helpers (<code>compatForm</code>, <code>SignalFormControl</code>) to mix signal forms with <code>FormControl</code>s during a migration.'],
  ],
  links: [
    ['Signal forms overview', 'https://angular.dev/guide/forms/signals/overview'],
    ['Signal forms: models', 'https://angular.dev/guide/forms/signals/models'],
    ['Signal forms: validation', 'https://angular.dev/guide/forms/signals/validation'],
    ['Angular roadmap (stability status)', 'https://angular.dev/roadmap'],
    ['Standard Schema', 'https://standardschema.dev/'],
  ],
  related: ['forms-approaches', 'reactive-forms', 'signals', 'resource'],

  arch: [
    {
      id: 'signalflow', title: 'Signal Forms data flow', vb: [360, 540],
      labels: { sent: 'edits', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'check failed', failed: 'dropped' },
      desc: 'A keystroke is written by <code>[formField]</code> into the <b>model signal</b>. Rules are computed from the model, state signals update, and the template re-renders. A <code>validateAsync</code> rule runs a resource in parallel. Tap a box.',
      normal: 'Normal editing: the model updates, rules and state recompute, the view renders; the async check keeps up.',
      zones: [{ label: 'DOM', x: 8, y: 8, w: 344, h: 150, tone: 'net' }, { label: 'Signal graph', x: 8, y: 166, w: 344, h: 270, tone: 'sec' }, { label: 'Server', x: 8, y: 444, w: 344, h: 86, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'User types', sub: 'input event', icon: '⌨️', x: 180, y: 46, kind: 'source', rate: 1.2,
          info: { what: 'A keystroke in an input that has <code>[formField]</code>.' } },
        { id: 'dir', label: 'formField', sub: 'directive', icon: '🔌', x: 180, y: 122, conc: 8, cap: 30,
          info: { what: 'The bridge. For a native input it listens to <code>input</code>/<code>blur</code>, parses the text and calls <code>value.set(...)</code> on the field; for a CVA or custom control it forwards through that interface.', how: ['Marks the field dirty on write and touched on blur', 'Pushes <code>disabled</code>, <code>required</code>, <code>min</code>, ... to the element'] } },
        { id: 'model', label: 'Model signal', sub: 'single source', icon: '📦', x: 90, y: 206, fanout: true, conc: 8, cap: 30,
          info: { what: 'The one source of truth. Setting a child value produces a new model object (immutably).', how: ['Child values are projections of the model', 'Anything reading it recomputes'], breaks: ['Mutating the object in place will not notify consumers'] } },
        { id: 'rules', label: 'Schema rules', sub: 'computed', icon: '✔️', x: 90, y: 286, conc: 6, cap: 20,
          info: { what: 'Rules from your schema, evaluated lazily as computed signals. Only fields whose inputs changed are recomputed.' , see: 'signals' } },
        { id: 'state', label: 'Field state', sub: 'valid, errors', icon: '🧮', x: 90, y: 366, conc: 6, cap: 20,
          info: { what: '<code>errors()</code>, <code>valid()</code>, <code>pending()</code>... aggregated up to the root field.' } },
        { id: 'async', label: 'validateAsync', sub: 'resource', icon: '⏳', x: 270, y: 286, queue: true, qmax: 20, conc: 2, cap: 2, maxDelivery: 2, lock: 1,
          info: { what: 'A resource that gets its request only when sync rules pass. While loading, the field is <code>pending</code>. A new request replaces the old one.', how: ['<code>debounce: 300</code> option'], see: 'resource' } },
        { id: 'api', label: 'Name API', sub: 'GET /names', icon: '🌐', x: 270, y: 490, kind: 'ext', sync: true, conc: 3, cap: 3,
          info: { what: 'Availability check.', breaks: ['Down: <code>onError</code> decides the field error'] } },
        { id: 'ui', label: 'Template', sub: 'reads signals', icon: '🖼️', x: 270, y: 366, kind: 'store', conc: 20, cap: 60,
          info: { what: 'The template reads <code>f.email().errors()</code> etc. Signal reads schedule a render; no subscriptions and no manual change detection.' } },
        { id: 'err', label: 'Check failed', sub: 'onError error', icon: '⚠️', x: 90, y: 490, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'The error your <code>onError</code> returns, for example <code>{ kind: \'unavailable\' }</code>.' } },
      ],
      links: [
        { from: 'user', to: 'dir', label: 'input' },
        { from: 'dir', to: 'model', label: 'value.set' },
        { from: 'model', to: 'rules' },
        { from: 'model', to: 'async', label: 'if sync ok', bend: 20 },
        { from: 'rules', to: 'state' },
        { from: 'state', to: 'ui', label: 'render' },
        { from: 'async', to: 'api', sync: true, label: 'HTTP' },
        { from: 'async', to: 'err', fail: true, label: 'failed', via: [[270, 330], [180, 330], [180, 450], [90, 450]] },
      ],
      scenarios: [
        { id: 'burst', label: 'Fast typing ×4', load: 4, desc: '<b>Fast typing.</b> Rules are cheap computeds; the async stage queues. Use <code>debounce</code> in <code>validateAsync</code>.' },
        { id: 'slow', label: 'API slow', slow: { api: 0.15 }, desc: '<b>Slow API.</b> The field stays <code>pending()</code>; show a spinner and let <code>submit()</code> policy decide.' },
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>API down.</b> The resource errors and <code>onError</code> returns an error (red counter).' },
      ],
    },
  ],

  flows: [
    {
      title: 'One keystroke in a Signal Form', diagram: 'signalflow',
      steps: [
        { t: 'DOM event', links: ['user>dir'], d: '<p>The browser fires <code>input</code>. The <code>FormField</code> directive on the element handles it (for native inputs) and parses the text to the field\'s type (a number input gives a number or a parse error).</p>' },
        { t: 'Write into the model', links: ['dir>model'], d: '<p>The directive calls <code>state.value.set(v)</code>. The child value writes through to the parent, producing a new model object. The field is marked dirty.</p>', tip: 'You can also set the model from code: model.set(serverData). The inputs update with no extra API.' },
        { t: 'Rules recompute', links: ['model>rules'], d: '<p>The computed validators that read this value invalidate and re-run lazily (the next time something reads them). Other fields\' rules are untouched.</p>' },
        { t: 'State aggregates', links: ['rules>state'], d: '<p><code>errors()</code> changes, <code>valid()</code> and <code>invalid()</code> follow, and ancestors (the root) re-aggregate.</p>' },
        { t: 'Async rule starts', links: ['model>async', 'async>api'], d: '<p>If sync rules pass, the resource gets a new request (after the optional debounce). The field\'s status is <code>pending</code> while it loads.</p>' },
        { t: 'Template renders', links: ['state>ui'], d: '<p>The signal reads in the template schedule a render. Only the bindings that read changed signals update.</p>' },
        { t: 'Async result or failure', links: ['api>async', 'async>err'], d: '<p><code>onSuccess</code> or <code>onError</code> maps the result to errors; pending ends.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Signal Forms against the older approaches, feature by feature (Signal Forms status: verify the label for your version).',
    cols: ['', 'Reactive Forms', 'Signal Forms', 'No library'],
    rows: [
      ['Data lives in', 'FormGroup tree', 'Your model signal', 'Your signals'],
      ['Validators', '<code>Validators</code>, functions on controls', 'Schema: <code>required(p.x)</code>, <code>validate</code>', 'By hand'],
      ['Reactivity', 'RxJS streams', 'Signals / computed', 'Signals'],
      ['Async validation', 'AsyncValidatorFn (Observable)', '<code>validateAsync</code> (resource)', 'By hand'],
      ['Dynamic rows', 'FormArray', 'Array in the model, <code>applyEach</code>', 'By hand'],
      ['Conditional fields', 'enable/disable, add/remove controls', '<code>hidden</code>, <code>disabled</code>, <code>applyWhen</code>', 'By hand'],
      ['Third-party controls', 'Everywhere', 'CVA controls work; library support varies', 'Anywhere'],
      ['Status CSS classes', 'Automatic <code>ng-*</code>', 'Opt in via <code>provideSignalFormsConfig</code>', 'None'],
      ['Stability', 'Stable, mature', 'Newer, check label', 'n/a'],
    ],
    best: [
      { name: 'Signal Forms', when: 'New features on current Angular where the rest of the code is signals and you will follow the API as it matures.' },
      { name: 'Reactive Forms', when: 'You need the most proven option, many existing forms, or libraries that expect <code>FormControl</code>.' },
      { name: 'Signal Forms through compat', when: 'Incremental migration: new fields in signals while old controls keep working.' },
    ],
  },
  decide: {
    title: 'Should this form use Signal Forms?', start: 'q1',
    nodes: {
      q1: { q: 'Is the code base signal-first on a recent Angular?', a: [['Yes', 'q2'], ['No, mostly RxJS/NgModules', 'rReactive']] },
      q2: { q: 'Do your UI libraries support CVA controls (they all do) and you do not need <code>FormControl</code> specifically?', a: [['Yes', 'q3'], ['No, a library needs FormControl', 'rCompat']] },
      q3: { q: 'Can the team accept a newer API and read release notes?', a: [['Yes', 'rSignal'], ['No', 'rReactive']] },
      rReactive: { r: 'Typed Reactive Forms', why: 'Proven and stable. Revisit Signal Forms when it matures for your risk level.' },
      rCompat: { r: 'Signal Forms with compat helpers, or Reactive Forms', why: 'Use <code>compatForm</code>/<code>SignalFormControl</code> only where needed; check their limits.' },
      rSignal: { r: 'Signal Forms', why: 'The model is a signal, rules are declarative, no RxJS plumbing.' },
    },
  },

  cost: {
    measure: { suffix: ' recomputations', per: ' of rules per form fill', unit: 'runs' },
    tipsTitle: 'Why signal graphs stay cheap',
    note: 'A simplified count of rule evaluations. In Signal Forms a keystroke invalidates only the rules that read the changed value; a whole-form validator recomputes only if it reads the changed field.',
    intro: 'Compare how many validator evaluations a keystroke causes when every rule re-runs (a flat watch-everything model) against dependency-tracked computeds.',
    inputs: [
      { id: 'fields', label: 'Fields in the form', min: 2, max: 200, val: 40, unit: 'fields' },
      { id: 'keys', label: 'Keystrokes to fill the form', min: 20, max: 2000, val: 300, log: true, unit: 'keys' },
      { id: 'cross', label: 'Cross-field rules that read other fields', min: 0, max: 20, val: 3, unit: 'rules' },
    ],
    plans: [
      { name: 'Re-run everything', note: 'all rules per keystroke', items: [{ label: 'Rule runs', unit: 'run', price: 1, qty: v => v.keys * (v.fields + v.cross) }] },
      { name: 'Dependency tracked (signals)', note: 'own rules + the cross rules that read this field (about a third)', items: [{ label: 'Rule runs', unit: 'run', price: 1, qty: v => v.keys * (1 + v.cross / 3) }] },
    ],
    tips: ['Keep rules pure and cheap; they run in reactive contexts.', 'Avoid reading <code>model()</code> whole in a rule when you only need one field: use <code>value()</code> or <code>valueOf(path)</code>.', 'Use <code>debounce</code> for text inputs bound to expensive logic.', 'Profile with Angular DevTools.'],
  },

  playground: [
    {
      title: 'Signup form: rules, cross-field and submit',
      desc: 'A model signal, a schema with built-in rules and a custom cross-field <code>validate</code>, errors shown after touch, and <code>submit()</code>.',
      try: ['Leave a field and see its message.', 'Make confirm differ from password.', 'Click Create while invalid: all fields get touched and no action runs.', 'Add <code>pattern(p.name, /^[A-Za-z ]+$/)</code>.'],
      code: `import { Component, signal } from '@angular/core';
import { form, FormField, required, email, minLength, validate, submit } from '@angular/forms/signals';

interface Signup { name: string; email: string; password: string; confirm: string }

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`
    <form (submit)="save($event)">
      @for (k of keys; track k) {
        <div>
          <input [formField]="f[k]" [placeholder]="k" [type]="k === 'email' ? 'email' : k === 'name' ? 'text' : 'password'">
          @if (f[k]().touched()) { @for (e of f[k]().errors(); track e.kind) { <small style="color:crimson">{{ e.message }}</small> } }
        </div>
      }
      <button>Create</button> valid: {{ f().valid() }}
    </form>
    @if (msg()) { <p>{{ msg() }}</p> }
  \`,
})
export class App {
  keys = ['name', 'email', 'password', 'confirm'] as const;
  model = signal<Signup>({ name: '', email: '', password: '', confirm: '' });
  msg = signal('');
  f = form(this.model, (p) => {
    required(p.name, { message: 'Enter your name' });
    required(p.email, { message: 'Enter your email' });
    email(p.email, { message: 'Not a valid email' });
    minLength(p.password, 8, { message: 'At least 8 characters' });
    validate(p.confirm, ({ value, valueOf }) =>
      value() === valueOf(p.password) ? undefined : { kind: 'mismatch', message: 'Passwords differ' });
  });
  async save(e: Event) {
    e.preventDefault();
    const ok = await submit(this.f, async (field) => { this.msg.set('Created ' + field().value().name); });
    if (!ok) this.msg.set('Please fix the errors');
  }
}` },
    {
      title: 'Dynamic rows, applyEach and a hidden field',
      desc: 'Rows are part of the model; <code>applyEach</code> gives every row the same rules; <code>hidden</code> removes the company field unless the type is business.',
      try: ['Switch type to business and see the company field appear.', 'Add rows and delete the first one: text stays with its row.', 'Set qty to 0 to see the row error.'],
      code: `import { Component, signal, computed } from '@angular/core';
import { form, FormField, required, min, hidden, applyEach } from '@angular/forms/signals';

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`
    <select [formField]="f.type"><option value="person">Person</option><option value="business">Business</option></select>
    @if (!f.company().hidden()) { <input [formField]="f.company" placeholder="company"> }
    @for (line of f.lines; track line; let i = $index) {
      <div>
        <input [formField]="line.name" placeholder="item" style="width:90px">
        <input type="number" [formField]="line.qty" style="width:50px">
        <button type="button" (click)="remove(i)">x</button>
        @if (line.qty().invalid()) { <small style="color:crimson">qty >= 1</small> }
      </div>
    }
    <button type="button" (click)="add()">Add row</button>
    <p>Items: {{ count() }} | valid: {{ f().valid() }}</p>
  \`,
})
export class App {
  model = signal({ type: 'person', company: '', lines: [{ name: 'Pen', qty: 2 }] });
  f = form(this.model, (p) => {
    hidden(p.company, ({ valueOf }) => valueOf(p.type) !== 'business');
    applyEach(p.lines, (l) => { required(l.name); min(l.qty, 1); });
  });
  count = computed(() => this.model().lines.reduce((s, l) => s + l.qty, 0));
  add() { this.model.update(m => ({ ...m, lines: [...m.lines, { name: '', qty: 1 }] })); }
  remove(i: number) { this.model.update(m => ({ ...m, lines: m.lines.filter((_, k) => k !== i) })); }
}` },
    {
      title: 'Async validation with a resource',
      desc: '<code>validateAsync</code> runs a <code>resource</code> after sync rules pass. The field is <code>pending()</code> while loading. Try <code>admin</code> or <code>root</code>.',
      try: ['Type "ab": required/length error, no request is made.', 'Type "admin": pending, then taken.', 'Change the delay in the loader.'],
      code: `import { Component, signal, resource } from '@angular/core';
import { form, FormField, required, minLength, validateAsync } from '@angular/forms/signals';

const isTaken = (name: string) =>
  new Promise<boolean>((res) => setTimeout(() => { console.log('check', name); res(['admin', 'root'].includes(name)); }, 600));

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: \`
    <input [formField]="f.username" placeholder="username">
    @if (f.username().pending()) { <small>checking...</small> }
    @for (e of f.username().errors(); track e.kind) { <small style="color:crimson">{{ e.message }}</small> }
    <p>valid: {{ f().valid() }} | pending: {{ f().pending() }}</p>
  \`,
})
export class App {
  model = signal({ username: '' });
  f = form(this.model, (p) => {
    required(p.username, { message: 'Required' });
    minLength(p.username, 3, { message: 'At least 3 characters' });
    validateAsync(p.username, {
      params: ({ value }) => value(),
      factory: (params) => resource({ params, loader: ({ params }) => isTaken(params as string) }),
      onSuccess: (taken) => (taken ? { kind: 'taken', message: 'That name is taken' } : undefined),
      onError: () => ({ kind: 'unavailable', message: 'Could not check, try again' }),
    });
  });
}` },
    {
      title: 'A custom control with a value model',
      desc: 'A star rating component that exposes <code>value = model(0)</code>. <code>[formField]</code> binds it with no ControlValueAccessor code.',
      try: ['Click a star and see the model change below.', 'Set the model from the button: the stars follow.', 'Add <code>min(p.rating, 3)</code> to the schema.'],
      code: `import { Component, signal, model } from '@angular/core';
import { form, FormField, min } from '@angular/forms/signals';

@Component({
  selector: 'app-stars',
  template: \`@for (n of [1,2,3,4,5]; track n) { <button type="button" (click)="value.set(n)">{{ n <= value() ? '★' : '☆' }}</button> }\`,
})
export class Stars {
  value = model(0);
}

@Component({
  selector: 'app-root',
  imports: [FormField, Stars],
  template: \`
    <app-stars [formField]="f.rating" />
    <p>rating {{ model().rating }} | valid {{ f().valid() }}</p>
    @for (e of f.rating().errors(); track e.kind) { <small style="color:crimson">Need at least 3 stars</small> }
    <button (click)="model.set({ rating: 5 })">Set 5 from code</button>
  \`,
})
export class App {
  model = signal({ rating: 0 });
  f = form(this.model, (p) => { min(p.rating, 3); });
}` },
  ],

  build: {
    intro: 'Build a "contact request" form with Signal Forms: model, schema, reusable field component, async check and submit with server errors.',
    arch: 'A <code>ContactForm</code> component, a <code>TextField</code> wrapper component for label plus error text, and an API service.',
    verify: [
      'Invalid fields show messages only after they are touched.',
      'Create while invalid touches all fields and does not call the API.',
      'The model signal is updated if you call <code>model.set(...)</code> from code (for example editing an existing record).',
      'A 422 appears under the right field.',
    ],
    steps: [
      { t: 'Create the project and component', shell: 'ng new contact-signals --style=css\ncd contact-signals\nng generate component contact-form\nng generate component text-field' },
      { t: 'Wrapper component for label and errors', d: 'Takes the field tree as an input and the native input inside it. Check the exported type names (<code>FieldTree</code>) in your version.', code: `// text-field.ts
import { Component, input } from '@angular/core';
import { FormField, FieldTree } from '@angular/forms/signals';

@Component({
  selector: 'app-text-field',
  imports: [FormField],
  template: \`
    <label>{{ label() }}
      <input [formField]="field()" [attr.aria-invalid]="field()().invalid() && field()().touched()">
    </label>
    @if (field()().touched()) {
      @for (e of field()().errors(); track e.kind) { <p class="err" role="alert">{{ e.message }}</p> }
    }\`,
})
export class TextField {
  label = input.required<string>();
  field = input.required<FieldTree<string>>();
}` },
      { t: 'The form', code: `// contact-form.ts
import { Component, inject, signal } from '@angular/core';
import { form, required, email, minLength, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { TextField } from '../text-field/text-field';
import { ContactApi } from './contact-api';

@Component({
  selector: 'app-contact-form',
  imports: [TextField],
  template: \`
    <form (submit)="send($event)">
      <app-text-field label="Name" [field]="f.name" />
      <app-text-field label="Email" [field]="f.email" />
      <app-text-field label="Message" [field]="f.message" />
      <button [disabled]="f().submitting()">{{ f().submitting() ? 'Sending...' : 'Send' }}</button>
    </form>\`,
})
export class ContactForm {
  private api = inject(ContactApi);
  model = signal({ name: '', email: '', message: '' });
  f = form(this.model, (p) => {
    required(p.name, { message: 'Enter your name' });
    required(p.email, { message: 'Enter your email' });
    email(p.email, { message: 'Not an email' });
    minLength(p.message, 10, { message: 'At least 10 characters' });
  });

  async send(e: Event) {
    e.preventDefault();
    await submit(this.f, async (field) => {
      try { await firstValueFrom(this.api.send(field().value())); this.f().reset({ name: '', email: '', message: '' }); }
      catch (err: any) { return err.status === 422 ? { fieldTree: field.email, kind: 'server', message: err.error.message } : undefined; }
      return undefined;
    });
  }
}` },
      { t: 'Opt in to status classes (optional)', d: 'Signal Forms do not add <code>ng-invalid</code> by default.', code: `// app.config.ts
import { provideSignalFormsConfig } from '@angular/forms/signals';
import { NG_STATUS_CLASSES } from '@angular/forms/signals/compat';

export const appConfig = {
  providers: [provideSignalFormsConfig({ classes: NG_STATUS_CLASSES })],
};` },
      { t: 'Unit test the model and rules', d: 'No DOM needed; run it in an injection context.', test: `import { TestBed } from '@angular/core/testing';
import { Injector, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';

it('requires a name', () => {
  const injector = TestBed.inject(Injector);
  const model = signal({ name: '' });
  const f = form(model, (p) => { required(p.name); }, { injector });
  expect(f().valid()).toBe(false);
  model.set({ name: 'Asha' });
  expect(f().valid()).toBe(true);
});` },
    ],
  },

  pitfalls: [
    { t: 'Hidden field still rendered', symptom: 'Console warning that a hidden field is rendered.', cause: '<code>hidden()</code> only marks the state; it does not remove the element.', fix: 'Wrap with <code>@if (!f.x().hidden())</code>.' },
    { t: 'Mutating the model in place', symptom: 'The UI does not update after <code>model().items.push(...)</code>.', cause: 'Signals compare references; an in-place change is invisible.', fix: 'Use <code>model.update(m =&gt; ({ ...m, items: [...m.items, x] }))</code>.' },
    { t: 'Using a path as a value', symptom: 'Runtime error or wrong rule target.', cause: 'In the schema, <code>p.name</code> is a path, not a string.', fix: 'Read values through the context: <code>({ value, valueOf })</code>.' },
    { t: 'Cannot read form state in a schema', symptom: 'Error about paths not being part of the field tree.', cause: 'Calling <code>valueOf</code> with a path from a different schema or capturing it wrongly.', fix: 'Use paths from the same <code>form()</code>/<code>schema()</code> scope.' },
    { t: 'No ng-invalid classes', symptom: 'Your global CSS for <code>.ng-invalid</code> stopped working after migrating.', cause: 'Signal Forms do not set status classes by default.', fix: '<code>provideSignalFormsConfig({ classes: NG_STATUS_CLASSES })</code> or bind your own classes from field state.' },
    { t: 'Async rule never starts', symptom: '<code>validateAsync</code> never loads.', cause: 'The request is only created when sync rules pass, and <code>params</code> returned <code>undefined</code>.', fix: 'Make <code>params</code> return a defined value and ensure sync rules are satisfied first.' },
    { t: 'Number input is a string', symptom: 'Type mismatch: <code>qty</code> becomes a string or NaN.', cause: 'Binding a number field to a text input.', fix: 'Use <code>type="number"</code> (the directive parses it) and keep the model type numeric.' },
    { t: 'API drift between versions', symptom: 'Code from a blog post does not compile (names differ).', cause: 'The package is newer and has been renamed between releases.', fix: 'Check the API reference of your installed version; wrap Signal Forms usage in small components.' },
  ],

  checklist: [
    'The model is typed (an interface) and updated immutably.',
    'Rules live in a schema function (or reusable <code>schema()</code> fragments), not in the template.',
    'Errors are shown after <code>touched()</code>; submit goes through <code>submit()</code>.',
    'Async rules use <code>debounce</code> and define <code>onError</code>.',
    'Hidden fields are removed with <code>@if</code>; disabled reasons are shown.',
    'Status classes are configured if your CSS depends on <code>ng-*</code> classes.',
    'Usage is wrapped in your own field components so API changes touch one place.',
    'The stability label for your version was checked, and the Angular version is pinned.',
  ],
  quiz: [
    { q: 'Where does the data of a Signal Form live?', a: ['In a hidden FormGroup', 'In a model signal that you own', 'In the router', 'In a service with a Subject'], c: 1, why: 'form(model) derives the field tree from your signal; there is no second copy.' },
    { q: 'In a schema function what is <code>p.name</code>?', a: ['The current string value', 'A path used to attach rules to that field', 'A FormControl', 'An observable'], c: 1, why: 'Paths are stand-ins; read values from the context (<code>value()</code>, <code>valueOf(path)</code>).' },
    { q: 'How do you read the current value of the email field?', a: ['<code>f.email.value</code>', '<code>f.email().value()</code>', '<code>f.value.email</code>', '<code>f.get(\'email\')</code>'], c: 1, why: 'Calling a field returns its state; <code>value</code> is a signal.' },
    { q: 'What does <code>hidden()</code> do to the DOM?', a: ['Removes the element automatically', 'Nothing: it only sets state; you render with <code>@if</code>', 'Sets display none', 'Disables the field'], c: 1, why: 'Hidden fields skip validation but you must not render them.' },
    { q: 'When does the request of <code>validateAsync</code> run?', a: ['On every keystroke regardless of other rules', 'Only while sync rules pass and <code>params</code> is defined', 'Only on submit', 'Never automatically'], c: 1, why: 'The managed resource only gets a request when sync validation is satisfied.' },
    { q: 'How should you add a row to an array in the model?', a: ['<code>model().lines.push(x)</code>', '<code>model.update(m =&gt; ({ ...m, lines: [...m.lines, x] }))</code>', '<code>f.lines().push(x)</code>', 'Reload the form'], c: 1, why: 'Update immutably so the signal notifies.' },
    { q: 'Which statement about stability is the right attitude?', a: ['It is stable forever, ignore release notes', 'Check the official label and API names for your Angular version, and wrap usage thinly', 'Never use it', 'It cannot be used with SSR'], c: 1, why: 'The API is newer and names/labels changed between releases.' },
  ],
});

