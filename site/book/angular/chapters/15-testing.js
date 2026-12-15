BOOK.add({
  id: 'unit-testing', part: 15, order: 1, icon: '🧪', minutes: 45,
  title: 'Unit & component testing',
  tagline: 'Vitest, Jest and legacy Karma; TestBed and ComponentFixture inside; signals, inputs, harnesses, HttpTestingController, router and async tests.',
  summary: 'Fast, reliable tests are what lets you change a large Angular app without fear. This chapter shows <b>what to test at which level</b> (the pyramid), <b>which runner to use</b> (Vitest by default in new projects, Jest as an alternative, Karma/Jasmine as legacy), how <b>TestBed</b> builds a tiny Angular app around your class, and how to test signals, inputs, outputs, HTTP, the router and async code, with and without zone.js.',
  analogy: 'A car factory. A <b>unit test</b> checks one part on the bench (a pure function, a service). A <b>component test</b> puts the part in a small test rig that looks like a mini car (TestBed: the real template, real DI, fake outside world). An <b>end-to-end test</b> drives the finished car on a road. Most checks should be on the bench and in the rig; only a few expensive road tests.',
  points: [
    '<b>Pyramid:</b> many unit tests (logic in services, pure functions), a good number of component tests (template + DI, DOM assertions), few e2e tests (critical journeys).',
    '<b>Vitest</b> is the default unit-test runner for new CLI projects in recent versions (via the <code>@angular/build</code> unit-test builder). <b>Jest</b> works with community tooling. <b>Karma + Jasmine</b> is the legacy default you will meet in older apps (Karma is deprecated).',
    '<b>TestBed</b> creates a small testing module and injector; <code>TestBed.createComponent()</code> returns a <b>ComponentFixture</b> you can read, poke and re-render.',
    '<b>Signal inputs</b> cannot be assigned: use <code>fixture.componentRef.setInput(name, value)</code>. Outputs are subscribed to; signals are read by calling them.',
    '<b>Zoneless tests</b> use <code>await fixture.whenStable()</code>; <code>fakeAsync</code>/<code>tick</code> need zone.js. Use fake timers from the runner otherwise.',
    '<b>Test behaviour, not implementation:</b> click the button, read the text. Use <b>component harnesses</b> (CDK) for UI libraries so tests survive markup changes.',
    '<b>HttpTestingController</b> answers HTTP requests in tests; the router can be tested with <code>provideRouter</code> and <code>RouterTestingHarness</code>.',
  ],
  read: [
    { h: 'What to test, and at which level (the pyramid)', p: `
      <table><tr><th>Level</th><th>What it covers</th><th>Speed</th><th>Typical tools</th><th>How many</th></tr>
      <tr><td><b>Pure unit</b></td><td>Functions, reducers, validators, pipes, a service with its dependencies faked</td><td>Milliseconds</td><td>Vitest / Jest, <code>Injector.create</code> or TestBed</td><td>Most</td></tr>
      <tr><td><b>Component (integration)</b></td><td>Template + class + DI together, rendered DOM, user events, with HTTP/router faked</td><td>10-100 ms</td><td>TestBed, harnesses, Testing Library</td><td>Many</td></tr>
      <tr><td><b>Browser component</b></td><td>Same, in a real browser (layout, focus, CSS)</td><td>100 ms - 1 s</td><td>Vitest browser mode, Cypress component testing</td><td>Some</td></tr>
      <tr><td><b>End-to-end</b></td><td>Whole app, real browser, real or staged backend</td><td>Seconds</td><td>Playwright, Cypress</td><td>Few: critical journeys</td></tr></table>
      <p><b>Put logic where it is cheap to test.</b> If a component class does complicated calculations, move them to a pure function or a service with <code>computed</code> signals; test that directly. Keep components thin: wire inputs to services and render. Then component tests only need to prove the wiring and the DOM.</p>
      <p><b>What deserves a test:</b> business rules (pricing, permissions), state transitions (loading, error, empty, success), form validation, anything with a bug history, guards and interceptors, accessibility-relevant behaviour (focus, aria). <b>What does not:</b> framework behaviour (that <code>@if</code> works), trivial getters, and private implementation details that make refactors painful.</p>` },
    { h: 'Test runners: Vitest, Jest, Karma/Jasmine', p: `
      <p>The runner is the program that finds spec files, runs them, shows results, mocks timers and generates coverage. Angular's testing library (TestBed) works under each of them; the differences are speed, tooling and ecosystem.</p>
      <table><tr><th></th><th>Vitest</th><th>Jest</th><th>Karma + Jasmine (legacy)</th></tr>
      <tr><td><b>Status in Angular</b></td><td>Default for new projects in recent versions through the CLI's unit-test builder (<code>ng test</code>); check the release notes for the exact version and any "stable" label of your CLI</td><td>Not built into the CLI; community packages (for example <code>jest-preset-angular</code>) or an experimental builder</td><td>The old default; Karma is deprecated and only maintained, still works</td></tr>
      <tr><td><b>Environment</b></td><td>Node with jsdom or happy-dom; an optional real-browser mode (Playwright/WebdriverIO)</td><td>Node with jsdom</td><td>A real browser (Chrome) via Karma</td></tr>
      <tr><td><b>Speed</b></td><td>Very fast (Vite/esbuild transform, parallel, watch)</td><td>Fast, heavier transform</td><td>Slowest (full browser, full rebuild)</td></tr>
      <tr><td><b>Mocks</b></td><td><code>vi.fn()</code>, <code>vi.spyOn</code>, fake timers, module mocks</td><td><code>jest.fn()</code>, similar</td><td><code>spyOn</code>, <code>jasmine.createSpy</code>, <code>jasmine.clock()</code></td></tr>
      <tr><td><b>Real layout/CSS</b></td><td>Only in browser mode</td><td>No</td><td>Yes</td></tr></table>
<pre><code># new project: Vitest is generated for you
ng new shop
cd shop
ng test                   # runs the unit-test builder (Vitest in recent defaults)
ng test --watch=false --code-coverage   # CI mode</code></pre>
      <p><b>Choosing:</b> new app: take the default (Vitest). Existing Jest setup that works: keep it. Existing Karma/Jasmine: plan the migration (the CLI provides a guided path and a schematic to convert Jasmine APIs such as <code>spyOn</code>/<code>jasmine.createSpy</code> to Vitest; check the official migration guide for the exact command in your version), because Karma will not get new features and browser-based test runs are slow in CI. Mixing runners in one repo adds cost; pick one.</p>
      <p><b>jsdom vs a real browser:</b> jsdom is a JavaScript re-implementation of the DOM. It has <b>no layout</b> (sizes are zero), no real focus behaviour in some cases and no CSS cascade accuracy. That is fine for logic and DOM structure; use a real browser (Vitest browser mode, Playwright component tests, Cypress CT) for anything about layout, scrolling, <code>IntersectionObserver</code> or CSS.</p>` },
    { h: 'How TestBed works inside', p: `
      <p><code>TestBed</code> is a singleton that builds a <b>tiny Angular application per test</b>. Understanding what it creates explains most testing surprises.</p>
      <ol>
        <li><b>Environment setup (once per run).</b> <code>TestBed.initTestEnvironment(...)</code> registers the testing platform (the CLI test builder does this for you). It creates the platform injector.</li>
        <li><b><code>configureTestingModule({ imports, providers, declarations })</code></b> collects configuration. For standalone components you normally put the component in <code>imports</code>. Nothing is compiled yet.</li>
        <li><b>Lazy instantiation.</b> The first call of <code>TestBed.inject(...)</code> or <code>createComponent(...)</code> <b>freezes</b> the configuration: TestBed builds a dynamic NgModule from it, an <b>environment injector</b> with your providers, plus testing providers (a test <code>ApplicationRef</code>, error handler that rethrows by default, a fake <code>Location</code> when needed...). After that you cannot call <code>configureTestingModule</code> again in the same test (error).</li>
        <li><b><code>createComponent(Cmp)</code></b> instantiates the component in a host element appended to the test document, returns a <b><code>ComponentFixture</code></b> wrapping a <code>ComponentRef</code>: <code>componentInstance</code> (your class), <code>nativeElement</code>, <code>debugElement</code>, <code>componentRef.setInput</code>, <code>detectChanges()</code>, <code>whenStable()</code>, <code>autoDetectChanges()</code>.</li>
        <li><b>Change detection in tests.</b> In a zone app you must call <code>fixture.detectChanges()</code> to render (unless <code>ComponentFixtureAutoDetect</code>). In a <b>zoneless</b> setup the fixture <b>auto-detects</b> by default, and you await <code>fixture.whenStable()</code> for pending work; turning auto-detect off is not allowed there.</li>
        <li><b>Teardown.</b> After each test TestBed destroys the module and fixtures by default (<code>destroyAfterEach</code>), removing DOM and releasing the injector, so tests are isolated. Errors thrown inside the app are rethrown to the test by default so they fail instead of being swallowed (configurable).</li>
      </ol>
<pre><code>import { TestBed } from '@angular/core/testing';

beforeEach(() =&gt; {
  TestBed.configureTestingModule({
    imports: [CartSummary],                       // standalone component under test
    providers: [{ provide: PriceApi, useValue: { price: () =&gt; 10 } }],   // fake dependency
  });
});

it('renders the total', async () =&gt; {
  const fixture = TestBed.createComponent(CartSummary);
  fixture.componentRef.setInput('items', [{ id: 'mug', qty: 2 }]);   // signal input
  await fixture.whenStable();                                        // zoneless: wait for rendering
  expect(fixture.nativeElement.querySelector('[data-testid=total]').textContent).toContain('20');
});</code></pre>
      <p>A useful mental model: <b>TestBed is "bootstrapApplication" for tests with an escape hatch to every provider</b>. If you can express it as <code>providers</code>, you can fake it.</p>` },
    { h: 'Testing components: inputs, outputs, signals and the DOM', p: `
      <ul>
        <li><b>Signal inputs (<code>input()</code>, <code>model()</code>)</b> are read-only to the outside. Always use <code>fixture.componentRef.setInput('name', value)</code>; it works for decorator and signal inputs and marks the view for check. For <code>model()</code> use <code>setInput</code> to push in and subscribe to the output (<code>nameChange</code>) to see changes out.</li>
        <li><b>Outputs</b> (<code>output()</code>): subscribe in the test (<code>fixture.componentInstance.picked.subscribe(spy)</code>) and trigger via the DOM (click), then assert the spy.</li>
        <li><b>Signals in state</b>: read with <code>()</code>; set with <code>.set()</code> on writable ones (your own component state) and let the view update. Derived <code>computed</code> values need no special handling.</li>
        <li><b>Queries</b>: <code>fixture.nativeElement.querySelector(...)</code> is simple and fine; <code>fixture.debugElement.query(By.css(...))</code> gives you <code>triggerEventHandler</code>. Prefer <code>data-testid</code> attributes or roles over CSS classes.</li>
        <li><b>User events</b>: <code>button.click()</code> and <code>dispatchEvent(new Event('input'))</code> are real DOM events. After an input event, <code>await fixture.whenStable()</code>.</li>
        <li><b>Effects</b> run during change detection: after changing signals, await <code>whenStable()</code> (zoneless) or call <code>detectChanges()</code> (zone) before asserting the effect's result.</li>
        <li><b>Dependencies</b>: fake services through <code>providers</code>; child components can stay real (an integration test) or be replaced by stubs with <code>TestBed.overrideComponent(Parent, { set: { imports: [FakeChild] } })</code>.</li>
        <li><b>@defer blocks</b>: configure <code>deferBlockBehavior</code> (<code>DeferBlockBehavior.Playthrough</code> or <code>Manual</code>) and use <code>fixture.getDeferBlocks()</code> then <code>block.render(DeferBlockState.Complete)</code> to step through placeholder/loading/complete/error.</li>
      </ul>
<pre><code>it('emits the selected id', async () =&gt; {
  const fixture = TestBed.createComponent(ProductCard);
  fixture.componentRef.setInput('product', { id: 7, name: 'Mug' });
  const picked: number[] = [];
  fixture.componentInstance.picked.subscribe(id =&gt; picked.push(id));
  await fixture.whenStable();

  (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
  expect(picked).toEqual([7]);
});</code></pre>` },
    { h: 'Component harnesses (CDK) and testing UI libraries', p: `
      <p>Querying <code>mat-checkbox .mdc-checkbox__native-control</code> in a test breaks whenever the library changes its internal markup. A <b>component harness</b> is an API for a component's <i>behaviour</i> ("check", "isChecked") that hides the DOM details. They come from the CDK (<code>@angular/cdk/testing</code>) and each UI library ships harnesses for its components (Angular Material: <code>@angular/material/button/testing</code>, <code>MatButtonHarness</code>, <code>MatInputHarness</code>, <code>MatSelectHarness</code>...).</p>
<pre><code>import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { HarnessLoader } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';

let loader: HarnessLoader;
beforeEach(() =&gt; {
  const fixture = TestBed.createComponent(OrderForm);
  loader = TestbedHarnessEnvironment.loader(fixture);
});

it('submits', async () =&gt; {
  const submit = await loader.getHarness(MatButtonHarness.with({ text: 'Place order' }));
  await submit.click();                       // harness methods are async: they also wait for stability
  expect(api.placeOrder).toHaveBeenCalled();
});</code></pre>
      <p>Write <b>your own harness</b> for your design-system components: extend <code>ComponentHarness</code>, set <code>static hostSelector</code>, and expose methods built with <code>this.locatorFor(...)</code>. The same harness then works in unit tests (<code>TestbedHarnessEnvironment</code>) and in e2e (Protractor was the old second environment; today you mainly use the unit one). If you do not use Material, <b>Testing Library</b> (<code>@testing-library/angular</code>: <code>render</code>, <code>screen.getByRole</code>, <code>userEvent</code>) gives the same "test like a user" style and encourages accessible markup.</p>` },
    { h: 'HTTP, router and other dependencies', p: `
      <p><b>HTTP.</b> Provide the real <code>HttpClient</code> but a fake backend: <code>provideHttpClient()</code> and <code>provideHttpClientTesting()</code>. Requests are not sent; they are captured by <code>HttpTestingController</code>, and you decide the response:</p>
<pre><code>TestBed.configureTestingModule({
  providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
});
const api = TestBed.inject(ProductApi);
const http = TestBed.inject(HttpTestingController);

it('loads products', () =&gt; {
  let result: string[] = [];
  api.list().subscribe(r =&gt; (result = r));

  const req = http.expectOne('/api/products');              // fails if there is none or more than one
  expect(req.request.method).toBe('GET');
  expect(req.request.headers.get('Authorization')).toBe('Bearer test');   // the interceptor ran
  req.flush(['Mug', 'Lamp']);                               // success; use req.flush(body, { status: 500, statusText: 'x' }) or req.error(new ProgressEvent('error'))
  expect(result).toEqual(['Mug', 'Lamp']);
  http.verify();                                            // no unexpected requests left
});</code></pre>
      <p>Because interceptors are part of the real client, this tests them too. For <code>httpResource</code>/<code>resource</code> flows the same controller answers the request, then you await <code>whenStable()</code> and read <code>value()</code>.</p>
      <p><b>Router.</b> Use <code>provideRouter(routes)</code> and <code>RouterTestingHarness</code> (from <code>@angular/router/testing</code>): it creates a host component with an outlet, navigates for real and returns the activated component:</p>
<pre><code>it('redirects anonymous users to login', async () =&gt; {
  TestBed.configureTestingModule({ providers: [provideRouter(routes), { provide: Auth, useValue: { isLoggedIn: () =&gt; false } }] });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/orders');
  expect(TestBed.inject(Router).url).toBe('/login');
});</code></pre>
      <p>Guards and resolvers are plain functions that call <code>inject()</code>: run them with <code>TestBed.runInInjectionContext(() =&gt; authGuard(route, state))</code> (or <code>TestBed.inject(EnvironmentInjector)</code> with <code>runInInjectionContext</code>) and assert the return value. <b>Other fakes:</b> replace <code>Storage</code>, <code>WINDOW</code> tokens, <code>Clock</code> services through providers; never reach for globals inside services if you want easy tests (the DI chapter's "tokens for globals" advice).</p>` },
    { h: 'Async code: zoneless, fakeAsync and fake timers', p: `
      <table><tr><th>Setup</th><th>How to wait</th><th>Notes</th></tr>
      <tr><td><b>Zoneless</b> (<code>provideZonelessChangeDetection()</code>; default for new apps)</td><td><code>await fixture.whenStable()</code>; runner fake timers (<code>vi.useFakeTimers()</code>, <code>await vi.advanceTimersByTimeAsync(500)</code>)</td><td>Auto-detect is on; no zone needed. <b>Recommended default.</b></td></tr>
      <tr><td><b>Zone app</b> (zone.js loaded)</td><td><code>fakeAsync(() =&gt; { ...; tick(500); flush(); })</code> or <code>waitForAsync</code></td><td><code>fakeAsync</code> works through zone.js; without zone.js it throws</td></tr>
      <tr><td>Jasmine (legacy)</td><td><code>jasmine.clock().install()</code>, <code>done</code> callbacks, <code>async/await</code></td><td>Keep for old suites</td></tr></table>
<pre><code>// zoneless + Vitest fake timers: a debounced search
it('searches after 300 ms of silence', async () =&gt; {
  vi.useFakeTimers();
  const fixture = TestBed.createComponent(SearchBox);
  const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
  input.value = 'mug'; input.dispatchEvent(new Event('input'));
  await vi.advanceTimersByTimeAsync(299);
  expect(api.search).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(api.search).toHaveBeenCalledWith('mug');
  vi.useRealTimers();
});</code></pre>
      <p><b>Rules for stable async tests:</b> never use real <code>setTimeout</code> sleeps; always await <code>whenStable()</code> or advance fake time; restore real timers in <code>afterEach</code>; make time and randomness injectable (a <code>Clock</code> service) so tests control them; return promises from tests so failures are not lost.</p>` },
    { h: 'Mocking, spies and test data', p: `
      <ul>
        <li><b>Fake via providers, not module mocks:</b> <code>{ provide: Api, useValue: fakeApi }</code> or <code>useClass: FakeApi</code>. DI makes this the natural seam, and it works under every runner. Use <code>TestBed.overrideProvider(Api, { useValue: fake })</code> when you need to change a provider after configuration.</li>
        <li><b>Spies</b>: <code>vi.fn()</code> / <code>jest.fn()</code> / <code>jasmine.createSpy()</code>. Assert on <b>outcomes</b> (DOM, emitted outputs, returned values) before asserting on calls; over-specified call checks make refactors painful.</li>
        <li><b>Hand-written fakes beat auto-mocks</b> for services with state (an in-memory <code>FakeCartApi</code> with an array behaves like the real one and is reusable).</li>
        <li><b>Test data builders</b>: <code>aProduct({ price: 0 })</code> functions that return valid objects with overrides keep tests short and readable.</li>
        <li><b>Services without TestBed</b>: a service using <code>inject()</code> needs an injection context: use <code>TestBed.inject(Service)</code> (with fakes in providers), <code>Injector.create({ providers: [...] })</code> (see the playground), or <code>runInInjectionContext</code>. Pure functions need nothing.</li>
        <li><b>Snapshot tests</b> of whole DOM trees are brittle; use them rarely, for small stable outputs.</li>
        <li><b>Coverage</b> is a smoke detector, not a goal: look at uncovered <i>branches</i> in business logic; do not chase 100 percent on templates.</li>
      </ul>` },
  ],
  terms: [
    ['TestBed', 'Angular\'s testing utility that builds a small test module/injector and creates components for tests.'],
    ['ComponentFixture', 'Wrapper around a test component: <code>componentInstance</code>, <code>nativeElement</code>, <code>debugElement</code>, <code>detectChanges</code>, <code>whenStable</code>.'],
    ['setInput', '<code>fixture.componentRef.setInput(name, value)</code>: the way to set (signal) inputs from a test.'],
    ['Vitest', 'Vite-based test runner (Jest-like API); the default for new Angular projects in recent versions.'],
    ['Jest', 'Popular Node test runner with jsdom; used in Angular through community presets.'],
    ['Karma / Jasmine', 'Legacy browser-based runner and assertion framework; Karma is deprecated.'],
    ['jsdom', 'A JavaScript implementation of the DOM used by Node test runners; no layout or real CSS.'],
    ['HttpTestingController', 'Test double backend for <code>HttpClient</code>: <code>expectOne</code>, <code>match</code>, <code>flush</code>, <code>error</code>, <code>verify</code>.'],
    ['Component harness', 'An API for a component\'s behaviour (CDK <code>ComponentHarness</code>) that hides its DOM structure.'],
    ['RouterTestingHarness', 'Helper to navigate real routes in a test and get the activated component.'],
    ['whenStable', 'Promise that resolves when pending async work (and rendering) is done; the zoneless test wait.'],
    ['fakeAsync', 'Zone.js based test wrapper with a virtual clock (<code>tick</code>, <code>flush</code>); needs zone.js.'],
    ['Fake timers', 'Runner feature that controls <code>setTimeout</code> and friends (<code>vi.useFakeTimers</code>).'],
    ['Test double', 'A stand-in for a real dependency: fake, stub, spy or mock.'],
    ['Testing pyramid', 'The guideline of many fast unit tests, fewer integration tests, few slow end-to-end tests.'],
    ['Testing Library', 'Family of libraries (<code>@testing-library/angular</code>) that query the DOM the way users do (roles, labels, text).'],
  ],
  links: [
    ['angular.dev: Testing', 'https://angular.dev/guide/testing'],
    ['angular.dev: Component testing scenarios', 'https://angular.dev/guide/testing/components-scenarios'],
    ['angular.dev: Component harnesses overview', 'https://angular.dev/guide/testing/component-harnesses-overview'],
    ['angular.dev: Testing HTTP (HttpTestingController)', 'https://angular.dev/api/common/http/testing/HttpTestingController'],
    ['Vitest', 'https://vitest.dev'],
    ['Testing Library for Angular', 'https://testing-library.com/docs/angular-testing-library/intro/'],
    ['Jest preset for Angular', 'https://thymikee.github.io/jest-preset-angular/'],
  ],
  related: ['e2e-testing', 'di', 'http-client', 'routing', 'signals', 'defer-lazy'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'testbed', title: 'Inside one component test', vb: [360, 560],
      labels: { sent: 'tests run', done: 'passed', waiting: 'waiting', retry: 'retries', dlq: 'failures', failed: 'dropped' },
      desc: 'A spec file configures <b>TestBed</b> (a mini application), creates a <b>fixture</b>, sets inputs, lets Angular render, then asserts on the <b>DOM</b>. HTTP goes to <b>HttpTestingController</b> instead of the network. Failures end up in the report: a missing provider, a failed assertion, a pending request.',
      normal: 'Normal day: tests configure, render, assert and pass.',
      zones: [{ label: 'Test process (Node, jsdom)', x: 8, y: 80, w: 344, h: 400, tone: 'net' }],
      nodes: [
        { id: 'spec', label: 'Spec file', sub: 'it(...)', icon: '📝', x: 180, y: 44, kind: 'source', rate: 1.5,
          info: { what: 'Your <code>*.spec.ts</code>. The runner (Vitest/Jest) calls each <code>it</code>.' } },
        { id: 'tb', label: 'TestBed', sub: 'configure + inject', icon: '🧰', x: 180, y: 120, conc: 4, cap: 8,
          info: { what: 'Collects <code>imports</code> and <code>providers</code>, builds the environment injector on first use, and freezes the config.', how: ['Fake providers go here'], breaks: ['Missing provider: NG0201 (No provider found)'], see: 'di' } },
        { id: 'fix', label: 'Fixture', sub: 'createComponent', icon: '🎛️', x: 180, y: 196, conc: 4, cap: 8,
          info: { what: 'Instantiates your component in a host element and gives you the <code>ComponentFixture</code>.' } },
        { id: 'inp', label: 'Inputs / events', sub: 'setInput, click()', icon: '👆', x: 180, y: 272, conc: 4, cap: 10,
          info: { what: '<code>componentRef.setInput</code> for inputs; real DOM events (<code>click()</code>, <code>dispatchEvent</code>) for user actions.' } },
        { id: 'cd', label: 'Render', sub: 'whenStable()', icon: '🔄', x: 70, y: 348, w: 96, conc: 3, cap: 6,
          info: { what: 'Angular change detection and effects run; zoneless fixtures auto-detect. <code>await fixture.whenStable()</code> waits for pending work.' } },
        { id: 'http', label: 'HttpTesting', sub: 'expectOne / flush', icon: '🌐', x: 290, y: 348, w: 96, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'Captures requests made by <code>HttpClient</code>; you flush a response or an error. No network.', see: 'http-client' } },
        { id: 'dom', label: 'DOM asserts', sub: 'expect(...)', icon: '🔍', x: 180, y: 424, conc: 6, cap: 12,
          info: { what: 'Read the rendered text/attributes and outputs, compare with expected values.' } },
        { id: 'pass', label: 'Passed', sub: 'green', icon: '✅', x: 270, y: 500, kind: 'store', conc: 20, cap: 40,
          info: { what: 'Test passes; TestBed tears down the module and DOM.' } },
        { id: 'fail', label: 'Failure report', sub: 'red', icon: '🔴', x: 90, y: 500, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Exceptions and failed assertions end here with a stack and the expected/actual values.' } },
      ],
      links: [
        { from: 'spec', to: 'tb', label: 'configure' },
        { from: 'tb', to: 'fix', label: 'create' },
        { from: 'fix', to: 'inp' },
        { from: 'inp', to: 'cd', label: 'render' },
        { from: 'inp', to: 'http', sync: true, label: 'HTTP', bend: -20 },
        { from: 'cd', to: 'dom' },
        { from: 'http', to: 'dom', bend: -20 },
        { from: 'dom', to: 'pass' },
        { from: 'tb', to: 'fail', fail: true, label: 'NG0201', via: [[30, 120], [30, 500]] },
        { from: 'dom', to: 'fail', fail: true, label: 'assert' },
      ],
      scenarios: [
        { id: 'noprov', label: 'Missing provider', down: ['tb'], desc: '<b>A dependency is not provided</b> (NG0201: No provider found). The test dies at TestBed setup and lands in the failure report. Fix: add the provider or a fake to <code>configureTestingModule</code>.' },
        { id: 'slowhttp', label: 'Pending request', slow: { http: 0.15 }, desc: '<b>A request is not flushed in time.</b> The test waits (and in real life times out or leaves an unverified request). Always <code>flush</code> and <code>http.verify()</code>.' },
        { id: 'many', label: 'Big suite ×4', load: 4, desc: '<b>Thousands of tests.</b> TestBed setup per test is the main cost: keep configuration small and reuse; run in parallel; prefer pure unit tests for logic.' },
      ],
    },
    {
      id: 'pipeline', title: 'Test levels in a CI pipeline', vb: [360, 520],
      labels: { sent: 'commits', done: 'deployed', waiting: 'waiting', retry: 'retries', dlq: 'red builds', failed: 'dropped' },
      desc: 'Every push runs cheap checks first and the expensive e2e stage last. The pyramid is visible here: <b>unit tests are fast and wide</b>, <b>e2e is slow and narrow</b>. A pipeline made of e2e tests only backs up at the slowest stage.',
      normal: 'Normal day: all stages keep up and changes are deployed.',
      zones: [{ label: 'CI pipeline', x: 8, y: 80, w: 344, h: 380, tone: 'net' }],
      nodes: [
        { id: 'push', label: 'Git push', sub: 'pull request', icon: '🔀', x: 180, y: 44, kind: 'source', rate: 0.8,
          info: { what: 'A developer pushes a change.' } },
        { id: 'lint', label: 'Lint + types', sub: 'ng lint, tsc', icon: '🧹', x: 180, y: 120, conc: 6, cap: 10,
          info: { what: 'Fastest feedback: lint rules (angular-eslint), strict template type-check.' } },
        { id: 'unit', label: 'Unit + component', sub: 'Vitest, hundreds', icon: '🧪', x: 180, y: 200, conc: 4, cap: 4,
          info: { what: 'Pure unit and TestBed component tests: seconds to a couple of minutes for the whole suite.', how: ['Run in parallel', 'Cache node_modules and the build'], see: 'unit-testing' } },
        { id: 'build', label: 'Build', sub: 'ng build', icon: '🏗️', x: 180, y: 280, conc: 3, cap: 2.5,
          info: { what: 'Production build: catches AOT template errors and enforces bundle budgets.' } },
        { id: 'e2e', label: 'E2E', sub: 'Playwright, ~20', icon: '🎭', x: 180, y: 360, kind: 'queue', queue: true, conc: 2, cap: 1.2, qmax: 12,
          info: { what: 'A real browser drives the built app. Slowest stage; keep it to the critical journeys and shard it.', see: 'e2e-testing' } },
        { id: 'deploy', label: 'Deploy', sub: 'preview / prod', icon: '🚀', x: 270, y: 440, kind: 'store', conc: 10, cap: 20,
          info: { what: 'Only green builds reach here.' } },
        { id: 'red', label: 'Red build', sub: 'fix and push', icon: '🔴', x: 80, y: 440, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Any stage failure stops the pipeline and reports back to the PR.' } },
      ],
      links: [
        { from: 'push', to: 'lint' },
        { from: 'lint', to: 'unit' },
        { from: 'unit', to: 'build' },
        { from: 'build', to: 'e2e' },
        { from: 'e2e', to: 'deploy' },
        { from: 'lint', to: 'red', fail: true, via: [[40, 120], [40, 440]] },
        { from: 'unit', to: 'red', fail: true },
        { from: 'e2e', to: 'red', fail: true },
      ],
      scenarios: [
        { id: 'slowe2e', label: 'E2E suite grew', slow: { e2e: 0.3 }, desc: '<b>The e2e suite became slow</b> (hundreds of UI tests for logic that could be unit-tested). The queue before e2e grows: developers wait. Fix: move checks down the pyramid, shard e2e, run only affected tests on PRs.' },
        { id: 'busy', label: 'Busy day ×3', load: 3, desc: '<b>Many PRs at once.</b> Stages with few workers queue. Add parallelism for unit and e2e; cancel superseded runs.' },
        { id: 'flaky', label: 'Unit stage broken', down: ['unit'], desc: '<b>The unit stage fails</b> (a real failure or a broken environment). Everything downstream is spared the cost: this is the point of ordering cheap checks first.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'What happens in one component test', diagram: 'testbed',
      steps: [
        { t: 'Configure the test module', links: ['spec>tb'], d: '<p><code>TestBed.configureTestingModule({ imports: [Cmp], providers: [fakes] })</code> only records configuration; it is cheap and can be called in <code>beforeEach</code>.</p>' },
        { t: 'First use builds the injector', links: ['tb>fix'], d: '<p><code>TestBed.createComponent(Cmp)</code> freezes the configuration, builds the environment injector (your providers plus testing ones) and instantiates the component in a host element.</p>', warn: 'Missing providers fail here with NG0201.' },
        { t: 'Set inputs, trigger events', links: ['fix>inp'], d: '<p><code>fixture.componentRef.setInput("product", p)</code> for inputs (signal inputs cannot be assigned directly). <code>button.click()</code> for user actions.</p>' },
        { t: 'Angular renders', links: ['inp>cd'], d: '<p>Zoneless fixtures auto-detect changes; <code>await fixture.whenStable()</code> waits for effects, microtasks and pending tasks. In zone apps call <code>detectChanges()</code>.</p>' },
        { t: 'HTTP is answered by the test backend', links: ['inp>http'], d: '<p>Requests are captured by <code>HttpTestingController</code>: <code>expectOne(url)</code> then <code>flush(body)</code> or <code>error(...)</code>. Interceptors have already run.</p>', tip: 'Call <code>http.verify()</code> in <code>afterEach</code> to catch unflushed or unexpected requests.' },
        { t: 'Assert on what the user sees', links: ['cd>dom', 'http>dom'], d: '<p>Query the DOM (or a harness) and compare with expected text, attributes and emitted outputs.</p>' },
        { t: 'Result and teardown', links: ['dom>pass', 'dom>fail'], d: '<p>TestBed destroys the fixture and module after each test, so the next test starts clean.</p>' },
      ],
    },
    {
      title: 'A change moving through the pipeline', diagram: 'pipeline',
      steps: [
        { t: 'Push', links: ['push>lint'], d: '<p>A pull request triggers the pipeline.</p>' },
        { t: 'Cheap static checks', links: ['lint>unit'], d: '<p>Lint and type-check fail in seconds, saving the expensive stages.</p>' },
        { t: 'Unit and component tests', links: ['unit>build'], d: '<p>Hundreds of fast tests run in parallel. Most defects are caught here.</p>' },
        { t: 'Production build', links: ['build>e2e'], d: '<p>AOT compile with budgets; the e2e stage tests this exact build.</p>' },
        { t: 'End-to-end stage', links: ['e2e>deploy'], d: '<p>A small set of critical journeys on a real browser. Green builds deploy.</p>' },
        { t: 'Any failure goes red', links: ['lint>red', 'unit>red', 'e2e>red'], d: '<p>The PR gets the failure report. Fast stages first means developers learn about most problems in under a few minutes.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Ways to test the same code, from cheapest to most realistic. A healthy suite uses several.',
    cols: ['', 'Plain unit (no TestBed)', 'TestBed component test', 'Harness / Testing Library', 'Browser component test', 'Karma + Jasmine (legacy)', 'Jest'],
    rows: [
      ['Realism', 'Logic only', 'Template + DI, no layout', 'Same, written like a user', 'Real browser: layout, focus, CSS', 'Real browser', 'Same as TestBed, jsdom'],
      ['Speed', 'Fastest', 'Fast', 'Fast', 'Slower', 'Slowest', 'Fast'],
      ['Brittleness', 'Low', 'Medium (DOM selectors)', 'Low (behaviour API)', 'Low', 'Medium', 'Medium'],
      ['Setup', 'None', 'TestBed boilerplate', 'Harness packages', 'Playwright/Cypress browser', 'Karma config, deprecated', 'Preset + config'],
      ['Best for', 'Reducers, validators, pure services, pipes', 'Component wiring, states (loading/error/empty)', 'UI-library components, forms, accessibility', 'Drag/drop, scrolling, CSS-dependent behaviour', 'Old suites you will migrate', 'Teams already on Jest'],
    ],
    best: [
      { name: 'Plain unit tests', when: 'Any logic that can be a function or a service method. Most of your tests should be here.' },
      { name: 'TestBed + Vitest (recommended default)', when: 'Components and services in a new app: the generated setup, zoneless, fast watch mode.' },
      { name: 'Harnesses or Testing Library', when: 'Tests touch UI-library widgets or forms; you want tests to survive markup changes and nudge accessible markup.' },
      { name: 'Browser component tests', when: 'The behaviour depends on real layout, scroll, focus or CSS (virtual scroll, overlays, drag and drop).' },
      { name: 'Jest', when: 'The team already has a stable Jest setup (or a monorepo that uses Jest elsewhere).' },
      { name: 'Karma + Jasmine', when: 'Maintaining an old app; plan the migration instead of starting new suites on it.' },
    ],
  },
  decide: {
    title: 'How should I test this?', start: 'q1',
    nodes: {
      q1: { q: 'Can the behaviour be expressed as a <b>function or service method</b> with no template?', a: [['Yes', 'rUnit'], ['No, it needs a template', 'q2']] },
      q2: { q: 'Does it depend on <b>real layout, scroll, focus or CSS</b>?', a: [['Yes', 'rBrowser'], ['No', 'q3']] },
      q3: { q: 'Does it use a <b>UI library widget</b> (Material select, dialog, table)?', a: [['Yes', 'rHarness'], ['No', 'q4']] },
      q4: { q: 'Is it a <b>critical user journey</b> across several pages and the backend?', a: [['Yes', 'rE2e'], ['No', 'rTestBed']] },
      rUnit: { r: 'Plain unit test', why: 'Call the function or build the service with fake providers (<code>Injector.create</code> / TestBed). Milliseconds each.' },
      rBrowser: { r: 'Browser component test', why: 'Vitest browser mode, Cypress component testing or Playwright; jsdom cannot measure layout.' },
      rHarness: { r: 'Component harness (CDK) test', why: 'Use the library\'s harnesses so the test survives internal markup changes.' },
      rE2e: { r: 'Playwright e2e test', why: 'Keep the number small: sign-in, checkout, the money paths. See the next chapter.' },
      rTestBed: { r: 'TestBed component test', why: '<code>createComponent</code>, <code>setInput</code>, click, <code>await whenStable()</code>, assert on the DOM, fake HTTP with <code>HttpTestingController</code>.' },
    },
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'A tiny test runner for a service',
      desc: 'A 15-line <code>describe/it/expect</code> runner checks a <code>Cart</code> service that uses <code>inject()</code> and a signal. Dependencies are faked with <code>Injector.create</code>, which is what TestBed does underneath for services. One test <b>fails on purpose</b> so you can see a red result.',
      try: ['Read the failing test and fix the <code>Cart</code> bug so it turns green.', 'Add a test for removing an item.', 'Fake <code>PriceApi</code> with a different price and assert the total.', 'Add a <code>toEqual</code> assertion on <code>items()</code>.'],
      code: `import { Component, Injectable, Injector, inject, signal, computed } from '@angular/core';

@Injectable()
export class PriceApi { price(id: string): number { return 100; } }

@Injectable()
export class Cart {
  private api = inject(PriceApi);
  items = signal<{ id: string; qty: number }[]>([]);
  total = computed(() => this.items().reduce((s, i) => s + this.api.price(i.id) * i.qty, 0));
  add(id: string, qty = 1) { this.items.update(l => [...l, { id, qty }]); }   // bug: accepts qty <= 0
}

// --- a minimal runner -------------------------------------------------
const tests: { name: string; fn: () => void }[] = [];
const it = (name: string, fn: () => void) => tests.push({ name, fn });
const expect = (actual: any) => ({
  toBe(e: any) { if (actual !== e) throw new Error('expected ' + e + ' but got ' + actual); },
  toEqual(e: any) { if (JSON.stringify(actual) !== JSON.stringify(e)) throw new Error('expected ' + JSON.stringify(e) + ' but got ' + JSON.stringify(actual)); },
});
const makeCart = (price: number) => Injector.create({
  providers: [{ provide: PriceApi, useValue: { price: () => price } }, { provide: Cart, useClass: Cart }],
}).get(Cart);

it('totals price x quantity', () => { const c = makeCart(10); c.add('mug', 2); expect(c.total()).toBe(20); });
it('starts empty', () => { expect(makeCart(10).total()).toBe(0); });
it('ignores a zero quantity (FAILS: bug in Cart)', () => { const c = makeCart(10); c.add('mug', 0); expect(c.items()).toEqual([]); });

@Component({
  selector: 'app-root',
  template: \`<h4>{{ passed() }} passed, {{ failed() }} failed</h4>
    @for (r of results(); track r.name) { <p>{{ r.ok ? 'PASS' : 'FAIL' }} - {{ r.name }} @if (!r.ok) { <br><small>{{ r.msg }}</small> }</p> }\`,
})
export class App {
  results = signal<{ name: string; ok: boolean; msg: string }[]>([]);
  passed = computed(() => this.results().filter(r => r.ok).length);
  failed = computed(() => this.results().filter(r => !r.ok).length);
  constructor() {
    this.results.set(tests.map(t => { try { t.fn(); return { name: t.name, ok: true, msg: '' }; } catch (e: any) { return { name: t.name, ok: false, msg: e.message }; } }));
  }
}` },
    {
      title: 'HttpTestingController: fake backend, real client',
      desc: 'The real <code>HttpClient</code> with <code>provideHttpClientTesting()</code>. The "test" calls the service, then uses <code>HttpTestingController</code> to find the request, check the method and flush a response, once for success and once for a 500 error that the service turns into an empty list.',
      try: ['Change the flushed body and see the result change.', 'Comment out <code>flush</code> and watch <code>verify()</code> report an open request.', 'Add a header in the service and assert it with <code>req.request.headers.get</code>.', 'Flush with <code>status: 404</code>.'],
      code: `import { Component, Injectable, inject, signal } from '@angular/core';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { catchError, of } from 'rxjs';

const appProviders = [provideHttpClient(), provideHttpClientTesting()];

@Injectable({ providedIn: 'root' })
export class ProductApi {
  private http = inject(HttpClient);
  list() { return this.http.get<string[]>('/api/products').pipe(catchError(() => of([] as string[]))); }
}

@Component({
  selector: 'app-root',
  template: \`<button (click)="run()">Run tests</button><pre>{{ log() }}</pre>\`,
})
export class App {
  private api = inject(ProductApi);
  private http = inject(HttpTestingController);
  log = signal('');
  private say(s: string) { this.log.update(l => l + s + '\\n'); }

  run() {
    this.log.set('');
    let ok: string[] | null = null;
    this.api.list().subscribe(r => (ok = r));
    const req = this.http.expectOne('/api/products');
    this.say('request method: ' + req.request.method);
    req.flush(['Mug', 'Lamp']);
    this.say('success result: ' + JSON.stringify(ok));

    let failed: string[] | null = null;
    this.api.list().subscribe(r => (failed = r));
    this.http.expectOne('/api/products').flush('boom', { status: 500, statusText: 'Server Error' });
    this.say('error result (fallback): ' + JSON.stringify(failed));

    this.http.verify();
    this.say('verify(): no open requests');
  }
}` },
    {
      title: 'Create a component, setInput, click, read the DOM',
      desc: 'What <code>TestBed.createComponent</code> does for you, with the primitives: <code>createComponent</code>, <code>ref.setInput</code> for a <b>signal input</b>, a click on the real DOM button, and a subscription to an <b>output</b>. The checks print as lines.',
      try: ['Change the <code>setInput</code> value and re-run.', 'Remove <code>setInput</code>: a required input error appears (a test would fail).', 'Add a second input <code>count</code> with <code>input(0)</code> and show it.', 'Destroy the ref and check <code>isConnected</code>.'],
      code: `import { Component, input, output, signal, createComponent, EnvironmentInjector, inject } from '@angular/core';
import { UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-badge',
  imports: [UpperCasePipe],
  template: '<button (click)="picked.emit(label())">{{ label() | uppercase }}</button>',
})
export class Badge {
  label = input.required<string>();
  picked = output<string>();
}

@Component({
  selector: 'app-root',
  template: \`<button (click)="run()">Run component test</button><pre>{{ log() }}</pre>\`,
})
export class App {
  private env = inject(EnvironmentInjector);
  log = signal('');
  run() {
    const lines: string[] = [];
    const ref = createComponent(Badge, { environmentInjector: this.env });     // like TestBed.createComponent
    ref.setInput('label', 'new arrivals');                                    // signal input
    const got: string[] = [];
    ref.instance.picked.subscribe(v => got.push(v));                           // output
    ref.changeDetectorRef.detectChanges();                                     // render (zone-style)
    const el = ref.location.nativeElement as HTMLElement;
    lines.push('text: ' + el.textContent);
    (el.querySelector('button') as HTMLButtonElement).click();
    lines.push('output emitted: ' + JSON.stringify(got));
    lines.push(el.textContent === 'NEW ARRIVALS' && got[0] === 'new arrivals' ? 'PASS' : 'FAIL');
    ref.destroy();
    this.log.set(lines.join('\\n'));
  }
}` },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Add a proper test setup to a small shop app: a pure unit test, a component test with <code>setInput</code>, an HTTP test with <code>HttpTestingController</code>, a router guard test and coverage in CI.',
    arch: 'Angular CLI app (standalone, zoneless), Vitest through <code>ng test</code>, <code>TestBed</code>, <code>HttpTestingController</code>, <code>RouterTestingHarness</code>, optional CDK harnesses.',
    verify: [
      '<code>ng test --watch=false</code> runs and all specs pass.',
      'Breaking the cart total makes exactly the cart test fail with a readable message.',
      'The HTTP test fails if the service calls a different URL (via <code>expectOne</code>).',
      'Coverage report shows branches of the cart and the guard.',
      'CI fails the build when a spec fails.',
    ],
    steps: [
      { t: 'Create the app and run the generated tests', d: 'Recent CLI versions generate Vitest-based specs.',
        shell: 'ng new shop --style=css --routing\ncd shop\nng generate service cart\nng generate component cart-summary\nng test --watch=false' },
      { t: 'Test pure logic', d: 'A function that prices a basket; no Angular needed.',
        code: `// price.ts
export const basketTotal = (items: { price: number; qty: number }[]) =>
  items.reduce((s, i) => s + i.price * Math.max(0, i.qty), 0);

// price.spec.ts
import { basketTotal } from './price';
describe('basketTotal', () => {
  it('ignores negative quantities', () => {
    expect(basketTotal([{ price: 5, qty: 2 }, { price: 3, qty: -1 }])).toBe(10);
  });
});` },
      { t: 'Test a component', d: 'Signal input, DOM and output.',
        code: `// cart-summary.spec.ts
import { TestBed } from '@angular/core/testing';
import { CartSummary } from './cart-summary';

describe('CartSummary', () => {
  it('shows the total and emits checkout', async () => {
    TestBed.configureTestingModule({ imports: [CartSummary] });
    const fixture = TestBed.createComponent(CartSummary);
    fixture.componentRef.setInput('items', [{ price: 10, qty: 2 }]);
    const events: number[] = [];
    fixture.componentInstance.checkout.subscribe(t => events.push(t));
    await fixture.whenStable();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid=total]')?.textContent).toContain('20');
    (el.querySelector('button') as HTMLButtonElement).click();
    expect(events).toEqual([20]);
  });
});` },
      { t: 'Test HTTP', d: 'Real client, fake backend.',
        code: `// product-api.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductApi } from './product-api';

describe('ProductApi', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('gets products', () => {
    const api = TestBed.inject(ProductApi);
    let out: unknown;
    api.list().subscribe(r => (out = r));
    TestBed.inject(HttpTestingController).expectOne('/api/products').flush([{ id: 1 }]);
    expect(out).toEqual([{ id: 1 }]);
  });
});` },
      { t: 'Test a guard and the router', d: 'Navigate for real with the harness.',
        code: `// auth.guard.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Auth } from './auth';
import { routes } from './app.routes';

it('sends anonymous users to /login', async () => {
  TestBed.configureTestingModule({
    providers: [provideRouter(routes), { provide: Auth, useValue: { isLoggedIn: () => false } }],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/orders');
  expect(TestBed.inject(Router).url).toBe('/login');
});` },
      { t: 'Coverage and CI', d: 'Run once, with coverage; fail the build on errors.',
        shell: 'ng test --watch=false --code-coverage\n# CI (GitHub Actions style):\n#   - run: npm ci\n#   - run: npx ng test --watch=false --code-coverage\n#   - run: npx ng build' },
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Assigning to a signal input', symptom: 'Type error, or the test sets <code>component.name = "x"</code> and nothing renders.', cause: 'Signal inputs are read-only from outside.', fix: '<code>fixture.componentRef.setInput("name", "x")</code>.' },
    { t: 'Asserting before rendering', symptom: 'The element is null; the test passes sometimes.', cause: 'Rendering is asynchronous; you read the DOM before Angular updated it.', fix: '<code>await fixture.whenStable()</code> (zoneless) or <code>fixture.detectChanges()</code> (zone) before asserting.' },
    { t: 'NG0201 No provider found', symptom: 'The test fails at <code>createComponent</code> with NG0201.', cause: 'The component injects a service or token that is not in <code>providers</code>, or HTTP is used without <code>provideHttpClient</code>.', fix: 'Add the real provider or a fake; for HTTP add <code>provideHttpClient()</code> + <code>provideHttpClientTesting()</code>.' },
    { t: 'fakeAsync fails in a zoneless setup', symptom: '"Expected to be running in fakeAsync" or Zone is not defined.', cause: '<code>fakeAsync</code> relies on zone.js.', fix: 'Use runner fake timers plus <code>whenStable()</code>, or load zone.js only if you still run a zone app.' },
    { t: 'Leaking state between tests', symptom: 'Tests pass alone, fail together.', cause: 'Module-level variables, singletons not re-created, <code>teardown</code> disabled, real timers still running.', fix: 'Keep state inside TestBed instances; leave <code>destroyAfterEach</code> on; restore timers; clear mocks in <code>afterEach</code>.' },
    { t: 'Testing implementation details', symptom: 'Every refactor breaks 30 tests.', cause: 'Tests reach into private fields, CSS classes and call counts.', fix: 'Assert what the user sees and what the component emits; use <code>data-testid</code> or roles; harnesses for library widgets.' },
    { t: 'Forgetting http.verify()', symptom: 'A request is never flushed and the test still passes.', cause: 'Unflushed or unexpected requests are silently ignored without <code>verify()</code>.', fix: '<code>afterEach(() => TestBed.inject(HttpTestingController).verify())</code>.' },
    { t: 'jsdom cannot measure layout', symptom: 'A virtual-scroll or overlay test sees zero sizes.', cause: 'jsdom has no layout engine.', fix: 'Run that test in a real browser (Vitest browser mode, Cypress/Playwright component test).' },
    { t: 'Slow suite from heavy TestBed setup', symptom: 'Unit stage takes ten minutes.', cause: 'Every test imports the whole app or many modules; logic lives in components.', fix: 'Import only what the component needs; extract logic to functions/services and test them without TestBed.' },
  ],
  checklist: [
    'Logic lives in functions or services and is tested without a template.',
    'Components are tested through the DOM, inputs via <code>setInput</code>, outputs via subscription.',
    'Zoneless tests use <code>await fixture.whenStable()</code>; no real-time sleeps.',
    'HTTP is faked with <code>HttpTestingController</code> and <code>verify()</code> runs in <code>afterEach</code>.',
    'Guards and resolvers are tested through <code>RouterTestingHarness</code> or an injection context.',
    'UI-library widgets are driven through harnesses.',
    'Tests are independent and run in any order, in parallel.',
    'CI runs lint, unit and component tests, then the production build, then e2e.',
    'The runner choice is documented (Vitest default; Karma has a migration plan).',
  ],
  quiz: [
    { q: 'How do you set a signal <code>input()</code> value in a component test?', a: ['<code>component.name = value</code>', '<code>fixture.componentRef.setInput("name", value)</code>', '<code>fixture.detectChanges(value)</code>', '<code>TestBed.setInput(value)</code>'], c: 1, why: 'Signal inputs are read-only; setInput is the supported way.' },
    { q: 'Which is the default unit-test runner for new Angular CLI projects in recent versions?', a: ['Karma', 'Vitest', 'Mocha', 'Protractor'], c: 1, why: 'Vitest became the default for new projects in recent releases; Karma is legacy/deprecated.' },
    { q: 'In a zoneless test, how do you wait for rendering and pending work?', a: ['<code>tick()</code> inside <code>fakeAsync</code>', '<code>await fixture.whenStable()</code>', '<code>setTimeout(done, 1000)</code>', '<code>ngZone.run()</code>'], c: 1, why: 'fakeAsync needs zone.js; whenStable works in zoneless fixtures.' },
    { q: 'What does <code>HttpTestingController.verify()</code> check?', a: ['That the server is up', 'That there are no outstanding or unexpected requests', 'That responses are cached', 'That interceptors exist'], c: 1, why: 'It throws if requests were made but never matched/flushed.' },
    { q: 'Why use a component harness?', a: ['It is faster than jsdom', 'It tests behaviour through an API that survives markup changes', 'It replaces TestBed', 'It generates mocks'], c: 1, why: 'Harnesses hide DOM structure of library components.' },
    { q: 'What causes NG0201 in a test?', a: ['A missing template', 'A dependency with no provider in the testing module', 'A failing assertion', 'A slow test'], c: 1, why: 'No provider found: add the provider or a fake to configureTestingModule.' },
    { q: 'Where should most of your tests be, according to the pyramid?', a: ['End-to-end', 'Unit and component level', 'Manual', 'Visual only'], c: 1, why: 'They are fast and stable; e2e is for a few critical journeys.' },
    { q: 'Why can jsdom-based tests not verify a virtual-scroll viewport?', a: ['It lacks layout, so sizes are zero', 'It has no signals', 'It cannot import Angular', 'It blocks async'], c: 0, why: 'Use a real browser for layout-dependent behaviour.' },
  ],
});

BOOK.add({
  id: 'e2e-testing', part: 15, order: 2, icon: '🎭', minutes: 40,
  title: 'End-to-end, visual & contract testing',
  tagline: 'Playwright vs Cypress and others, component and visual tests, accessibility checks with axe, CI setup, flaky tests and a strategy for a big app.',
  summary: 'End-to-end (e2e) tests drive the <b>real built app in a real browser</b> the way a user does. They are the most realistic and the most expensive tests, so the skill is choosing <b>few, valuable journeys</b>, writing them so they do not flake, and surrounding them with cheaper layers: component tests, visual regression, accessibility audits and API contract tests.',
  analogy: 'A test drive after the car is assembled. It catches things the bench tests cannot (the parts fit together, the road is real) but it is slow, needs a driver, and weather can spoil it. You do not test-drive the car once for every bolt; you test-drive for the journeys that matter (start, brake, turn) and trust the bench checks for the rest.',
  points: [
    '<b>Playwright</b> is the recommended default for new Angular e2e: auto-waiting, multiple browsers, parallel workers, traces, great CI story. <b>Cypress</b> is a strong alternative (excellent debugger, official component testing for Angular). <b>Protractor</b> is end-of-life.',
    'The CLI offers e2e setup via <code>ng e2e</code> (it asks you to add a package). Tests live outside Angular\'s unit-test builder and run against a served app.',
    '<b>Locate like a user</b>: roles, labels, text (<code>getByRole</code>), not CSS classes. <b>Auto-waiting</b> assertions remove most sleeps and flakes.',
    '<b>Isolate state</b>: each test gets its own data and fresh browser context; sign in through the API once and reuse storage state.',
    '<b>Flaky tests</b> usually mean a race, shared state or an unstable environment: fix the cause, quarantine, do not just retry forever.',
    '<b>Visual regression</b> (screenshots, Storybook + a visual service) and <b>accessibility checks</b> (axe) add cheap coverage for what functional tests miss.',
    '<b>Contract tests</b> (OpenAPI/Pact) check that frontend and backend agree on the API without a full environment.',
  ],
  read: [
    { h: 'What e2e tests are for (and not for)', p: `
      <p>An e2e test starts a browser, opens your <b>built</b> app, clicks and types, and asserts on what appears. It exercises everything at once: routing, guards, HTTP, real CSS, real browser behaviour, and often a real or staged backend. That makes it the only test that can say "a customer can check out". It also makes it slow (seconds each), fragile to environment problems, and expensive to debug.</p>
      <p><b>Use e2e for:</b> the 5 to 20 journeys that make or lose money or are legally critical (sign-in, search to checkout, create a booking, password reset), smoke tests after deploy, cross-browser checks of risky features (file upload, drag and drop, payments redirect), and integration with real third-party flows you cannot unit test.</p>
      <p><b>Do not use e2e for:</b> every validation message, every combination of filters, pure logic, or error handling paths that a component test with a fake <code>HttpClient</code> covers in 20 ms. If you catch yourself writing the same journey with ten data variants through the UI, move the variants down to unit or API tests.</p>
      <p>The previous chapter's pyramid applies: <b>many unit, some component, few e2e</b>. A team that writes everything as e2e ends up with a one-hour pipeline that people stop trusting.</p>` },
    { h: 'Playwright, Cypress and the others compared', p: `
      <table><tr><th></th><th>Playwright</th><th>Cypress</th><th>WebdriverIO / Selenium</th><th>Protractor</th></tr>
      <tr><td><b>Status</b></td><td>Active, Microsoft; <b>recommended default</b></td><td>Active, large community</td><td>Active; Selenium is the long-standing standard</td><td><b>End of life</b> (removed from the CLI); migrate</td></tr>
      <tr><td><b>How it drives the browser</b></td><td>Out-of-process over the DevTools protocol (and equivalents for Firefox/WebKit)</td><td>Runs inside the browser next to your app</td><td>WebDriver protocol / BiDi</td><td>WebDriver</td></tr>
      <tr><td><b>Browsers</b></td><td>Chromium, Firefox, WebKit (Safari engine), mobile emulation</td><td>Chromium family, Firefox, WebKit (experimental)</td><td>All via drivers</td><td>-</td></tr>
      <tr><td><b>Waiting</b></td><td>Auto-wait on every action and web-first assertions</td><td>Automatic retry of commands and assertions</td><td>Explicit waits (more manual)</td><td>Angular-aware waiting (gone with zoneless)</td></tr>
      <tr><td><b>Parallelism</b></td><td>Built-in workers and sharding</td><td>Parallel via a paid cloud or CI splitting</td><td>Grid</td><td>-</td></tr>
      <tr><td><b>Debugging</b></td><td>Trace viewer (video + DOM + network per step), UI mode, codegen</td><td>Time-travel debugger in the runner</td><td>Varies</td><td>-</td></tr>
      <tr><td><b>Multi-tab / origins</b></td><td>Yes, first-class</td><td>Improved but historically limited</td><td>Yes</td><td>-</td></tr>
      <tr><td><b>Component testing for Angular</b></td><td>Experimental component testing exists for some frameworks; Angular support is not an official first-class path (check current docs)</td><td><b>Official Angular component testing</b></td><td>Experimental</td><td>-</td></tr></table>
      <p><b>Choose Playwright</b> for new e2e: speed, auto-wait, tracing and browser coverage. <b>Choose Cypress</b> if the team already uses it or wants its component-testing runner and interactive debugging. Protractor suites must migrate (Playwright or Cypress both have guides; the CLI <code>ng e2e</code> asks which to add for new setups). Tests are written in TypeScript in all of them; they run in Node, <b>not</b> through Angular's compiler.</p>` },
    { h: 'Writing reliable Playwright tests for Angular', p: `
      <p>Playwright waits for elements to be <b>attached, visible, stable and enabled</b> before acting, and its <code>expect</code> assertions <b>retry until a timeout</b>. Use that instead of sleeping.</p>
<pre><code>// e2e/checkout.spec.ts
import { test, expect } from '@playwright/test';

test('guest can add a product and reach checkout', async ({ page }) =&gt; {
  await page.goto('/');
  await page.getByRole('link', { name: 'Mugs' }).click();
  await page.getByRole('button', { name: 'Add to cart' }).first().click();

  await expect(page.getByTestId('cart-count')).toHaveText('1');     // retries until true
  await page.getByRole('link', { name: 'Cart' }).click();
  await expect(page).toHaveURL(/\\/cart$/);
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible();
});</code></pre>
      <ul>
        <li><b>Locators in priority order:</b> <code>getByRole</code> (best: also checks accessibility), <code>getByLabel</code>, <code>getByText</code>, <code>getByTestId</code> (a <code>data-testid</code> attribute you control); CSS/XPath last.</li>
        <li><b>Never <code>waitForTimeout</code></b> (fixed sleeps). Wait for an observable condition: an element, a URL, a response (<code>page.waitForResponse</code>).</li>
        <li><b>Angular specifics:</b> after navigation Angular may still be rendering lazy chunks: web-first assertions handle it. With SSR + hydration, a click before hydration is replayed if event replay is on; tests that click instantly can race hydration, so wait for something that proves the page is interactive (a hydrated-only element, or a <code>data-hydrated</code> flag you set in <code>afterNextRender</code>).</li>
        <li><b>Network control:</b> <code>page.route('**/api/products', route =&gt; route.fulfill({ json: [...] }))</code> mocks an API for a deterministic UI test; use real APIs for the few full-stack journeys.</li>
        <li><b>Authentication once:</b> log in through the API in a setup project, save <code>storageState</code> to a file and reuse it, so tests do not repeat the login UI.</li>
        <li><b>Page objects or helper functions</b> keep selectors in one place; keep them thin.</li>
      </ul>
<pre><code>// playwright.config.ts (essentials)
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 4 : undefined,
  reporter: [['html'], ['list']],
  use: { baseURL: 'http://localhost:4200', trace: 'on-first-retry', screenshot: 'only-on-failure' },
  webServer: { command: 'npm run start', url: 'http://localhost:4200', reuseExistingServer: !process.env['CI'] },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }, { name: 'webkit', use: { ...devices['Desktop Safari'] } }],
});</code></pre>` },
    { h: 'How an e2e test talks to the browser (inside)', p: `
      <p>Knowing the architecture helps debugging:</p>
      <ol>
        <li>The <b>test runner</b> (Node process) starts one or more <b>worker</b> processes; each worker runs spec files.</li>
        <li>A worker launches a <b>browser</b> and, per test, a fresh <b>browser context</b> (like an incognito profile: separate cookies, storage, cache) and a <b>page</b>. Contexts are cheap (milliseconds), which is why isolation per test is affordable.</li>
        <li>Each action (<code>click</code>) is sent over a protocol connection to the browser. Playwright first runs <b>actionability checks</b> in the page (attached, visible, stable, enabled, receives events), retrying until a timeout, then performs the input with real browser events (trusted events, not synthetic ones).</li>
        <li>Your Angular app does its normal work: router, HTTP, rendering. Playwright does not know about change detection; it just waits for the DOM condition you assert. (Protractor used to wait for Angular's zone to be stable, which is why zoneless broke it.)</li>
        <li>On failure the runner saves a <b>trace</b>: DOM snapshots before and after each step, network log, console, screenshots. <code>npx playwright show-trace</code> replays it.</li>
      </ol>
      <p>The Live diagram shows this path and what happens when the app is slow or the backend is down. The key property: <b>auto-wait absorbs slowness</b>, while a <b>down backend fails the test</b> (and a retry will not help).</p>` },
    { h: 'Component, visual regression and accessibility testing', p: `
      <p><b>Component testing in a real browser.</b> Mount one component in a real browser without starting the whole app. Cypress has official Angular component testing (<code>cy.mount(Component, { componentProperties: {...}, providers: [...] })</code>); Vitest browser mode can run TestBed specs in a real browser; Storybook interaction tests (<code>play</code> functions) test components in stories. Use it for layout-dependent widgets.</p>
      <p><b>Visual regression.</b> Take a screenshot, compare it with an approved baseline, fail on differences.</p>
<pre><code>// Playwright built-in screenshot comparison
test('product card looks right', async ({ page }) =&gt; {
  await page.goto('/products/mug');
  await expect(page.getByTestId('product-card')).toHaveScreenshot('product-card.png', { maxDiffPixelRatio: 0.01 });
});
// first run creates the baseline; commit it. Update with: npx playwright test --update-snapshots</code></pre>
      <ul>
        <li><b>Stabilise first:</b> freeze time and random data, disable animations (<code>animations: 'disabled'</code>), wait for fonts and images, mask dynamic regions (<code>mask: [locator]</code>), run on <b>one fixed OS/browser image</b> (a Docker image in CI), since fonts and anti-aliasing differ per OS.</li>
        <li><b>Where:</b> a small set of key pages and a component gallery (Storybook). Hosted services (Chromatic, Percy, Applitools) add review workflows and cross-browser rendering; Playwright's own comparison is free and fine for many teams.</li>
        <li><b>Cost:</b> baselines churn when design changes; review diffs like code.</li>
      </ul>
      <p><b>Accessibility testing.</b> Automated tools find roughly a third to half of accessibility problems (missing names, contrast, ARIA misuse); they do not replace keyboard and screen-reader checks, but they are cheap and catch regressions. <b>axe-core</b> is the engine; use it in e2e with <code>@axe-core/playwright</code>, in component tests with <code>jest-axe</code>/<code>vitest-axe</code>, and in Storybook with the a11y addon. <b>angular-eslint</b> has template accessibility rules (<code>@angular-eslint/template/alt-text</code>, <code>label-has-associated-control</code>, <code>click-events-have-key-events</code>...) that run at lint time, the cheapest layer.</p>
<pre><code>import AxeBuilder from '@axe-core/playwright';

test('home page has no detectable a11y violations', async ({ page }) =&gt; {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations).toEqual([]);
});</code></pre>` },
    { h: 'Contract testing and API mocks', p: `
      <p>Frontend and backend teams break each other by changing the API shape. <b>Contract testing</b> verifies the agreement without running both systems together.</p>
      <table><tr><th>Approach</th><th>How</th><th>Pros / cons</th></tr>
      <tr><td><b>Generated client from OpenAPI</b></td><td>Generate TypeScript types/clients from the backend's OpenAPI spec (<code>openapi-typescript</code>, <code>ng-openapi-gen</code>); compile errors when the API changes</td><td>Cheap, catches shape changes at build time; does not test behaviour</td></tr>
      <tr><td><b>Consumer-driven contracts (Pact)</b></td><td>Frontend tests record the requests/responses it expects into a pact file; the backend CI verifies it can satisfy them</td><td>Strong guarantee, more setup and process</td></tr>
      <tr><td><b>Schema validation in tests</b></td><td>Validate mocked and real responses against the OpenAPI/JSON schema (Zod, Ajv)</td><td>Keeps mocks honest</td></tr>
      <tr><td><b>Mock service worker (MSW)</b></td><td>Intercepts requests at the network layer with handlers shared by unit, component and e2e tests, and by dev mode</td><td>One set of mocks everywhere; keep them in sync with the contract</td></tr></table>
      <p>A practical combination: generate types from OpenAPI, share MSW handlers across tests, and add Pact only for APIs owned by other teams where breakage is costly.</p>` },
    { h: 'Flaky tests: causes and cures', p: `
      <p>A <b>flaky</b> test passes and fails without a code change. Tolerating them destroys trust: people re-run until green and real failures hide. Common causes and fixes:</p>
      <table><tr><th>Cause</th><th>Cure</th></tr>
      <tr><td>Race: asserting before the UI updated; fixed sleeps</td><td>Web-first assertions with auto-retry; wait on responses or URL; no <code>waitForTimeout</code></td></tr>
      <tr><td>Shared data between tests (a record created by test A is changed by B)</td><td>Unique data per test (generated ids), create via API in the test, clean up or use a fresh database/schema per worker</td></tr>
      <tr><td>Test order dependence</td><td><code>fullyParallel</code> locally to expose it; each test independent</td></tr>
      <tr><td>Unstable environment: slow shared staging, rate limits, third parties</td><td>Mock third parties; dedicated test environment; seed data</td></tr>
      <tr><td>Animations and transitions</td><td>Disable animations in test mode (a CSS or config flag)</td></tr>
      <tr><td>Time and random (dates, "today" tests)</td><td>Fix the clock (<code>page.clock</code>) and seeds</td></tr>
      <tr><td>Hydration races on SSR apps</td><td>Wait for an "interactive" signal before clicking</td></tr>
      <tr><td>Resource starvation in CI</td><td>Fewer workers on small runners; check CPU; use traces to see slow steps</td></tr></table>
      <p><b>Process:</b> keep <code>retries: 1-2</code> in CI to stay unblocked <b>and report which tests needed a retry</b> (Playwright marks them "flaky"); track flaky rate; <b>quarantine</b> (tag and move out of the blocking set) a test that flakes more than a couple of times, file a ticket with an owner and a deadline; use traces (<code>trace: 'on-first-retry'</code>) to diagnose; repeat suspects with <code>--repeat-each=20</code> to reproduce.</p>` },
    { h: 'CI setup and a testing strategy for a big app', p: `
      <p><b>CI essentials</b> (GitHub Actions style; the same ideas apply to Azure Pipelines or GitLab):</p>
<pre><code>name: e2e
on: [pull_request]
jobs:
  e2e:
    runs-on: ubuntu-latest
    strategy: { fail-fast: false, matrix: { shard: [1, 2, 3, 4] } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx ng build
      - run: npx playwright test --shard=\${{ matrix.shard }}/4
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: traces-\${{ matrix.shard }}, path: test-results }</code></pre>
      <ul>
        <li><b>Test the production build</b> (<code>ng build</code> then a static server or the SSR server), not <code>ng serve</code>.</li>
        <li><b>Cache</b> npm and the Playwright browsers; <b>shard</b> across machines; <b>cancel</b> superseded runs on the same branch.</li>
        <li><b>Run tiers:</b> on every PR: lint, unit, component, a smoke e2e set (2-5 minutes); nightly or on merge: the full e2e, cross-browser, visual and accessibility suites; after deploy: a few smoke tests against the real environment.</li>
        <li><b>Artifacts:</b> upload traces, screenshots and the HTML report on failure.</li>
      </ul>
      <p><b>Strategy for a big app (many teams, hundreds of screens):</b></p>
      <ol>
        <li><b>Own the pyramid per feature team:</b> each team owns unit, component and its journeys; a small platform group owns the e2e framework, fixtures, CI and flaky tracking.</li>
        <li><b>Tag tests</b> (<code>@smoke</code>, <code>@critical</code>, <code>@visual</code>) and run by tag per stage.</li>
        <li><b>Test data strategy:</b> seed endpoints or factories to create data via API; no dependence on a hand-maintained shared environment.</li>
        <li><b>Affected-only runs</b> in a monorepo (Nx <code>affected</code>) so a PR runs tests for what it touched.</li>
        <li><b>Shared libraries of harnesses and page objects</b> in the design-system repo.</li>
        <li><b>Quality gates:</b> unit coverage on changed lines, a11y violations budget, visual diffs reviewed, flaky rate under a threshold, e2e duration budget.</li>
        <li><b>Contract tests</b> at team boundaries (OpenAPI/Pact) so teams can deploy independently.</li>
      </ol>` },
  ],
  terms: [
    ['End-to-end (e2e) test', 'A test that drives the real, built app in a real browser like a user.'],
    ['Playwright', 'Microsoft browser automation and test framework (<code>@playwright/test</code>) with auto-wait, parallel workers and tracing.'],
    ['Cypress', 'Browser test runner that runs next to the app; also offers component testing for Angular.'],
    ['Protractor', 'The old Angular e2e tool; end of life.'],
    ['Auto-waiting', 'Automatically waiting for elements to be actionable before acting, and retrying assertions until they pass or time out.'],
    ['Locator', 'A recipe to find elements (<code>getByRole</code>, <code>getByText</code>); evaluated fresh at each action.'],
    ['Browser context', 'An isolated browser profile (cookies, storage) created per test.'],
    ['Trace', 'A recording of a test run (DOM snapshots, network, console) for debugging.'],
    ['Flaky test', 'A test that sometimes passes and sometimes fails with no code change.'],
    ['Quarantine', 'Moving a flaky test out of the blocking suite until it is fixed.'],
    ['Visual regression', 'Comparing screenshots against approved baselines to detect unintended UI changes.'],
    ['axe-core', 'Open-source accessibility rules engine used by many tools (<code>@axe-core/playwright</code>).'],
    ['Contract test', 'A test that verifies two systems agree on an interface (OpenAPI, Pact) without running both together.'],
    ['Pact', 'Consumer-driven contract testing tool: consumers record expectations, providers verify them.'],
    ['Sharding', 'Splitting the test suite across several machines to run in parallel.'],
    ['MSW', 'Mock Service Worker: intercepts network requests with shared mock handlers.'],
  ],
  links: [
    ['angular.dev: End-to-end testing', 'https://angular.dev/tools/cli/end-to-end'],
    ['Playwright docs', 'https://playwright.dev/docs/intro'],
    ['Playwright: best practices', 'https://playwright.dev/docs/best-practices'],
    ['Playwright: accessibility testing', 'https://playwright.dev/docs/accessibility-testing'],
    ['Cypress: Angular component testing', 'https://docs.cypress.io/app/component-testing/angular/overview'],
    ['axe-core', 'https://github.com/dequelabs/axe-core'],
    ['Pact', 'https://docs.pact.io'],
    ['Storybook for Angular', 'https://storybook.js.org/docs/get-started/frameworks/angular'],
  ],
  related: ['unit-testing', 'accessibility', 'monorepo-microfrontends', 'deploy-hosting', 'hydration', 'http-client'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'ci', title: 'E2E in CI: shards, retries, traces', vb: [360, 560],
      labels: { sent: 'test runs', done: 'passed', waiting: 'waiting', retry: 'retries', dlq: 'failed (trace saved)', failed: 'dropped' },
      desc: 'A pull request builds the app, serves it, and fans the e2e suite out to <b>shards</b>. Each worker runs tests in a fresh browser context against the app and its API. A failing test is <b>retried</b>; a persistent failure saves a <b>trace</b> and fails the PR. Slow shards and a flaky or down backend are the usual troubles.',
      normal: 'Normal day: shards keep up, tests pass; a few are retried.',
      zones: [{ label: 'CI runners', x: 8, y: 80, w: 344, h: 290, tone: 'net' }, { label: 'Test environment', x: 8, y: 380, w: 344, h: 110, tone: 'ext' }],
      nodes: [
        { id: 'pr', label: 'Pull request', sub: 'push', icon: '🔀', x: 180, y: 44, kind: 'source', rate: 1.5,
          info: { what: 'A change that triggers the e2e job (or only affected tests in a monorepo).' } },
        { id: 'build', label: 'Build + serve', sub: 'ng build, static', icon: '🏗️', x: 180, y: 120, conc: 3, cap: 6,
          info: { what: 'Production build served locally (or from a preview deployment). Playwright\'s <code>webServer</code> option starts it.' } },
        { id: 'shard', label: 'Shard router', sub: '1/4 ... 4/4', icon: '🔀', x: 180, y: 194, fanout: false, conc: 6, cap: 12,
          info: { what: 'Splits the test files across machines (<code>--shard=i/n</code>).', how: ['More shards = faster, more cost'] } },
        { id: 'w1', label: 'Worker A', sub: 'browser context', icon: '🎭', x: 80, y: 280, w: 100, conc: 2, cap: 2, retries: 2, retryDelay: 0.5,
          info: { what: 'Runs tests in isolated contexts. A failed test is retried (<code>retries: 2</code> in CI) and reported as flaky if it then passes.', how: ['Trace on first retry'], breaks: ['Shared data between tests causes flakes'], see: 'e2e-testing' } },
        { id: 'w2', label: 'Worker B', sub: 'browser context', icon: '🎭', x: 280, y: 280, w: 100, conc: 2, cap: 2, retries: 2, retryDelay: 0.5,
          info: { what: 'Another shard. Same behaviour, parallel.' } },
        { id: 'api', label: 'Test API', sub: 'seeded data', icon: '🗄️', x: 180, y: 430, kind: 'ext', conc: 4, cap: 4,
          info: { what: 'The backend the app talks to: a dedicated test environment with seeded data, or mocks via <code>page.route</code>/MSW.', breaks: ['Down or slow: tests fail or time out; retries do not help'] } },
        { id: 'green', label: 'Passed', sub: 'report + artifacts', icon: '✅', x: 290, y: 520, kind: 'store', conc: 20, cap: 40,
          info: { what: 'HTML report uploaded; PR check turns green.' } },
        { id: 'red', label: 'Failed + trace', sub: 'trace.zip saved', icon: '🔴', x: 70, y: 520, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Persistent failures. The trace (DOM snapshots, network, console) is uploaded as an artifact for debugging.' } },
      ],
      links: [
        { from: 'pr', to: 'build' },
        { from: 'build', to: 'shard' },
        { from: 'shard', to: 'w1', w: 1 },
        { from: 'shard', to: 'w2', w: 1 },
        { from: 'w1', to: 'api', sync: true, label: 'HTTP' },
        { from: 'w2', to: 'api', sync: true, bend: -20 },
        { from: 'api', to: 'green', via: [[250, 470]] },
        { from: 'w1', to: 'red', fail: true, via: [[20, 280], [20, 520]] },
        { from: 'w2', to: 'red', fail: true, via: [[340, 330], [180, 340], [120, 520]] },
      ],
      scenarios: [
        { id: 'apidown', label: 'Test API down', down: ['api'], desc: '<b>The test environment is down.</b> Every test fails; retries do not help and traces show network errors. Fix: health-check the environment before starting, mock third parties, seed per run.' },
        { id: 'slowapi', label: 'Slow API', slow: { api: 0.2 }, desc: '<b>The API responds slowly.</b> Auto-waiting absorbs it (tests still pass) but the run takes longer; workers queue. Watch for timeouts at 30 s and tune shards.' },
        { id: 'prs', label: 'Many PRs ×3', load: 3, desc: '<b>Busy afternoon.</b> The runners saturate. Cancel superseded runs, run only affected tests on PRs, keep the full suite for merge/nightly.' },
      ],
    },
    {
      id: 'driver', title: 'How a Playwright action reaches the app', vb: [360, 500],
      labels: { sent: 'actions', done: 'actions done', waiting: 'waiting', retry: 'retries', dlq: 'timeouts', failed: 'dropped' },
      desc: 'Each <code>click()</code> goes from the test (Node) over a protocol connection into the browser, passes <b>actionability checks</b> (retried until true or timeout), then becomes a real input event for your Angular app, which updates the DOM. An assertion then <b>retries</b> until the DOM matches.',
      normal: 'Normal day: actions pass their checks and complete.',
      zones: [{ label: 'Node test process', x: 8, y: 8, w: 344, h: 130, tone: 'ext' }, { label: 'Browser (context per test)', x: 8, y: 150, w: 344, h: 270, tone: 'net' }],
      nodes: [
        { id: 'test', label: 'Test code', sub: 'await page.click()', icon: '📝', x: 180, y: 44, kind: 'source', rate: 1.5,
          info: { what: 'Your spec. Each <code>await</code> is one command to the browser.' } },
        { id: 'runner', label: 'Playwright', sub: 'protocol client', icon: '🎭', x: 180, y: 112, conc: 4, cap: 10,
          info: { what: 'Sends commands over a WebSocket/pipe to the browser and receives results.' } },
        { id: 'check', label: 'Actionability', sub: 'visible, stable...', icon: '🔎', x: 180, y: 190, conc: 4, cap: 6,
          info: { what: 'Waits for the element to be attached, visible, stable (not animating), enabled, and not covered. Retries until the timeout.', how: ['This is why you rarely need sleeps'] } },
        { id: 'input', label: 'Input event', sub: 'trusted click/key', icon: '👆', x: 180, y: 264, conc: 6, cap: 12,
          info: { what: 'A real browser input event dispatched at the element, like a user.' } },
        { id: 'app', label: 'Angular app', sub: 'router, signals, HTTP', icon: '🅰️', x: 180, y: 338, w: 110, conc: 3, cap: 5,
          info: { what: 'Handles the event, runs change detection and HTTP, updates the DOM.', see: 'performance' } },
        { id: 'dom', label: 'DOM state', sub: 'what the user sees', icon: '🧱', x: 280, y: 400, w: 96, kind: 'store', conc: 10, cap: 20,
          info: { what: 'The result. <code>expect(locator).toHaveText(...)</code> re-reads this until it matches.' } },
        { id: 'timeout', label: 'Timeout', sub: 'trace saved', icon: '⏱️', x: 80, y: 400, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'If a check or assertion never succeeds within the timeout, the test fails with a message naming the locator and the last observed state.' } },
        { id: 'api', label: 'API', sub: 'real or mocked', icon: '🌐', x: 60, y: 338, w: 80, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'Backend the app calls; can be replaced with <code>page.route</code> mocks.' } },
      ],
      links: [
        { from: 'test', to: 'runner', label: 'command' },
        { from: 'runner', to: 'check' },
        { from: 'check', to: 'input' },
        { from: 'input', to: 'app' },
        { from: 'app', to: 'api', sync: true, bend: 0 },
        { from: 'app', to: 'dom' },
        { from: 'check', to: 'timeout', fail: true, label: 'never ready', via: [[80, 190]] },
      ],
      scenarios: [
        { id: 'slowapp', label: 'Slow app', slow: { app: 0.25, api: 0.3 }, desc: '<b>The app or API is slow.</b> Actions wait; with auto-waiting the test still passes but takes longer. Sleep-based tests would fail here.' },
        { id: 'covered', label: 'Element never ready', down: ['input'], desc: '<b>The click target is never actionable</b> (covered by an overlay, disabled). The check retries until the timeout, and the trace shows the covering element.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'A PR through the e2e job', diagram: 'ci',
      steps: [
        { t: 'Build the production app', links: ['pr>build'], d: '<p><code>ng build</code> and serve the output (or deploy a preview). Testing the production build catches AOT and budget problems too.</p>' },
        { t: 'Shard the suite', links: ['build>shard'], d: '<p><code>--shard=i/n</code> splits test files across machines; add machines to cut wall-clock time.</p>' },
        { t: 'Workers run tests', links: ['shard>w1', 'shard>w2'], d: '<p>Each test gets a fresh browser context; <code>fullyParallel</code> lets tests inside a file run concurrently.</p>' },
        { t: 'Tests hit the API', links: ['w1>api', 'w2>api'], d: '<p>A seeded test environment, or mocked routes. Data is created per test via API so tests do not interfere.</p>', warn: 'A shared, hand-edited staging environment is the top cause of flakes.' },
        { t: 'Retries and traces', links: ['w1>red', 'w2>red'], d: '<p>A failure is retried (<code>retries: 2</code>); the retry records a trace. A pass on retry is reported as <b>flaky</b>, a failure on all attempts fails the job.</p>' },
        { t: 'Report', links: ['api>green'], d: '<p>The HTML report and traces are uploaded as artifacts; the PR gets a check result.</p>' },
      ],
    },
    {
      title: 'One click, from test to DOM', diagram: 'driver',
      steps: [
        { t: 'The test awaits a command', links: ['test>runner'], d: '<p><code>await page.getByRole("button", { name: "Add" }).click()</code> builds a locator and sends a click command.</p>' },
        { t: 'Actionability checks', links: ['runner>check'], d: '<p>In the page, Playwright checks the element is attached, visible, stable, enabled and receives pointer events at its centre. It retries until all are true.</p>' },
        { t: 'A real input event', links: ['check>input'], d: '<p>The browser dispatches a trusted click event, not a synthetic <code>dispatchEvent</code>.</p>' },
        { t: 'Angular handles it', links: ['input>app', 'app>api'], d: '<p>The template listener runs, signals change, change detection updates the DOM, HTTP may be called.</p>' },
        { t: 'Assertion retries on the DOM', links: ['app>dom'], d: '<p><code>await expect(locator).toHaveText("1")</code> polls until it matches or the timeout is reached.</p>', tip: 'This replaces sleeps: wait for the result, not for time.' },
        { t: 'If it never becomes ready', links: ['check>timeout'], d: '<p>The test fails with the last state and a trace. Common reasons: an overlay covers the element, it is disabled until data loads, or the locator is wrong.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Tools and layers for the "above unit tests" part of the strategy. Combine: functional e2e + component + visual + a11y + contract.',
    cols: ['', 'Playwright', 'Cypress', 'Selenium / WebdriverIO', 'Browser component tests', 'Visual regression', 'a11y (axe)', 'Contract (Pact / OpenAPI)'],
    rows: [
      ['Tests', 'Whole journeys, multi-browser', 'Journeys + Angular component tests', 'Journeys, broad browser/device grid', 'One component in a real browser', 'Pixels of pages/components', 'WCAG rule violations', 'API shape agreement'],
      ['Speed', 'Seconds, parallel', 'Seconds', 'Slower', 'Fast', 'Seconds', 'Fast', 'Fast'],
      ['Flake risk', 'Low with auto-wait', 'Low-medium', 'Higher', 'Low', 'Medium (rendering diffs)', 'Low', 'Low'],
      ['Setup effort', 'Low', 'Low', 'Medium-high', 'Medium', 'Medium (stable environment)', 'Low', 'Medium-high (process)'],
      ['Best for', 'Critical paths, cross-browser', 'Teams that like its runner/debugger', 'Legacy suites, device clouds', 'Overlays, drag and drop, virtual scroll', 'Design-system and key pages', 'Every page, as a safety net', 'Team boundaries, third-party APIs'],
    ],
    best: [
      { name: 'Playwright', when: '<b>Recommended default</b> for new Angular e2e: auto-wait, parallel, traces, WebKit/Firefox/Chromium.' },
      { name: 'Cypress', when: 'The team already knows it, or wants official Angular component testing and its interactive runner.' },
      { name: 'Selenium / WebdriverIO', when: 'You must run on a real-device cloud or reuse an existing Java/C# test ecosystem.' },
      { name: 'Browser component tests', when: 'A widget depends on real layout or focus; run it without the whole app.' },
      { name: 'Visual regression', when: 'A design system or marketing pages where unintended visual change is costly.' },
      { name: 'axe accessibility checks', when: 'Always: run on key pages in e2e and on components in Storybook; lint templates with angular-eslint.' },
      { name: 'Contract tests', when: 'Separate teams own frontend and API; you want independent deployment.' },
    ],
  },
  decide: {
    title: 'What kind of test do I add?', start: 'q1',
    nodes: {
      q1: { q: 'What are you worried about?', a: [['A user journey across pages and the backend', 'q2'], ['A widget\'s layout or interaction', 'rComp'], ['The page looking different', 'rVisual'], ['Accessibility regressions', 'rAxe'], ['Backend changing its responses', 'rContract']] },
      q2: { q: 'Is it one of the <b>top 10 most valuable</b> journeys (sign-in, checkout, booking)?', a: [['Yes', 'rE2e'], ['No', 'rLower']] },
      rE2e: { r: 'Playwright e2e test', why: 'Role-based locators, web-first assertions, API-seeded data, trace on retry. Keep the suite small.' },
      rLower: { r: 'Component test with faked HTTP', why: 'Cover the variants in a component or API test (milliseconds), not through the whole UI.' },
      rComp: { r: 'Browser component test (Cypress CT / Vitest browser)', why: 'Real layout and events for one component without the whole app.' },
      rVisual: { r: 'Visual regression (Playwright screenshots or Storybook + a service)', why: 'Stabilise time, data and fonts; review diffs like code.' },
      rAxe: { r: 'axe checks in e2e/Storybook + angular-eslint template rules', why: 'Cheap, catches regressions; still do manual keyboard and screen reader passes.' },
      rContract: { r: 'OpenAPI-generated types plus Pact for cross-team APIs', why: 'Catch breaking changes in the build, not in production.' },
    },
  },

  // ---------------------------------------------------------------- budget (money)
  cost: {
    intro: 'Rough monthly <b>CI cost</b> of an e2e suite, and what sharding and a smaller suite do to it. Prices are approximate list prices (USD) for hosted Linux runners and a test cloud; edit them. Developer waiting time is often the bigger cost than the minutes.',
    inputs: [
      { id: 'runs', label: 'e2e runs per month (PRs + merges + nightly)', min: 50, max: 20000, val: 1500, log: true, unit: 'runs' },
      { id: 'mins', label: 'Suite time on ONE machine', min: 2, max: 120, val: 24, log: true, unit: 'min' },
      { id: 'shards', label: 'Shards (machines in parallel)', min: 1, max: 16, val: 4, unit: 'shards' },
      { id: 'browsers', label: 'Browsers per run', min: 1, max: 3, val: 1, unit: 'browsers' },
      { id: 'dev', label: 'Developers waiting on the pipeline', min: 1, max: 200, val: 20, unit: 'devs' },
    ],
    plans: [
      { name: 'Hosted runners, 1 machine', note: 'about 0.008 USD per minute', items: [
        { label: 'Runner minutes', unit: 'min', price: 0.008, qty: v => v.runs * v.mins * v.browsers },
        { label: 'Developer wait (suite minutes x 0.5 h per 60 x 40 USD/h, 20 percent of runs block someone)', unit: 'USD-ish', price: 1, qty: v => v.runs * 0.2 * v.mins / 60 * 40 },
      ] },
      { name: 'Hosted runners, sharded', note: 'same total minutes, shorter wait (plus about 1.5 min setup per shard)', items: [
        { label: 'Runner minutes (suite + setup per shard)', unit: 'min', price: 0.008, qty: v => v.runs * (v.mins + 1.5 * v.shards) * v.browsers },
        { label: 'Developer wait (shorter)', unit: 'USD-ish', price: 1, qty: v => v.runs * 0.2 * (v.mins / v.shards + 1.5) / 60 * 40 },
      ] },
      { name: 'Self-hosted runners (VMs)', note: 'about 70 USD per month per 4 vCPU machine, shards run in parallel on them', items: [
        { label: 'Machines (one per shard)', unit: 'machine', price: 70, qty: v => v.shards },
        { label: 'Developer wait (shorter)', unit: 'USD-ish', price: 1, qty: v => v.runs * 0.2 * (v.mins / v.shards + 1) / 60 * 40 },
      ] },
      { name: 'Smaller suite: pyramid fix (40% of the time) + sharded', note: 'move variants down to component/API tests', items: [
        { label: 'Runner minutes', unit: 'min', price: 0.008, qty: v => v.runs * (v.mins * 0.4 + 1.5 * v.shards) * v.browsers },
        { label: 'Developer wait', unit: 'USD-ish', price: 1, qty: v => v.runs * 0.2 * (v.mins * 0.4 / v.shards + 1.5) / 60 * 40 },
      ] },
    ],
    tips: [
      'Runner minutes are usually small; <b>engineer waiting time</b> and flaky re-runs dominate. Optimise wall-clock time.',
      'Sharding shortens the wait but adds setup per shard (install, build, browser start); cache aggressively.',
      'Cross-browser on every PR multiplies cost: run Chromium on PRs, add Firefox/WebKit nightly.',
      'The cheapest minute is a test you did not need: move variants to component tests.',
      'Cancel superseded runs on the same branch; run only affected tests in a monorepo.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'Why auto-waiting beats sleeping',
      desc: 'A fake page shows a message after a variable delay (5 to 45 ms, scaled down). Test A "sleeps" 20 ms then checks: it is <b>flaky</b>, passing only for fast responses. Test B uses a <code>waitFor</code> helper that polls until the condition is true or a timeout: it always passes. That is exactly the difference between <code>waitForTimeout</code> and Playwright\'s retrying assertions.',
      try: ['Run and compare the pass counts for A and B.', 'Set the poll timeout to 10 ms and see B start to fail for slow responses.', 'Change the sleep to 60 ms: A passes but is always slow.', 'Add a delay of 200 ms and see what timeout you need.'],
      code: `import { Component, signal } from '@angular/core';

const delays = [5, 15, 25, 35, 45, 10, 40, 20];

function fakePage(delay: number) {
  let text = '';
  setTimeout(() => (text = 'Saved!'), delay);
  return { text: () => text };
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function waitFor(cond: () => boolean, timeout = 200, step = 2) {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > timeout) throw new Error('timeout');
    await sleep(step);
  }
}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="run()" [disabled]="busy()">Run 8 tests each way</button>
    <p>A (fixed sleep 20 ms): {{ a() }} / 8 passed</p>
    <p>B (waitFor, auto-retry): {{ b() }} / 8 passed</p>
  \`,
})
export class App {
  a = signal(0); b = signal(0); busy = signal(false);
  async run() {
    this.busy.set(true); this.a.set(0); this.b.set(0);
    for (const d of delays) {
      const pa = fakePage(d); await sleep(20);
      if (pa.text() === 'Saved!') this.a.update(n => n + 1);
      const pb = fakePage(d);
      try { await waitFor(() => pb.text() === 'Saved!'); this.b.update(n => n + 1); } catch {}
    }
    this.busy.set(false);
  }
}` },
    {
      title: 'A mini accessibility audit (axe in miniature)',
      desc: 'A tiny rule engine scans a rendered "page" for common problems that axe also reports: images without <code>alt</code>, buttons and links without an accessible name, form fields without a label. Fix the markup and the violation count goes down. Real tools (<code>@axe-core/playwright</code>) have hundreds of rules, including contrast and ARIA.',
      try: ['Run the audit and read the 4 violations.', 'Add <code>alt</code> to the image and re-run.', 'Add <code>aria-label</code> to the icon button.', 'Wrap the input in a <code>&lt;label&gt;</code> or add <code>for/id</code>.'],
      code: `import { Component, signal, ElementRef, inject } from '@angular/core';

function audit(root: HTMLElement): string[] {
  const out: string[] = [];
  root.querySelectorAll('img').forEach(i => { if (!i.hasAttribute('alt')) out.push('img: missing alt (' + (i.getAttribute('src') || '') + ')'); });
  root.querySelectorAll('button').forEach(b => {
    const name = (b.textContent || '').trim() || b.getAttribute('aria-label');
    if (!name) out.push('button: no accessible name');
  });
  root.querySelectorAll('a').forEach(a => {
    if (!((a.textContent || '').trim() || a.getAttribute('aria-label'))) out.push('link: no accessible name');
  });
  root.querySelectorAll('input').forEach(i => {
    const labelled = i.getAttribute('aria-label') || i.closest('label') || (i.id && root.querySelector('label[for="' + i.id + '"]'));
    if (!labelled) out.push('input: no label');
  });
  return out;
}

@Component({
  selector: 'app-root',
  template: \`
    <div #page>
      <img src="hero.png" width="60" height="30">
      <button>🔍</button>
      <a href="/cart"><svg width="12" height="12"></svg></a>
      <input type="text" placeholder="Search">
      <button>Buy now</button>
    </div>
    <button (click)="run()">Run audit</button>
    <p><b>{{ violations().length }}</b> violation(s)</p>
    <ul>@for (v of violations(); track v) { <li>{{ v }}</li> }</ul>
  \`,
})
export class App {
  private host = inject(ElementRef);
  violations = signal<string[]>([]);
  run() { this.violations.set(audit((this.host.nativeElement as HTMLElement).querySelector('div')!)); }
}` },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Add Playwright to an Angular shop app: a smoke journey, an API-seeded login, an axe check, a visual snapshot and a sharded CI job.',
    arch: 'Angular CLI app, <code>@playwright/test</code>, <code>@axe-core/playwright</code>, GitHub Actions style CI with sharding, traces uploaded on failure.',
    verify: [
      '<code>npx playwright test</code> passes locally and generates an HTML report.',
      'Deliberately breaking a button label fails the test and produces a trace you can open.',
      'The axe test fails when you remove an <code>alt</code> attribute.',
      'The visual snapshot test fails on a CSS change and passes after <code>--update-snapshots</code>.',
      'CI runs 4 shards and uploads traces only on failure.',
    ],
    steps: [
      { t: 'Install Playwright', d: 'The CLI can add it; or install directly.',
        shell: 'ng e2e                      # the CLI asks which e2e package to add (choose Playwright if offered)\n# or manually:\nnpm init playwright@latest   # accept tests folder "e2e", add GitHub Actions: no\nnpm install -D @axe-core/playwright' },
      { t: 'Configure the app server', d: 'Start the app automatically and keep CI settings.',
        config: `// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['html'], ['list']],
  use: { baseURL: 'http://localhost:4200', trace: 'on-first-retry' },
  webServer: { command: 'npm start', url: 'http://localhost:4200', reuseExistingServer: !process.env['CI'] },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});` },
      { t: 'Write a smoke journey', d: 'Role-based locators and web-first assertions; no sleeps.',
        code: `// e2e/smoke.spec.ts
import { test, expect } from '@playwright/test';

test('home page shows products and the cart works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Shop' })).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.getByTestId('cart-count')).toHaveText('1');
});` },
      { t: 'Sign in once, reuse the session', d: 'A setup test saves storage state; other tests reuse it.',
        code: `// e2e/auth.setup.ts
import { test as setup } from '@playwright/test';
setup('sign in', async ({ request, context }) => {
  const res = await request.post('/api/login', { data: { user: 'demo', password: 'demo' } });
  await context.addCookies([{ name: 'session', value: (await res.json()).token, url: 'http://localhost:4200' }]);
  await context.storageState({ path: 'e2e/.auth/user.json' });
});
// then in config: projects: [{ name: 'setup', testMatch: /auth\\.setup\\.ts/ }, { name: 'app', dependencies: ['setup'], use: { storageState: 'e2e/.auth/user.json' } }]` },
      { t: 'Accessibility and visual checks', d: 'Cheap extra layers on key pages.',
        code: `// e2e/quality.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('home has no a11y violations', async ({ page }) => {
  await page.goto('/');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(r.violations).toEqual([]);
});

test('home looks the same', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveScreenshot('home.png', { animations: 'disabled', maxDiffPixelRatio: 0.01 });
});` },
      { t: 'Run in CI with shards', d: 'Four machines, traces on failure only.',
        config: `# .github/workflows/e2e.yml
name: e2e
on: [pull_request]
jobs:
  e2e:
    runs-on: ubuntu-latest
    strategy: { fail-fast: false, matrix: { shard: [1, 2, 3, 4] } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test --shard=\${{ matrix.shard }}/4
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: results-\${{ matrix.shard }}, path: test-results }` },
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Fixed sleeps', symptom: 'Tests pass locally, fail in CI, or are painfully slow.', cause: '<code>waitForTimeout</code> or <code>setTimeout</code> guesses the delay.', fix: 'Wait for a condition: web-first <code>expect</code>, <code>waitForResponse</code>, <code>toHaveURL</code>.' },
    { t: 'Shared test data', symptom: 'Tests fail only when run together or in parallel.', cause: 'Tests read and modify the same records in a shared environment.', fix: 'Create unique data per test through the API; isolate per worker; clean up.' },
    { t: 'Selecting by CSS class', symptom: 'A styling refactor breaks 40 tests.', cause: 'Locators tied to presentation.', fix: '<code>getByRole</code>, <code>getByLabel</code>, <code>getByTestId</code>; keep test ids stable.' },
    { t: 'Clicking before hydration (SSR)', symptom: 'A click does nothing, test fails randomly.', cause: 'The page is visible before Angular is interactive.', fix: 'Enable event replay, and/or wait for an interactive flag set in <code>afterNextRender</code> before acting.' },
    { t: 'Everything is an e2e test', symptom: 'The pipeline takes an hour and people ignore failures.', cause: 'Variants and validation covered through the UI.', fix: 'Pyramid: component tests with fake HTTP for variants; e2e for journeys only.' },
    { t: 'Testing against a shared staging site', symptom: 'Random failures when others deploy or edit data.', cause: 'No control over the environment.', fix: 'Ephemeral preview environments, seeded databases or mocked backends via <code>page.route</code>/MSW.' },
    { t: 'Visual diffs from fonts and OS', symptom: 'Screenshots differ between laptops and CI.', cause: 'Different fonts, anti-aliasing, GPU.', fix: 'Generate and compare baselines in the same Docker image/OS; disable animations; mask dynamic areas.' },
    { t: 'Infinite retries hide flakiness', symptom: 'Builds are green but slow and unreliable.', cause: 'High retry counts and no tracking of "passed on retry".', fix: 'Retries 1-2, report flaky tests, quarantine and fix with owners.' },
    { t: 'Skipping accessibility until the end', symptom: 'A big audit finds hundreds of issues.', cause: 'No automated checks earlier.', fix: 'angular-eslint template rules, axe in e2e and Storybook from the start; manual keyboard checks per feature.' },
  ],
  checklist: [
    'The e2e suite covers a small list of critical journeys (written down) and nothing more.',
    'Locators use roles, labels or test ids; no fixed sleeps.',
    'Each test creates and owns its data and runs in a fresh browser context.',
    'Authentication is done once through the API and the state reused.',
    'CI tests the production build, shards the suite and uploads traces on failure.',
    'Flaky tests are tracked, quarantined and owned; retries are limited.',
    'axe checks run on key pages and templates are linted for accessibility.',
    'Visual baselines are generated in the same environment as CI and reviewed like code.',
    'API contracts (OpenAPI types / Pact) protect team boundaries.',
  ],
  quiz: [
    { q: 'Which tool is recommended by default for new Angular e2e tests today?', a: ['Protractor', 'Playwright', 'Karma', 'Jest'], c: 1, why: 'Protractor is end of life; Playwright (or Cypress) are the common choices, with Playwright as the usual default.' },
    { q: 'What replaces fixed sleeps in Playwright?', a: ['A bigger timeout', 'Auto-waiting actions and retrying web-first assertions', 'Disabling animations only', 'Running tests twice'], c: 1, why: 'Actions wait for actionability and <code>expect(locator)</code> retries until it passes or times out.' },
    { q: 'Which locator is best by default?', a: ['A CSS class', '<code>getByRole</code> with an accessible name', 'An XPath index', 'The element\'s inner HTML'], c: 1, why: 'Role-based locators match how users and assistive tech see the page.' },
    { q: 'A test fails once in twenty runs with no code change. What is it?', a: ['A slow test', 'A flaky test', 'A visual test', 'A contract test'], c: 1, why: 'Fix the cause (race, shared data, environment), quarantine if needed, do not just retry forever.' },
    { q: 'What do automated axe checks reliably give you?', a: ['A full accessibility guarantee', 'Cheap detection of many common issues and regressions', 'Screen reader testing', 'Visual comparison'], c: 1, why: 'They find a large share of detectable issues but do not replace keyboard and screen-reader testing.' },
    { q: 'Why test the production build in e2e CI?', a: ['It is smaller', 'It reveals AOT, budget and optimisation problems and matches what users get', 'It starts faster', 'It disables hydration'], c: 1, why: 'Dev server behaviour differs from the optimised build.' },
    { q: 'What is the purpose of sharding?', a: ['Encrypting tests', 'Splitting the suite across machines to cut wall-clock time', 'Isolating browsers', 'Recording traces'], c: 1, why: '<code>--shard=i/n</code> runs a slice of the suite per machine.' },
    { q: 'Where should the many data variations of a form be tested?', a: ['Each as a full e2e journey', 'In component or unit tests with faked HTTP', 'Manually only', 'In visual regression'], c: 1, why: 'Move variants down the pyramid: faster and less flaky.' },
  ],
});
