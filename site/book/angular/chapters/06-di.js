BOOK.add({
  id: 'di', part: 6, order: 1, icon: '💉', minutes: 45,
  title: 'Dependency injection in depth',
  tagline: 'Why Angular hands you your collaborators, the four provider types, injection tokens, the injection-context rule, and exactly how a lookup walks the injector tree.',
  summary: '<b>Dependency injection (DI)</b> is how an Angular class gets the other objects it needs (an HTTP client, a cart service, a logger) without creating them itself. You <b>ask</b> with <code>inject(Token)</code>; Angular <b>finds a provider</b> by walking a chain of injectors, builds the object once, caches it and hands it over. It makes code testable, replaceable and tree-shakable.',
  analogy: 'A restaurant kitchen. A cook does not go and buy a knife or open a fridge factory; they say "I need a chopping board" to the kitchen manager (the <b>injector</b>). The manager looks at the cook\'s own station first, then the section, then the main kitchen, then the supplier. If nobody has one, the manager says "we do not stock that" (<code>NG0201</code>). In a test kitchen you can silently swap the real oven for a toy one without changing the recipe.',
  points: [
    'Modern default: <code>private http = inject(HttpClient)</code> as a field. It works in classes <b>and</b> in plain functions (guards, interceptors, factories).',
    '<code>@Injectable({ providedIn: \'root\' })</code> registers a service app-wide <b>and</b> lets the bundler drop it if nothing uses it (tree-shakable). It is the default for most services.',
    'Four provider forms: <code>useClass</code>, <code>useValue</code>, <code>useFactory</code>, <code>useExisting</code>. Same token, different way to produce the value.',
    '<code>InjectionToken</code> names things that are not classes (config, <code>window</code>, an interface). Give it a <code>factory</code> and it needs no provider.',
    '<b>Injection context rule:</b> <code>inject()</code> only works while Angular is constructing something (constructor, field initializer, factory). In a click handler or <code>setTimeout</code> it throws <code>NG0203</code>.',
    'Lookup order: <b>element injectors</b> (node and ancestors) then <b>environment injectors</b> (route, root), then <b>platform</b>, then <code>NullInjector</code> which throws <code>NG0201</code>.',
    'An instance is created <b>lazily</b> on first request and cached <b>per injector</b>: one injector = one singleton per token.',
    'Constructor-parameter injection still works in a real Angular build, but <code>inject()</code> is simpler, infers types and is what new code uses.',
  ],
  read: [
    { h: 'Why dependency injection exists', p: `
      <p>Without DI a class builds its own helpers:</p>
      <pre><code>class OrderList {
  private http = new HttpClient(/* handler, interceptors, XSRF... */);   // hard-wired, hard to test
  private log = new ConsoleLogger();                                     // cannot be swapped
}</code></pre>
      <p>Problems: the class knows <b>how</b> to build each helper (and the helper\'s own helpers), two classes that need the same helper create two copies, and in a unit test you cannot replace the real HTTP with a fake. DI inverts this: the class only says <b>what it needs</b>; a separate piece (the injector) decides <b>how and where</b> to get it.</p>
      <ul>
        <li><b>Testability:</b> in a test, provide a fake <code>Api</code> under the same token. The component does not change.</li>
        <li><b>Sharing:</b> one cart service instance serves every component that asks for it.</li>
        <li><b>Configuration:</b> the app (or a lazy route) decides which implementation a token means.</li>
        <li><b>Lifetime:</b> the injector, not you, creates objects lazily and destroys them (<code>ngOnDestroy</code>) when its scope ends.</li>
      </ul>
      <p>Angular\'s own framework is built on this: <code>Router</code>, <code>HttpClient</code>, <code>FormBuilder</code>, <code>ActivatedRoute</code>, <code>DestroyRef</code> are all just injectable objects.</p>` },
    { h: 'inject() vs constructor injection', p: `
      <p>Two ways to ask for a dependency. Both reach the same injector.</p>
      <pre><code>// 1. Modern: inject() function (field initializer)
@Component({ selector: 'app-orders', template: '...' })
export class Orders {
  private readonly api = inject(OrdersApi);
  private readonly route = inject(ActivatedRoute);
}

// 2. Older: constructor parameter (type is the token, read from emitted metadata)
export class Orders {
  constructor(private api: OrdersApi, private route: ActivatedRoute) {}
}</code></pre>
      <table><tr><th></th><th><code>inject()</code></th><th>Constructor parameters</th></tr>
      <tr><td>Where it works</td><td>Classes, functional guards, resolvers, interceptors, provider factories, helper functions</td><td>Classes only</td></tr>
      <tr><td>Types</td><td>Inferred from the token; works with <code>InjectionToken</code> without <code>@Inject()</code></td><td>Needs <code>@Inject(TOKEN)</code> for non-class tokens</td></tr>
      <tr><td>Inheritance</td><td>Subclass needs no <code>super(...)</code> argument list</td><td>Subclass must re-declare and forward every parameter</td></tr>
      <tr><td>Reusable logic</td><td>Wrap in <code>function injectUser() { return inject(Auth).user; }</code></td><td>Not possible</td></tr>
      <tr><td>Needs decorator metadata</td><td>No</td><td>Yes (an AOT compiler writes it; the in-browser playground cannot)</td></tr></table>
      <p><b>Recommended default:</b> <code>inject()</code> everywhere. Existing constructor code keeps working; Angular ships a migration schematic for converting it (check <code>ng generate --help</code> for the current name, it is under the <code>@angular/core</code> collection). In this book\'s playground, constructor injection does not work at all because the browser compiler has no type metadata, so every example uses <code>inject()</code>.</p>` },
    { h: '@Injectable and providedIn: root', p: `
      <p><code>@Injectable()</code> marks a class as something DI may create. Its argument says <b>where it is registered</b>:</p>
      <pre><code>@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly items = signal&lt;Item[]&gt;([]);
  readonly count = computed(() =&gt; this.items().length);
  add(i: Item) { this.items.update(l =&gt; [...l, i]); }
}</code></pre>
      <ul>
        <li><b>How it works:</b> the compiler puts a static definition (<code>ɵprov</code>) on the class: <i>token = the class, providedIn = root, factory = how to construct it</i>. The root injector, when asked for <code>CartService</code> and finding no explicit provider, reads that definition and registers it on demand.</li>
        <li><b>Tree-shakable:</b> nothing lists the service in a central array. If no code ever mentions <code>CartService</code>, the bundler removes it. With the old <code>providers: [CartService]</code> arrays the service was always kept because the array referenced it.</li>
        <li><b>Singleton:</b> the root environment injector caches the instance, so everyone shares one.</li>
        <li><code>providedIn</code> also accepts <code>'platform'</code> (shared by several apps on one page, rare). The older <code>'any'</code> value is legacy; avoid it in new code.</li>
        <li>A class with <b>no</b> <code>providedIn</code> must be listed in some <code>providers</code> array; otherwise asking for it throws <code>NG0201</code>.</li>
      </ul>` },
    { h: 'Provider types: useClass, useValue, useFactory, useExisting', p: `
      <p>A <b>provider</b> is a recipe: <i>for this token, produce this value</i>. <code>providers: [CartService]</code> is shorthand for <code>{ provide: CartService, useClass: CartService }</code>.</p>
      <table><tr><th>Form</th><th>Meaning</th><th>Typical use</th></tr>
      <tr><td><code>{ provide: Logger, useClass: ConsoleLogger }</code></td><td>Construct this class (it can inject its own dependencies)</td><td>Swap implementation: real vs fake, prod vs dev</td></tr>
      <tr><td><code>{ provide: API_URL, useValue: '/api' }</code></td><td>Hand out this exact value (no construction)</td><td>Config, constants, test doubles, feature flags</td></tr>
      <tr><td><code>{ provide: Clock, useFactory: () =&gt; new Clock(inject(Zone)) }</code></td><td>Run a function; <code>inject()</code> works inside it</td><td>Value depends on other services or on runtime conditions</td></tr>
      <tr><td><code>{ provide: Logger, useExisting: ConsoleLogger }</code></td><td>Alias: resolve the <b>other</b> token and return that same instance</td><td>Two tokens, one object; expose a narrow interface of a bigger class</td></tr>
      <tr><td><code>{ provide: VALIDATORS, multi: true, useValue: fn }</code></td><td>Collect many values into an <b>array</b> under one token</td><td>Plug-in lists (interceptors, validators, initializers)</td></tr></table>
      <pre><code>// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    { provide: Logger, useClass: environment.prod ? RemoteLogger : ConsoleLogger },
    { provide: API_URL, useValue: 'https://api.shop.test' },
    { provide: Clock, useFactory: () =&gt; new Clock(inject(API_URL)) },
    { provide: 'legacyLogger', useExisting: Logger },
  ],
};</code></pre>
      <p><b>Difference worth remembering:</b> <code>useClass</code> twice creates <b>two</b> instances; <code>useExisting</code> reuses one. <code>useValue</code> never calls anything, so an object you pass is shared and mutable by everyone.</p>` },
    { h: 'InjectionToken: naming things that are not classes', p: `
      <p>TypeScript interfaces vanish at runtime, strings collide, and <code>window</code> is not a class. A token is a unique runtime key with a type attached:</p>
      <pre><code>export interface ShopConfig { currency: string; pageSize: number }

// 1. With a factory: self-providing, tree-shakable, default value
export const SHOP_CONFIG = new InjectionToken&lt;ShopConfig&gt;('SHOP_CONFIG', {
  factory: () =&gt; ({ currency: 'INR', pageSize: 20 }),       // providedIn defaults to 'root'
});

// 2. Without a factory: a provider MUST exist, otherwise NG0201
export const API_URL = new InjectionToken&lt;string&gt;('API_URL');

// Use
const cfg = inject(SHOP_CONFIG);          // typed ShopConfig
const doc = inject(DOCUMENT);             // Angular's own tokens: DOCUMENT, PLATFORM_ID, LOCALE_ID, ...</code></pre>
      <p><b>Why a factory?</b> The default lives next to the token, so a library or feature works with zero setup, and a test or the app can still override it with <code>{ provide: SHOP_CONFIG, useValue: {...} }</code>. In Angular\'s source an <code>InjectionToken</code> given an options object registers itself with <code>providedIn: 'root'</code> unless you say otherwise.</p>
      <p><b>Abstract class as a token:</b> an abstract class is both a type and a runtime value, so <code>abstract class Logger {}</code> works as a token with no <code>InjectionToken</code>. See the next chapter for the pattern.</p>` },
    { h: 'The injection context: where inject() is allowed', p: `
      <p><code>inject()</code> has no argument naming "which injector". It uses a hidden <b>current injector</b> that Angular sets <i>only while it is constructing something</i> and clears afterwards. Outside that window there is no current injector and Angular throws <code>NG0203</code> ("inject() must be called from an injection context").</p>
      <table><tr><th>Allowed (injection context is active)</th><th>Not allowed</th></tr>
      <tr><td>Component, directive, pipe, service constructors and field initializers</td><td><code>ngOnInit</code>, <code>ngAfterViewInit</code> and other lifecycle hooks</td></tr>
      <tr><td><code>useFactory</code> functions and <code>InjectionToken</code> factories</td><td>Event handlers, <code>setTimeout</code>, promise <code>.then</code>, anything after an <code>await</code></td></tr>
      <tr><td>Functional guards, resolvers, interceptors, <code>CanMatchFn</code></td><td>RxJS operators running later (subscribe callbacks)</td></tr>
      <tr><td><code>provideAppInitializer</code> / <code>provideEnvironmentInitializer</code> callbacks</td><td>Plain functions called from the above, <b>after</b> the context ended</td></tr>
      <tr><td>Inside <code>runInInjectionContext(injector, () =&gt; ...)</code></td><td></td></tr></table>
      <pre><code>export class Search {
  private injector = inject(Injector);     // 1. capture what you need while you can
  private destroyRef = inject(DestroyRef);

  onClick() {
    // inject(Api);                          // NG0203: we are in an event handler
    const api = this.injector.get(Api);      // 2a. ask the captured injector directly
    runInInjectionContext(this.injector, () =&gt; {   // 2b. or re-enter a context
      const route = inject(ActivatedRoute);
      effect(() =&gt; console.log(route.snapshot.url));   // effect() also needs a context
    });
  }
}

// Reusable helpers that call inject() should check, so the error is clear:
export function injectUserId() {
  assertInInjectionContext(injectUserId);
  return inject(Auth).userId;
}</code></pre>
      <p class="note"><code>runInInjectionContext</code> and <code>assertInInjectionContext</code> are exported from <code>@angular/core</code> (confirmed in the vendored source). The names of the helpers you write should start with <code>inject</code> by convention (like <code>injectQueryParams()</code>) so readers know they need a context.</p>` },
    { h: 'How resolution works inside', p: `
      <p>Two kinds of injector cooperate, and a lookup goes through them in a fixed order.</p>
      <ol>
        <li><b>Element injectors</b> (also called node injectors) exist implicitly for every DOM element/component/directive in the template tree. They hold what you list in a component or directive\'s <code>providers</code> / <code>viewProviders</code>. They are not objects you allocate: Angular keeps the data in the view\'s internal arrays and uses a <b>bloom filter</b> per node to answer "could this node possibly provide token T?" in a few bit operations, so most misses are skipped almost for free. Resolution walks from the requesting node <b>up through parent nodes</b> (across parent component views too).</li>
        <li>If no element in the chain has it, Angular switches to the <b>environment injector</b> chain, an <code>R3Injector</code> object. It holds a <b>map of token to record</b> (factory, cached value, multi flag). The nearest one is the <b>route environment injector</b> (created for a route that has <code>providers</code> or is lazy loaded), then its parents, then the <b>root environment injector</b> built from <code>bootstrapApplication(..., { providers })</code>.</li>
        <li>The parent of the root injector is the <b>platform injector</b> (providers shared by everything on the page, e.g. the platform id).</li>
        <li>The end of the chain is <code>NullInjector</code>. Its <code>get()</code> throws "No provider found for X" with code <b>NG0201</b>, unless the caller asked for <code>{ optional: true }</code> (then you get <code>null</code>).</li>
      </ol>
      <p>When an <code>R3Injector</code> finds a record it does this: if the record already has a value, return it; otherwise <b>set itself as the current injector</b>, call the factory (which may call <code>inject()</code> for the next dependency, recursing), store the result in the record and return it. That is also why a cyclic dependency (A needs B needs A) is detected: the record is marked "being constructed" and a second visit raises <code>NG0200</code>.</p>
      <table><tr><th>Fact</th><th>Consequence</th></tr>
      <tr><td>Instances are created on first <code>inject</code>, then cached <b>in the injector that owns the provider</b></td><td>Lazy: an unused service is never built. Provide at root = one app-wide instance.</td></tr>
      <tr><td>Each component with <code>providers: [X]</code> has its own record</td><td>One <code>X</code> per component instance, destroyed with it.</td></tr>
      <tr><td>Environment injectors implement <code>ngOnDestroy</code> cleanup of the services they created</td><td>A lazy route\'s services die when its injector is destroyed.</td></tr>
      <tr><td>Lookup is <b>static by position</b>, not by call stack</td><td>What a component can inject depends on where it sits in the template tree and the route tree.</td></tr></table>
      <p>Open the <b>Live diagram</b> tab: it replays this walk and lets you remove providers level by level until <code>NG0201</code> appears.</p>` },
    { h: 'Testing: why it all pays off', p: `
      <p>Because components only name tokens, tests swap what a token means. With the Angular testing utilities (<code>@angular/core/testing</code>):</p>
      <pre><code>TestBed.configureTestingModule({
  providers: [
    { provide: OrdersApi, useClass: FakeOrdersApi },        // swap a class
    { provide: API_URL, useValue: 'http://localhost/test' },  // swap config
    provideHttpClient(), provideHttpClientTesting(),         // swap the HTTP backend
  ],
});
const api = TestBed.inject(OrdersApi);                      // ask the test injector
TestBed.runInInjectionContext(() =&gt; { /* call functions that use inject() */ });</code></pre>
      <p>The same trick works outside tests: <code>Injector.create({ providers, parent })</code> builds a small injector by hand, and <code>createEnvironmentInjector(providers, parent)</code> builds a full environment injector (used by the router for lazy routes).</p>` },
  ],
  terms: [
    ['Dependency injection (DI)', 'A design where a class <b>asks</b> for its collaborators and a framework supplies them, instead of the class creating them.'],
    ['Injector', 'The object that holds providers and answers "give me the value for this token". Angular has element injectors, environment injectors, a platform injector and a null injector at the end.'],
    ['Token', 'The key you look something up by: a class, an abstract class or an <code>InjectionToken</code>.'],
    ['Provider', 'A recipe attached to a token (<code>useClass</code>, <code>useValue</code>, <code>useFactory</code>, <code>useExisting</code>).'],
    ['inject()', 'Function that returns the value for a token from the current injector. Valid only in an injection context.'],
    ['Injection context', 'The window of time/code in which Angular has set a "current injector": constructors, field initializers, factories, functional guards, <code>runInInjectionContext</code>.'],
    ['providedIn: \'root\'', 'Declares a service (or token factory) available app-wide from the root injector, and lets the bundler remove it if unused.'],
    ['Tree-shaking', 'The build step that drops code nothing references. <code>providedIn: \'root\'</code> keeps services shakable; a <code>providers</code> array does not.'],
    ['InjectionToken', 'A typed unique key for values that are not classes; can carry a <code>factory</code> default.'],
    ['Element injector', 'The implicit injector of a template node, holding component/directive <code>providers</code> and <code>viewProviders</code>.'],
    ['Environment injector', 'A real injector object (<code>R3Injector</code>-based): root, platform, or created for a lazy route / standalone injector.'],
    ['Platform injector', 'The parent of the root injector; holds providers shared by all apps on the page.'],
    ['NullInjector', 'The last injector in every chain. It throws <code>NG0201</code> (No provider found) unless the caller used <code>optional</code>.'],
    ['NG0201', 'Runtime error: no provider found for the requested token anywhere in the chain.'],
    ['NG0203', 'Runtime error: <code>inject()</code> (or a helper such as <code>effect</code>) called outside an injection context.'],
    ['runInInjectionContext', 'Runs a function with a given injector as the current one so <code>inject()</code> works inside it.'],
    ['Singleton (per injector)', 'The first request creates the instance; later requests to the same injector get the cached one.'],
  ],
  links: [
    ['Angular docs: Dependency injection', 'https://angular.dev/guide/di'],
    ['Creating and using services', 'https://angular.dev/guide/di/creating-injectable-service'],
    ['Defining dependency providers', 'https://angular.dev/guide/di/defining-dependency-providers'],
    ['Injection context', 'https://angular.dev/guide/di/dependency-injection-context'],
    ['Hierarchical injectors', 'https://angular.dev/guide/di/hierarchical-dependency-injection'],
    ['Error NG0201', 'https://angular.dev/errors/NG0201'],
    ['Error NG0203', 'https://angular.dev/errors/NG0203'],
  ],
  related: ['di-advanced', 'state-services', 'signals', 'unit-testing', 'ref-errors'],

  arch: [
    {
      id: 'lookup', title: 'inject() lookup walk', vb: [360, 520],
      desc: 'A component calls <code>inject(Cart)</code>. The <b>left column</b> is the search (element chain, then route, root, platform environment injectors). The <b>right column</b> boxes are the places that may <i>hold a provider</i>. Solid = lookup, dashed red = "not here, try the next level". Tap a box for details.',
      normal: 'Normal: the nearest level (component <code>providers</code>) has the token, so the search stops at once and an instance is returned.',
      labels: { sent: 'inject() calls', done: 'resolved', waiting: 'waiting', retry: 'retries', dlq: 'NG0201', failed: 'lost' },
      nodes: [
        { id: 'src', label: 'inject(Cart)', sub: 'in a component', icon: '🙋', x: 180, y: 38, kind: 'source', rate: 1.5, info: { what: 'Code running in an injection context asks for a token. The request starts at the <b>node injector of the requesting element</b>.', breaks: ['Called outside a context (click handler, timer): NG0203 before any lookup starts'], see: 'di' } },
        { id: 'r1', label: 'Element chain', sub: 'node + ancestors', icon: '🌳', x: 90, y: 130, w: 110, conc: 4, cap: 8, info: { what: 'Walks the requesting element, then each parent element/component up the template tree, checking <code>providers</code> and <code>viewProviders</code> (a bloom filter per node makes misses cheap).', how: ['Respects <code>self</code>, <code>skipSelf</code>, <code>host</code> modifiers', 'Crosses from a component view to the place it is used (the parent view)'], see: 'di-advanced' } },
        { id: 'p1', label: 'Hit: element', sub: 'component providers', icon: '📦', x: 270, y: 130, w: 110, kind: 'store', conc: 8, cap: 20, info: { what: 'A component or directive on the path lists the token in <code>providers</code>. A <b>new instance per component instance</b> is created and cached here.', cost: 'Each such component pays for its own instance', breaks: ['Accidentally shadows the root singleton: two copies of the "same" service'] } },
        { id: 'r2', label: 'Route env', sub: 'route providers', icon: '🗺️', x: 90, y: 215, w: 110, conc: 4, cap: 8, info: { what: 'The environment injector of the current (possibly lazy) route. Exists only when a route has <code>providers</code> or its own injector was created by the router.' } },
        { id: 'p2', label: 'Hit: route', sub: 'route providers', icon: '📦', x: 270, y: 215, w: 110, kind: 'store', conc: 8, cap: 20, info: { what: 'Token provided on the route. One instance per route injector; destroyed when that injector is destroyed (lazy route teardown).' } },
        { id: 'r3', label: 'Root env', sub: 'bootstrap providers', icon: '🏠', x: 90, y: 300, w: 110, conc: 4, cap: 8, info: { what: 'The root <code>R3Injector</code>: <code>bootstrapApplication</code> providers and every <code>providedIn: \'root\'</code> service/token.' } },
        { id: 'p3', label: 'Hit: root', sub: 'providedIn root', icon: '📦', x: 270, y: 300, w: 110, kind: 'store', conc: 8, cap: 20, info: { what: 'The usual home of services. Created on first request, then the same instance for everyone.' } },
        { id: 'r4', label: 'Platform', sub: 'parent of root', icon: '🌍', x: 90, y: 385, w: 110, conc: 4, cap: 8, info: { what: 'Platform injector: providers shared by all Angular apps on the page (for example the platform id).' } },
        { id: 'p4', label: 'Hit: platform', sub: 'platform providers', icon: '📦', x: 270, y: 385, w: 110, kind: 'store', conc: 8, cap: 20, info: { what: 'Rarely used in app code.' } },
        { id: 'nul', label: 'NullInjector', sub: 'NG0201', icon: '🚫', x: 90, y: 470, w: 110, kind: 'dlq', info: { what: 'End of the chain. Throws <code>No provider found for Cart</code> (<b>NG0201</b>) unless the caller passed <code>{ optional: true }</code>.', breaks: ['Forgot <code>providedIn</code> / forgot to add the provider', 'Provider exists only in a lazy route the component is not under', 'Token is an interface (erased at runtime)'], see: 'ref-errors' } },
      ],
      links: [
        { from: 'src', to: 'r1' },
        { from: 'r1', to: 'p1', sync: true, label: 'found?' }, { from: 'r1', to: 'r2', fail: true, label: 'miss' },
        { from: 'r2', to: 'p2', sync: true }, { from: 'r2', to: 'r3', fail: true, label: 'miss' },
        { from: 'r3', to: 'p3', sync: true }, { from: 'r3', to: 'r4', fail: true, label: 'miss' },
        { from: 'r4', to: 'p4', sync: true }, { from: 'r4', to: 'nul', fail: true, label: 'miss' },
      ],
      scenarios: [
        { id: 'root', label: 'Typical: root', down: ['p1', 'p2'], desc: '<b>The service is <code>providedIn: \'root\'</code>.</b> Element chain and route have no provider, so the search falls through to the root environment injector. Watch the dashed "miss" arrows and the hit at <i>Hit: root</i>.' },
        { id: 'plat', label: 'Platform only', down: ['p1', 'p2', 'p3'], desc: '<b>Only the platform provides it.</b> The walk goes all the way up. Longer walk, but still resolved.' },
        { id: 'none', label: 'No provider: NG0201', down: ['p1', 'p2', 'p3', 'p4'], desc: '<b>Nobody provides the token.</b> Every level misses and the request ends in the <code>NullInjector</code>: the <b>NG0201</b> counter grows. In an app this is the red console error "No provider found".' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens on inject(Cart)', diagram: 'lookup',
      desc: 'Follow one request through the injector chain when the service is <code>providedIn: \'root\'</code>.',
      steps: [
        { t: 'The request starts at the requesting node', links: ['src>r1'], nodes: ['src'], d: '<p>Angular is creating a component. While it runs the field initializer <code>cart = inject(Cart)</code>, the <b>current injector</b> is set to this node\'s injector. <code>inject()</code> simply asks "current injector, get <code>Cart</code>".</p>', tip: 'No current injector (handler, timer) means NG0203 right here.' },
        { t: 'Element injectors: node, then ancestors', links: ['r1>p1'], nodes: ['r1'], d: '<p>Each node on the path is checked. Per node a small bit mask (bloom filter) says whether the token <i>could</i> be provided there; definite "no" costs almost nothing. This component and its parents list no <code>providers: [Cart]</code>, so the walk continues. If one did, a per-component instance would be created and returned.</p>' },
        { t: 'Miss: switch to environment injectors', links: ['r1>r2'], d: '<p>Reaching the top of the element tree, Angular continues in the <b>environment injector</b> chain, starting at the injector of the current route.</p>' },
        { t: 'Route injector: nothing', links: ['r2>p2', 'r2>r3'], nodes: ['r2'], d: '<p>The route has no <code>providers</code> entry for <code>Cart</code>, so the lookup is handed to its parent: the root environment injector.</p>' },
        { t: 'Root injector: record found', links: ['r3>p3'], nodes: ['r3', 'p3'], d: '<p>The root <code>R3Injector</code> finds no explicit record, but <code>Cart</code> has a definition saying <code>providedIn: \'root\'</code>, so it creates a record. If this is the first request it <b>runs the factory</b> (which may call <code>inject()</code> for <code>Cart</code>\'s own dependencies), caches the instance and returns it.</p>', tip: 'This is why root services are singletons and lazily created.' },
        { t: 'Instance returned and cached', nodes: ['p3'], d: '<p>The value goes back to the field initializer. The next component that asks gets the <b>same</b> cached object without running the factory again.</p>' },
        { t: 'What if nothing provides it?', links: ['r3>r4', 'r4>p4', 'r4>nul'], nodes: ['nul'], d: '<p>After root comes the platform injector and then <code>NullInjector</code>, which throws <b>NG0201: No provider found for Cart</b>. With <code>inject(Cart, { optional: true })</code> you would receive <code>null</code> instead.</p>', warn: 'Run the "No provider" scenario to watch the error path.' },
      ],
    },
  ],

  playground: [
    { title: 'The four provider types', desc: 'One token resolved four ways: <code>useClass</code> (swap implementation), <code>useValue</code>, <code>useFactory</code> (with <code>inject()</code> inside) and <code>useExisting</code> (alias, same instance). A tiny child injector overrides one token, exactly what tests do.',
      try: ['Change <code>useClass: ConsoleLogger</code> to <code>useClass: ShoutLogger</code> and watch the output.', 'Change <code>useExisting</code> to <code>useClass</code>: the "same instance?" line turns false.', 'Remove the CURRENCY provider and read the error in the console.'],
      code: `import { Component, Injectable, InjectionToken, Injector, inject } from '@angular/core';

abstract class Logger { abstract log(msg: string): void; }
@Injectable() class ConsoleLogger extends Logger { log(m: string) { console.log('[log]', m); } }
@Injectable() class ShoutLogger extends Logger { log(m: string) { console.log('[LOG]', m.toUpperCase()); } }

const CURRENCY = new InjectionToken<string>('CURRENCY');
const API_URL = new InjectionToken<string>('API_URL', { factory: () => 'https://api.shop.test' });
const GREETING = new InjectionToken<string>('GREETING');
const LOGGER_ALIAS = new InjectionToken<Logger>('LOGGER_ALIAS');

const appProviders = [
  { provide: Logger, useClass: ConsoleLogger },
  { provide: CURRENCY, useValue: 'INR' },
  { provide: GREETING, useFactory: () => 'Prices in ' + inject(CURRENCY) },
  { provide: LOGGER_ALIAS, useExisting: Logger },
];

@Component({
  selector: 'app-root',
  template: \`
    <p>factory token (no provider needed): {{ api }}</p>
    <p>useValue: {{ currency }}</p>
    <p>useFactory: {{ greeting }}</p>
    <p>useExisting same instance? {{ logger === alias }}</p>
    <p>child injector overrides CURRENCY: {{ overridden }}</p>
  \`,
})
export class App {
  api = inject(API_URL);
  currency = inject(CURRENCY);
  greeting = inject(GREETING);
  logger = inject(Logger);
  alias = inject(LOGGER_ALIAS);
  overridden = Injector.create({ providers: [{ provide: CURRENCY, useValue: 'USD' }], parent: inject(Injector) }).get(CURRENCY);
  constructor() { this.logger.log('App created'); }
}` },
    { title: 'Injection context rule', desc: 'Three attempts to get a service. <code>ngOnInit</code> is <b>not</b> an injection context, so <code>inject()</code> throws NG0203 (the page shows the message). The captured <code>Injector</code> and <code>runInInjectionContext</code> both work.',
      try: ['Click each button and compare the output.', 'Move the <code>inject(Counter)</code> from <code>ngOnInit</code> into a field initializer and the error disappears.', 'Call <code>effect(...)</code> inside the handler and see the same NG0203.'],
      code: `import { Component, Injectable, Injector, OnInit, inject, runInInjectionContext, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
class Counter { n = 0; }

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="direct()">inject() in click handler</button>
    <button (click)="viaInjector()">captured Injector.get</button>
    <button (click)="viaContext()">runInInjectionContext</button>
    <pre>{{ out() }}</pre>
  \`,
})
export class App implements OnInit {
  private counter = inject(Counter);      // field initializer: allowed
  private injector = inject(Injector);    // capture it while we can
  out = signal('click a button');

  ngOnInit() {
    try { inject(Counter); this.out.set('ngOnInit: worked'); }
    catch (e) { this.out.set('ngOnInit: ' + (e as Error).message.split('.')[0]); }
  }
  direct() {
    try { inject(Counter); } catch (e) { this.out.set('handler: ' + (e as Error).message.split('.')[0]); }
  }
  viaInjector() { const c = this.injector.get(Counter); c.n++; this.out.set('Injector.get ok, n=' + c.n); }
  viaContext() {
    const c = runInInjectionContext(this.injector, () => inject(Counter));
    c.n++; this.out.set('runInInjectionContext ok, n=' + c.n + ' same as field? ' + (c === this.counter));
  }
}` },
    { title: 'Who owns the instance?', desc: 'A root service is shared; a component that lists the service in <code>providers</code> gets <b>its own</b> instance, found first in the element injector chain. Also shows the <code>NullInjector</code> error for a token nobody provides.',
      try: ['Add a third <code>&lt;app-own/&gt;</code> and see a new number.', 'Remove <code>providers: [Tally]</code> from <code>Own</code>: all four share #1.', 'Change <code>Missing</code> to <code>providedIn: \'root\'</code> so the error vanishes.'],
      code: `import { Component, Injectable, Injector, OnInit, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
class Tally { static count = 0; id = ++Tally.count; }

class Missing {}   // no @Injectable, never provided

@Component({ selector: 'app-shared', template: 'shared: Tally #{{ t.id }}' })
class Shared { t = inject(Tally); }

@Component({ selector: 'app-own', providers: [Tally], template: 'own: Tally #{{ t.id }}' })
class Own { t = inject(Tally); }

@Component({
  selector: 'app-root',
  imports: [Shared, Own],
  template: \`
    <p><app-shared /></p><p><app-shared /></p>
    <p><app-own /></p><p><app-own /></p>
    <pre>{{ err() }}</pre>
  \`,
})
export class App implements OnInit {
  private injector = inject(Injector);
  err = signal('');
  ngOnInit() {
    try { this.injector.get(Missing); }
    catch (e) { this.err.set((e as Error).message.split('\\n')[0]); }
  }
}` },
  ],

  options: {
    intro: 'There are several places to register a service or value. The best one is the <b>narrowest scope that still shares what must be shared</b>. Each row is a realistic choice.',
    cols: ['', 'providedIn: root', 'providers in app config', 'Route providers', 'Component providers', 'InjectionToken + factory', 'Constructor injection'],
    rows: [
      ['Where declared', 'On the class itself', 'bootstrapApplication / ApplicationConfig array', 'Route <code>providers: []</code>', '<code>providers: []</code> on the component/directive', 'On the token', 'Parameter list'],
      ['Instances', 'One per app', 'One per app (or per recipe)', 'One per route injector', 'One per component instance', 'One per app (root factory)', 'Not a scope, just a syntax'],
      ['Tree-shakable', 'Yes', 'No (array references it)', 'No', 'No', 'Yes', 'n/a'],
      ['Overridable in tests', 'Yes', 'Yes', 'Yes', 'Yes (TestBed overrideComponent)', 'Yes', 'Same'],
      ['Best for', 'Almost all services', 'Config, interceptors, router, <code>provideX()</code> libraries', 'Feature services with the route\'s lifetime', 'Per-instance state: a form, a wizard, a widget', 'Config, platform objects, interfaces', 'Existing code you will not touch'],
      ['Watch out', 'Hidden global state', 'Becomes a long list; order matters for multi', 'Not visible outside that route subtree', 'Two copies if the root also provides it', 'Forgot the factory = NG0201', 'Needs metadata; verbose with inheritance'],
    ],
    best: [
      { name: 'providedIn: root', when: 'Stateless helpers and shared stores. This is the default; reach for something narrower only with a reason.' },
      { name: 'App config providers', when: 'Anything that is a configuration of the whole app: HTTP, router, interceptors, token values, feature <code>provideX()</code> calls.' },
      { name: 'Route providers', when: 'A feature area should get its own state that resets when you leave it (checkout flow, admin area).' },
      { name: 'Component providers', when: 'Each instance of a component needs its own state or service (every grid, every editor tab).' },
      { name: 'InjectionToken + factory', when: 'The value is not a class (config, <code>window</code>, a function) and should work with zero setup.' },
      { name: 'inject() vs constructor', when: 'New code: <code>inject()</code>. Keep constructors where a codebase already uses them and migrate gradually.' },
    ],
  },
  decide: {
    title: 'Where should I provide this?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a class that holds no per-instance state, or state shared by the whole app?', a: [['Yes', 'rRoot'], ['No, something else', 'q2']] },
      q2: { q: 'Is the value NOT a class (config object, function, <code>window</code>, an interface)?', a: [['Yes', 'rToken'], ['No', 'q3']] },
      q3: { q: 'Should every instance of one component get its own copy?', a: [['Yes', 'rComp'], ['No', 'q4']] },
      q4: { q: 'Should its state reset when the user leaves a feature area (a lazy route)?', a: [['Yes', 'rRoute'], ['No', 'q5']] },
      q5: { q: 'Is it app-wide configuration or a library setup (HTTP, router, flags)?', a: [['Yes', 'rConfig'], ['No', 'rRoot']] },
      rRoot: { r: '@Injectable({ providedIn: \'root\' })', why: 'Tree-shakable, lazy, one shared instance. Default for services.' },
      rToken: { r: 'InjectionToken with a factory', why: 'Typed key plus a default; override per app or per test with useValue.' },
      rComp: { r: 'Component <code>providers: [Service]</code>', why: 'Instance lives and dies with the component; remember it hides the root one.' },
      rRoute: { r: 'Route <code>providers</code>', why: 'One instance per route injector; destroyed with the lazy route.' },
      rConfig: { r: 'Providers in app config / a provideX() function', why: 'Explicit, central, and the idiomatic way libraries ship setup (see next chapter).' },
    },
  },

  build: {
    intro: 'Build a small shop with a root service, a config token with a factory, a swappable logger and a test that replaces the API. All with <code>inject()</code>.',
    arch: 'A <code>ShopConfig</code> token (factory default) → <code>Logger</code> abstract class with a console implementation → <code>ProductsApi</code> root service that injects both → <code>ProductList</code> component that injects the API. The test provides a fake API.',
    steps: [
      { t: 'Create the project and files', shell: 'ng new shop-di --style=css --ssr=false\ncd shop-di\nng generate service products-api\nng generate component product-list', d: 'The CLI generates the service with <code>@Injectable({ providedIn: \'root\' })</code> already in place.' },
      { t: 'A config token with a factory default', d: 'No provider is needed anywhere; the app or a test can still override it.',
        code: `// src/app/shop-config.ts
import { InjectionToken } from '@angular/core';

export interface ShopConfig { currency: string; pageSize: number }

export const SHOP_CONFIG = new InjectionToken<ShopConfig>('SHOP_CONFIG', {
  factory: () => ({ currency: 'INR', pageSize: 20 }),
});` },
      { t: 'An abstract class as a swappable token', d: 'Components depend on the abstraction; the app picks the implementation.',
        code: `// src/app/logger.ts
import { Injectable } from '@angular/core';

export abstract class Logger { abstract log(message: string): void; }

@Injectable()
export class ConsoleLogger extends Logger {
  log(message: string) { console.log('[shop]', message); }
}

// src/app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { Logger, ConsoleLogger } from './logger';

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(), { provide: Logger, useClass: ConsoleLogger }],
};` },
      { t: 'A root service that injects both', code: `// src/app/products-api.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Logger } from './logger';
import { SHOP_CONFIG } from './shop-config';

export interface Product { id: number; name: string; price: number }

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private http = inject(HttpClient);
  private log = inject(Logger);
  private cfg = inject(SHOP_CONFIG);

  list() {
    this.log.log('loading products, page size ' + this.cfg.pageSize);
    return this.http.get<Product[]>('/api/products');
  }
}` },
      { t: 'Use it in a component', code: `// src/app/product-list/product-list.ts
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ProductsApi } from '../products-api';

@Component({
  selector: 'app-product-list',
  template: \`@for (p of products() ?? []; track p.id) { <p>{{ p.name }}: {{ p.price }}</p> }\`,
})
export class ProductList {
  products = toSignal(inject(ProductsApi).list());
}` },
      { t: 'Test with a fake', d: 'The component code is untouched; only the token meaning changes.',
        test: `// src/app/product-list/product-list.spec.ts
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ProductsApi } from '../products-api';
import { ProductList } from './product-list';

it('renders products from the fake API', async () => {
  TestBed.configureTestingModule({
    providers: [{ provide: ProductsApi, useValue: { list: () => of([{ id: 1, name: 'Tea', price: 120 }]) } }],
  });
  const fixture = TestBed.createComponent(ProductList);
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('Tea');
});` },
    ],
    verify: [
      'Console shows "[shop] loading products..." once (the root service was created once).',
      'Removing <code>{ provide: Logger, ... }</code> from the config gives a clear <b>NG0201</b> naming <code>Logger</code>.',
      'The test passes without any HTTP backend.',
    ],
  },

  pitfalls: [
    { t: 'NG0201: No provider found', symptom: 'Console: "No provider found for X" and the app or a lazy page is blank.', cause: 'Class has no <code>providedIn</code> and is in no <code>providers</code> array; or the token has no factory and no provider; or it is provided only in a route the component is not under.', fix: 'Add <code>providedIn: \'root\'</code>, or provide it in app config / the right route; give tokens a factory; use <code>{ optional: true }</code> for truly optional deps.' },
    { t: 'NG0203: inject() outside a context', symptom: '"inject() must be called from an injection context" in a click handler, <code>setTimeout</code> or after an <code>await</code>.', cause: 'The current injector only exists while Angular is constructing.', fix: 'Capture <code>inject(Injector)</code> (or the service itself) in a field, then use <code>injector.get()</code> or <code>runInInjectionContext</code>.' },
    { t: 'Two copies of a "singleton"', symptom: 'State set in one place is invisible in another.', cause: 'The service is also listed in a component or route <code>providers</code>, so those subtrees get their own instance.', fix: 'Remove the extra <code>providers</code> entry, or keep it deliberately and name the service accordingly.' },
    { t: 'Interface used as a token', symptom: 'Compile error "only refers to a type" or NG0201.', cause: 'Interfaces do not exist at runtime.', fix: 'Use an <code>InjectionToken&lt;Iface&gt;</code> or an abstract class.' },
    { t: 'Circular dependency (NG0200)', symptom: '"Circular dependency in DI detected for A".', cause: 'A injects B in its field initializer and B injects A.', fix: 'Split the shared part into a third service, or inject lazily with <code>Injector.get()</code> at call time.' },
    { t: 'Mutable <code>useValue</code> object shared', symptom: 'A test changes config and later tests see the change.', cause: 'The same object instance is handed to every consumer.', fix: 'Use <code>useFactory</code> to create a fresh copy per injector, or treat config as readonly.' },
    { t: 'Forgot to call provide in a lazy feature', symptom: 'Service works in tests but fails after navigating to a lazy route.', cause: 'Lazy routes have their own environment injector; a provider added to the wrong injector is not visible.', fix: 'Provide at root, or in the route <code>providers</code> that wraps the components that need it.' },
    { t: 'Heavy work in a service constructor', symptom: 'Slow first render of an unrelated page.', cause: 'Constructors run on the first <code>inject</code>, on the critical path of whichever component asked first.', fix: 'Keep constructors cheap; start loading in methods or in <code>provideAppInitializer</code> deliberately.' },
  ],
  checklist: [
    'Services use <code>@Injectable({ providedIn: \'root\' })</code> unless a narrower scope is intentional.',
    'Dependencies are taken with <code>inject()</code>, as <code>private readonly</code> fields.',
    'Non-class values use an <code>InjectionToken</code>; config tokens have a <code>factory</code> default.',
    'Component or route <code>providers</code> are used on purpose, and the extra instance is expected.',
    'No <code>inject()</code> in lifecycle hooks or callbacks; <code>Injector</code> / <code>DestroyRef</code> are captured as fields instead.',
    'Helper functions that call <code>inject()</code> are named <code>injectX</code> and call <code>assertInInjectionContext</code> when reusable.',
    'Tests replace dependencies through providers, not by monkey-patching.',
    'Constructors do no I/O; side effects start from methods or initializers.',
  ],
  quiz: [
    { q: 'What does <code>@Injectable({ providedIn: \'root\' })</code> give you?', a: ['A new instance per component', 'An app-wide, lazily created, tree-shakable singleton', 'A service that only works in lazy routes', 'A provider that must still be listed in AppModule'], c: 1, why: 'The class carries its own provider definition for the root injector, so no central list is needed and unused services can be dropped.' },
    { q: 'You call <code>inject(Api)</code> inside a button click handler. What happens?', a: ['It returns the root instance', 'It throws NG0203 (not an injection context)', 'It creates a new Api each time', 'It returns null'], c: 1, why: 'inject() needs a current injector that Angular sets only while constructing things. Capture an Injector earlier and use injector.get() or runInInjectionContext.' },
    { q: 'Which provider form returns the <b>same instance</b> as another token?', a: ['useClass', 'useValue', 'useFactory', 'useExisting'], c: 3, why: 'useExisting is an alias: the other token is resolved and its instance returned. useClass would construct a second one.' },
    { q: 'Where does a lookup go after the element injectors find nothing?', a: ['Straight to NullInjector', 'Environment injectors: route, then root, then platform', 'The browser\'s localStorage', 'It restarts at the component'], c: 1, why: 'Element injectors, then the environment injector chain (route to root), then the platform injector, and finally the NullInjector.' },
    { q: 'Why give an <code>InjectionToken</code> a <code>factory</code>?', a: ['Required by TypeScript', 'It works with no provider and is still overridable', 'It makes it a multi provider', 'It disables caching'], c: 1, why: 'A token with a factory registers itself (providedIn root by default), so a default exists without setup.' },
    { q: 'A component lists <code>providers: [Tally]</code> while <code>Tally</code> is also providedIn root. Two instances of the component ask for it. How many Tally objects exist for those two?', a: ['One shared', 'Two, one per component instance', 'Three', 'None; it errors'], c: 1, why: 'Each component node has its own record, found first in the element chain, so each gets its own instance.' },
    { q: 'What does <code>NG0201</code> mean?', a: ['inject() outside a context', 'Circular dependency', 'No provider found for the token', 'Provider is not tree-shakable'], c: 2, why: 'NG0201 is thrown by the NullInjector at the end of the chain. NG0203 is the context error and NG0200 is circular.' },
    { q: 'Why can an interface not be used as a DI token?', a: ['Interfaces are too large', 'They are erased at runtime so there is nothing to look up', 'Angular forbids it by policy', 'They cannot have methods'], c: 1, why: 'Use an InjectionToken&lt;Iface&gt; or an abstract class, which exist at runtime.' },
  ],
});

BOOK.add({
  id: 'di-advanced', part: 6, order: 2, icon: '🧬', minutes: 50,
  title: 'DI hierarchy, scopes & patterns',
  tagline: 'Element vs environment injectors, providers vs viewProviders, route-level services, resolution modifiers, multi providers, initializers and the provideX() library pattern.',
  summary: 'Chapter one showed that a lookup walks a chain. This chapter is about <b>shaping that chain on purpose</b>: choosing the scope of a service (app, route, component), controlling <b>who can see what</b> (<code>viewProviders</code>, <code>self</code>, <code>skipSelf</code>, <code>host</code>), running code at startup (<code>provideAppInitializer</code>), and packaging setup as a <code>provideX()</code> function the way Angular\'s own libraries do.',
  analogy: 'A company with departments. <b>Root</b> is head office (shared by all), a <b>route injector</b> is a division office (created when you enter the division, closed when you leave), and a <b>component injector</b> is a team\'s own cupboard. <code>viewProviders</code> is a cupboard inside the team room that guests (projected content) are not allowed to open. Modifiers say "ask only my own cupboard" (<code>self</code>) or "skip mine, ask my manager" (<code>skipSelf</code>).',
  points: [
    '<b>Two trees:</b> the element injector tree follows the <b>template</b>; the environment injector tree follows <b>routes and the app</b>. Lookup tries elements first, then environments.',
    '<code>providers</code> on a component are visible to its <b>view and its projected content</b>; <code>viewProviders</code> only to its <b>own view</b>.',
    '<b>Route <code>providers</code></b> create an environment injector per route: state lives while the route is active and is destroyed with it.',
    '<code>inject(T, { optional, self, skipSelf, host })</code> tunes the search; <code>optional</code> turns NG0201 into <code>null</code>.',
    '<code>multi: true</code> collects values into an array: the mechanism behind interceptors, validators and initializers. Order = provider order.',
    '<code>provideAppInitializer(fn)</code> runs <b>before first render</b> and waits for a returned Promise; <code>provideEnvironmentInitializer(fn)</code> runs when an environment injector is created.',
    '<code>makeEnvironmentProviders([...])</code> wraps providers so they can only go in <b>environment</b> places (app config, route), which is why libraries expose <code>provideX()</code> functions.',
    'Default for most state: <b>root singleton</b>. Narrow to route or component scope only when the state should <i>reset</i> or be <i>per instance</i>.',
  ],
  read: [
    { h: 'Two injector trees', p: `
      <p>Angular maintains two separate trees and joins them for lookups.</p>
      <table><tr><th></th><th>Element injector tree</th><th>Environment injector tree</th></tr>
      <tr><td>Follows</td><td>The <b>template</b>: element to parent element to parent component...</td><td>The <b>app and routes</b>: route to parent route to root to platform</td></tr>
      <tr><td>Created by</td><td>Every node implicitly; holds <code>providers</code> / <code>viewProviders</code> of components and directives</td><td><code>bootstrapApplication</code> (root), the router for routes with <code>providers</code> or lazy children, <code>createEnvironmentInjector</code>, <code>EnvironmentInjector</code></td></tr>
      <tr><td>Implemented as</td><td>Bit masks and arrays inside the view data (no separate object per node)</td><td><code>R3Injector</code> objects with a token to record map</td></tr>
      <tr><td>Lifetime</td><td>Same as the component instance</td><td>Same as the app / the route injector</td></tr>
      <tr><td>Searched</td><td>First</td><td>Second, when no element had it</td></tr></table>
      <p>Why it matters: a <b>component can only see providers that are above it in the template tree or in the route tree it lives under</b>. A lazy route\'s service is invisible to the main shell, even though the shell is "in the same app". The root is above everything, so root providers are visible everywhere.</p>
      <p>Also useful: <code>EnvironmentInjector</code> is itself injectable, so a service can create child injectors (<code>createEnvironmentInjector(providers, parent)</code>), the same mechanism the router uses for lazy routes and some dialog libraries use for dialog-scoped services.</p>` },
    { h: 'providers vs viewProviders', p: `
      <p>Both live in the component\'s element injector. The difference is who is allowed to look:</p>
      <pre><code>@Component({
  selector: 'app-card',
  providers:     [{ provide: THEME, useValue: 'card-theme' }],   // seen by view AND projected content
  viewProviders: [{ provide: SECRET, useValue: 'internal' }],    // seen by the component\'s own view only
  template: '&lt;app-badge /&gt;&lt;ng-content /&gt;',
})
export class Card {}

// &lt;app-card&gt;&lt;app-probe /&gt;&lt;/app-card&gt;
//   &lt;app-badge&gt; (in Card\'s template): sees THEME and SECRET
//   &lt;app-probe&gt; (projected by the user of Card): sees THEME, does NOT see SECRET</code></pre>
      <p>Use <code>viewProviders</code> to keep an implementation detail private so consumers\' projected content cannot grab or accidentally depend on it. Default to plain <code>providers</code>. Directive <code>providers</code> work the same as component ones. (Try the third example in <b>Try it</b>.)</p>` },
    { h: 'Route-level providers and lazy routes', p: `
      <p>A route can carry its own providers. The router creates an <b>environment injector</b> for that route the first time it is activated, as a child of the parent route\'s injector (or root).</p>
      <pre><code>export const routes: Routes = [
  {
    path: 'checkout',
    providers: [CheckoutStore, { provide: PAYMENT_MODE, useValue: 'sandbox' }],   // route injector
    loadChildren: () =&gt; import('./checkout/checkout.routes').then(m =&gt; m.CHECKOUT_ROUTES),
  },
];</code></pre>
      <ul>
        <li><b>One instance per route injector:</b> every component under <code>/checkout/**</code> that injects <code>CheckoutStore</code> shares it.</li>
        <li><b>Lifetime:</b> the injector is created on first entry and kept alive for the lifetime of the route configuration (the router caches the injector; it is not rebuilt on each visit). Treat route state as "survives navigating inside the area", and reset it explicitly when you need a clean start (see the Router chapters for detach/reuse details).</li>
        <li><b>Visibility:</b> not visible to siblings or the shell. A shell header that needs the checkout item count must use a <b>root</b> service instead.</li>
        <li><b>Initializers:</b> a <code>provideEnvironmentInitializer</code> inside the route\'s providers runs when that route injector is created: a neat hook for "feature starts".</li>
        <li><b>Lazy chunks:</b> providers listed on a lazy route stay in the lazy chunk; root providers pull code into the main bundle only if referenced.</li>
      </ul>` },
    { h: 'Resolution modifiers: optional, self, skipSelf, host', p: `
      <p>Pass options as the second argument of <code>inject()</code> (the old <code>@Optional()</code>, <code>@Self()</code>, <code>@SkipSelf()</code>, <code>@Host()</code> decorators do the same on constructor parameters):</p>
      <table><tr><th>Option</th><th>Effect</th><th>Typical use</th></tr>
      <tr><td><code>{ optional: true }</code></td><td>Return <code>null</code> instead of throwing NG0201</td><td>Optional integrations, feature detection</td></tr>
      <tr><td><code>{ self: true }</code></td><td>Look only at the <b>current node\'s</b> own injector</td><td>A directive that requires a sibling directive on the same element</td></tr>
      <tr><td><code>{ skipSelf: true }</code></td><td>Start at the <b>parent</b>, ignore this node\'s own providers</td><td>A component that provides X but wants the <b>outer</b> X (nested tree nodes, nested forms)</td></tr>
      <tr><td><code>{ host: true }</code></td><td>Stop the upward search at the <b>host element</b> of the current component</td><td>Directives inside a component\'s own template that must not leak past the component</td></tr></table>
      <pre><code>// A tree node that registers with the nearest parent node, if there is one
@Component({ selector: 'app-node', providers: [TreeRegistry], template: '...' })
export class Node {
  private parent = inject(TreeRegistry, { skipSelf: true, optional: true });   // outer registry or null
  private own = inject(TreeRegistry, { self: true });                           // the one I just provided
}</code></pre>
      <p>Combine freely: <code>{ self: true, optional: true }</code> means "only here, and null if absent".</p>` },
    { h: 'Multi providers', p: `
      <p><code>multi: true</code> makes a token mean <b>an array of everything provided</b>, in the order registered, rather than "last one wins".</p>
      <pre><code>export const VALIDATORS = new InjectionToken&lt;Array&lt;(v: string) =&gt; string | null&gt;&gt;('VALIDATORS');

providers: [
  { provide: VALIDATORS, multi: true, useValue: (v: string) =&gt; (v ? null : 'required') },
  { provide: VALIDATORS, multi: true, useValue: (v: string) =&gt; (v.length &lt; 20 ? null : 'too long') },
]
const all = inject(VALIDATORS);     // [fn1, fn2], runs them with all.map(f =&gt; f(value))</code></pre>
      <ul>
        <li>Angular uses it itself: HTTP interceptors (<code>provideHttpClient(withInterceptors([...]))</code> builds on it), form validators (<code>NG_VALIDATORS</code>), router events, initializers, <code>ENVIRONMENT_INITIALIZER</code>.</li>
        <li><b>Do not mix</b> multi and non-multi providers for one token (Angular reports a mix error).</li>
        <li>A child injector\'s multi providers <b>replace</b>, not extend, the parent\'s array: the lookup stops at the first injector that has a record. If you want both, inject with <code>skipSelf</code> and concat.</li>
        <li>Order matters: it is provider order, within one injector.</li>
      </ul>` },
    { h: 'Initializers: running code at startup', p: `
      <p>Two function-style helpers (both confirmed in the vendored Angular source) replace the older token style <code>APP_INITIALIZER</code> / <code>ENVIRONMENT_INITIALIZER</code> with <code>multi: true, useValue</code>; the tokens still exist and still work.</p>
      <table><tr><th></th><th><code>provideAppInitializer(fn)</code></th><th><code>provideEnvironmentInitializer(fn)</code></th></tr>
      <tr><td>Runs</td><td>During <b>application bootstrap</b>, before the first render</td><td>When the <b>environment injector</b> that holds it is created (root at startup; a route injector when the route is first entered)</td></tr>
      <tr><td>Can wait?</td><td>Yes: a returned Promise (or Observable) is awaited, bootstrap pauses</td><td>No: synchronous, return value ignored</td></tr>
      <tr><td><code>inject()</code> inside?</td><td>Yes (it runs in an injection context)</td><td>Yes</td></tr>
      <tr><td>Use for</td><td>Load remote config/feature flags, restore session, warm a cache</td><td>Register things, start a service, one-time wiring</td></tr></table>
      <pre><code>export const appConfig: ApplicationConfig = {
  providers: [
    provideAppInitializer(async () =&gt; {
      const cfg = inject(ConfigService);
      await cfg.load();                        // first render waits for this
    }),
    provideEnvironmentInitializer(() =&gt; inject(Analytics).start()),   // sync wiring
  ],
};</code></pre>
      <p class="note"><b>Cost:</b> every awaited initializer delays the first paint. Keep them few, fast, and give them a timeout and a fallback; a failing initializer fails bootstrap (blank page). The Live diagram shows both a slow and a failing initializer.</p>` },
    { h: 'makeEnvironmentProviders and the provideX() pattern', p: `
      <p>Angular libraries ship setup as functions: <code>provideRouter(routes)</code>, <code>provideHttpClient(...)</code>, <code>provideZonelessChangeDetection()</code>. You can do the same for your feature or shared library:</p>
      <pre><code>// shop-feature/provide-shop.ts
export interface ShopOptions { currency?: string }

export function provideShop(options: ShopOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: SHOP_CONFIG, useValue: { currency: 'INR', ...options } },
    { provide: VALIDATORS, multi: true, useValue: positivePrice },
    provideEnvironmentInitializer(() =&gt; inject(ShopRegistry).register('shop')),
  ]);
}

// app.config.ts
providers: [provideShop({ currency: 'USD' })]</code></pre>
      <p><b>Why <code>EnvironmentProviders</code> and not <code>Provider[]</code>?</b> <code>makeEnvironmentProviders</code> returns an opaque <code>EnvironmentProviders</code> object. TypeScript then refuses it in a component\'s <code>providers</code> (element injector), where environment-only things like initializers would silently misbehave. It is accepted in <code>bootstrapApplication</code>, route <code>providers</code> and <code>createEnvironmentInjector</code>.</p>
      <p><b>Feature functions:</b> for optional parts, mirror <code>provideHttpClient(withInterceptors(...), withFetch())</code>: accept <code>withX()</code> objects as arguments so users opt in, and tree-shaking removes what they do not use.</p>
      <table><tr><th>Approach</th><th>Pro</th><th>Con</th></tr>
      <tr><td><code>provideX()</code> function (recommended)</td><td>Discoverable, typed options, safe placement, works without NgModules</td><td>You write a little wrapper</td></tr>
      <tr><td>Export a raw <code>Provider[]</code> const</td><td>Trivial</td><td>Can be mis-placed; no options</td></tr>
      <tr><td><code>importProvidersFrom(SomeModule)</code></td><td>Bridges legacy NgModules</td><td>Legacy; avoid for new code</td></tr>
      <tr><td><code>ModuleWithProviders / forRoot()</code></td><td>Old libraries</td><td>NgModule era pattern</td></tr></table>` },
    { h: 'Abstract class as token, strategy and forwardRef', p: `
      <p>An <b>abstract class</b> exists at runtime, so it is a token that also documents the contract. Components depend on the abstraction; the app (or a route, or a test) chooses the implementation.</p>
      <pre><code>export abstract class PaymentGateway {
  abstract charge(amountPaise: number): Promise&lt;string&gt;;   // returns a receipt id
}
@Injectable() export class SandboxGateway extends PaymentGateway { charge(a: number) { return Promise.resolve('sbx-' + a); } }
@Injectable() export class LiveGateway extends PaymentGateway { /* real calls */ }

// app.config.ts: choose per environment
{ provide: PaymentGateway, useClass: isProd ? LiveGateway : SandboxGateway }

// consumer
private gateway = inject(PaymentGateway);       // typed as the abstraction</code></pre>
      <p>Other patterns built on the same mechanics:</p>
      <ul>
        <li><b>Strategy list:</b> a multi token of strategy objects, chosen at runtime by a key.</li>
        <li><b>Facade:</b> a root service that injects several others and exposes one simple API (see State with services).</li>
        <li><b>Scoped host service:</b> a component lists a service in <code>providers</code>; its child components inject it (<code>self</code> not needed) to share state between siblings inside this one widget.</li>
        <li><b><code>forwardRef(() =&gt; X)</code></b> breaks a "used before defined" ordering problem for classes referencing each other in decorators. It does <b>not</b> fix real circular instance dependencies.</li>
      </ul>` },
    { h: 'Testing overrides and small injectors', p: `
      <ul>
        <li><b>Providers in <code>TestBed</code>:</b> later wins. <code>TestBed.configureTestingModule({ providers: [{ provide: Api, useClass: FakeApi }] })</code>.</li>
        <li><b>Component-scoped services:</b> a service listed in a component\'s <code>providers</code> ignores the TestBed root override. Use <code>TestBed.overrideComponent(Comp, { set: { providers: [...] } })</code> (or <code>remove/add</code>) to replace it.</li>
        <li><b>Function that calls inject():</b> <code>TestBed.runInInjectionContext(() =&gt; myGuard(route, state))</code>.</li>
        <li><b>Spy on a real service:</b> <code>const api = TestBed.inject(Api); vi.spyOn(api, 'list')</code> (or <code>jest.spyOn</code>).</li>
        <li><b>Without TestBed:</b> <code>Injector.create({ providers: [...], parent })</code> gives a tiny injector for a unit that only needs DI, as the playground examples do.</li>
      </ul>
      <p>Rule of thumb: if overriding a dependency in a test is painful, the code probably reaches for a global or builds its own helper. Move it behind a token.</p>` },
    { h: 'Comparing scopes: root, route, component', p: `
      <table><tr><th>Scope</th><th>Created</th><th>Destroyed</th><th>Typical content</th></tr>
      <tr><td>Root</td><td>First <code>inject</code> anywhere</td><td>App destroyed</td><td>Auth session, cart, API clients, caches, settings</td></tr>
      <tr><td>Route</td><td>Route injector first created on entering the route</td><td>With the route injector (not on every navigation away)</td><td>A feature store, feature config, per-area permissions</td></tr>
      <tr><td>Component</td><td>Component instance created</td><td>Component destroyed</td><td>Form state, editor state, per-grid selection, a facade for one widget</td></tr></table>
      <p>Start at <b>root</b>. Move down only when (a) the state must be <b>separate per instance</b>, or (b) it must be <b>discarded</b> when a UI area goes away. Component scope has the cleanest lifetime (it dies with the component, running <code>ngOnDestroy</code>).</p>` },
  ],
  terms: [
    ['Element injector', 'Implicit per-node injector built from component/directive <code>providers</code> and <code>viewProviders</code>; follows the template tree.'],
    ['Environment injector', 'An <code>R3Injector</code> based injector for root, routes or manual use; follows the app/route tree.'],
    ['EnvironmentInjector', 'The class/token for environment injectors; injectable so you can create children with <code>createEnvironmentInjector</code>.'],
    ['providers', 'Component/directive option: providers visible to the view <b>and</b> projected content.'],
    ['viewProviders', 'Component option: providers visible only to the component\'s own view, not to projected content.'],
    ['Route providers', 'The <code>providers</code> array on a route; creates a route-level environment injector.'],
    ['optional', '<code>inject(T, { optional: true })</code>: return <code>null</code> instead of NG0201 when not found.'],
    ['self', 'Restrict the lookup to the current node\'s own injector.'],
    ['skipSelf', 'Start the lookup at the parent, ignoring the current node\'s own providers.'],
    ['host', 'Stop the upward search at the host element of the current component.'],
    ['Multi provider', 'A provider with <code>multi: true</code>; all providers for the token are collected into an array.'],
    ['provideAppInitializer', 'Registers a function run during bootstrap before first render; can return a Promise to make bootstrap wait.'],
    ['provideEnvironmentInitializer', 'Registers a synchronous function run when an environment injector is created.'],
    ['makeEnvironmentProviders', 'Wraps providers into an <code>EnvironmentProviders</code> value that may only be used in environment-level places.'],
    ['provideX() function', 'Convention for shipping library/feature setup as a function returning <code>EnvironmentProviders</code>.'],
    ['Abstract class token', 'An abstract class used both as a type and as the DI key; implementations are chosen with <code>useClass</code>.'],
    ['forwardRef', 'Defers resolving a class reference to avoid declaration-order problems in decorators.'],
  ],
  links: [
    ['Hierarchical injectors', 'https://angular.dev/guide/di/hierarchical-dependency-injection'],
    ['Defining dependency providers', 'https://angular.dev/guide/di/defining-dependency-providers'],
    ['Route providers (router guide)', 'https://angular.dev/guide/routing'],
    ['Testing with dependency injection', 'https://angular.dev/guide/testing'],
    ['Angular API reference: makeEnvironmentProviders', 'https://angular.dev/api/core/makeEnvironmentProviders'],
    ['Angular API reference: provideAppInitializer', 'https://angular.dev/api/core/provideAppInitializer'],
  ],
  related: ['di', 'state-services', 'state-libraries', 'routing-advanced', 'unit-testing', 'app-architecture'],

  arch: [
    {
      id: 'boot', title: 'Bootstrap & initializers', vb: [360, 520],
      desc: 'What happens when a page loads: providers are registered, <b>environment initializers</b> run (sync), then the <b>app initializer</b> runs and <b>blocks first render</b> while it waits for a config API. Items are <i>page loads</i>. Try the slow and failing API scenarios.',
      normal: 'Normal: the config call is quick, bootstrap proceeds and the first render happens for every page load.',
      labels: { sent: 'page loads', done: 'first render', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'lost' },
      nodes: [
        { id: 'src', label: 'Page load', sub: 'user opens app', icon: '🌐', x: 180, y: 38, kind: 'source', rate: 1, info: { what: 'The browser downloaded the bundle and starts Angular.' } },
        { id: 'boot', label: 'bootstrapApp', sub: 'create root env', icon: '🚀', x: 180, y: 118, w: 112, conc: 4, cap: 8, info: { what: '<code>bootstrapApplication(App, appConfig)</code> builds the platform and root environment injector and registers every provider (<code>makeEnvironmentProviders</code> output included).', see: 'di' } },
        { id: 'envinit', label: 'Env initializers', sub: 'sync, in order', icon: '🔧', x: 180, y: 198, w: 112, conc: 4, cap: 8, info: { what: 'Functions from <code>provideEnvironmentInitializer</code> run as the root injector is created. Synchronous: use for wiring and starting services.', how: ['Run in provider order', '<code>inject()</code> works inside'] } },
        { id: 'appinit', label: 'App initializers', sub: 'block first render', icon: '⏳', x: 180, y: 278, w: 112, kind: 'queue', queue: true, qmax: 20, retries: 1, retryDelay: 0.5, info: { what: 'Functions from <code>provideAppInitializer</code>. Angular waits for returned Promises before it renders the root component.', how: ['A slow initializer = a slow first paint', 'An initializer that throws = bootstrap fails'], cost: 'Directly adds to time-to-first-render', breaks: ['Awaiting a slow or flaky API with no timeout', 'Doing non-essential work (analytics) here'] } },
        { id: 'api', label: 'Config API', sub: 'feature flags', icon: '☁️', x: 180, y: 358, w: 112, kind: 'ext', conc: 2, cap: 1.5, info: { what: 'A remote call made by an initializer (config, flags, session).', breaks: ['Down: bootstrap fails with a blank page', 'Slow: everyone waits'] } },
        { id: 'render', label: 'First render', sub: 'app visible', icon: '🖼️', x: 180, y: 440, w: 112, kind: 'store', conc: 8, cap: 20, info: { what: 'Initializers finished, root component created, first change detection and paint.' } },
      ],
      links: [
        { from: 'src', to: 'boot' }, { from: 'boot', to: 'envinit' }, { from: 'envinit', to: 'appinit' },
        { from: 'appinit', to: 'api', sync: true, label: 'await config' }, { from: 'api', to: 'render' }
      ],
      scenarios: [
        { id: 'slow', label: 'Config API slow', slow: { api: 0.2 }, desc: '<b>The initializer awaits a slow call.</b> Page loads pile up at <i>App initializers</i> (waiting grows) and first render is delayed for everybody. This is the real cost of awaited initializers.' },
        { id: 'down', label: 'Config API down', down: ['api'], desc: '<b>The call fails.</b> Nothing can pass the initializers, so page loads pile up at <i>App initializers</i> and <b>no first render ever happens</b> (first render stays at 0). In a browser this is a blank or half-loaded page. Mitigate with a timeout and a built-in default.' },
        { id: 'burst', label: 'Launch day ×3', load: 3, desc: '<b>Three times the page loads.</b> The config API becomes the bottleneck; consider serving config as a static file / CDN or inlining it.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Application startup, step by step', diagram: 'boot',
      desc: 'From <code>bootstrapApplication</code> to the first paint.',
      steps: [
        { t: 'Bundle loaded, bootstrap called', links: ['src>boot'], d: '<p><code>main.ts</code> calls <code>bootstrapApplication(App, appConfig)</code>. Angular builds the <b>platform injector</b> and then the <b>root environment injector</b> with your <code>providers</code>.</p>' },
        { t: 'Providers registered, not yet created', nodes: ['boot'], d: '<p>Registering a provider only stores a <i>record</i> (token, factory). Nothing is instantiated yet: services are created lazily on first <code>inject</code>.</p>', tip: 'This is why a service with no user stays unbuilt.' },
        { t: 'Environment initializers run', links: ['boot>envinit'], nodes: ['envinit'], d: '<p>Everything registered with <code>provideEnvironmentInitializer</code> runs synchronously, in provider order, inside an injection context. A <code>provideShop()</code> that registered one does its wiring here.</p>' },
        { t: 'App initializers start', links: ['envinit>appinit'], nodes: ['appinit'], d: '<p>Functions from <code>provideAppInitializer</code> are executed; their returned Promises/Observables are collected. Angular will wait for <b>all</b> of them before rendering.</p>' },
        { t: 'The initializer awaits remote config', links: ['appinit>api', 'api>render'], nodes: ['api'], d: '<p>Say it calls <code>ConfigService.load()</code> over HTTP. While this is pending the user sees the static <code>index.html</code> shell (or a blank page).</p>', warn: 'Slow or hanging calls here delay <b>everything</b>. Add a timeout and a default.' },
        { t: 'Failure path', links: ['appinit>api'], nodes: ['api'], d: '<p>If the Promise rejects, <code>bootstrapApplication</code> rejects and no component is created; if it never settles, the app never starts. Catch and time out inside the initializer if the app can run with defaults.</p>' },
        { t: 'Root component created, first render', links: ['api>render'], nodes: ['render'], d: '<p>All initializers settled: Angular creates <code>App</code>, which starts requesting services (lazily instantiated now), runs change detection and paints.</p>' },
      ],
    },
  ],

  playground: [
    { title: 'self, skipSelf, optional and host', desc: 'Three nested components each provide <code>LEVEL</code>. The probe at the bottom asks for it in different ways. Read each result to see which injector answered.',
      try: ['Change the probe\'s <code>providers</code> value and see which lines change.', 'Remove the Child\'s <code>providers</code>: <code>skipSelf</code> now returns \'app\'.', 'Remove every LEVEL provider: <code>plain</code> throws NG0201 but the optional lines show none.'],
      code: `import { Component, InjectionToken, inject } from '@angular/core';

const LEVEL = new InjectionToken<string>('LEVEL');

@Component({
  selector: 'app-probe',
  providers: [{ provide: LEVEL, useValue: 'probe' }],
  template: \`
    <p>default: {{ plain }}</p>
    <p>skipSelf: {{ skip }}</p>
    <p>self + optional: {{ onlyMe ?? 'none' }}</p>
    <p>host + optional: {{ hostOnly ?? 'none' }}</p>
  \`,
})
class Probe {
  plain = inject(LEVEL);
  skip = inject(LEVEL, { skipSelf: true });
  onlyMe = inject(LEVEL, { self: true, optional: true });
  hostOnly = inject(LEVEL, { host: true, optional: true });
}

@Component({ selector: 'app-child', imports: [Probe], providers: [{ provide: LEVEL, useValue: 'child' }], template: '<app-probe />' })
class Child {}

@Component({
  selector: 'app-root',
  imports: [Child],
  providers: [{ provide: LEVEL, useValue: 'app' }],
  template: '<h4>app provides "app", child provides "child", probe provides "probe"</h4><app-child />',
})
export class App {}` },
    { title: 'provideShop(), multi providers and initializers', desc: 'A feature packaged as <code>provideShop()</code> using <code>makeEnvironmentProviders</code>: a config value, two <b>multi</b> validators and an environment initializer. An app initializer waits 100 ms first. The page prints the startup order.',
      try: ['Add a third validator in <code>provideShop</code> and test input 0 again.', 'Remove the Promise from <code>provideAppInitializer</code>: the order of "app-init done" changes.', 'Pass <code>{ currency: \'USD\' }</code> to <code>provideShop</code>.'],
      code: `import { Component, EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders,
  provideAppInitializer, provideEnvironmentInitializer } from '@angular/core';

type Validator = (n: number) => string | null;
const SHOP_CONFIG = new InjectionToken<{ currency: string }>('SHOP_CONFIG');
const VALIDATORS = new InjectionToken<Validator[]>('VALIDATORS');
const bootLog: string[] = [];

function provideShop(options: { currency?: string } = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: SHOP_CONFIG, useValue: { currency: 'INR', ...options } },
    { provide: VALIDATORS, multi: true, useValue: (n: number) => (n > 0 ? null : 'must be positive') },
    { provide: VALIDATORS, multi: true, useValue: (n: number) => (Number.isInteger(n) ? null : 'must be whole') },
    provideEnvironmentInitializer(() => { bootLog.push('env-init: shop (' + inject(SHOP_CONFIG).currency + ')'); }),
  ]);
}

const appProviders = [
  provideShop(),
  provideAppInitializer(() => {
    bootLog.push('app-init: start');
    return new Promise<void>(r => setTimeout(() => { bootLog.push('app-init: done'); r(); }, 100));
  }),
];

@Component({
  selector: 'app-root',
  template: \`
    <h4>Startup order</h4>
    <ol>@for (l of log; track l) { <li>{{ l }}</li> }</ol>
    <h4>{{ validators.length }} validators ({{ cfg.currency }})</h4>
    @for (v of samples; track v) { <p>{{ v }}: {{ check(v) }}</p> }
  \`,
})
export class App {
  cfg = inject(SHOP_CONFIG);
  validators = inject(VALIDATORS);
  log = bootLog;
  samples = [0, 1.5, 3];
  check(n: number) { return this.validators.map(f => f(n)).filter(Boolean).join(', ') || 'ok'; }
}` },
    { title: 'providers vs viewProviders', desc: 'The same <code>Probe</code> appears twice in the card: once in the card\'s <b>own template</b> and once as <b>projected content</b>. <code>providers</code> reach both; <code>viewProviders</code> reach only the first.',
      try: ['Move the <code>VIEW_T</code> entry from <code>viewProviders</code> to <code>providers</code>: the projected probe now sees it.', 'Wrap the card in a second card and see which values nest.', 'Use <code>{ optional: true }</code> in the probe for both; remove it and observe NG0201.'],
      code: `import { Component, InjectionToken, inject } from '@angular/core';

const VIEW_T = new InjectionToken<string>('VIEW_T');
const PROV_T = new InjectionToken<string>('PROV_T');

@Component({
  selector: 'app-probe',
  template: 'viewProviders: {{ v ?? "not visible" }} | providers: {{ p ?? "not visible" }}',
})
class Probe {
  v = inject(VIEW_T, { optional: true });
  p = inject(PROV_T, { optional: true });
}

@Component({
  selector: 'app-card',
  imports: [Probe],
  providers: [{ provide: PROV_T, useValue: 'card providers' }],
  viewProviders: [{ provide: VIEW_T, useValue: 'card viewProviders' }],
  template: \`
    <b>Inside the card template:</b> <app-probe />
    <br><b>Projected content:</b> <ng-content />
  \`,
})
class Card {}

@Component({
  selector: 'app-root',
  imports: [Card, Probe],
  template: '<app-card><app-probe /></app-card>',
})
export class App {}` },
  ],

  options: {
    intro: 'How to scope a service, and how to package setup. The choice decides <b>how many instances exist, who can see them and when they die</b>.',
    cols: ['', 'Root singleton', 'Route-scoped', 'Component-scoped', 'provideX() function', 'Abstract class + useClass', 'Multi provider'],
    rows: [
      ['Instances', 'One per app', 'One per route injector', 'One per component instance', 'Whatever it provides', 'One (or per scope)', 'Array of many'],
      ['Visible to', 'Everyone', 'Components under that route', 'That component, its view and content', 'The injector it is placed in', 'Whoever the provider is visible to', 'Same as providers'],
      ['Lifetime', 'App', 'Route injector', 'Component', 'Injector', 'Injector', 'Injector'],
      ['Reset state when leaving?', 'No (manual)', 'No (injector is cached), manual reset', 'Yes, automatic', 'n/a', 'n/a', 'n/a'],
      ['Tree-shakable', 'Yes', 'No', 'No', 'Partly (feature <code>withX()</code>)', 'Implementation chosen at config', 'No'],
      ['Best for', 'Auth, cart, API clients', 'Feature area store', 'Form/editor/grid state', 'Libraries, shared setup', 'Swappable implementations', 'Plug-ins, validators, initializers'],
    ],
    best: [
      { name: 'Root singleton', when: 'State that is genuinely app-wide, or no state at all. Default.' },
      { name: 'Route-scoped', when: 'Feature state that only makes sense inside one area; keeps the main bundle and root clean.' },
      { name: 'Component-scoped', when: 'Many independent instances of the same widget, each with its own state; cleanest cleanup.' },
      { name: 'provideX() function', when: 'You publish a feature or library and want one-line, typed, safe setup.' },
      { name: 'Abstract class token', when: 'You need to swap implementations by environment or in tests.' },
      { name: 'Multi provider', when: 'Several independent contributors add to one list (validators, interceptors, handlers).' },
    ],
  },
  decide: {
    title: 'Which scope and pattern?', start: 'q1',
    nodes: {
      q1: { q: 'Are you shipping reusable setup for an app or other teams?', a: [['Yes', 'rProvide'], ['No, a feature service', 'q2']] },
      q2: { q: 'Does each instance of a UI widget need its own state?', a: [['Yes', 'rComp'], ['No', 'q3']] },
      q3: { q: 'Should the state live only inside one lazy feature area?', a: [['Yes', 'rRoute'], ['No', 'q4']] },
      q4: { q: 'Do several independent parts contribute to one list?', a: [['Yes', 'rMulti'], ['No', 'q5']] },
      q5: { q: 'Will the implementation differ by environment or in tests?', a: [['Yes', 'rAbstract'], ['No', 'rRoot']] },
      rProvide: { r: 'A provideX() function with makeEnvironmentProviders', why: 'Typed options, safe placement, optional withX() features, tree-shakable.' },
      rComp: { r: 'Component <code>providers</code>', why: 'One instance per widget, destroyed with it.' },
      rRoute: { r: 'Route <code>providers</code>', why: 'Feature-local, invisible outside, lives in the lazy chunk.' },
      rMulti: { r: 'A multi provider token', why: 'Contributors register independently; consumers get an array.' },
      rAbstract: { r: 'Abstract class token + useClass', why: 'Depend on the contract, choose the implementation in config or tests.' },
      rRoot: { r: 'providedIn: root', why: 'Simplest shared singleton and tree-shakable.' },
    },
  },

  build: {
    intro: 'Package a small feature as <code>provideShop()</code>, give a checkout area its own route-scoped store and a per-widget component-scoped service, and load config in an app initializer with a safe fallback.',
    arch: '<code>provideShop()</code> (token + multi validators + initializer) → <code>app.config.ts</code> → lazy <code>checkout</code> route with <code>CheckoutStore</code> in route <code>providers</code> → <code>QuantityPicker</code> component with its own <code>PickerState</code>.',
    steps: [
      { t: 'Create the project', shell: 'ng new di-scopes --style=css --ssr=false\ncd di-scopes\nng generate component checkout\nng generate component quantity-picker' },
      { t: 'The provideShop() function', code: `// src/app/shop/provide-shop.ts
import { EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders, provideEnvironmentInitializer } from '@angular/core';

export interface ShopConfig { currency: string }
export const SHOP_CONFIG = new InjectionToken<ShopConfig>('SHOP_CONFIG');
export const PRICE_RULES = new InjectionToken<Array<(p: number) => string | null>>('PRICE_RULES');

export function provideShop(config: Partial<ShopConfig> = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: SHOP_CONFIG, useValue: { currency: 'INR', ...config } },
    { provide: PRICE_RULES, multi: true, useValue: (p: number) => (p > 0 ? null : 'price must be positive') },
    provideEnvironmentInitializer(() => console.log('shop ready in', inject(SHOP_CONFIG).currency)),
  ]);
}` },
      { t: 'App config with a guarded app initializer', d: 'Wait for config, but never block forever: race against a timeout and fall back to defaults.',
        code: `// src/app/app.config.ts
import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { firstValueFrom, timeout, catchError, of } from 'rxjs';
import { routes } from './app.routes';
import { provideShop } from './shop/provide-shop';
import { RemoteConfig } from './remote-config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    provideRouter(routes),
    provideShop({ currency: 'INR' }),
    provideAppInitializer(() => {
      const rc = inject(RemoteConfig);
      return firstValueFrom(rc.load().pipe(timeout(1500), catchError(() => of(null))));   // fall back, do not block
    }),
  ],
};` },
      { t: 'Route-scoped store', d: 'Every component in the checkout area shares one <code>CheckoutStore</code>; it is not visible elsewhere.',
        code: `// src/app/app.routes.ts
import { Routes } from '@angular/router';
import { CheckoutStore } from './checkout/checkout-store';

export const routes: Routes = [
  {
    path: 'checkout',
    providers: [CheckoutStore],
    loadComponent: () => import('./checkout/checkout').then(m => m.Checkout),
  },
];

// src/app/checkout/checkout-store.ts
import { Injectable, signal } from '@angular/core';
@Injectable()                       // no providedIn: only provided by the route
export class CheckoutStore { readonly step = signal(1); next() { this.step.update(s => s + 1); } }` },
      { t: 'Component-scoped service', d: 'Two pickers on one page keep separate counts.',
        code: `// src/app/quantity-picker/quantity-picker.ts
import { Component, Injectable, inject, signal } from '@angular/core';

@Injectable()
class PickerState { readonly qty = signal(1); inc() { this.qty.update(q => q + 1); } }

@Component({
  selector: 'app-quantity-picker',
  providers: [PickerState],           // one per picker instance
  template: \`<button (click)="s.inc()">+</button> {{ s.qty() }}\`,
})
export class QuantityPicker { s = inject(PickerState); }` },
      { t: 'Test with overrides', test: `// src/app/quantity-picker/quantity-picker.spec.ts
import { TestBed } from '@angular/core/testing';
import { QuantityPicker } from './quantity-picker';

it('each picker keeps its own count', async () => {
  const a = TestBed.createComponent(QuantityPicker);
  const b = TestBed.createComponent(QuantityPicker);
  a.nativeElement.querySelector('button').click();
  await a.whenStable(); await b.whenStable();
  expect(a.nativeElement.textContent).toContain('2');
  expect(b.nativeElement.textContent).toContain('1');
});` },
    ],
    verify: [
      'Console prints "shop ready in INR" once at startup (environment initializer).',
      'Taking the config API offline still renders the app after ~1.5 s (timeout fallback).',
      'Two pickers show independent numbers; the checkout store is not injectable from the shell.',
    ],
  },

  pitfalls: [
    { t: 'Service in route providers but also providedIn root', symptom: 'Route components do not see state saved by the shell, or vice versa.', cause: 'The route injector creates its own instance that shadows the root one.', fix: 'Pick one scope. Remove <code>providedIn</code> from route-only services so a missing provider fails loudly.' },
    { t: 'Expecting route state to reset on every visit', symptom: 'Old data shows when re-entering a route.', cause: 'The route injector (and its services) is cached after first creation.', fix: 'Reset in the store (e.g. on route enter via a resolver/guard/component init) or scope the store to the component that hosts the flow.' },
    { t: 'Component providers ignored in tests', symptom: 'TestBed provider override has no effect.', cause: 'A service listed in a component\'s <code>providers</code> is created by the component injector, closer than TestBed\'s root.', fix: '<code>TestBed.overrideComponent(Comp, { set: { providers: [...] } })</code>.' },
    { t: 'Multi provider replaced by a child injector', symptom: 'Validators/handlers from the app config vanish inside a feature.', cause: 'A child injector with its own multi providers shadows the parent array.', fix: 'Inject the parent array with <code>skipSelf</code> and concatenate, or register everything at one level.' },
    { t: 'Blocking initializer with no timeout', symptom: 'White page when the config endpoint is slow or down.', cause: 'Bootstrap awaits the initializer forever or fails on rejection.', fix: 'Add <code>timeout()</code>, catch errors and fall back; move non-essential work out of the initializer.' },
    { t: 'Raw Provider[] in the wrong place', symptom: 'Initializer or environment-only provider does nothing or behaves differently.', cause: 'Environment-level providers placed in a component\'s <code>providers</code>.', fix: 'Wrap in <code>makeEnvironmentProviders</code> so TypeScript rejects the misplacement.' },
    { t: 'viewProviders token injected by projected content', symptom: 'NG0201 in a component that is projected into a card.', cause: 'viewProviders are invisible to content children.', fix: 'Use <code>providers</code> if consumers must see it; keep <code>viewProviders</code> for private details.' },
    { t: 'skipSelf with nothing above', symptom: 'NG0201 on the first (outermost) node of a recursive tree.', cause: 'No outer provider exists for the root node.', fix: 'Add <code>optional: true</code> and treat <code>null</code> as "I am the root".' },
  ],
  checklist: [
    'Each service has the narrowest scope that still shares what must be shared; default is root.',
    'Route-only or component-only services omit <code>providedIn</code> so misuse fails loudly.',
    'Library/feature setup is exposed as <code>provideX()</code> returning <code>EnvironmentProviders</code>.',
    'App initializers are few, fast, have timeouts and fallbacks.',
    'Multi tokens are documented: who may contribute, and ordering assumptions.',
    'Optional dependencies use <code>{ optional: true }</code> and handle <code>null</code>.',
    'Swappable collaborators use an abstract class or token, not <code>new</code>.',
    'Tests override component-scoped providers with <code>overrideComponent</code>.',
    'Lazy routes are checked: the services they need are provided at root or on that route.',
  ],
  quiz: [
    { q: 'Which injector tree is searched <b>first</b> by <code>inject()</code>?', a: ['Environment injectors', 'Element injectors (template tree)', 'Platform injector', 'The router\'s'], c: 1, why: 'The lookup starts at the requesting node, walks up the element tree, and only then goes to environment injectors.' },
    { q: 'A component provides a token in <code>viewProviders</code>. Who can inject it?', a: ['Anyone in the app', 'Its own template, not projected content', 'Only its parent', 'Only its projected content'], c: 1, why: 'viewProviders are visible to the component\'s own view but hidden from <code>ng-content</code> children.' },
    { q: 'What does <code>inject(X, { skipSelf: true })</code> do?', a: ['Ignores optional providers', 'Starts the lookup at the parent, ignoring the current node\'s providers', 'Skips the root', 'Throws if X is provided'], c: 1, why: 'skipSelf excludes the current node so you reach the outer provider, useful for nested trees.' },
    { q: 'What is special about <code>provideAppInitializer</code> compared to <code>provideEnvironmentInitializer</code>?', a: ['It is synchronous only', 'Bootstrap waits for a returned Promise before first render', 'It runs on every navigation', 'It cannot use inject()'], c: 1, why: 'App initializers can be asynchronous and block the first render until they settle; environment initializers are synchronous.' },
    { q: 'Why does <code>makeEnvironmentProviders</code> return an opaque <code>EnvironmentProviders</code>?', a: ['To hide secrets', 'So environment-only providers cannot be put into a component\'s providers', 'To make them lazy', 'To bypass tree-shaking'], c: 1, why: 'The type prevents placing initializer-style providers where they would not behave as environment providers.' },
    { q: 'A lazy route lists <code>providers: [Store]</code>. The app shell header injects <code>Store</code>. Result?', a: ['Works, shared instance', 'NG0201: the shell cannot see the route injector', 'A second instance is created', 'Works only in production'], c: 1, why: 'Route providers live in the route\'s environment injector, which is below (not above) the shell.' },
    { q: 'A child injector declares multi providers for a token the parent also provides. What does a child component get?', a: ['Parent and child values merged', 'Only the child\'s array (it shadows the parent)', 'Only the parent\'s array', 'An error'], c: 1, why: 'Lookup stops at the first injector that has the token, so the child array replaces the parent array.' },
    { q: 'You want a separate service instance for every instance of a grid component, destroyed with it. Where do you provide it?', a: ['providedIn: root', 'The app config', 'The component\'s providers', 'A route provider'], c: 2, why: 'Component providers create one instance per component and destroy it with the component.' },
  ],
});
