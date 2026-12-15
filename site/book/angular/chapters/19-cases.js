BOOK.add({
  id: 'case-portal', part: 19, order: 1, icon: '🏢', minutes: 60,
  title: 'Case study: a dealer bookings portal',
  tagline: 'One app, end to end: zoneless + signals, feature folders, auth with guards and an interceptor, a filtered and paginated list with httpResource, a booking form, role-based UI, SSR for public pages, errors, tests and deployment.',
  summary: 'We design a realistic <b>dealer bookings portal</b>: dealers sign in, search and filter bookings, create and edit them; managers see team numbers; admins manage users. A small public site (landing, FAQ, product pages) must be fast and indexable. This chapter walks the whole architecture and shows <b>why each choice was made</b>, which alternatives were rejected, and what it costs. Every piece uses the modern Angular building blocks from the earlier chapters.',
  analogy: 'Think of building a branch office. The <b>shell</b> (routing, layout, auth) is the building and security desk; each <b>feature</b> (bookings, dashboard, admin) is a department with its own room and rules; <b>services and signals</b> are the internal mail and whiteboards; the <b>public site</b> is the shop window facing the street (rendered ahead of time), while the app behind the door is a normal single-page workspace.',
  points: [
    '<b>Hybrid rendering:</b> the public marketing pages are prerendered or server-rendered for SEO and speed; the authenticated app is client-side rendered (CSR). Do not SSR what Google cannot see anyway.',
    '<b>Zoneless + signals + OnPush-style thinking</b> from day one: state in signals, derived data in <code>computed</code>, server data in <code>httpResource</code>. No zone.js, fewer change detection runs.',
    '<b>Feature-based structure:</b> <code>core/</code> (singletons: auth, http), <code>shared/</code> (dumb UI), <code>features/*</code> (lazy, one folder per business area). Features do not import each other.',
    '<b>Auth in three parts:</b> a functional <code>authGuard</code> (can this user open the route?), a functional <code>authInterceptor</code> (attach credentials, handle 401), and a <code>roles</code> signal that drives role-based UI. The server must still enforce every permission.',
    '<b>Server data with <code>httpResource</code></b> (reactive reads: filters and page are signals) and <code>HttpClient</code> for writes. URL query params are the source of truth for filters, so links are shareable.',
    '<b>Forms:</b> typed Reactive Forms are the stable default; Signal Forms are the newer, signal-native option. Pick one per project and keep validation messages in one place.',
    '<b>Errors are a feature:</b> retry only safe requests, map status codes to messages, show recoverable states (retry button), and report to monitoring with a release id.',
    '<b>Test pyramid:</b> many fast unit tests (Vitest), component tests with <code>HttpTestingController</code>, a few Playwright flows (login, create booking). Deploy: static host + CDN for the app, a container for SSR pages.',
  ],
  read: [
    { h: 'Requirements and the first decisions', p: `
      <p>We are building a portal for <b>dealers</b> to manage vehicle service <b>bookings</b> (generic: it could be appointments, orders, tickets). Requirements that drive the architecture:</p>
      <ul>
        <li>About 2,000 dealers, peak 300 concurrent users; mostly desktop, some tablets, flaky Wi-Fi.</li>
        <li>Three roles: <b>dealer</b> (own bookings), <b>manager</b> (team view and reports), <b>admin</b> (users and settings).</li>
        <li>Bookings list with <b>filters</b> (status, date range, search) and <b>pagination</b> (tens of thousands of rows server-side).</li>
        <li>Create/edit booking form with validation and clear server errors.</li>
        <li>Public pages (home, how it works, FAQ, locations) that must be indexable and load fast on mobile.</li>
        <li>Sign-in through the company identity provider (OpenID Connect); a REST API already exists.</li>
      </ul>
      <table>
        <tr><th>Decision</th><th>Choice</th><th>Why (and what we rejected)</th></tr>
        <tr><td>Change detection</td><td>Zoneless + signals</td><td>Less runtime, no zone.js patching; fits signal-based <code>httpResource</code>. Rejected: zone.js (extra checks, bundle weight)</td></tr>
        <tr><td>Rendering</td><td>Hybrid: prerender/SSR public, CSR app</td><td>SEO where it matters, cheap hosting for the rest. Rejected: SSR everything (cost, complexity, no SEO gain behind a login)</td></tr>
        <tr><td>State</td><td>Signals in feature services; server data in resources</td><td>Small team, mostly server state. Rejected: NgRx Store (boilerplate not justified); revisit if cross-feature workflows grow</td></tr>
        <tr><td>Data fetching</td><td><code>httpResource</code> + <code>HttpClient</code></td><td>Reactive, cancels stale requests, built into Angular. Rejected: hand-rolled subscribe/unsubscribe</td></tr>
        <tr><td>Forms</td><td>Typed Reactive Forms (Signal Forms evaluated)</td><td>Stable, rich ecosystem. Signal Forms are newer; check their current status on angular.dev</td></tr>
        <tr><td>Structure</td><td>Single app, feature folders, lazy routes</td><td>One team. Rejected: micro-frontends (organisational cost with no team boundary yet)</td></tr>
        <tr><td>Tests</td><td>Vitest + Testing Library style + Playwright</td><td>Fast feedback, real browser for critical flows</td></tr>
      </table>` },
    { h: 'Project structure: feature folders and boundaries', p: `
      <p>Structure by <b>business feature</b>, not by file type. A new developer opens <code>features/bookings</code> and finds everything about bookings: routes, pages, components, the data service, models, tests.</p>
<pre><code>src/app/
  app.config.ts            providers: router, http, zoneless, error handler
  app.routes.ts            top-level lazy routes
  app.ts                   shell component (header, nav, router-outlet)
  core/                    singletons used app-wide
    auth/                  auth.service.ts, auth.guard.ts, auth.interceptor.ts, roles.ts
    http/                  api-url.token.ts, error.interceptor.ts, retry.interceptor.ts
    errors/                global-error-handler.ts, toast.service.ts
  shared/                  dumb, reusable UI (no business logic)
    ui/                    button, table, pagination, status-badge
    pipes/                 date-range.pipe.ts
  features/
    bookings/
      bookings.routes.ts
      bookings-list.page.ts      (filters + table + pagination)
      booking-form.page.ts       (create/edit)
      booking.model.ts
      bookings.api.ts            (HttpClient writes, resource helpers)
    dashboard/ ...
    admin/ ...
  public/                  landing, faq (prerendered)</code></pre>
      <p><b>Rules that keep it healthy:</b> (1) a feature imports from <code>core</code> and <code>shared</code> only, never from another feature (share via a small service in <code>core</code> or a shared model); (2) <code>shared</code> never imports from <code>features</code>; (3) every feature is reached through a lazy route; (4) enforce the rules with lint (ESLint <code>no-restricted-imports</code>, or Nx module boundaries when the app grows into a workspace). Barrel files (<code>index.ts</code>) are fine for a library's public API but can hurt tree-shaking and slow builds when overused inside an app.</p>
<pre><code>// app.routes.ts: every feature is a lazy chunk
export const routes: Routes = [
  { path: '', loadComponent: () =&gt; import('./public/home.page').then(m =&gt; m.HomePage), title: 'Dealer portal' },
  { path: 'login', loadComponent: () =&gt; import('./core/auth/login.page').then(m =&gt; m.LoginPage) },
  { path: 'app', canActivate: [authGuard],
    loadComponent: () =&gt; import('./app-shell').then(m =&gt; m.AppShell),
    children: [
      { path: 'bookings', loadChildren: () =&gt; import('./features/bookings/bookings.routes').then(m =&gt; m.BOOKINGS_ROUTES) },
      { path: 'dashboard', canActivate: [roleGuard('manager', 'admin')],
        loadComponent: () =&gt; import('./features/dashboard/dashboard.page').then(m =&gt; m.DashboardPage) },
      { path: 'admin', canMatch: [roleGuard('admin')],
        loadChildren: () =&gt; import('./features/admin/admin.routes').then(m =&gt; m.ADMIN_ROUTES) },
      { path: '', pathMatch: 'full', redirectTo: 'bookings' },
    ] },
  { path: '**', loadComponent: () =&gt; import('./public/not-found.page').then(m =&gt; m.NotFoundPage) },
];</code></pre>
      <p>Note <code>canMatch</code> on the admin area: if the user is not an admin the route does not even match, so the admin chunk is <b>never downloaded</b> for them. <code>canActivate</code> would download it first and then block.</p>` },
    { h: 'Application config: zoneless, router, HTTP, errors', p: `
      <p>Everything the app needs at startup is one array of providers. Order does not matter, but grouping helps:</p>
<pre><code>// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),            // route uncaught errors to ErrorHandler
    provideRouter(routes,
      withComponentInputBinding(),                    // route params and query params become inputs
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      withViewTransitions()),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor, retryInterceptor, errorInterceptor])),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideAppInitializer(() =&gt; inject(AuthService).restoreSession()),   // before first render
  ],
};</code></pre>
      <ul>
        <li><b>Zoneless:</b> views refresh because a <b>signal</b> they read changed, a template event fired, or <code>markForCheck</code> was called; not because a timer or XHR happened somewhere. Third-party code that mutates plain fields from a timer will not update the view; wrap such state in a signal.</li>
        <li><b>Interceptor order matters:</b> they run in array order for the request and in reverse for the response. <code>auth</code> first adds the token; <code>retry</code> wraps the call; <code>error</code> turns the final failure into a friendly error.</li>
        <li><b><code>provideAppInitializer</code></b> blocks the first render until the promise settles. We use it to restore the session (silent token refresh) so guards see the right state on the very first navigation.</li>
        <li><b><code>withComponentInputBinding()</code></b> lets a routed component declare <code>id = input&lt;string&gt;()</code> and receive the <code>:id</code> route parameter; query params work the same way.</li>
      </ul>` },
    { h: 'Auth: guard, interceptor, roles and what is really secure', p: `
      <p>Three small pieces with clear jobs. The <b>AuthService</b> owns the user as a signal; everything else reads it.</p>
<pre><code>// core/auth/auth.service.ts
export type Role = 'dealer' | 'manager' | 'admin';
interface User { id: string; name: string; roles: Role[] }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  readonly user = signal&lt;User | null&gt;(null);
  readonly isSignedIn = computed(() =&gt; this.user() !== null);
  readonly roles = computed(() =&gt; this.user()?.roles ?? []);
  hasRole = (...r: Role[]) =&gt; this.roles().some(x =&gt; r.includes(x));

  async restoreSession() {
    try { this.user.set(await firstValueFrom(this.http.get&lt;User&gt;('/api/me'))); }
    catch { this.user.set(null); }
  }
  signOut() { this.user.set(null); /* then call the IdP logout endpoint */ }
}

// core/auth/auth.guard.ts: functional guards
export const authGuard: CanActivateFn = (route, state) =&gt; {
  const auth = inject(AuthService);
  return auth.isSignedIn() ? true : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
export const roleGuard = (...roles: Role[]): CanMatchFn | CanActivateFn =&gt; () =&gt;
  inject(AuthService).hasRole(...roles) || inject(Router).createUrlTree(['/app/bookings']);

// core/auth/auth.interceptor.ts
export const authInterceptor: HttpInterceptorFn = (req, next) =&gt; {
  const auth = inject(AuthService);
  const apiReq = req.url.startsWith('/api') ? req.clone({ withCredentials: true }) : req;
  return next(apiReq).pipe(
    catchError((e: HttpErrorResponse) =&gt; {
      if (e.status === 401) { auth.signOut(); inject(Router).navigate(['/login']); }
      return throwError(() =&gt; e);
    }));
};</code></pre>
      <p><b>Where does the token live?</b> The safest pattern for a browser app is a <b>backend-for-frontend</b> (BFF) or API gateway that performs the OpenID Connect code flow and sets an <b>HttpOnly, Secure, SameSite cookie</b>; JavaScript never sees a token, which removes a whole class of XSS token theft. That is why the interceptor above only sets <code>withCredentials</code>. If you must call APIs directly with bearer tokens, use an OIDC library (authorization code + PKCE), keep access tokens in memory, refresh silently, and never use the implicit flow. Cross-site requests with cookies need CSRF protection: Angular's <code>HttpClient</code> reads an <code>XSRF-TOKEN</code> cookie and sends <code>X-XSRF-TOKEN</code> by default for mutating same-origin requests; configure with <code>withXsrfConfiguration</code>.</p>
      <p><b>Role-based UI</b> is only a convenience: hide what the user cannot use (<code>@if (auth.hasRole('admin')) { ... }</code>, a <code>*hasRole</code> directive, or route <code>canMatch</code>). <b>The API must check roles and ownership on every request</b>; a hidden button is not security. See the Security chapter.</p>` },
    { h: 'The bookings list: filters, pagination and httpResource', p: `
      <p>The list is a pure function of three pieces of state: the <b>status filter</b>, the <b>search text</b> and the <b>page</b>. Keep them in the <b>URL query string</b> so refresh, back button and shared links all work. Then derive the request from them:</p>
<pre><code>// features/bookings/bookings-list.page.ts
@Component({
  selector: 'app-bookings-list',
  imports: [RouterLink, StatusBadge, Pagination, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    &lt;input [value]="q()" (input)="update({ q: $any($event.target).value, page: 1 })" placeholder="Search"&gt;
    &lt;select [value]="status()" (change)="update({ status: $any($event.target).value, page: 1 })"&gt; ... &lt;/select&gt;

    @if (res.error(); as err) {
      &lt;app-error-box [error]="err" (retry)="res.reload()" /&gt;
    } @else {
      &lt;table [class.stale]="res.isLoading()"&gt;
        @for (b of res.value()?.items; track b.id) {
          &lt;tr&gt;&lt;td&gt;&lt;a [routerLink]="['..', b.id]"&gt;{{ b.id }}&lt;/a&gt;&lt;/td&gt;&lt;td&gt;{{ b.dealer }}&lt;/td&gt;
              &lt;td&gt;&lt;app-status-badge [status]="b.status" /&gt;&lt;/td&gt;&lt;/tr&gt;
        } @empty { &lt;tr&gt;&lt;td&gt;@if (!res.isLoading()) { No bookings match } &lt;/td&gt;&lt;/tr&gt; }
      &lt;/table&gt;
    }
    &lt;app-pagination [page]="page()" [pages]="pages()" (go)="update({ page: $event })" /&gt;
  \`,
})
export class BookingsListPage {
  // route query params arrive as inputs (withComponentInputBinding)
  q = input('');  status = input('');  page = input(1, { transform: numberAttribute });
  private router = inject(Router);

  res = httpResource&lt;Paged&lt;Booking&gt;&gt;(() =&gt; ({
    url: '/api/bookings',
    params: { q: this.q(), status: this.status(), page: this.page(), size: 20 },
  }));
  pages = computed(() =&gt; Math.max(1, Math.ceil((this.res.value()?.total ?? 0) / 20)));

  update(patch: Params) {
    this.router.navigate([], { queryParams: patch, queryParamsHandling: 'merge' });
  }
}</code></pre>
      <p><b>How httpResource behaves inside:</b> the request function is a reactive <code>computed</code>; when any signal it reads changes, the resource cancels the in-flight request (the underlying <code>HttpClient</code> subscription is unsubscribed) and starts a new one, so you never show results for an old filter. It exposes <code>value()</code>, <code>isLoading()</code>, <code>error()</code>, <code>status()</code> and <code>reload()</code> as signals, and it goes through the normal <b>interceptor chain</b>, so auth and retry apply. Add a debounce on the search box (update the signal after 300 ms) so you do not issue a request per keystroke. Pass a <b>mapping function</b> or the <code>parse</code> option when the response needs validation or conversion (for example date strings to <code>Date</code>).</p>
      <p><b>Writes</b> (create, update, delete) use <code>HttpClient</code>, then call <code>res.reload()</code> or navigate back to the list. For optimistic updates, set a local signal first and roll back on error. Server-side pagination matters: never load tens of thousands of rows and filter in the browser; if you need huge tables on screen use CDK virtual scroll.</p>` },
    { h: 'The booking form: validation and server errors', p: `
      <p>A booking has a customer, a vehicle, a date and a service type. The same page creates and edits (the route <code>new</code> vs <code>:id</code>).</p>
<pre><code>@Component({ selector: 'app-booking-form', imports: [ReactiveFormsModule], template: \`...\` })
export class BookingFormPage {
  id = input&lt;string&gt;();                              // from the route
  private fb = inject(NonNullableFormBuilder);
  private api = inject(BookingsApi);
  private toast = inject(ToastService);
  saving = signal(false);

  form = this.fb.group({
    customer: ['', [Validators.required, Validators.minLength(3)]],
    vehicle:  ['', Validators.required],
    date:     ['', [Validators.required, notInPast]],     // custom validator function
    notes:    [''],
  });

  async save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    try {
      await firstValueFrom(this.api.create(this.form.getRawValue()));
      this.toast.success('Booking saved');
      inject(Router).navigate(['/app/bookings']);
    } catch (e) {
      const err = e as HttpErrorResponse;
      if (err.status === 422) this.applyServerErrors(err.error.errors);   // field-level messages
      else if (err.status === 409) this.toast.warn('Someone else changed this booking. Reload.');
      else throw e;                                                       // global handler
    } finally { this.saving.set(false); }
  }
}</code></pre>
      <p><b>Reactive Forms vs Signal Forms.</b> Reactive Forms (<code>FormGroup</code>, <code>FormControl</code>) are mature, typed, and have the widest library support. <b>Signal Forms</b> (<code>@angular/forms/signals</code>: <code>form()</code>, <code>required()</code>, <code>[formField]</code>) model the form as a signal of your data with validation as a schema, which removes the observable layer and the "form value vs model" duplication. They are newer; check <b>angular.dev</b> for their current stability label before betting a large project on them, and prefer them for new, self-contained forms while the team learns. The playground below shows a small Signal Form.</p>
      <p><b>Server errors:</b> a <code>422</code> response with a field map is shown next to the fields (<code>control.setErrors({ server: message })</code>); <code>409</code> (conflict) tells the user someone else edited; <code>400</code> is a bug in the client; <code>5xx</code> goes to the global handler and a retry banner.</p>` },
    { h: 'Rendering: SSR for public pages, CSR for the app', p: `
      <p>Server-rendering is a tool for <b>first paint and SEO</b>. Behind a login neither matters, but a cost of SSR does: a Node server to run, cache, and secure. So split by route with <b>server routes</b> (the hybrid rendering API in <code>@angular/ssr</code>):</p>
<pre><code>// app.routes.server.ts
import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '',        renderMode: RenderMode.Prerender },   // built to static HTML at build time
  { path: 'faq',     renderMode: RenderMode.Prerender },
  { path: 'locations/:city', renderMode: RenderMode.Server },  // dynamic, rendered per request
  { path: 'app/**',  renderMode: RenderMode.Client },      // authenticated app: normal SPA
  { path: '**',      renderMode: RenderMode.Server },
];</code></pre>
      <ul>
        <li><b>Prerender</b> (SSG) for pages that change rarely: a CDN serves static HTML, no server cost at runtime.</li>
        <li><b>Server</b> for pages that depend on the request or fresh data; cache their HTML at the CDN with a short <code>s-maxage</code> for anonymous users.</li>
        <li><b>Client</b> for the app behind the login: the server sends the plain shell and the browser does the rest.</li>
        <li><b>Hydration</b> (<code>provideClientHydration</code>, with event replay and optional incremental hydration for <code>@defer</code> blocks) makes the server HTML interactive without re-creating the DOM. <code>HttpClient</code> responses fetched on the server are transferred in the page so the browser does not refetch.</li>
        <li>Code that touches <code>window</code>, <code>document</code> or <code>localStorage</code> must run only in the browser: use <code>afterNextRender</code> / <code>afterEveryRender</code> or inject <code>DOCUMENT</code> / <code>PLATFORM_ID</code> checks.</li>
      </ul>
      <p class="note">Exact option names for server routes and hydration helpers evolve between versions. Follow the current angular.dev SSR guide when you wire it; the architecture (static for public, client for the app) stays the same.</p>` },
    { h: 'Error handling, retries and resilience', p: `
      <p>Errors come from four places, each with its own handling:</p>
      <table>
        <tr><th>Source</th><th>Example</th><th>Handling</th></tr>
        <tr><td>Network / server</td><td>503, timeout, offline</td><td>Retry <b>safe</b> requests (GET) with backoff in an interceptor; show a banner with a retry button</td></tr>
        <tr><td>Client request errors</td><td>401, 403, 404, 409, 422</td><td>401: sign out and redirect; 403: "not allowed" page; 404: not-found state; 409/422: show next to the form</td></tr>
        <tr><td>Rendering / logic bugs</td><td>TypeError in a template</td><td>Global <code>ErrorHandler</code> logs to monitoring and shows a generic toast; the app keeps running</td></tr>
        <tr><td>Chunk load / version skew</td><td>Failed dynamic import after deploy</td><td><code>withNavigationErrorHandler</code>: reload once (see Deploying)</td></tr>
      </table>
<pre><code>// core/http/retry.interceptor.ts: retry only idempotent reads
export const retryInterceptor: HttpInterceptorFn = (req, next) =&gt;
  req.method !== 'GET' ? next(req) : next(req).pipe(
    retry({
      count: 2,
      delay: (err: HttpErrorResponse, attempt) =&gt;
        (err.status === 0 || err.status &gt;= 502) ? timer(300 * 2 ** (attempt - 1)) : throwError(() =&gt; err),
    }));

// core/errors/global-error-handler.ts
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private toast = inject(ToastService);
  handleError(error: unknown) {
    console.error(error);                 // plus: send to your monitoring SDK with release id
    this.toast.error('Something went wrong. We have been notified.');
  }
}</code></pre>
      <p><b>Never retry POST/PUT blindly</b>: you may create duplicate bookings. If you must, make the operation idempotent with an <b>idempotency key</b> header the server honours. Resources expose errors as a signal (<code>res.error()</code>), so each list can render its own recoverable state without a global popup. Add timeouts, and on the server side rate limits; on the client show <b>skeletons</b> for loading and <b>empty states</b> for "no data", which are different things.</p>` },
    { h: 'Testing and deployment', p: `
      <p><b>Unit tests (Vitest).</b> Pure logic (validators, pipes, services using signals) is tested without the DOM. For code that calls HTTP use <code>provideHttpClientTesting()</code> and <code>HttpTestingController</code>:</p>
<pre><code>it('requests page 2 filtered by status', async () =&gt; {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(BookingsListPage);
  fixture.componentRef.setInput('status', 'open');
  fixture.componentRef.setInput('page', 2);
  TestBed.tick();                                          // run effects / resource request
  const req = TestBed.inject(HttpTestingController).expectOne(r =&gt; r.url === '/api/bookings');
  expect(req.request.params.get('status')).toBe('open');
  req.flush({ items: [], total: 0 });
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('No bookings match');
});</code></pre>
      <p><b>Guards and interceptors</b> are plain functions: test with <code>TestBed.runInInjectionContext</code>. <b>Component tests</b> query by role and text, not by CSS class. <b>End-to-end (Playwright)</b> covers the money paths only: sign in, filter and open a booking, create a booking, role restrictions (a dealer cannot open <code>/app/admin</code>). Run them against the preview environment of each pull request.</p>
      <p><b>Deployment.</b> The prerendered/CSR output goes to a static host behind a CDN (hashed files immutable, <code>index.html</code> no-cache, SPA fallback for <code>/app/**</code>); the SSR server (only for dynamic public routes) runs as a container with at least two replicas. The pipeline: lint, unit tests, build with budgets, preview + e2e, promote the same artifact to production, tag the release in monitoring. Runtime <code>config.json</code> provides the API URL per environment. Details: the Deploying &amp; hosting chapter. <b>Monitoring:</b> error rate, API latency percentiles per endpoint, Web Vitals (LCP, INP), and a synthetic sign-in check.</p>` },
  ],
  terms: [
    ['Feature folder', 'A directory containing everything for one business area (routes, pages, services, models, tests). Lazy-loaded as a unit.'],
    ['Zoneless', 'Running Angular without zone.js. Updates are triggered by signals, template events and explicit <code>markForCheck</code>.'],
    ['httpResource', 'A signal-based resource that reads data with <code>HttpClient</code>; re-requests when the signals used in its request function change.'],
    ['Functional guard', 'A route guard written as a function using <code>inject()</code>, e.g. <code>CanActivateFn</code> or <code>CanMatchFn</code>.'],
    ['canMatch', 'A guard that decides whether a route <i>matches</i> at all; when false the lazy chunk is not downloaded.'],
    ['HTTP interceptor', 'A function that sees every <code>HttpClient</code> request and response; used for auth, retry and error mapping.'],
    ['BFF', 'Backend for frontend: a thin server that performs the sign-in flow and keeps tokens out of browser JavaScript.'],
    ['Role-based UI', 'Showing or hiding screens and buttons by the user\'s roles. A convenience only; the API enforces permissions.'],
    ['Hybrid rendering', 'Choosing per route between prerender, server rendering and client rendering.'],
    ['Hydration', 'Attaching Angular to server-rendered HTML so it becomes interactive without rebuilding the DOM.'],
    ['Idempotency key', 'A unique value sent with a write so the server can ignore a duplicate retry of the same operation.'],
    ['Optimistic update', 'Updating the UI before the server confirms, then rolling back if the call fails.'],
    ['Skeleton', 'A grey placeholder shaped like the content, shown while data loads.'],
    ['Signal Forms', 'A newer forms API (<code>@angular/forms/signals</code>) where the model is a signal and validation is a schema.'],
  ],
  links: [
    ['Angular routing', 'https://angular.dev/guide/routing'],
    ['httpResource', 'https://angular.dev/guide/http/http-resource'],
    ['HTTP interceptors', 'https://angular.dev/guide/http/interceptors'],
    ['Server-side and hybrid rendering', 'https://angular.dev/guide/ssr'],
    ['Zoneless change detection', 'https://angular.dev/guide/zoneless'],
    ['Reactive forms', 'https://angular.dev/guide/forms/reactive-forms'],
    ['Signal forms', 'https://angular.dev/guide/forms/signals/overview'],
    ['Testing HTTP', 'https://angular.dev/guide/http/testing'],
    ['Angular security guide', 'https://angular.dev/best-practices/security'],
    ['OWASP: Session management cheat sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html'],
  ],

  arch: [
    {
      id: 'portal', title: 'One click inside the portal', vb: [360, 580],
      desc: 'A dealer opens or filters the bookings list. The router runs guards, the page component updates signals, <code>httpResource</code> re-requests, interceptors add credentials and retry, and the API answers from the database. Failures end in the red boxes: not signed in goes to the login page, a failing API shows an error banner with retry.',
      normal: 'Normal day: signed-in dealers filter and page through bookings; requests succeed.',
      zones: [{ label: 'Browser (zoneless Angular)', x: 8, y: 80, w: 344, h: 340, tone: 'net' }, { label: 'Server side', x: 8, y: 430, w: 344, h: 140, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'Dealer', sub: 'clicks / filters', icon: '🧑‍💼', x: 180, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'A signed-in dealer using the list: changing filters, pages, opening a booking.' } },
        { id: 'router', label: 'Router', sub: 'match + navigate', icon: '🧭', x: 180, y: 112, conc: 6, cap: 12,
          info: { what: 'Matches the URL to a route, runs guards and resolvers, loads lazy chunks and activates the component.', see: 'routing' } },
        { id: 'guard', label: 'authGuard', sub: 'signed in? role?', icon: '🛡️', x: 180, y: 184, kind: 'sec', conc: 6, cap: 20,
          info: { what: 'A functional guard reading <code>AuthService.user()</code>. Returns true or a redirect <code>UrlTree</code>.', how: ['No network call: the session was restored at startup', '<code>canMatch</code> on admin routes avoids downloading the chunk'], breaks: ['Session expired: user is redirected to /login with a returnUrl'] } },
        { id: 'page', label: 'Bookings page', sub: 'signals + OnPush', icon: '📄', x: 180, y: 256, conc: 6, cap: 12,
          info: { what: 'The list component. Filters and page are signals (backed by the URL).', how: ['<code>computed</code> derives the request', 'The view refreshes when signals change (zoneless)'], see: 'signals' } },
        { id: 'res', label: 'httpResource', sub: 'reactive read', icon: '🔁', x: 180, y: 328, conc: 4, cap: 8,
          info: { what: 'Re-requests when its signals change and cancels the previous request. Exposes value, isLoading and error as signals.', see: 'resource' } },
        { id: 'int', label: 'Interceptors', sub: 'auth, retry, errors', icon: '🧱', x: 180, y: 400, conc: 4, cap: 8, retries: 2, retryDelay: 0.8,
          info: { what: 'The HTTP interceptor chain: adds credentials, retries safe GETs with backoff, and maps errors.', how: ['Order: auth, retry, error'], breaks: ['Retrying POST can duplicate bookings'] , see: 'http-client' } },
        { id: 'api', label: 'Bookings API', sub: 'REST /api/bookings', icon: '⚡', x: 100, y: 478, w: 112, kind: 'ext', conc: 5, cap: 6, maxWait: 8,
          info: { what: 'The server API. Checks the session cookie, the role and the ownership of every row.', how: ['Paginated queries: <code>?page=2&amp;size=20</code>'], breaks: ['Slow query: requests pile up and the gateway returns 503'] } },
        { id: 'db', label: 'Database', sub: 'indexed queries', icon: '🗄️', x: 100, y: 548, w: 112, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Bookings table with indexes on status, dealer and date.' } },
        { id: 'login', label: 'Login page', sub: 'returnUrl kept', icon: '🔐', x: 290, y: 184, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Where the guard sends users that are not signed in. After sign-in they return to the page they wanted.' } },
        { id: 'err', label: 'Error banner', sub: 'retry button', icon: '🛟', x: 290, y: 400, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: '<code>res.error()</code> is set and the list shows a message with a retry button; the rest of the app keeps working.' } },
      ],
      links: [
        { from: 'user', to: 'router', label: 'URL' },
        { from: 'router', to: 'guard' },
        { from: 'guard', to: 'page', label: 'ok' },
        { from: 'page', to: 'res', label: 'signals' },
        { from: 'res', to: 'int', label: 'GET', sync: true },
        { from: 'int', to: 'api', sync: true, label: 'HTTPS' },
        { from: 'api', to: 'db', sync: true },
        { from: 'router', to: 'login', fail: true, label: 'not signed in', via: [[290, 112]] },
        { from: 'int', to: 'err', fail: true, label: 'failed' },
      ],
      scenarios: [
        { id: 'signedout', label: 'Session expired', down: ['guard'], desc: '<b>The guard rejects</b> (the session is gone). Navigations end at the <b>Login page</b>; the API is never called. Check that <code>returnUrl</code> brings the user back after sign-in.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is unavailable.</b> The interceptor retries (watch the retries counter), then the resource error shows the <b>Error banner</b>. The shell and navigation still work.' },
        { id: 'slowdb', label: 'Slow database', slow: { api: 0.2 }, desc: '<b>The API slows down</b> (an unindexed filter). Requests wait on the API slots and the page shows loading states. Debounce the search box and add database indexes.' },
        { id: 'monday', label: 'Monday 9am x8', load: 8, desc: '<b>Eight times more interactions.</b> The API is the bottleneck; the browser side keeps up because only dirty views are checked (zoneless). Rate limits and caching protect the backend.' },
      ],
    },
    {
      id: 'system', title: 'Whole system: CDN, public SSR, app, API', vb: [360, 520],
      desc: 'Traffic arrives at the CDN. Static files (the CSR app shell and prerendered pages) are served from cache; a few dynamic public pages go to the SSR server; data calls go through the API gateway to the API and database. The identity provider is used only at sign-in.',
      normal: 'Normal day: most requests are static hits; some API calls; a trickle of SSR.',
      zones: [{ label: 'Cloud region', x: 8, y: 160, w: 344, h: 300, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Visitors', sub: 'public + dealers', icon: '👥', x: 180, y: 36, kind: 'source', rate: 1.8,
          info: { what: 'Anonymous visitors on public pages and signed-in dealers in the app.' } },
        { id: 'cdn', label: 'CDN', sub: 'edge cache', icon: '🌐', x: 180, y: 112, conc: 14, cap: 24,
          info: { what: 'Serves hashed files and prerendered HTML from the edge; forwards the rest.' } },
        { id: 'static', label: 'Static files', sub: 'app + prerender', icon: '📦', x: 70, y: 205, w: 100, kind: 'store', conc: 14, cap: 30,
          info: { what: 'The CSR application and prerendered public pages. Cheap and very scalable.' } },
        { id: 'ssr', label: 'SSR server', sub: 'dynamic public', icon: '🖥️', x: 290, y: 205, w: 100, conc: 2, cap: 3, maxWait: 5,
          info: { what: 'Renders dynamic public routes (for example a location page). A Node container with 2 replicas.', breaks: ['If it is down, those routes fail; static pages and the app are unaffected'], see: 'rendering-approaches' } },
        { id: 'gw', label: 'API gateway', sub: 'limits, auth check', icon: '🚪', x: 180, y: 290, w: 110, kind: 'sec', conc: 8, cap: 12, maxWait: 12,
          info: { what: 'Rate limits, validates the session or token, routes to the API. Protects the backend from spikes.' } },
        { id: 'api', label: 'Portal API', sub: 'REST', icon: '⚡', x: 180, y: 364, w: 100, conc: 5, cap: 7,
          info: { what: 'Business logic and permission checks.' } },
        { id: 'db', label: 'Database', sub: 'SQL', icon: '🗄️', x: 180, y: 436, w: 100, kind: 'store', conc: 8, cap: 12,
          info: { what: 'System of record.' } },
        { id: 'err', label: 'Error pages', sub: '503 / retry UI', icon: '🛟', x: 300, y: 436, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'What users see when something upstream is down.' } },
      ],
      links: [
        { from: 'user', to: 'cdn', label: 'HTTPS' },
        { from: 'cdn', to: 'static', w: 5, label: 'static' },
        { from: 'cdn', to: 'ssr', w: 1, sync: true, label: 'public SSR' },
        { from: 'cdn', to: 'gw', w: 3, sync: true, label: '/api', via: [[180, 205]] },
        { from: 'ssr', to: 'gw', sync: true, label: 'data', bend: 20 },
        { from: 'gw', to: 'api', sync: true },
        { from: 'api', to: 'db', sync: true },
        { from: 'gw', to: 'err', fail: true, label: '503' },
        { from: 'ssr', to: 'err', fail: true, via: [[330, 205], [330, 400]] },
      ],
      scenarios: [
        { id: 'ssrdown', label: 'SSR down', down: ['ssr'], desc: '<b>The SSR server is down.</b> Static pages and the app keep working; only the dynamic public routes fail. This is the payoff of keeping SSR small and the app client-side.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is down.</b> Pages and the shell still load from the CDN, but data calls end in error pages/banners. Show retry UI, not a blank screen.' },
        { id: 'campaign', label: 'Campaign x8', load: 8, desc: '<b>A marketing campaign sends eight times the traffic</b> to public pages. Static files absorb it; the SSR server and gateway are the first to saturate. Prerender more pages and cache SSR HTML at the CDN.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Opening the bookings list', diagram: 'portal',
      steps: [
        { t: 'The URL changes', links: ['user>router'], d: '<p>The dealer clicks "Bookings" or pastes <code>/app/bookings?status=open&amp;page=2</code>. The router parses the URL into segments and query params.</p>' },
        { t: 'Guards run', links: ['router>guard'], d: '<p><code>authGuard</code> reads the user signal. The session was restored by <code>provideAppInitializer</code> before the first navigation, so this check is synchronous and the guard needs no network call.</p>', warn: 'Guards are UX, not security. The API must reject unauthorised requests itself.' },
        { t: 'The lazy chunk loads and the page renders', links: ['guard>page'], d: '<p>The bookings feature chunk is downloaded once (cached after that), the component is created and the query params arrive as inputs (<code>status</code>, <code>page</code>) thanks to <code>withComponentInputBinding()</code>.</p>' },
        { t: 'httpResource reads the signals', links: ['page>res'], d: '<p>The request function reads <code>status()</code>, <code>q()</code> and <code>page()</code>, so the resource depends on them. A new filter value triggers a new request and cancels the old one.</p>' },
        { t: 'The interceptor chain adds credentials', links: ['res>int'], d: '<p><code>authInterceptor</code> sets <code>withCredentials</code> so the session cookie is sent; <code>retryInterceptor</code> retries transient GET failures with backoff.</p>' },
        { t: 'API and database answer', links: ['int>api', 'api>db'], d: '<p>The API checks the cookie, applies the role filter (a dealer sees only their rows), runs an indexed paginated query and returns <code>{ items, total }</code>.</p>' },
        { t: 'Signals update the view', nodes: ['page'], d: '<p><code>res.value()</code> changes, so the template (which read it) is marked dirty and refreshed. In a zoneless app nothing else is checked. If the call failed, <code>res.error()</code> shows the banner instead.</p>', tip: 'Use the Angular DevTools profiler to confirm that only the list component re-rendered.' },
      ],
    },
    {
      title: 'Failure paths', diagram: 'portal',
      steps: [
        { t: 'Not signed in', links: ['router>login'], d: '<p>The guard returns a <code>UrlTree</code> to <code>/login?returnUrl=...</code>. No API call is made and the protected chunk may not even be downloaded (<code>canMatch</code>).</p>' },
        { t: 'Transient server error', links: ['int>api'], d: '<p>A 503 on GET triggers up to two retries with growing delays. Most blips never reach the user.</p>' },
        { t: 'Retries exhausted', links: ['int>err'], d: '<p>The error is surfaced through <code>res.error()</code>. The banner offers <b>Retry</b> (<code>res.reload()</code>). A 401 instead signs the user out and redirects to login.</p>', tip: 'Log the failure with the request URL, status and release id in monitoring.' },
      ],
    },
  ],

  playground: [
    {
      title: 'Role-based UI and guarded routes',
      desc: 'A tiny portal shell with a real router. <code>AuthService</code> keeps the user as a signal; a functional <code>authGuard</code> and a <code>roleGuard</code> protect routes and redirect with a <code>UrlTree</code>. Sign in with different roles and try the links. (The location is mocked in this sandbox.)',
      try: ['Click "Bookings" while signed out: you are sent to the login page.', 'Sign in as dealer: Bookings opens, Admin is hidden and its route redirects.', 'Sign in as admin: the Admin link appears.', 'Add a "manager" role that can open a Reports route.'],
      code: `import { Component, Injectable, inject, signal, computed } from '@angular/core';
import { Router, RouterOutlet, RouterLink, provideRouter, CanActivateFn } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';

type Role = 'dealer' | 'manager' | 'admin';

@Injectable({ providedIn: 'root' })
class AuthService {
  user = signal<{ name: string; role: Role } | null>(null);
  isSignedIn = computed(() => this.user() !== null);
  hasRole = (...r: Role[]) => { const u = this.user(); return !!u && r.includes(u.role); };
}

const authGuard: CanActivateFn = () => inject(AuthService).isSignedIn() || inject(Router).createUrlTree(['/login']);
const roleGuard = (...r: Role[]): CanActivateFn => () => inject(AuthService).hasRole(...r) || inject(Router).createUrlTree(['/bookings']);

@Component({ template: '<h3>Login</h3><p>Please sign in using the buttons above.</p>' })
class LoginPage {}
@Component({ template: '<h3>Bookings</h3><p>Your bookings list ({{ auth.user()?.role }} view).</p>' })
class BookingsPage { auth = inject(AuthService); }
@Component({ template: '<h3>Admin</h3><p>Users and settings.</p>' })
class AdminPage {}

const routes = [
  { path: 'login', component: LoginPage },
  { path: 'bookings', component: BookingsPage, canActivate: [authGuard] },
  { path: 'admin', component: AdminPage, canActivate: [authGuard, roleGuard('admin')] },
  { path: '', pathMatch: 'full' as const, redirectTo: 'bookings' },
];
const appProviders = [provideRouter(routes), provideLocationMocks()];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: \`
    <button (click)="signIn('dealer')">Sign in: dealer</button>
    <button (click)="signIn('admin')">Sign in: admin</button>
    <button (click)="auth.user.set(null)">Sign out</button>
    <p>User: <b>{{ auth.user()?.name ?? 'nobody' }}</b></p>
    <nav><a routerLink="/bookings">Bookings</a> |
      @if (auth.hasRole('admin')) { <a routerLink="/admin">Admin</a> } @else { <i>(admin hidden)</i> }
      | <a routerLink="/admin">Try /admin</a></nav>
    <router-outlet />
  \`,
})
export class App {
  auth = inject(AuthService);
  signIn(role: Role) { this.auth.user.set({ name: role + ' user', role }); }
}` },
    {
      title: 'Bookings list: filters and pagination with httpResource',
      desc: 'A real <code>httpResource</code> reading <code>/api/bookings</code> through <code>HttpClient</code>. A functional interceptor plays the backend (filtering and paging 23 fake rows with a delay). Changing the status or page signal triggers a new request automatically.',
      try: ['Pick a status: the page resets to 1 and the list reloads.', 'Click Next until the last page.', 'Press Reload to re-run the same request.', 'Make the fake API fail on page 3 and show <code>res.error()</code>.'],
      code: `import { Component, signal, computed } from '@angular/core';
import { httpResource, provideHttpClient, withInterceptors, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { delay } from 'rxjs/operators';

type Booking = { id: number; dealer: string; status: string };
type Paged = { items: Booking[]; total: number };
const STATUSES = ['open', 'confirmed', 'cancelled'];
const ALL: Booking[] = Array.from({ length: 23 }, (_, i) => ({ id: 1000 + i, dealer: 'Dealer ' + (i % 4 + 1), status: STATUSES[i % 3] }));

const fakeApi: HttpInterceptorFn = req => {
  const status = req.params.get('status');
  const page = Number(req.params.get('page') ?? 1);
  const rows = ALL.filter(b => !status || b.status === status);
  const body: Paged = { items: rows.slice((page - 1) * 5, page * 5), total: rows.length };
  return of(new HttpResponse({ status: 200, body })).pipe(delay(300));
};
const appProviders = [provideHttpClient(withInterceptors([fakeApi]))];

@Component({
  selector: 'app-root',
  template: \`
    <select (change)="setStatus($any($event.target).value)">
      <option value="">all</option>
      @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
    </select>
    <button (click)="res.reload()">Reload</button>
    @if (res.isLoading()) { <p>Loading...</p> }
    <ul>
      @for (b of res.value()?.items; track b.id) { <li>#{{ b.id }} {{ b.dealer }} ({{ b.status }})</li> }
    </ul>
    <button (click)="page.set(page() - 1)" [disabled]="page() <= 1">Prev</button>
    Page {{ page() }} of {{ pages() }}, {{ res.value()?.total ?? 0 }} rows
    <button (click)="page.set(page() + 1)" [disabled]="page() >= pages()">Next</button>
  \`,
})
export class App {
  statuses = STATUSES;
  status = signal('');
  page = signal(1);
  res = httpResource<Paged>(() => ({
    url: '/api/bookings',
    params: { ...(this.status() ? { status: this.status() } : {}), page: this.page() },
  }));
  pages = computed(() => Math.max(1, Math.ceil((this.res.value()?.total ?? 0) / 5)));
  setStatus(s: string) { this.status.set(s); this.page.set(1); }
}` },
    {
      title: 'Booking form with Signal Forms',
      desc: 'A small booking form using <code>@angular/forms/signals</code>: the model is a signal, validation rules are declared once with <code>form()</code>, inputs bind with <code>[formField]</code> and errors are read as signals. <b>Signal Forms are newer than Reactive Forms</b>; confirm their current stability on angular.dev before using them in a big project.',
      try: ['Leave the customer empty and press Save: errors appear.', 'Type 2 characters: the min-length error shows.', 'Fill everything: the form becomes valid and Save works.', 'Add a rule that the date must not be empty.'],
      code: `import { Component, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { form, FormField, required, minLength, submit } from '@angular/forms/signals';

type BookingModel = { customer: string; vehicle: string; notes: string };

@Component({
  selector: 'app-root',
  imports: [FormField, JsonPipe],
  template: \`
    <label>Customer <input [formField]="f.customer"></label>
    @if (f.customer().touched()) {
      @for (e of f.customer().errors(); track e.kind) { <small style="color:#b91c1c"> {{ e.message }}</small> }
    }
    <br>
    <label>Vehicle <input [formField]="f.vehicle"></label>
    @if (f.vehicle().touched()) {
      @for (e of f.vehicle().errors(); track e.kind) { <small style="color:#b91c1c"> {{ e.message }}</small> }
    }
    <br>
    <label>Notes <input [formField]="f.notes"></label>
    <p>Form valid: <b>{{ f().valid() }}</b></p>
    <button (click)="save()">Save</button>
    <p>{{ saved() }}</p>
    <pre>{{ model() | json }}</pre>
  \`,
})
export class App {
  model = signal<BookingModel>({ customer: '', vehicle: '', notes: '' });
  f = form(this.model, p => {
    required(p.customer, { message: 'Customer is required' });
    minLength(p.customer, 3, { message: 'At least 3 characters' });
    required(p.vehicle, { message: 'Vehicle is required' });
  });
  saved = signal('');
  async save() {
    await submit(this.f, async () => { this.saved.set('Saved booking for ' + this.model().customer); });
  }
}` },
    {
      title: 'Retry interceptor and error mapping',
      desc: 'A fake backend that fails the first two GET attempts with 503. A retry interceptor (GET only, exponential backoff) hides the blips; a POST is never retried. Watch the attempts counter and the friendly messages.',
      try: ['Press "Load (GET)": two failures are hidden and the third attempt succeeds.', 'Press "Create (POST)": it fails once and is not retried; the error is shown.', 'Change <code>count: 2</code> to <code>count: 1</code> and the GET will fail.', 'Map status 409 to a different message.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { of, throwError, timer } from 'rxjs';
import { retry } from 'rxjs/operators';

let attempts = 0;
const fakeApi: HttpInterceptorFn = req => {
  attempts++;
  if (req.method === 'POST') return throwError(() => new HttpErrorResponse({ status: 503, url: req.url }));
  return attempts < 3 ? throwError(() => new HttpErrorResponse({ status: 503, url: req.url })) : of(new HttpResponse({ status: 200, body: { items: 3 } }));
};
const retryInterceptor: HttpInterceptorFn = (req, next) =>
  req.method !== 'GET' ? next(req) : next(req).pipe(retry({
    count: 2,
    delay: (err: HttpErrorResponse, n) => (err.status === 0 || err.status >= 502 ? timer(200 * 2 ** (n - 1)) : throwError(() => err)),
  }));
const appProviders = [provideHttpClient(withInterceptors([retryInterceptor, fakeApi]))];

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="load()">Load (GET)</button>
    <button (click)="create()">Create (POST)</button>
    <p>HTTP attempts so far: <b>{{ count() }}</b></p>
    <p>{{ message() }}</p>
  \`,
})
export class App {
  http = inject(HttpClient);
  count = signal(0);
  message = signal('');
  private run(obs: ReturnType<HttpClient['get']>) {
    attempts = 0; this.message.set('Working...');
    obs.subscribe({
      next: () => { this.count.set(attempts); this.message.set('Success after ' + attempts + ' attempt(s)'); },
      error: (e: HttpErrorResponse) => { this.count.set(attempts); this.message.set('Failed after ' + attempts + ' attempt(s): ' + (e.status >= 500 ? 'server problem, please retry' : 'request error')); },
    });
  }
  load() { this.run(this.http.get('/api/bookings')); }
  create() { this.run(this.http.post('/api/bookings', {})); }
}` },
  ],

  options: {
    intro: 'The most debated decision in this portal: <b>how do list screens get and own server data?</b> The table compares the realistic approaches for Angular today. The recommended default for a new app is <b><code>httpResource</code> + signals</b>; reach for a heavier tool only when you meet its specific need.',
    cols: ['', 'httpResource + signals', 'HttpClient + toSignal / RxJS', 'Service with signals + HttpClient', 'TanStack Query (Angular)', 'NgRx Store / SignalStore + Effects'],
    rows: [
      ['How it works', 'Reactive resource keyed by signals; cancels stale requests', 'Observables from HttpClient, switchMap on param streams', 'A service holds signals; methods load and set them', 'Query cache with keys, stale time, background refetch', 'Central store; effects call the API; selectors feed views'],
      ['Boilerplate', 'Very low', 'Low to medium', 'Medium', 'Low (plus a dependency)', 'High (Store), medium (SignalStore)'],
      ['Caching / dedupe', 'Per resource; no shared cache by default', 'Manual (shareReplay)', 'Manual', 'Built in (shared cache, dedupe, invalidation)', 'Manual in reducers/entities'],
      ['Cancellation', 'Automatic on new params', 'switchMap', 'Manual', 'Automatic', 'Effect switchMap'],
      ['Loading/error state', 'Signals built in', 'Manual or helper', 'Manual', 'Built in', 'Manual in state'],
      ['Mutations', 'Use HttpClient then reload', 'HttpClient', 'HttpClient', 'Mutations with invalidation', 'Actions and effects'],
      ['Learning curve', 'Low', 'Needs RxJS', 'Low', 'Medium', 'High'],
      ['Best when', 'Most list/detail reads in new code', 'Complex streams, websockets, existing RxJS code', 'Small features with local state', 'Many screens sharing the same server data and invalidation', 'Large teams, complex client workflows, strict audit trails'],
    ],
    best: [
      { name: 'httpResource + signals (recommended default)', when: 'List and detail pages in a new zoneless app. Filters and page as signals/URL params.' },
      { name: 'HttpClient + RxJS', when: 'Streams, polling with backoff, websockets, or an existing RxJS-heavy codebase.' },
      { name: 'Signal service', when: 'A feature with local state and a handful of calls; keep it simple.' },
      { name: 'TanStack Query', when: 'Many components share the same server data and you want caching and invalidation rules out of the box.' },
      { name: 'NgRx', when: 'Large app with many cross-feature workflows, strict conventions and dev tools time travel needs. Use SignalStore for lighter feature stores.' },
    ],
  },
  decide: {
    title: 'How should this screen fetch and hold data?', start: 'q1',
    nodes: {
      q1: { q: 'Is it mostly read-only server data driven by filters or route params?', a: [['Yes', 'q2'], ['No, rich client-side workflow state', 'q4']] },
      q2: { q: 'Do many screens share and invalidate the same data?', a: [['Yes', 'rQuery'], ['No', 'rRes']] },
      q4: { q: 'Is the workflow large and shared by many features or teams?', a: [['Yes', 'rNgrx'], ['No', 'q5']] },
      q5: { q: 'Do you need continuous streams (websocket, polling, typeahead pipelines)?', a: [['Yes', 'rRx'], ['No', 'rService']] },
      rRes: { r: 'httpResource + computed', why: 'Least code, automatic cancellation, signal-native loading and error states.' },
      rQuery: { r: 'TanStack Query (or a small shared cache service)', why: 'Shared cache, stale-while-revalidate and invalidation without custom plumbing.' },
      rNgrx: { r: 'NgRx (SignalStore for features, Store for global workflows)', why: 'Explicit state transitions, tooling, and conventions that scale across teams.' },
      rRx: { r: 'HttpClient + RxJS operators', why: 'Operators such as switchMap, debounceTime and retry model streams naturally; convert with toSignal.' },
      rService: { r: 'A signal-based feature service', why: 'Simple, testable and enough for local workflow state.' },
    },
  },

  cost: {
    intro: 'Rough monthly <b>infrastructure</b> cost of this portal for three ways to run it (prices are approximate pay-as-you-go list prices in USD, editable; the currency switch converts to INR). It covers the front end, API compute, database and telemetry; it ignores staff, domain, and identity provider fees. Verify current prices before budgeting.',
    inputs: [
      { id: 'users', label: 'Active dealers per month', min: 100, max: 20000, val: 2000, log: true, unit: 'users' },
      { id: 'calls', label: 'API calls per dealer per day', min: 20, max: 1500, val: 300, log: true, unit: 'calls' },
      { id: 'gb', label: 'Telemetry ingested per month', min: 1, max: 200, val: 15, log: true, unit: 'GB' },
    ],
    plans: [
      { name: 'Lean: static host + serverless API + serverless DB', note: 'scale to zero, cold starts', items: [
        { label: 'Static Web Apps Standard (previews, custom auth)', unit: 'app-month', price: 9, qty: v => 1 },
        { label: 'Serverless function executions above 1M free', unit: 'million', price: 0.2, qty: v => Math.max(0, v.users * v.calls * 22 / 1e6 - 1) },
        { label: 'Function compute (about 0.1 s x 0.25 GB per call) above free grant', note: 'GB-s', unit: 'GB-s', price: 0.000016, qty: v => Math.max(0, v.users * v.calls * 22 * 0.1 * 0.25 - 400000) },
        { label: 'Serverless SQL (vCore-seconds, about)', note: 'about 4 hours active/day at 1 vCore', unit: 'vCore-hour', price: 0.18, qty: v => 4 * 30 * Math.min(4, 1 + v.users / 8000) },
        { label: 'Database storage (32 GB)', unit: 'GB', price: 0.12, qty: v => 32 },
        { label: 'Monitoring ingestion above 5 GB free', unit: 'GB', price: 2.3, qty: v => Math.max(0, v.gb - 5) },
      ] },
      { name: 'Balanced: static host + App Service API + SQL', note: 'always on, predictable', items: [
        { label: 'Static Web Apps Standard', unit: 'app-month', price: 9, qty: v => 1 },
        { label: 'App Service plan B1/S1 for the API (about)', unit: 'instances', price: 70, qty: v => Math.max(1, Math.ceil(v.users * v.calls * 22 / 3e7)) },
        { label: 'Azure SQL Standard S1 (about)', unit: 'month', price: 30, qty: v => 1 },
        { label: 'Monitoring ingestion above 5 GB free', unit: 'GB', price: 2.3, qty: v => Math.max(0, v.gb - 5) },
      ] },
      { name: 'Container-first: static host + container SSR + container API', note: 'SSR for public pages, revisions', items: [
        { label: 'Static host / CDN with Standard plan', unit: 'app-month', price: 9, qty: v => 1 },
        { label: 'Container Apps: SSR (2 small replicas always on, about)', unit: 'replicas', price: 28, qty: v => 2 },
        { label: 'Container Apps: API (consumption vCPU-seconds above free)', unit: 'vCPU-s', price: 0.000024, qty: v => Math.max(0, v.users * v.calls * 22 * 0.08 - 180000) },
        { label: 'Container registry (Basic)', unit: 'month', price: 5, qty: v => 1 },
        { label: 'PostgreSQL flexible server B-series (about)', unit: 'month', price: 25, qty: v => 1 },
        { label: 'Monitoring ingestion above 5 GB free', unit: 'GB', price: 2.3, qty: v => Math.max(0, v.gb - 5) },
      ] },
    ],
    tips: [
      'At this scale the database and compute for the API cost more than the front end. Optimise queries and caching before shaving hosting costs.',
      'Telemetry grows silently: sample high-volume events, keep errors at 100 %, and set a daily cap.',
      'Prerendering public pages removes SSR servers from the bill; use server rendering only for routes that truly need request-time data.',
      'Serverless is cheapest for spiky or low usage but adds cold-start latency; always-on plans win when traffic is steady all day.',
    ],
  },

  build: {
    intro: 'Build a runnable skeleton of the portal: modern CLI app, feature folders, auth service + guard + interceptor, a bookings list with <code>httpResource</code>, and tests. Backend calls point to <code>/api</code>; use a mock server (or the dev-server proxy) while you build.',
    arch: 'Shell + lazy <code>features/bookings</code> + <code>core/auth</code>; zoneless; <code>httpResource</code> list; Vitest + HttpTestingController; Playwright smoke test.',
    steps: [
      { t: 'Create the app', d: 'Choose SSR only if you want the hybrid public pages from the start; the app area stays client rendered either way.',
        shell: 'ng new dealer-portal --style=css --routing --ssr\ncd dealer-portal\nng generate component core/auth/login --flat --skip-tests\nng generate service core/auth/auth\nng generate guard core/auth/auth --functional --flat\nng generate interceptor core/auth/auth --functional --flat' },
      { t: 'app.config.ts', d: 'Zoneless, router with input binding, HTTP with interceptors, session restore before first render.',
        code: 'export const appConfig: ApplicationConfig = {\n  providers: [\n    provideZonelessChangeDetection(),\n    provideBrowserGlobalErrorListeners(),\n    provideRouter(routes, withComponentInputBinding()),\n    provideHttpClient(withFetch(), withInterceptors([authInterceptor, retryInterceptor])),\n    provideAppInitializer(() => inject(AuthService).restoreSession()),\n  ],\n};' },
      { t: 'Proxy the API in development', d: 'The dev server forwards <code>/api</code> to your backend (or a mock), so cookies and relative URLs work like production.',
        config: '// proxy.conf.json\n{ "/api": { "target": "http://localhost:3000", "secure": false } }\n\n// angular.json (serve target options)\n"options": { "proxyConfig": "proxy.conf.json" }' },
      { t: 'The bookings feature', d: 'A lazy routes file and the list page from the Read section. Keep model types next to the feature.',
        code: '// features/bookings/bookings.routes.ts\nexport const BOOKINGS_ROUTES: Routes = [\n  { path: \'\', loadComponent: () => import(\'./bookings-list.page\').then(m => m.BookingsListPage), title: \'Bookings\' },\n  { path: \'new\', loadComponent: () => import(\'./booking-form.page\').then(m => m.BookingFormPage), title: \'New booking\' },\n  { path: \':id\', loadComponent: () => import(\'./booking-form.page\').then(m => m.BookingFormPage), title: \'Edit booking\' },\n];\n\n// features/bookings/booking.model.ts\nexport interface Booking { id: number; dealer: string; status: \'open\' | \'confirmed\' | \'cancelled\'; date: string }\nexport interface Paged<T> { items: T[]; total: number }' },
      { t: 'Test the list', d: 'Use the HTTP testing controller to assert the request and flush a response. Run with <code>ng test</code>.',
        test: 'it(\'requests the filtered page\', async () => {\n  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });\n  const fixture = TestBed.createComponent(BookingsListPage);\n  fixture.componentRef.setInput(\'status\', \'open\');\n  TestBed.tick();\n  const req = TestBed.inject(HttpTestingController).expectOne(r => r.url === \'/api/bookings\');\n  expect(req.request.params.get(\'status\')).toBe(\'open\');\n  req.flush({ items: [], total: 0 });\n});' },
      { t: 'End-to-end smoke test', d: 'One Playwright test for the critical path. Run it against the preview deployment in CI.',
        shell: 'npm init playwright@latest\n# tests/booking.spec.ts: sign in, filter by status, create a booking, expect it in the list\nnpx playwright test' },
      { t: 'Build and deploy', d: 'Production build with budgets, then deploy as described in the Deploying chapter: static host with SPA fallback for the app, container for dynamic SSR routes.',
        shell: 'ng build\nnpx http-server dist/dealer-portal/browser -p 8080 --proxy http://localhost:8080?\n# then follow the CI/CD steps in "Deploying & hosting"' },
    ],
    verify: [
      'Opening <code>/app/bookings</code> signed out redirects to <code>/login?returnUrl=...</code>; after sign-in it returns.',
      'Changing the status filter updates the URL and the list; the browser back button restores the previous filter.',
      'A dealer cannot download the admin chunk (Network tab) and the API rejects admin endpoints with 403.',
      'Stopping the backend shows an error banner with Retry, not a blank page; GET retries are visible, POST is not retried.',
      '<code>ng build</code> passes budgets; DevTools profiler shows only the list component re-rendering on filter change.',
    ],
  },

  pitfalls: [
    { t: 'Hidden button treated as security', symptom: 'A dealer calls an admin endpoint with a script and it works.', cause: 'Role checks exist only in the UI.', fix: 'Enforce roles and ownership in the API on every request; keep UI checks as convenience.' },
    { t: 'Tokens in localStorage', symptom: 'An XSS bug leaks long-lived tokens.', cause: 'Tokens stored where any script can read them.', fix: 'Use a BFF with HttpOnly cookies, or keep short-lived tokens in memory with silent refresh; fix XSS and add CSP.' },
    { t: 'Request per keystroke', symptom: 'The API is flooded while typing in the search box.', cause: 'The search signal is updated on every input event.', fix: 'Debounce updates (300 ms) before setting the signal that feeds the resource.' },
    { t: 'Filters lost on refresh', symptom: 'Refreshing or sharing a link resets the list.', cause: 'Filter state lives only in component memory.', fix: 'Keep filters and page in query params and bind them with <code>withComponentInputBinding()</code>.' },
    { t: 'Retrying writes', symptom: 'Duplicate bookings appear after a network blip.', cause: 'A retry interceptor re-sent a POST.', fix: 'Retry only idempotent requests, or use an idempotency key honoured by the server.' },
    { t: 'Plain field mutated in a timer (zoneless)', symptom: 'The view does not update after a setTimeout or a third-party callback.', cause: 'No signal changed, so nothing marked the view dirty.', fix: 'Keep state in signals, or call <code>markForCheck</code>/<code>set</code> inside the callback.' },
    { t: 'SSR touches browser APIs', symptom: '<code>window is not defined</code> during server rendering.', cause: 'Code reading <code>window</code>, <code>localStorage</code> or <code>document</code> at construction.', fix: 'Run browser-only code in <code>afterNextRender</code> or guard with platform checks; keep the authenticated area client-rendered.' },
    { t: 'Admin chunk downloaded by everyone', symptom: 'Bundle analysis shows admin code in non-admin sessions.', cause: '<code>canActivate</code> instead of <code>canMatch</code> on a lazy route.', fix: 'Use <code>canMatch</code> so unauthorised users never fetch the chunk.' },
    { t: 'Features importing each other', symptom: 'Circular imports and a giant shared chunk.', cause: 'No boundary rules.', fix: 'Lint import boundaries; move shared logic into <code>core</code> or <code>shared</code>.' },
  ],

  checklist: [
    'Zoneless with signals; no zone.js in the polyfills; views read signals or use the async pipe.',
    'Feature folders, lazy routes, import boundaries enforced by lint.',
    'Guards (<code>canMatch</code>/<code>canActivate</code>), interceptor and role signal are separate, tested functions.',
    'The API checks roles and ownership; the UI hides what the user cannot use; CSRF and CSP are handled.',
    'Tokens are not exposed to JavaScript (BFF with HttpOnly cookies) or are short-lived and in memory.',
    'List state (filters, page) lives in the URL; requests are cancelled on change; search is debounced.',
    'Retries only for safe requests; errors mapped to clear messages; a global error handler reports to monitoring.',
    'Public pages prerendered/SSR with hydration; the app area is client-rendered; browser-only code is guarded.',
    'Unit tests for logic, HTTP tests for features, a few Playwright flows run on previews.',
    'Pipeline: lint, tests, budgeted build, preview, promote one artifact, release tagged in monitoring; rollback rehearsed.',
  ],
  quiz: [
    { q: 'Why use <code>canMatch</code> for the admin area?', a: ['It is faster to type', 'The lazy chunk is not downloaded when the guard fails', 'It encrypts the route', 'It replaces the API check'], c: 1, why: '<code>canMatch</code> decides whether the route matches; when false the chunk is never loaded.' },
    { q: 'What does <code>httpResource</code> do when a signal in its request function changes?', a: ['Nothing until reload()', 'Cancels the in-flight request and starts a new one', 'Throws an error', 'Queues requests forever'], c: 1, why: 'The request is a reactive computed; stale requests are cancelled so old filters never show.' },
    { q: 'Where should list filters live so links can be shared?', a: ['A private field', 'localStorage', 'The URL query string', 'A cookie'], c: 2, why: 'Query params survive refresh, back/forward and sharing.' },
    { q: 'Which requests should an interceptor retry automatically?', a: ['All of them', 'Only idempotent reads like GET, with backoff', 'Only POST', 'None, retries are forbidden'], c: 1, why: 'Retrying writes can create duplicates unless an idempotency key is used.' },
    { q: 'Why are role-based buttons not security?', a: ['They are slow', 'The browser can be modified; only the API can enforce permissions', 'Angular ignores them', 'They always show'], c: 1, why: 'Users control their browser; the server must check every request.' },
    { q: 'Which rendering mode fits the authenticated app area?', a: ['Prerender', 'Server rendering for every request', 'Client rendering', 'None'], c: 2, why: 'Nothing behind a login benefits from SEO, so client rendering avoids server cost.' },
    { q: 'What is the safest place for session credentials in a browser app?', a: ['localStorage', 'A global variable', 'An HttpOnly, Secure cookie managed by a BFF', 'A query string'], c: 2, why: 'JavaScript cannot read HttpOnly cookies, so XSS cannot steal them directly.' },
    { q: 'In a zoneless app a plain field is changed inside setTimeout. What happens to the view?', a: ['It updates automatically', 'It does not update unless a signal changes or markForCheck is called', 'The app crashes', 'The timer is cancelled'], c: 1, why: 'Zoneless change detection is triggered by signals, events and explicit notifications, not by timers.' },
  ],
  related: ['deploy-hosting', 'routing', 'http-client', 'resource', 'signal-forms', 'app-architecture'],
});

BOOK.add({
  id: 'case-legacy-migration', part: 19, order: 2, icon: '🏗️', minutes: 60,
  title: 'Case study: modernising a legacy enterprise app',
  tagline: 'An NgModule + zone.js + *ngIf + NgRx app on an old Angular version, taken step by step to modern Angular: upgrade path, schematics, strangler routing, zoneless, metrics and risk management.',
  summary: 'Many enterprise apps are on an <b>old Angular version</b>: NgModules everywhere, <code>*ngIf</code>/<code>*ngFor</code>, constructor injection, class-based guards, zone.js change detection, a large NgRx store, Karma tests, TSLint leftovers. You cannot stop shipping for a year to rewrite it. This chapter shows a <b>safe, incremental path</b>: baseline and safety nets first, then one major version at a time, automated schematics, new code in the modern style next to the old, and finally zoneless, with metrics and risk controls at every step.',
  analogy: 'Renovating an occupied office building. You do not demolish it: you first photograph every room (baseline and tests), fix the wiring floor by floor (version hops), build new rooms with modern fittings beside the old ones (strangler), move staff over when a room is ready (feature flags), and only remove the old wing when nobody uses it. The lifts keep running the whole time.',
  points: [
    '<b>Measure first.</b> Record bundle size, build time, test time, Lighthouse and change detection counts before touching anything. Without a baseline you cannot prove the migration helped.',
    '<b>Build a safety net:</b> characterisation end-to-end tests for the critical flows and a green CI. Refactoring a blind app is gambling.',
    '<b>Upgrade one major at a time</b> with <code>ng update</code> and the official update guide. Each hop is a releasable commit. Skipping versions skips the migrations.',
    '<b>Old and new coexist.</b> Standalone components can be imported into NgModules and NgModules into standalone components, so you migrate route by route, not all at once. That is the strangler approach.',
    '<b>Let schematics do the boring work:</b> standalone, control flow (<code>@if</code>/<code>@for</code>), <code>inject()</code>, signal inputs/outputs/queries migrations rewrite thousands of lines safely; you review the diff.',
    '<b>Do not rewrite stable NgRx code.</b> Keep it, read it with <code>selectSignal</code>, and write new features with signals or SignalStore. Replace only what hurts.',
    '<b>Go zoneless last:</b> first OnPush and signals everywhere that matters, then remove zone.js and fix what relied on it (timers, third-party callbacks).',
    '<b>Reduce risk with flags, canaries and quick rollback</b>; keep every step shippable; never mix a framework upgrade with a feature release.',
  ],
  read: [
    { h: 'The starting point and why it hurts', p: `
      <p>Our fictional app, <b>"Fleet Console"</b> (a dealer and service back office, 6 years old, 90 feature modules, 12 developers), is typical:</p>
      <table>
        <tr><th>Area</th><th>Today (legacy)</th><th>Modern target</th></tr>
        <tr><td>Angular version</td><td>An old major (for example 12 to 14), Node and TypeScript to match</td><td>Current major (22.x)</td></tr>
        <tr><td>Components</td><td><code>@NgModule</code> per feature, <code>declarations</code>, <code>SharedModule</code></td><td>Standalone components, route-level lazy loading</td></tr>
        <tr><td>Templates</td><td><code>*ngIf</code>, <code>*ngFor</code> with <code>trackBy</code>, <code>[ngSwitch]</code></td><td><code>@if</code>, <code>@for (... track)</code>, <code>@switch</code>, <code>@defer</code></td></tr>
        <tr><td>DI</td><td>Constructor parameter injection, class-based guards/resolvers/interceptors</td><td><code>inject()</code>, functional guards/interceptors</td></tr>
        <tr><td>Change detection</td><td>zone.js + Default strategy everywhere</td><td>Signals + OnPush, then zoneless</td></tr>
        <tr><td>State</td><td>NgRx Store, Effects, Entity: about 40 reducers, 300 actions</td><td>Keep NgRx where it works; signals/SignalStore for new code</td></tr>
        <tr><td>HTTP</td><td><code>HttpClientModule</code>, subscribe in components</td><td><code>provideHttpClient</code>, <code>httpResource</code>, <code>async</code>/<code>toSignal</code></td></tr>
        <tr><td>Build / test / lint</td><td>webpack builder, Karma + Jasmine, TSLint (or old ESLint), Protractor e2e</td><td>Application builder (esbuild), Vitest, angular-eslint, Playwright</td></tr>
      </table>
      <p><b>Symptoms the business feels:</b> a 5 MB initial bundle and a slow first load; builds that take 9 minutes; every click runs change detection over thousands of bindings; library upgrades blocked by peer dependencies; new hires who have never seen NgModules; security advisories for unsupported Angular versions (old majors stop receiving fixes after the long-term support window; check the Angular support policy).</p>
      <p><b>Baseline to record before anything else</b> (see the Budget tab for a change-detection model): initial and total bundle size (<code>ng build --stats-json</code>), cold build and rebuild time, unit-test duration, Lighthouse scores on two key pages, number of change detection cycles and time per click (Angular DevTools profiler), crash rate and top errors from monitoring, and lines of legacy patterns you can count with a script (<code>grep -c "\\*ngIf"</code>, NgModule count).</p>` },
    { h: 'Strategy: why not a rewrite', p: `
      <table>
        <tr><th>Strategy</th><th>Idea</th><th>Risk</th><th>Verdict</th></tr>
        <tr><td><b>Big-bang rewrite</b></td><td>Build a new app in parallel, switch at the end</td><td>Very high: years of hidden business rules, feature freeze, the old app keeps changing, rewrites usually overrun</td><td>Avoid, unless the app is small or truly end-of-life</td></tr>
        <tr><td><b>In-place upgrade + schematics</b></td><td>Raise versions one at a time, run migrations, modernise by directory</td><td>Low to medium: each step is small and testable</td><td><b>Recommended default</b></td></tr>
        <tr><td><b>Strangler (in-app)</b></td><td>New features and migrated routes are modern; old routes stay until replaced; same shell, same deploy</td><td>Low: reversible per route with flags</td><td><b>Combine with the upgrade</b></td></tr>
        <tr><td><b>Strangler (micro-frontend)</b></td><td>New app mounted next to the old via module/native federation or reverse proxy routing</td><td>Medium: two build pipelines, shared auth and design system</td><td>When the old app is stuck on a version you cannot upgrade</td></tr>
        <tr><td><b>Freeze and maintain</b></td><td>Do nothing except security fixes</td><td>Grows every quarter</td><td>Only for apps to be retired soon</td></tr>
      </table>
      <p>The "strangler fig" name comes from a vine that grows around a tree until it replaces it. Here: the <b>shell</b> (routing, auth, layout) stays; routes are replaced one by one; a <b>feature flag</b> or the router decides which implementation serves a URL; when a legacy route has had no traffic for a release or two you delete it.</p>
      <p><b>Rules of engagement:</b> (1) every step is releasable and reversible; (2) never combine a framework hop with a feature release; (3) automate everything repeatable; (4) keep the old app's behaviour as the specification (characterisation tests); (5) stop adding new code in the old style on day one: a lint rule and a team agreement.</p>` },
    { h: 'Phase 0: safety net, tooling and dependency audit', p: `
      <ol>
        <li><b>Green CI.</b> Fix flaky tests or quarantine them with a ticket. Run lint, tests, build on every pull request.</li>
        <li><b>Characterisation tests.</b> Write 15 to 30 Playwright (or Cypress) scenarios for the money paths: sign in, create a booking, search, export, role restrictions. They describe <i>what the app does now</i>, bugs included, and must pass before and after each hop.</li>
        <li><b>Dependency audit.</b> List every dependency and check: does a version exist for the target Angular? Is it maintained? Candidates for removal: moment.js, old UI kits, abandoned grids, polyfills for dead browsers. Look at peer dependency ranges; this is what blocks most upgrades.</li>
        <li><b>Branching and release.</b> Short-lived branches per hop, trunk-based if possible. Keep a release train so business features are not blocked by the migration.</li>
        <li><b>Telemetry.</b> Make sure monitoring tags releases; add a dashboard for error rate and load time that you watch after every hop.</li>
        <li><b>Metrics script.</b> A CI job that prints bundle sizes, build time and the count of legacy patterns after every merge, so progress is visible.</li>
      </ol>
<pre><code># a tiny progress report you can run in CI
echo "NgModules:   $(grep -rl '@NgModule' src | wc -l)"
echo "*ngIf:       $(grep -r '\\*ngIf' src --include=*.html | wc -l)"
echo "*ngFor:      $(grep -r '\\*ngFor' src --include=*.html | wc -l)"
echo "ctor DI:     $(grep -rE 'constructor\\(private|constructor\\(public' src --include=*.ts | wc -l)"
echo "standalone:  $(grep -rl 'standalone: false' src | wc -l)  (declared as non-standalone)"</code></pre>` },
    { h: 'Phase 1: version hops, one major at a time', p: `
      <p>Use <b>angular.dev/update-guide</b>: pick your current and target version and it lists the steps. The routine for every hop is the same: clean tree, <code>ng update @angular/core@N @angular/cli@N</code>, update the companion libraries (Material, NgRx, ESLint plugins), fix compile errors, run tests, run the e2e suite, deploy to staging, watch, release, commit. Typical themes, in approximate order (verify each against the update guide for the exact versions):</p>
      <table>
        <tr><th>Era (approximate)</th><th>What changes for you</th><th>Watch out for</th></tr>
        <tr><td>Around v13 to v14</td><td>View Engine is gone (Ivy only); stricter typing; standalone components arrive as a preview</td><td>Libraries still shipping View Engine builds; typed forms in v14 (use the migration to <code>UntypedFormControl</code> first)</td></tr>
        <tr><td>Around v15 to v16</td><td>Standalone APIs stable; functional guards and interceptors; <code>inject()</code>; Material moves to MDC-based components; signals appear</td><td>Material visual and CSS changes; RxJS 7 deprecations; Protractor deprecated and removed</td></tr>
        <tr><td>Around v17 to v18</td><td>Built-in control flow, <code>@defer</code>, the application builder (esbuild + Vite), new <code>@angular/build</code> package; zoneless experiments</td><td>Builder migration for custom webpack setups; SSR config changes</td></tr>
        <tr><td>Around v19 to v21</td><td>Standalone becomes the default, signal inputs/outputs/queries stable, <code>linkedSignal</code>, <code>resource</code>, zoneless becomes the default for new apps, Vitest as the default runner for new projects</td><td>Renamed APIs from experimental to stable; opt-in migrations; Node and TypeScript minimums rise each hop</td></tr>
        <tr><td>v22 and later</td><td>Current baseline of this book</td><td>Read the release notes and the update guide for deprecations</td></tr>
      </table>
      <p>Your build and test tooling are separate hops: <b>webpack builder to application builder</b> (<code>ng update</code> offers a migration for the common cases; custom webpack plugins need replacements), <b>Karma to Vitest or Jest</b> (migrate spec files gradually: the TestBed API stays), <b>TSLint to angular-eslint</b>, <b>Protractor to Playwright</b>. Do them as their own commits, not mixed with an Angular hop.</p>
      <p class="note">The exact version in which each feature became stable or default differs from the summary above; always follow the official update guide for your two end points.</p>` },
    { h: 'Phase 2: schematics do the mechanical rewrite', p: `
      <p>Once you are on a version that supports them, run the official migrations. Each one is idempotent and produces a diff you review. Run them <b>one per commit</b> and by <b>directory</b> for a big app (the schematics accept a <code>--path</code> option), so the diff is reviewable and the tests tell you immediately what broke.</p>
<pre><code>ng generate @angular/core:standalone         # 3 modes: convert declarations, remove unnecessary NgModules, bootstrap with standalone APIs
ng generate @angular/core:control-flow       # *ngIf / *ngFor / ngSwitch  to  @if / @for / @switch
ng generate @angular/core:inject             # constructor parameters  to  inject()
ng generate @angular/core:route-lazy-loading # loadChildren to loadComponent where possible
ng generate @angular/core:signal-input-migration     # @Input to input()
ng generate @angular/core:output-migration           # @Output to output()
ng generate @angular/core:signal-queries-migration   # @ViewChild / @ContentChild to signal queries
ng generate @angular/core:cleanup-unused-imports</code></pre>
      <p>Before and after, so you know what the diff will look like:</p>
<pre><code>// BEFORE (module-based, zone, constructor DI)
@Component({ selector: 'app-orders', templateUrl: './orders.component.html' })
export class OrdersComponent implements OnInit, OnDestroy {
  @Input() dealerId!: string;
  @Output() selected = new EventEmitter&lt;Order&gt;();
  orders: Order[] = [];
  private sub = new Subscription();
  constructor(private api: OrdersService, private cdr: ChangeDetectorRef) {}
  ngOnInit() { this.sub.add(this.api.list(this.dealerId).subscribe(o =&gt; { this.orders = o; })); }
  ngOnDestroy() { this.sub.unsubscribe(); }
}
// template: &lt;li *ngFor="let o of orders; trackBy: trackById"&gt;...&lt;/li&gt;

// AFTER (standalone, signals, control flow)
@Component({
  selector: 'app-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`@for (o of orders.value(); track o.id) { &lt;li (click)="selected.emit(o)"&gt;{{ o.number }}&lt;/li&gt; }\`,
})
export class OrdersComponent {
  dealerId = input.required&lt;string&gt;();
  selected = output&lt;Order&gt;();
  private api = inject(OrdersService);
  orders = rxResource({ params: this.dealerId, stream: ({ params }) =&gt; this.api.list(params) });
}</code></pre>
      <p>The schematics will not do the last step (replacing manual subscriptions by a resource); that is a <b>human refactor</b> done opportunistically when a file is touched for a feature or a bug. Treat the mechanical migrations as a one-off project and the semantic ones as a "boy scout rule".</p>` },
    { h: 'Phase 3: the strangler in practice (NgModules and standalone side by side)', p: `
      <p>The reason incremental migration works: <b>interop is built in</b>. A standalone component lists an NgModule in its <code>imports</code> (it gets everything that module exports). An NgModule lists a standalone component in its <code>imports</code> (not <code>declarations</code>). The router can lazy-load either style. So you can migrate any leaf without touching its neighbours.</p>
<pre><code>// Legacy route (NgModule) and new route (standalone) in the same router config
export const routes: Routes = [
  { path: 'orders',  loadChildren: () =&gt; import('./orders/orders.module').then(m =&gt; m.OrdersModule) },       // legacy
  { path: 'reports', loadChildren: () =&gt; import('./reports/reports.routes').then(m =&gt; m.REPORT_ROUTES) },   // new, standalone
  // route-by-route cutover behind a flag, with an instant fallback:
  { path: 'invoices',
    loadComponent: () =&gt; inject(FeatureFlags).on('new-invoices')
      ? import('./invoices-new/invoices.page').then(m =&gt; m.InvoicesPage)
      : import('./invoices/invoices-legacy.page').then(m =&gt; m.InvoicesLegacyPage) },
];</code></pre>
      <p><b>Order of migration:</b> start with <b>leaf</b> components (buttons, badges, pipes, directives in <code>SharedModule</code>): make them standalone and export them from the old module too, so old code keeps working. Then feature routes, starting with the most isolated and best tested. Keep the root <code>AppModule</code> until the very end, then switch to <code>bootstrapApplication(App, appConfig)</code>. <b>Rule:</b> new screens are always written in the new style, even while the old ones exist.</p>
      <p><b>Micro-frontend variant.</b> If the old app is stuck (a dependency blocks the upgrade, or ten teams cannot coordinate), mount the new app beside it: the old shell loads new features through Native Federation / Module Federation, or a reverse proxy routes <code>/reports/*</code> to the new app. Share authentication (cookie), design tokens, and a thin event contract. It doubles build pipelines, so use it only when in-place upgrade is impossible.</p>
      <p><b>State bridge.</b> The old NgRx store keeps working. New code reads it as signals and writes by dispatching existing actions; nothing needs to be rewritten at once:</p>
<pre><code>// new standalone component reading legacy NgRx state
private store = inject(Store);
orders = this.store.selectSignal(selectVisibleOrders);   // NgRx exposes selectors as signals
refresh() { this.store.dispatch(OrdersActions.load()); }

// brand-new, self-contained feature state: a SignalStore (from @ngrx/signals)
export const ReportStore = signalStore(
  { providedIn: 'root' },
  withState({ range: '30d', loading: false }),
  withComputed(({ range }) =&gt; ({ label: computed(() =&gt; 'Last ' + range()) })),
  withMethods(store =&gt; ({ setRange: (r: string) =&gt; patchState(store, { range: r }) })));</code></pre>` },
    { h: 'Phase 4: change detection, OnPush and removing zone.js', p: `
      <p><b>Why bother.</b> With zone.js every async event (click, timer, XHR, promise, websocket message) tells Angular "something may have changed", and it checks <b>every component</b> from the root (with Default strategy). In an app with thousands of bindings that is tens of milliseconds per event. Signals + OnPush + zoneless means Angular refreshes only the views whose signals changed. The Budget tab models the difference.</p>
      <ol>
        <li><b>Find the hot spots</b> with Angular DevTools Profiler: which components re-render on every event?</li>
        <li><b>Add OnPush</b> to leaf and list components first (there is a migration and lint rule). Things that break: mutation of objects in place (use immutable updates), reliance on implicit checks. The tests and the profiler show quickly.</li>
        <li><b>Introduce signals</b> for component state and inputs (<code>input()</code>, <code>computed</code>), <code>async</code> pipe or <code>toSignal</code> for observables. OnPush with signals is already almost zoneless-ready.</li>
        <li><b>Stage the zone removal.</b> (a) Keep zone.js but switch the app to <code>provideZoneChangeDetection({ eventCoalescing: true })</code> to cut redundant runs. (b) Add <code>provideZonelessChangeDetection()</code> in a staging build with zone.js still loaded and fix what breaks. (c) Remove <code>"zone.js"</code> from the <code>polyfills</code> in <code>angular.json</code> and <code>test.ts</code>.</li>
        <li><b>What breaks without zone.js:</b> code that changes a plain field inside <code>setTimeout</code>, a promise, a third-party callback or a WebSocket handler and expects the screen to update; code using <code>NgZone.onStable</code>, <code>onMicrotaskEmpty</code> or <code>NgZone.run</code> to trigger checks; tests that depended on <code>fixture.detectChanges()</code> auto-behaviour and <code>fakeAsync</code> (use <code>await fixture.whenStable()</code>); libraries that need zone patches (old UI kits). Fix by moving that state into signals, or by calling <code>markForCheck()</code>. Keep <code>NgZone</code> usage only where a library demands it.</li>
        <li><b>Verify:</b> DevTools profiler shows fewer cycles; run the e2e suite; compare interaction latency before/after.</li>
      </ol>
      <p>Zoneless is not mandatory: a signals + OnPush app on zone.js is already a large win and a valid end state while third-party libraries catch up.</p>` },
    { h: 'Metrics, risk management and rollout', p: `
      <p><b>Illustrative before and after</b> for a large app (your numbers will differ; the direction is typical, the magnitudes are examples, not guarantees):</p>
      <table>
        <tr><th>Metric</th><th>Before (legacy)</th><th>After (modern)</th><th>Main contributors</th></tr>
        <tr><td>Initial bundle (transferred)</td><td>about 1.4 MB</td><td>about 350 to 500 kB</td><td>Lazy routes, <code>@defer</code>, removed moment/lodash, no zone.js, esbuild tree-shaking</td></tr>
        <tr><td>Cold production build</td><td>about 9 min</td><td>about 2 min</td><td>Application builder (esbuild), cache</td></tr>
        <tr><td>Dev rebuild after a save</td><td>8 to 15 s</td><td>under 1 s</td><td>Vite dev server, incremental builds, HMR</td></tr>
        <tr><td>Unit test run</td><td>about 6 min (Karma, browser)</td><td>about 1 min (Vitest)</td><td>Faster runner, fewer slow tests</td></tr>
        <tr><td>Change detection per click</td><td>full tree check, 15 to 40 ms</td><td>dirty views only, 1 to 3 ms</td><td>Signals + OnPush + zoneless</td></tr>
        <tr><td>Largest Contentful Paint on a mid phone</td><td>about 4 s</td><td>about 2 s</td><td>Smaller bundle, SSR/prerender for public pages</td></tr>
        <tr><td>Lines of boilerplate</td><td>baseline</td><td>about 20 to 30 % less</td><td>No modules, no manual unsubscribe, control flow</td></tr>
      </table>
      <p><b>Risk register and mitigations:</b></p>
      <table>
        <tr><th>Risk</th><th>Mitigation</th></tr>
        <tr><td>A hop breaks a rarely used screen</td><td>Characterisation e2e on critical flows, plus a manual smoke list; release to staging first; canary to 5 % of users</td></tr>
        <tr><td>Blocked by an abandoned library</td><td>Replace early (Phase 0 audit); wrap it behind an adapter; fork only as a last resort</td></tr>
        <tr><td>Team capacity: migration competes with features</td><td>Reserve a fixed share (for example 20 %) each sprint; automate with schematics; show the progress script</td></tr>
        <tr><td>Merge conflicts from mass rewrites</td><td>Run schematics on small directories, merge immediately; announce "migration windows"</td></tr>
        <tr><td>Performance regression</td><td>Budgets in CI, Lighthouse CI, error-rate dashboard watched for a week after each release</td></tr>
        <tr><td>Inconsistent codebase for a long time</td><td>Lint rule: no new NgModules, no new <code>*ngIf</code>; document the target style; code owners</td></tr>
        <tr><td>Rollback needed</td><td>Every hop is a separate release; flags for new route implementations; keep the previous artifact deployable</td></tr>
      </table>
      <p><b>Definition of done:</b> no <code>@NgModule</code> left (except where a library needs one), <code>bootstrapApplication</code>, zero <code>*ngIf</code>/<code>*ngFor</code>, current Angular major, application builder, Vitest and ESLint, zoneless (or a documented reason), budgets enforced in CI, and the legacy routes deleted.</p>` },
  ],
  terms: [
    ['Strangler pattern', 'Replacing a legacy system piece by piece: new code serves some routes while the old keeps the rest, until the old is removed.'],
    ['Characterisation test', 'A test that records what the system does today (not what it should do), used as a safety net during refactoring.'],
    ['ng update', 'The CLI command that upgrades Angular packages and runs migration schematics on your code.'],
    ['Schematic', 'A code generator or migration the CLI runs to change your project automatically.'],
    ['Standalone migration', '<code>ng generate @angular/core:standalone</code>: converts declarations into standalone components and removes unnecessary NgModules.'],
    ['Control flow migration', 'Rewrites <code>*ngIf</code>, <code>*ngFor</code>, <code>ngSwitch</code> into <code>@if</code>, <code>@for</code>, <code>@switch</code>.'],
    ['NgModule interop', 'Standalone components can import NgModules and NgModules can import standalone components, so migration can be gradual.'],
    ['Feature flag', 'A runtime switch that selects an implementation (old or new) without a deploy; also the instant rollback.'],
    ['OnPush', 'A change detection strategy where a component is checked only when its inputs change, an event fires inside it, or a signal it read changes.'],
    ['zone.js', 'A library that patches async APIs and tells Angular to run change detection after each async task.'],
    ['Zoneless', 'Angular without zone.js; change detection is scheduled by signals, events and explicit notifications.'],
    ['selectSignal', 'NgRx Store method that returns a selector result as a signal, bridging NgRx and signal-based components.'],
    ['SignalStore', 'A lightweight NgRx store from <code>@ngrx/signals</code> built from signals (<code>withState</code>, <code>withComputed</code>, <code>withMethods</code>).'],
    ['Canary release', 'Sending a small percentage of users to the new version first and watching metrics before widening.'],
    ['Peer dependency', 'A version range a library requires of Angular or another package; the usual blocker in upgrades.'],
  ],
  links: [
    ['Angular update guide', 'https://angular.dev/update-guide'],
    ['Migrate to standalone', 'https://angular.dev/reference/migrations/standalone'],
    ['Control flow migration', 'https://angular.dev/reference/migrations/control-flow'],
    ['inject() migration', 'https://angular.dev/reference/migrations/inject-function'],
    ['Signal input / output / query migrations', 'https://angular.dev/reference/migrations'],
    ['Zoneless change detection', 'https://angular.dev/guide/zoneless'],
    ['Angular versioning and support policy', 'https://angular.dev/reference/releases'],
    ['NgRx: signals and SignalStore', 'https://ngrx.io/guide/signals'],
    ['Martin Fowler: Strangler Fig Application', 'https://martinfowler.com/bliki/StranglerFigApplication.html'],
    ['Angular roadmap', 'https://angular.dev/roadmap'],
  ],

  arch: [
    {
      id: 'strangler', title: 'Strangler routing: old and new side by side', vb: [360, 520],
      desc: 'One shell, two implementations. A feature flag decides whether a URL is served by the legacy NgModule route or the new standalone route. If the new route fails, the flag falls back to legacy, which is the safe rollback. Both use the same API.',
      normal: 'Normal day: most traffic still hits legacy routes while the new routes take a growing share.',
      zones: [{ label: 'One Angular app (shell)', x: 8, y: 160, w: 344, h: 120, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Users', sub: 'all roles', icon: '👥', x: 180, y: 40, kind: 'source', rate: 1.4,
          info: { what: 'People using the console while the migration runs.' } },
        { id: 'shell', label: 'Shell + router', sub: 'auth, layout', icon: '🧭', x: 180, y: 112, w: 120, conc: 8, cap: 14,
          info: { what: 'The unchanged outer app: sign-in, navigation, layout. It lazy-loads either style of route.', how: ['<code>loadChildren</code> can load an NgModule or a routes array', '<code>loadComponent</code> loads a standalone component'], see: 'routing' } },
        { id: 'flag', label: 'Feature flag', sub: 'old or new?', icon: '🚩', x: 180, y: 188, kind: 'sec', conc: 8, cap: 20,
          info: { what: 'Chooses the implementation per route and user group. Percentage rollout is possible.', how: ['Flag from <code>config.json</code> or a flag service', 'Switch off = instant rollback'] } },
        { id: 'legacy', label: 'Legacy route', sub: 'NgModule, zone', icon: '🏚️', x: 85, y: 262, w: 110, conc: 3, cap: 2.2,
          info: { what: 'The old implementation: NgModule, Default change detection, <code>*ngIf</code>. Slower, but proven.', breaks: ['Heavy change detection under load'] } },
        { id: 'new', label: 'New route', sub: 'standalone, signals', icon: '🏡', x: 275, y: 262, w: 110, conc: 3, cap: 4,
          info: { what: 'The migrated route: standalone components, signals, OnPush, <code>httpResource</code>.', how: ['Behind the flag until verified'], breaks: ['A missed behaviour that the old code handled'] } },
        { id: 'api', label: 'Shared API', sub: 'unchanged', icon: '⚡', x: 180, y: 352, w: 110, kind: 'ext', conc: 6, cap: 8, maxWait: 10,
          info: { what: 'The backend is not touched by the front-end migration, which keeps risk low.' } },
        { id: 'db', label: 'Database', sub: 'system of record', icon: '🗄️', x: 180, y: 430, w: 110, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Unchanged.' } },
      ],
      links: [
        { from: 'user', to: 'shell' },
        { from: 'shell', to: 'flag' },
        { from: 'flag', to: 'legacy', w: 3, label: 'flag off' },
        { from: 'flag', to: 'new', w: 2, label: 'flag on' },
        { from: 'shell', to: 'legacy', fail: true, label: 'fallback', via: [[20, 112], [20, 262]] },
        { from: 'legacy', to: 'api', sync: true },
        { from: 'new', to: 'api', sync: true },
        { from: 'api', to: 'db', sync: true },
      ],
      scenarios: [
        { id: 'newbug', label: 'New route fails', down: ['new'], desc: '<b>The new route has a bug.</b> Requests routed to it fall back to the legacy implementation (dashed red line); users are barely affected. This is why every cutover sits behind a flag.' },
        { id: 'legacygone', label: 'Legacy removed', down: ['legacy'], desc: '<b>The legacy route is being retired</b> (modelled as down). Anything still sent to it fails: only remove it when traffic to it has been zero for a release or two.' },
        { id: 'peak', label: 'Month-end x4', load: 4, desc: '<b>Four times the load.</b> The slower legacy route saturates first (queue, waiting counter) while the new route keeps up: a visible argument for finishing the migration of busy screens first.' },
      ],
    },
    {
      id: 'cd', title: 'One event: zone.js app vs zoneless signals app', vb: [360, 500],
      desc: 'Left: a legacy app. zone.js notices every async event and Angular checks <b>every component</b>. Right: the same event in a signals + zoneless app: a signal changes, only the views that read it are marked dirty and refreshed. Raise the load to see which side builds a backlog.',
      normal: 'Normal day: both keep up, but the left path does far more work per event.',
      zones: [{ label: 'Before: zone.js + Default CD', x: 8, y: 76, w: 168, h: 330, tone: 'ext' }, { label: 'After: signals + zoneless', x: 184, y: 76, w: 168, h: 330, tone: 'net' }],
      nodes: [
        { id: 'ev1', label: 'Click / timer', sub: 'zone app', icon: '🖱️', x: 92, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'Any async event in the legacy app: click, timer, XHR, websocket message.' } },
        { id: 'zone', label: 'zone.js', sub: 'patched APIs', icon: '🌀', x: 92, y: 118, w: 100, conc: 4, cap: 10,
          info: { what: 'Intercepts the event and, when the task finishes, tells Angular "run change detection".', cost: 'Extra bundle size and patching of every async API.' } },
        { id: 'tick', label: 'Check ALL', sub: 'whole tree, 800 views', icon: '🔍', x: 92, y: 204, w: 100, conc: 1, cap: 1.1,
          info: { what: '<code>ApplicationRef.tick()</code> walks the whole component tree (Default strategy), evaluating every binding.', breaks: ['Cost grows with the size of the page, not with what changed', 'Handlers firing often (mouse move, scroll) multiply the cost'], see: 'change-detection' } },
        { id: 'dom1', label: 'DOM', sub: 'one label changed', icon: '🖼️', x: 92, y: 300, w: 100, kind: 'store', conc: 6, cap: 12,
          info: { what: 'Finally the one binding that changed is written.' } },
        { id: 'ev2', label: 'Click / timer', sub: 'signals app', icon: '🖱️', x: 268, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'The same user action in the modernised app.' } },
        { id: 'sig', label: 'signal.set()', sub: 'state change', icon: '📡', x: 268, y: 118, w: 100, conc: 4, cap: 10,
          info: { what: 'The event handler updates a signal. Angular knows exactly which views read it.', see: 'signals' } },
        { id: 'dirty', label: 'Refresh dirty', sub: '2 views', icon: '🎯', x: 268, y: 204, w: 100, conc: 3, cap: 6,
          info: { what: 'The scheduler marks the reading views dirty and refreshes only those (zoneless).', how: ['Triggered by signals, template events, <code>markForCheck</code>, the async pipe'] } },
        { id: 'dom2', label: 'DOM', sub: 'one label changed', icon: '🖼️', x: 268, y: 300, w: 100, kind: 'store', conc: 6, cap: 12,
          info: { what: 'Same visible result, far less work.' } },
        { id: 'lag', label: 'UI jank', sub: 'dropped frames', icon: '🐌', x: 92, y: 440, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'When checks cannot keep up, interactions feel slow.' } },
      ],
      links: [
        { from: 'ev1', to: 'zone' },
        { from: 'zone', to: 'tick', label: 'tick' },
        { from: 'tick', to: 'dom1' },
        { from: 'tick', to: 'lag', fail: true, label: 'too slow', via: [[30, 204], [30, 440]] },
        { from: 'ev2', to: 'sig' },
        { from: 'sig', to: 'dirty', label: 'mark' },
        { from: 'dirty', to: 'dom2' },
      ],
      scenarios: [
        { id: 'busy', label: 'Busy page x4', load: 4, desc: '<b>Four times more events</b> (typing, polling, live updates). The full-tree check on the left cannot keep up and its queue grows; the right side stays flat because each event refreshes only two views.' },
        { id: 'bigtree', label: 'Bigger page', slow: { tick: 0.4 }, desc: '<b>The page grows</b> (more rows and widgets), so each full check is slower. On the left cost scales with page size; on the right it scales with what changed.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Cutting over one route (strangler step)', diagram: 'strangler',
      steps: [
        { t: 'Pick an isolated route', nodes: ['legacy'], d: '<p>Choose a screen with few dependencies and good e2e coverage, such as a reports page. Write the characterisation tests against the <b>legacy</b> screen first.</p>' },
        { t: 'Build the new version beside it', nodes: ['new'], d: '<p>A standalone page with signals, <code>httpResource</code> and the new control flow. It reuses the same API and, if needed, reads legacy NgRx state with <code>selectSignal</code>.</p>' },
        { t: 'Put both behind the flag', links: ['shell>flag', 'flag>legacy', 'flag>new'], d: '<p>The router chooses by flag. Default off: production behaviour is unchanged, the new code only ships.</p>', warn: 'Ship the new route dark first. Deploying code and releasing behaviour are separate decisions.' },
        { t: 'Run the same tests against both', links: ['new>api'], d: '<p>The same Playwright scenarios must pass with the flag on and off. Compare screenshots and API calls; fix differences.</p>' },
        { t: 'Roll out gradually', links: ['flag>new'], d: '<p>Internal users, then 5 percent, 25 percent, 100 percent. Watch error rate, latency and the support inbox after each step.</p>', tip: 'Define the abort condition before you start (for example error rate up by more than 0.5 points).' },
        { t: 'Fallback if something is wrong', links: ['shell>legacy'], d: '<p>Turn the flag off and users are back on the legacy route within seconds, no deploy needed.</p>' },
        { t: 'Delete the legacy route', nodes: ['legacy'], d: '<p>After a release or two with no traffic and no incidents, remove the legacy code and its tests, and update the progress report.</p>' },
      ],
    },
    {
      title: 'Why zoneless does less work', diagram: 'cd',
      steps: [
        { t: 'The same click on both sides', links: ['ev1>zone', 'ev2>sig'], d: '<p>A handler runs. On the left it only runs; on the right it calls <code>signal.set()</code>.</p>' },
        { t: 'zone.js reports "something happened"', links: ['zone>tick'], d: '<p>The patched <code>addEventListener</code>/<code>setTimeout</code> wrapper notices that a task finished and triggers <code>ApplicationRef.tick()</code>, without knowing what changed.</p>' },
        { t: 'The whole tree is checked', links: ['tick>dom1'], d: '<p>With Default strategy every component\'s bindings are re-evaluated, thousands of comparisons for one changed label.</p>' },
        { t: 'The signal knows its readers', links: ['sig>dirty'], d: '<p>Templates that read the signal registered as consumers. Setting it marks exactly those views dirty and schedules one refresh.</p>' },
        { t: 'Only dirty views refresh', links: ['dirty>dom2'], d: '<p>Two views re-run; the rest of the tree is untouched. Same screen, a fraction of the work, and no zone.js in the bundle.</p>', tip: 'Angular DevTools Profiler shows the difference as fewer, shorter bars per interaction.' },
      ],
    },
  ],

  playground: [
    {
      title: 'Old and new template syntax, side by side',
      desc: 'The same list rendered with the legacy <code>*ngIf</code>/<code>*ngFor</code> (from <code>NgIf</code>/<code>NgFor</code>, which you must import in a standalone component) and with the built-in control flow. The new syntax needs no imports, has a required <code>track</code> and a built-in <code>@empty</code>.',
      try: ['Toggle "show" and clear the list: both versions behave the same.', 'Remove <code>NgIf</code> from <code>imports</code> and see the legacy version fail.', 'Replace <code>track o.id</code> with <code>track $index</code> and add an item at the top.', 'Add an <code>@switch</code> on the status.'],
      code: `import { Component, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';

type Order = { id: number; number: string };

@Component({
  selector: 'app-root',
  imports: [NgIf, NgFor],
  template: \`
    <button (click)="show.set(!show())">Toggle show</button>
    <button (click)="orders.set([])">Clear</button>
    <button (click)="add()">Add</button>

    <h4>Legacy (*ngIf / *ngFor)</h4>
    <div *ngIf="show(); else hidden">
      <ul>
        <li *ngFor="let o of orders(); trackBy: byId">{{ o.number }}</li>
      </ul>
      <p *ngIf="orders().length === 0">No orders</p>
    </div>
    <ng-template #hidden><p>(hidden)</p></ng-template>

    <h4>Modern (&#64;if / &#64;for)</h4>
    @if (show()) {
      <ul>
        @for (o of orders(); track o.id) { <li>{{ o.number }}</li> } @empty { <li>No orders</li> }
      </ul>
    } @else { <p>(hidden)</p> }
  \`,
})
export class App {
  show = signal(true);
  orders = signal<Order[]>([{ id: 1, number: 'A-100' }, { id: 2, number: 'A-101' }]);
  byId = (_: number, o: Order) => o.id;
  add() { this.orders.update(l => [...l, { id: l.length + 1, number: 'A-' + (100 + l.length) }]); }
}` },
    {
      title: 'NgModule and standalone components side by side',
      desc: 'The strangler interop in code: a <b>legacy</b> component declared in an <code>@NgModule</code> and a <b>new</b> standalone component, both used by the same standalone root. The module is simply listed in <code>imports</code>, the way a standalone component consumes a legacy feature module.',
      try: ['Change the legacy badge text and see it update.', 'Make the legacy component standalone (<code>standalone: true</code>, move it from <code>declarations</code> to <code>imports</code>).', 'Add a second legacy component and export it from the module.', 'Pass the status through an <code>input()</code> in the new component.'],
      code: `import { Component, NgModule, input } from '@angular/core';

// ----- legacy world: declared in an NgModule (non-standalone) -----
@Component({ selector: 'legacy-badge', standalone: false, template: '<span style="background:#fde68a;padding:2px 6px">LEGACY {{ label }}</span>' })
class LegacyBadge { label = 'NgModule component'; }

@NgModule({ declarations: [LegacyBadge], exports: [LegacyBadge] })
class LegacyModule {}

// ----- new world: standalone, signal input, control flow -----
@Component({
  selector: 'new-badge',
  template: '<span style="background:#bbf7d0;padding:2px 6px">NEW {{ label() }}</span>',
})
class NewBadge { label = input('standalone component'); }

@Component({
  selector: 'app-root',
  imports: [LegacyModule, NewBadge],
  template: \`
    <h3>Both live in one screen</h3>
    <p><legacy-badge /></p>
    <p><new-badge /></p>
    <p><new-badge label="with an input" /></p>
  \`,
})
export class App {}` },
    {
      title: 'A classic NgRx flow as a signal store',
      desc: 'The idea behind NgRx (actions, a pure reducer, selectors) expressed with signals, so you can see what you keep and what you can drop. Real NgRx adds Effects, DevTools and strict conventions; with <code>store.selectSignal</code> a modern component can read legacy selectors the same way <code>cart</code> is read here.',
      try: ['Dispatch Add several times; watch <code>total</code> (a selector) recompute.', 'Add a new action type "clear" to the reducer.', 'Log each action in <code>dispatch</code> to mimic the DevTools.', 'Compare how much code this takes against actions + reducer + effects + selectors files.'],
      code: `import { Component, Injectable, signal, computed } from '@angular/core';
import { inject } from '@angular/core';

type Item = { sku: string; price: number; qty: number };
type State = { items: Item[] };
type Action = { type: 'add'; sku: string; price: number } | { type: 'remove'; sku: string } | { type: 'clear' };

function reducer(state: State, a: Action): State {
  switch (a.type) {
    case 'add': {
      const found = state.items.find(i => i.sku === a.sku);
      return { items: found ? state.items.map(i => i.sku === a.sku ? { ...i, qty: i.qty + 1 } : i) : [...state.items, { sku: a.sku, price: a.price, qty: 1 }] };
    }
    case 'remove': return { items: state.items.filter(i => i.sku !== a.sku) };
    case 'clear': return { items: [] };
  }
}

@Injectable({ providedIn: 'root' })
class CartStore {
  private state = signal<State>({ items: [] });
  readonly items = computed(() => this.state().items);                       // selector
  readonly total = computed(() => this.items().reduce((s, i) => s + i.price * i.qty, 0));  // derived selector
  dispatch(a: Action) { console.log('action', a.type); this.state.update(s => reducer(s, a)); }
}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="store.dispatch({ type: 'add', sku: 'oil-filter', price: 12 })">Add oil filter (12)</button>
    <button (click)="store.dispatch({ type: 'add', sku: 'brake-pad', price: 40 })">Add brake pad (40)</button>
    <button (click)="store.dispatch({ type: 'clear' })">Clear</button>
    <ul>@for (i of store.items(); track i.sku) { <li>{{ i.sku }} x {{ i.qty }} <button (click)="store.dispatch({ type: 'remove', sku: i.sku })">x</button></li> }</ul>
    <p>Total: <b>{{ store.total() }}</b></p>
  \`,
})
export class App { store = inject(CartStore); }` },
    {
      title: 'What breaks without zone.js (and the fix)',
      desc: 'This app is zoneless (like the playground runner). A plain field changed in <code>setTimeout</code> does <b>not</b> refresh the view, exactly the bug you meet when removing zone.js from a legacy app. A signal fixes it; so does <code>markForCheck()</code>.',
      try: ['Press "Start timers": after one second the signal counter changes on screen, the plain one does not.', 'Press "Refresh view" (markForCheck): the plain value appears.', 'Convert <code>plainCount</code> to a signal and delete the refresh button.', 'Read the console to see the timers firing.'],
      code: `import { Component, ChangeDetectorRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <p>Plain field (legacy style): <b>{{ plainCount }}</b></p>
    <p>Signal: <b>{{ signalCount() }}</b></p>
    <button (click)="start()">Start timers</button>
    <button (click)="refresh()">Refresh view (markForCheck)</button>
    <p><small>Timers fired: {{ fired() }}</small></p>
  \`,
})
export class App {
  private cdr = inject(ChangeDetectorRef);
  plainCount = 0;                 // mutated outside Angular: zone.js used to notice, zoneless does not
  signalCount = signal(0);
  fired = signal(0);
  start() {
    setTimeout(() => {
      this.plainCount++;          // no signal, no event: the view is not told
      this.signalCount.update(c => c + 1);
      console.log('timer fired, plainCount =', this.plainCount);
    }, 800);
  }
  refresh() { this.cdr.markForCheck(); this.fired.update(n => n + 1); }
}` },
  ],

  options: {
    intro: 'How do you modernise? The table compares the realistic <b>migration strategies</b>. The recommended default is an <b>in-place upgrade with schematics combined with an in-app strangler</b>; use a micro-frontend strangler only when the old app cannot be upgraded.',
    cols: ['', 'Big-bang rewrite', 'In-place upgrade + schematics', 'In-app strangler (routes)', 'Micro-frontend strangler', 'Freeze and maintain'],
    rows: [
      ['Idea', 'New app, switch at the end', 'Raise versions, migrate by directory', 'New routes modern, old routes remain, flag decides', 'New app mounted next to the old (federation/proxy)', 'Security fixes only'],
      ['Business risk', 'Very high', 'Low', 'Low', 'Medium', 'Rising over time'],
      ['Time to first value', 'Years', 'Weeks (each hop)', 'Weeks per route', 'Months (set-up)', 'None'],
      ['Feature freeze needed?', 'Often', 'No', 'No', 'No', 'No'],
      ['Reversible?', 'Hard', 'Per hop', 'Per route (flag)', 'Per route (routing rule)', 'n/a'],
      ['Cost / complexity', 'Highest', 'Low to medium', 'Medium', 'High (two pipelines, shared auth and design)', 'Lowest now, highest later'],
      ['Best when', 'Tiny app or domain rewritten anyway', 'App is on a supported upgrade path', 'You want to modernise gradually inside one repo', 'Old app is stuck or owned by many teams', 'App retires within a year'],
    ],
    best: [
      { name: 'In-place upgrade + schematics (recommended default)', when: 'Always the first move: get to a current version, apply mechanical migrations, one hop per release.' },
      { name: 'In-app strangler', when: 'Combined with the upgrade: new screens modern from day one, old ones migrated by priority behind flags.' },
      { name: 'Micro-frontend strangler', when: 'Blocked by a dependency or organisational boundaries; accept the extra pipeline.' },
      { name: 'Big-bang rewrite', when: 'Small app, or the business process itself changes completely.' },
      { name: 'Freeze', when: 'Planned retirement. Still patch security issues.' },
    ],
  },
  decide: {
    title: 'How should we modernise this app?', start: 'q1',
    nodes: {
      q1: { q: 'Is the app planned to be retired within about a year?', a: [['Yes', 'rFreeze'], ['No', 'q2']] },
      q2: { q: 'Can it be upgraded hop by hop (dependencies exist for newer Angular)?', a: [['Yes', 'q3'], ['No, blocked', 'q4']] },
      q3: { q: 'Is it large (dozens of features) with many developers?', a: [['Yes', 'rBoth'], ['No, small', 'rInPlace']] },
      q4: { q: 'Can the blocking library be replaced or isolated within a few sprints?', a: [['Yes', 'rInPlace'], ['No', 'rMfe']] },
      rFreeze: { r: 'Freeze and maintain security fixes', why: 'Spend the effort on the replacement system, not on this one.' },
      rInPlace: { r: 'In-place upgrade with schematics', why: 'Hop one major at a time with tests; apply standalone, control flow and inject migrations.' },
      rBoth: { r: 'In-place upgrade + in-app strangler', why: 'Upgrade first, then migrate routes behind flags so teams can work in parallel and roll back instantly.' },
      rMfe: { r: 'Micro-frontend strangler (federation or proxy routing)', why: 'Isolate the legacy app, build new features in a modern shell, and share auth and design tokens.' },
    },
  },

  cost: {
    intro: 'A simple, <b>illustrative model</b> of what the change detection strategy costs in CPU time. It is not a benchmark: it assumes each component check costs about 0.02 ms on a mid-range laptop and that a change touches only a small share of components. Use Angular DevTools Profiler on your own app for real numbers. Edit the inputs and unit costs.',
    measure: { suffix: ' ms', per: ' of CPU per minute', unit: 'ms' },
    note: 'The model compares how many component checks happen per minute of use under each strategy. Fewer checks leave more of the main thread for the user.',
    tipsTitle: 'How to reduce the checks',
    inputs: [
      { id: 'comps', label: 'Components (views) on a typical page', min: 50, max: 5000, val: 800, log: true, unit: 'views' },
      { id: 'events', label: 'Async events per minute (clicks, timers, XHR, sockets)', min: 10, max: 1200, val: 240, log: true, unit: 'events' },
      { id: 'dirty', label: 'Share of views that really change per event', min: 1, max: 100, val: 4, unit: '%' },
    ],
    plans: [
      { name: 'Default CD + zone.js', note: 'every event checks the whole tree', noBest: false, items: [
        { label: 'Component checks', note: 'all views, every event', unit: 'check', price: 0.02, qty: v => v.comps * v.events },
      ] },
      { name: 'OnPush + zone.js', note: 'checks only the dirty branch, but zone still fires the cycle', items: [
        { label: 'Component checks', note: 'dirty share plus ancestors (about 3x the changed share, capped)', unit: 'check', price: 0.02, qty: v => v.events * Math.min(v.comps, v.comps * v.dirty / 100 * 3 + 20) },
        { label: 'Zone.js overhead per event', note: 'patching and scheduling, about 0.05 ms', unit: 'event', price: 0.05, qty: v => v.events },
      ] },
      { name: 'Signals + zoneless', note: 'only views that read the changed signal', items: [
        { label: 'Component checks', note: 'dirty views only (plus a small constant)', unit: 'check', price: 0.02, qty: v => v.events * (v.comps * v.dirty / 100 + 2) },
      ] },
    ],
    tips: [
      'The cost scales with the number of views checked, so the biggest wins come from pages with many rows and widgets (tables, dashboards, forms).',
      'Make list rows cheap: <code>@for</code> with a stable <code>track</code>, OnPush row components, and no function calls in templates.',
      'Events that fire constantly (mousemove, scroll, polling) are the worst offenders under zone.js. Throttle them or handle them outside Angular.',
      'Measure with Angular DevTools before and after each phase and keep the numbers in the migration report.',
    ],
  },

  build: {
    intro: 'A runnable rehearsal of the migration on a legacy workspace. Do this on a branch, and run your tests between every step. The commands assume a project that already builds; each step is one commit.',
    arch: 'Legacy app (NgModules, zone.js) → clean CI + e2e baseline → <code>ng update</code> hops → schematics → new routes behind flags → OnPush/signals → zoneless.',
    steps: [
      { t: 'Baseline and safety net', d: 'Record metrics and protect behaviour before any change.',
        shell: 'npm ci\nng build --stats-json                # note initial size and build time\nnpm test -- --watch=false             # note duration\nnpx playwright test                   # characterisation tests on critical flows\ngit tag baseline-before-migration' },
      { t: 'Hop to the next major', d: 'Use the update guide for your exact versions. Repeat for each major; commit and release each hop.',
        shell: 'git switch -c chore/ng-hop-1\nng update @angular/core@<next-major> @angular/cli@<next-major>\nng update @angular/material@<next-major>    # and NgRx, ESLint plugins\nnpm ci && ng build && npm test -- --watch=false && npx playwright test\ngit commit -am "Angular <next-major>"' },
      { t: 'Run the mechanical migrations, one per commit', d: 'Use <code>--path</code> to migrate a directory at a time so the diff stays reviewable.',
        shell: 'ng generate @angular/core:standalone --path src/app/shared --mode convert-to-standalone\nng test --watch=false && git commit -am "shared: standalone"\n\nng generate @angular/core:control-flow --path src/app/orders\nng generate @angular/core:inject --path src/app/orders\nng generate @angular/core:cleanup-unused-imports' },
      { t: 'Add a lint guard so the legacy style stops growing', d: 'ESLint rules make "no new NgModules, no new *ngIf" enforceable.',
        config: '// eslint.config.js (excerpt)\n{ files: [\'**/*.ts\'], rules: {\n    \'@angular-eslint/prefer-standalone\': \'error\',\n    \'@angular-eslint/prefer-inject\': \'error\',\n    \'@angular-eslint/prefer-on-push-component-change-detection\': \'warn\' } },\n{ files: [\'**/*.html\'], rules: {\n    \'@angular-eslint/template/prefer-control-flow\': \'error\' } }' },
      { t: 'Strangler cutover behind a flag', d: 'Load the new implementation only when the flag is on, with the legacy one as default and fallback.',
        code: '// app.routes.ts\n{\n  path: \'invoices\',\n  loadComponent: () => inject(FeatureFlags).on(\'new-invoices\')\n    ? import(\'./invoices-new/invoices.page\').then(m => m.InvoicesPage)\n    : import(\'./invoices/invoices-legacy.page\').then(m => m.InvoicesLegacyPage),\n}' },
      { t: 'OnPush, signals, then zoneless', d: 'Stage the zone removal. First coalesce events, then run zoneless in staging with zone.js still loaded, fix issues, finally drop the polyfill.',
        code: '// step a: still zone-based, fewer cycles\nprovideZoneChangeDetection({ eventCoalescing: true })\n\n// step b: zoneless (staging first)\nprovideZonelessChangeDetection()\n\n// step c: angular.json -> build -> options -> "polyfills": []  (remove "zone.js")\n// and remove "zone.js/testing" from the test setup' },
      { t: 'Compare with the baseline and delete legacy', d: 'Rebuild with stats, run the profiler on the same two pages, and remove the legacy routes that have no traffic.',
        shell: 'ng build --stats-json\n# compare: initial size, build time, test time, profiler cycles\ngit tag migration-complete' },
    ],
    verify: [
      'Every hop is a separate release and the e2e suite passes with the flag on and off.',
      'The progress script shows the count of <code>@NgModule</code>, <code>*ngIf</code> and constructor DI going down.',
      'Initial bundle, build time and test time are better than the baseline numbers.',
      'The profiler shows fewer, shorter change detection runs per interaction on the migrated pages.',
    ],
  },

  pitfalls: [
    { t: 'Skipping majors', symptom: 'Hundreds of compile errors after jumping several versions.', cause: 'Migrations are written for single-version steps; skipping bypasses them.', fix: 'Hop one major at a time using the update guide; keep each hop releasable.' },
    { t: 'Migrating and shipping features in one release', symptom: 'A regression and nobody knows which change caused it.', cause: 'Mixed change sets.', fix: 'Separate releases for framework hops; use flags for new behaviour.' },
    { t: 'Blocked by an abandoned library', symptom: '<code>ng update</code> fails on peer dependency ranges.', cause: 'A dependency does not support the target Angular.', fix: 'Audit early; replace or wrap the library; as a last resort pin and isolate it in a micro-frontend.' },
    { t: 'Rewriting NgRx for fashion', symptom: 'Months spent replacing working reducers.', cause: 'Treating "modern" as the goal.', fix: 'Keep NgRx where it works; read it with <code>selectSignal</code>; use SignalStore or signal services only for new code.' },
    { t: 'Zoneless switched on blindly', symptom: 'Screens stop updating after timers, sockets or third-party callbacks.', cause: 'State changed outside Angular\'s notice (plain fields).', fix: 'Stage with OnPush and signals first; fix timers and callbacks with signals or <code>markForCheck</code>; test in staging.' },
    { t: 'Karma tests relying on zone helpers', symptom: 'Tests using <code>fakeAsync</code>/<code>tick</code> fail after removing zone.js.', cause: 'The helpers need zone.js testing patches.', fix: 'Use <code>await fixture.whenStable()</code>, vitest fake timers or explicit signals; migrate tests gradually.' },
    { t: 'Mass-rewrite merge conflicts', symptom: 'The migration branch is unmergeable after a week.', cause: 'Huge diffs run on the whole repo.', fix: 'Run schematics per directory with <code>--path</code> and merge the same day.' },
    { t: 'No end state', symptom: 'Two styles coexist for years.', cause: 'No definition of done, no lint rule, no owner.', fix: 'Publish the target style, enforce it with lint, show the progress report and delete legacy routes promptly.' },
    { t: 'Underestimating Material and CSS changes', symptom: 'Visual regressions after a UI library upgrade.', cause: 'Component internals and CSS variables change between majors.', fix: 'Use screenshot tests on key pages; upgrade the UI library in its own step.' },
  ],

  checklist: [
    'Baseline recorded: bundle size, build and test time, Lighthouse, profiler cycles, error rate.',
    'Characterisation e2e tests cover the critical flows and run in CI.',
    'Dependencies audited for target-version support; abandoned ones replaced or isolated.',
    'Each major hop is a separate, releasable, reversible change guided by the update guide.',
    'Mechanical schematics (standalone, control flow, inject, signal APIs) run per directory, one commit each.',
    'Lint rules stop new legacy patterns (NgModules, <code>*ngIf</code>, constructor DI) from being added.',
    'New or migrated routes sit behind feature flags with a tested fallback.',
    'NgRx kept where valuable; new code uses signals or SignalStore; the bridge uses <code>selectSignal</code>.',
    'OnPush and signals in the hot pages before removing zone.js; staged zoneless rollout.',
    'Definition of done published; legacy routes deleted; before/after metrics shared with the team and the business.',
  ],
  quiz: [
    { q: 'What is the recommended way to move across several Angular major versions?', a: ['Jump straight to the latest', 'One major at a time with <code>ng update</code> and tests', 'Rewrite from scratch', 'Delete node_modules'], c: 1, why: 'Each hop has migrations and fixes; skipping them creates a pile of errors.' },
    { q: 'Why can NgModules and standalone components coexist during migration?', a: ['They cannot', 'Standalone components can import NgModules and NgModules can import standalone components', 'Angular converts them at runtime', 'Only in SSR'], c: 1, why: 'Interop is built in, so you migrate leaf by leaf and route by route.' },
    { q: 'What is the purpose of a feature flag in a strangler migration?', a: ['Styling', 'Choose old or new implementation at runtime and roll back instantly', 'Encrypt routes', 'Speed up builds'], c: 1, why: 'Flags separate deploy from release and give a fast fallback.' },
    { q: 'Which schematic converts <code>*ngIf</code> to <code>@if</code>?', a: ['<code>@angular/core:standalone</code>', '<code>@angular/core:control-flow</code>', '<code>@angular/core:inject</code>', '<code>@angular/core:signals</code>'], c: 1, why: 'The control-flow migration rewrites structural directives into built-in control flow.' },
    { q: 'What usually breaks first when zone.js is removed?', a: ['Routing', 'Views that depended on plain fields mutated in timers or callbacks', 'The build', 'CSS'], c: 1, why: 'Without zone.js nothing notices those mutations; use signals or <code>markForCheck</code>.' },
    { q: 'What should you do with a large working NgRx store?', a: ['Delete it immediately', 'Keep it, read it via <code>selectSignal</code>, and use signals/SignalStore for new features', 'Rewrite in one sprint', 'Move it to localStorage'], c: 1, why: 'Replace only what hurts; the bridge lets old and new coexist.' },
    { q: 'Why record a baseline first?', a: ['It is a legal requirement', 'To prove improvement and detect regressions', 'The CLI needs it', 'It speeds up builds'], c: 1, why: 'Without before numbers you cannot show the benefit or notice a regression.' },
    { q: 'When is a micro-frontend strangler justified?', a: ['Always', 'When the old app cannot be upgraded or many teams own parts of it', 'When the app is tiny', 'Never'], c: 1, why: 'It adds a second pipeline and shared contracts, so use it only when in-place upgrade is blocked.' },
  ],
  related: ['migration', 'case-portal', 'change-detection', 'state-libraries', 'build-tooling', 'app-architecture'],
});


