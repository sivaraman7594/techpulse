BOOK.add({
  id: 'http-client', part: 9, order: 1, icon: '🌐', minutes: 45,
  title: 'HttpClient & interceptors',
  tagline: 'Typed requests, the functional interceptor chain, retries, cancellation, progress, XSRF and testing with no network.',
  summary: '<code>HttpClient</code> is Angular\'s built-in HTTP service. A request is an <b>immutable object</b> that travels through a <b>chain of functional interceptors</b> (auth, retry, logging, ...) to a <b>backend</b> (the browser <code>fetch</code> or <code>XMLHttpRequest</code>), and the response events travel back the same way. In modern Angular you enable it with <code>provideHttpClient(withFetch(), withInterceptors([...]))</code> and test it with <code>provideHttpClientTesting()</code>.',
  analogy: 'A request is a <b>parcel</b> on a conveyor belt. Each interceptor is a <b>station</b>: one sticks on the address label (auth header), one stamps the time (logging), one sends the parcel again if it came back damaged (retry). At the end of the belt a courier (<code>fetch</code>) delivers it. Parcels are sealed boxes: a station never edits a parcel, it makes a <b>copy</b> with changes (<code>req.clone()</code>).',
  points: [
    '<code>HttpClient</code> methods return <b>cold Observables</b>: nothing is sent until you subscribe, and every subscription sends a new request. Unsubscribing cancels it.',
    'Enable with <code>provideHttpClient(...)</code> in <code>app.config.ts</code>. The Fetch API is the default backend in current versions (older ones needed <code>withFetch()</code>; keep it for clarity, use <code>withXhr()</code> only for upload progress). Add <code>withInterceptors([...])</code> for functional interceptors.',
    'An interceptor is a plain function <code>(req, next) =&gt; Observable&lt;HttpEvent&gt;</code> (type <code>HttpInterceptorFn</code>). <b>Order matters</b>: first in the array = outermost on the way out, last on the way back.',
    'Requests and responses are <b>immutable</b>. Change a request with <code>req.clone({ setHeaders, params, ... })</code>.',
    '<code>HttpContext</code> + <code>HttpContextToken</code> pass typed per-request flags (e.g. "skip auth", "no retry") to interceptors without hacking headers.',
    'Errors arrive as <code>HttpErrorResponse</code> (status 0 = network/CORS problem). Handle them in one place (an interceptor) and again locally only when the screen needs it.',
    'Tests use <code>provideHttpClientTesting()</code> and <code>HttpTestingController</code>: you answer every request by hand with <code>flush()</code>. Nothing touches the network, and that is exactly how this chapter\'s Try it works.',
  ],
  read: [
    { h: 'Setting it up', p: `
      <pre><code>// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withFetch(),                                        // explicit: use fetch() (default in recent versions)
      withInterceptors([authInterceptor, errorInterceptor]) // order = order of the chain
    ),
  ],
};</code></pre>
      <p><code>provideHttpClient()</code> takes <b>features</b>: <code>withFetch</code>, <code>withXhr</code>, <code>withInterceptors</code>, <code>withInterceptorsFromDi</code> (old class-based interceptors), <code>withXsrfConfiguration</code>, <code>withNoXsrfProtection</code>, <code>withJsonpSupport</code>, <code>withRequestsMadeViaParent</code>. The old <code>HttpClientModule</code> still works but is legacy.</p>
      <p><b>Fetch or XHR?</b> In current Angular (the 22.x source in this book) the default backend is <code>FetchBackend</code>; <code>withFetch()</code> is still accepted and makes the choice explicit, and <code>withXhr()</code> switches to <code>HttpXhrBackend</code>. In older versions (up to about v19/v20) XHR was the default and <code>withFetch()</code> was an opt-in, so you will see it in many tutorials. Fetch works in Node (SSR) and supports options such as <code>keepalive</code>, <code>cache</code>, <code>priority</code>, <code>credentials</code>. Fetch cannot report <b>upload</b> progress (Angular throws error NG02824 telling you to use <code>withXhr()</code>); download progress works.</p>` },
    { h: 'Making typed requests', p: `
      <pre><code>@Injectable({ providedIn: 'root' })
export class ProductApi {
  private http = inject(HttpClient);
  private base = '/api/products';

  list(category: string, page = 1) {
    const params = new HttpParams().set('category', category).set('page', page);
    return this.http.get&lt;Product[]&gt;(this.base, { params });     // Observable&lt;Product[]&gt;
  }
  get(id: number)        { return this.http.get&lt;Product&gt;(this.base + '/' + id); }
  create(p: NewProduct)  { return this.http.post&lt;Product&gt;(this.base, p); }
  rename(id: number, name: string) { return this.http.patch&lt;Product&gt;(this.base + '/' + id, { name }); }
  remove(id: number)     { return this.http.delete&lt;void&gt;(this.base + '/' + id); }
}</code></pre>
      <ul>
        <li>The generic <code>get&lt;Product&gt;</code> is a <b>compile-time promise only</b>. Nothing checks the JSON. For untrusted APIs validate with Zod/Valibot or generate the client from OpenAPI.</li>
        <li><code>HttpParams</code> and <code>HttpHeaders</code> are <b>immutable</b>: <code>params.set()</code> returns a new object. Forgetting to reassign is the classic bug. A plain object <code>{ params: { page: 2 } }</code> also works and is simpler.</li>
        <li><code>observe: 'response'</code> gives the full <code>HttpResponse</code> (status, headers). <code>observe: 'events'</code> gives every event (sent, progress, headers, response). <code>responseType</code> can be <code>'json'</code> (default), <code>'text'</code>, <code>'blob'</code>, <code>'arraybuffer'</code>.</li>
        <li>Never build URLs by string concatenation of user input. Use <code>params</code> so values are encoded.</li>
      </ul>` },
    { h: 'How it works inside: the interceptor chain', p: `
      <p>Calling <code>http.get()</code> builds an <code>HttpRequest</code> and returns <code>of(req).pipe(concatMap(req =&gt; handler.handle(req)))</code>. The <b>handler</b> is a chain built from your interceptor array. Conceptually:</p>
      <pre><code>// what Angular builds for [auth, retry, logging]
handle(req) =&gt; auth(req, r1 =&gt;
                 retry(r1, r2 =&gt;
                   logging(r2, r3 =&gt; backend.handle(r3))))</code></pre>
      <p>Each interceptor receives the request and a <code>next</code> function that runs the <b>rest of the chain</b>. It can (a) pass it on unchanged, (b) pass on a <b>clone</b> with changes, (c) skip <code>next</code> and return its own Observable (a cache hit, a mock), or (d) call <code>next</code> several times (retry). The returned Observable emits <b>HttpEvents</b> (<code>HttpEventType.Sent</code>, <code>ResponseHeader</code>, <code>DownloadProgress</code>, <code>Response</code>...), so interceptors can also change or log responses with RxJS operators.</p>
      <p>Interceptors run inside the injection context of the app, so you can call <code>inject()</code> in the function body (not inside the returned callbacks, which run later) to get your <code>AuthService</code>.</p>
      <table><tr><th>Position</th><th>Typical interceptor</th><th>Why there</th></tr>
      <tr><td>First (outermost)</td><td>Logging / timing, global error handler</td><td>Sees the final outcome including retries</td></tr>
      <tr><td>Middle</td><td>Retry, caching, base-URL</td><td>Retry should re-run the interceptors below it (auth again)</td></tr>
      <tr><td>Last (closest to the network)</td><td>Auth header, correlation id</td><td>Added fresh on each retry attempt, so a refreshed token is used</td></tr></table>
      <p class="note">Rule of thumb: put <b>error handling outermost</b>, <b>retry in the middle</b> and <b>auth closest to the network</b>. The live diagram shows the simplest order (auth, retry, logging); either is valid, but reason about which one sees retried attempts.</p>` },
    { h: 'Writing functional interceptors', p: `
      <pre><code>// auth.interceptor.ts
export const authInterceptor: HttpInterceptorFn = (req, next) =&gt; {
  const auth = inject(AuthService);               // inject() works here
  if (!req.url.startsWith('/api/') || req.context.get(SKIP_AUTH)) return next(req);
  return next(req.clone({ setHeaders: { Authorization: 'Bearer ' + auth.token() } }));
};

// error.interceptor.ts
export const errorInterceptor: HttpInterceptorFn = (req, next) =&gt; {
  const router = inject(Router);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) =&gt; {
      if (err.status === 401) router.navigate(['/login']);
      return throwError(() =&gt; err);               // keep the error flowing
    })
  );
};

// retry.interceptor.ts - only idempotent GETs, only for 5xx / network, exponential backoff
export const retryInterceptor: HttpInterceptorFn = (req, next) =&gt;
  req.method !== 'GET' ? next(req) : next(req).pipe(
    retry({
      count: 3,
      delay: (err: HttpErrorResponse, attempt) =&gt;
        err.status === 0 || err.status &gt;= 500 ? timer(2 ** attempt * 200) : throwError(() =&gt; err),
    })
  );</code></pre>
      <p><b>Refresh-token on 401</b> is the hard one: on 401, call refresh <i>once</i> (share the in-flight refresh with <code>shareReplay</code> or a <code>Subject</code>), then replay the original request with <code>switchMap</code>. Many apps keep this in one interceptor and mark the refresh call itself with a context token so it is not intercepted again.</p>
      <p>Old class-based interceptors (<code>implements HttpInterceptor</code>, <code>HTTP_INTERCEPTORS</code>) still run with <code>withInterceptorsFromDi()</code>. Prefer functions: they are tree-shakable, composable and can be tested as plain functions.</p>` },
    { h: 'Per-request settings with HttpContext', p: `
      <pre><code>export const SKIP_AUTH = new HttpContextToken&lt;boolean&gt;(() =&gt; false);   // default value
export const MAX_RETRIES = new HttpContextToken&lt;number&gt;(() =&gt; 3);

// caller
this.http.get('/public/config', { context: new HttpContext().set(SKIP_AUTH, true) });

// interceptor
if (req.context.get(SKIP_AUTH)) return next(req);</code></pre>
      <p>A context lives on the request and is <b>preserved by <code>clone()</code></b>. It is typed and invisible to the server, so it is better than custom headers (which leak) for internal switches such as "do not retry", "do not show a toast", "cache this".</p>` },
    { h: 'Errors, retries and cancellation', p: `
      <ul>
        <li><b>HttpErrorResponse</b>: <code>status</code> (0 = network/CORS/aborted, 4xx, 5xx), <code>statusText</code>, <code>error</code> (parsed body), <code>url</code>. A 404 or 500 <b>errors the Observable</b>; it does not emit a normal value.</li>
        <li><b>Where to handle</b>: cross-cutting (401 logout, toast for 5xx, logging) in an interceptor; screen-specific (form field errors from a 422) in the caller. Always rethrow with <code>throwError</code> after global handling so the caller can still show a local state.</li>
        <li><b>Retry safely</b>: only idempotent methods (GET, PUT, DELETE), not POST, only on 0/5xx, with <b>exponential backoff + jitter</b>, and a cap. Respect <code>Retry-After</code> on 429.</li>
        <li><b>Cancellation</b>: unsubscribing aborts the browser request. <code>switchMap</code> for search-as-you-type cancels the previous request; <code>takeUntilDestroyed()</code> cancels when a component dies; the async pipe and <code>toSignal</code> unsubscribe for you. <code>httpResource</code> cancels the old request when its inputs change.</li>
        <li><b>Timeouts</b>: RxJS <code>timeout(5000)</code> in the pipe, or the <code>timeout</code> request option in recent versions (check docs for your version).</li>
      </ul>` },
    { h: 'Progress, uploads and XSRF', p: `
      <pre><code>this.http.post('/api/upload', formData, { reportProgress: true, observe: 'events' })
  .subscribe(e =&gt; {
    if (e.type === HttpEventType.UploadProgress) this.pct.set(Math.round(100 * e.loaded / (e.total ?? 1)));
    else if (e.type === HttpEventType.Response) this.done.set(true);
  });</code></pre>
      <p><b>XSRF/CSRF</b>: if the server sets a cookie named <code>XSRF-TOKEN</code>, Angular copies it into the <code>X-XSRF-TOKEN</code> header on <b>mutating same-origin requests</b> (not GET/HEAD, and not to other origins). Rename with <code>withXsrfConfiguration({ cookieName, headerName })</code>; disable with <code>withNoXsrfProtection()</code> only if you use another protection (e.g. bearer tokens in headers, no cookies). Cross-origin cookie auth needs <code>withCredentials: true</code> and proper CORS on the server.</p>
      <p><b>JSONP</b> exists (<code>withJsonpSupport</code>) but is a legacy hack; use CORS.</p>` },
    { h: 'Testing without a network', p: `
      <pre><code>TestBed.configureTestingModule({
  providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
});
const api = TestBed.inject(ProductApi);
const backend = TestBed.inject(HttpTestingController);

api.get(7).subscribe(p =&gt; expect(p.name).toBe('Kettle'));
const req = backend.expectOne('/api/products/7');
expect(req.request.headers.get('Authorization')).toBe('Bearer t');
req.flush({ id: 7, name: 'Kettle' });         // or req.flush('x', { status: 500, statusText: 'Err' })
backend.verify();                              // fails if any request is unanswered</code></pre>
      <p>Put <code>provideHttpClientTesting()</code> <b>after</b> <code>provideHttpClient()</code>: it swaps the real backend for the testing one but keeps your interceptors, so you test the whole chain. Useful methods: <code>expectOne</code>, <code>match</code>, <code>expectNone</code>, <code>req.flush(body, opts)</code>, <code>req.error(new ProgressEvent('error'))</code> (network error), <code>req.event(...)</code> (progress), <code>req.cancelled</code>.</p>
      <p>The <b>Try it</b> tab uses this exact trick in the page: the "server" is the component answering its own requests.</p>
      <p class="note">Upload progress: with the fetch backend use <code>withXhr()</code> if you need <code>UploadProgress</code> events.</p>` },
  ],
  terms: [
    ['HttpClient', 'Angular\'s injectable service for HTTP calls. Methods return cold Observables.'],
    ['provideHttpClient', 'Function that registers HttpClient and its features (<code>withFetch</code>, <code>withInterceptors</code>, ...) in the DI tree.'],
    ['HttpInterceptorFn', 'Type of a functional interceptor: <code>(req, next) =&gt; Observable&lt;HttpEvent&gt;</code>.'],
    ['HttpHandlerFn (next)', 'The function that runs the rest of the interceptor chain and finally the backend.'],
    ['HttpRequest / HttpResponse', 'Immutable value objects for a call and its answer. Change with <code>clone()</code>.'],
    ['HttpEvent', 'One item in the stream of a request: Sent, UploadProgress, ResponseHeader, DownloadProgress, Response, User.'],
    ['HttpBackend', 'The last link of the chain that really sends the request: fetch, XHR, JSONP, or the testing backend.'],
    ['HttpContext / HttpContextToken', 'Typed key-value bag attached to a request for communication with interceptors; not sent on the wire.'],
    ['HttpParams / HttpHeaders', 'Immutable collections for query parameters and headers. Every <code>set</code>/<code>append</code> returns a new instance.'],
    ['HttpErrorResponse', 'The error object for failed requests; <code>status: 0</code> means no HTTP response was received.'],
    ['Cold Observable', 'Does nothing until subscribed; each subscription repeats the work (a new HTTP call).'],
    ['XSRF token', 'Cookie value echoed in the <code>X-XSRF-TOKEN</code> header so the server can reject forged cross-site writes.'],
    ['HttpTestingController', 'Testing service that records requests so you can inspect them and answer with <code>flush</code>.'],
    ['Exponential backoff', 'Waiting longer after each failed attempt (200 ms, 400 ms, 800 ms ...), usually with random jitter.'],
  ],
  links: [
    ['Angular: Making HTTP requests', 'https://angular.dev/guide/http'],
    ['Angular: Setting up HttpClient', 'https://angular.dev/guide/http/setup'],
    ['Angular: Intercepting requests and responses', 'https://angular.dev/guide/http/interceptors'],
    ['Angular: Testing HTTP requests', 'https://angular.dev/guide/http/testing'],
    ['Angular: httpResource', 'https://angular.dev/guide/http/http-resource'],
    ['Angular: Security (XSRF)', 'https://angular.dev/best-practices/security'],
  ],
  related: ['data-patterns', 'resource', 'rxjs', 'di'],

  arch: [
    {
      id: 'httpchain', title: 'Request through the interceptor chain', vb: [360, 580],
      desc: 'A click starts a request. It passes the <b>interceptor chain</b> (auth, retry, logging), the <b>fetch backend</b> and reaches the API. <b>Sync</b> links mean each stage waits for the answer, so a slow or dead API backs up everything above it. Pick a scenario and watch retries (amber) and errors (red).',
      normal: 'Normal day: every request is answered; no retries; the error handler stays empty.',
      labels: { sent: 'requests', done: 'answered', waiting: 'waiting', retry: 'retries', dlq: 'error UI', failed: 'dropped' },
      zones: [{ label: 'Browser (HttpClient)', x: 8, y: 80, w: 344, h: 340, tone: 'net' }, { label: 'Server', x: 8, y: 440, w: 344, h: 130, tone: 'ext' }],
      nodes: [
        { id: 'ui', label: 'User action', sub: 'click / route load', icon: '🖱️', x: 110, y: 40, kind: 'source', rate: 1,
          info: { what: 'Something in the UI needs data: a click, a route activation, an <code>httpResource</code> reading a signal.' } },
        { id: 'cmp', label: 'Component', sub: 'subscribe()', icon: '🧩', x: 110, y: 110, conc: 8, cap: 10,
          info: { what: 'Calls the service and subscribes (or uses <code>toSignal</code> / <code>httpResource</code>). Nothing is sent before subscribe.', breaks: ['Forgetting to subscribe = no request', 'Subscribing twice = two requests'] } },
        { id: 'http', label: 'HttpClient', sub: 'builds HttpRequest', icon: '📦', x: 110, y: 180, conc: 8, cap: 10,
          info: { what: 'Creates the immutable <code>HttpRequest</code> and hands it to the interceptor chain.', how: ['<code>of(req).pipe(concatMap(handle))</code>'] } },
        { id: 'auth', label: 'authInterceptor', sub: 'adds Bearer token', icon: '🔑', x: 110, y: 250, w: 116, conc: 8, cap: 10,
          info: { what: 'Clones the request with an <code>Authorization</code> header. Skips public URLs with a context token.', how: ['<code>req.clone({ setHeaders })</code>', '<code>inject(AuthService)</code> at the top of the function'], breaks: ['Token expired: API answers 401, no refresh logic'] } },
        { id: 'retry', label: 'retryInterceptor', sub: 'backoff on 5xx', icon: '🔁', x: 110, y: 320, w: 116, conc: 8, cap: 10, retries: 3, retryDelay: 1,
          info: { what: 'Re-subscribes to <code>next(req)</code> when the call fails with 0 or 5xx, waiting longer each time.', how: ['<code>retry({ count, delay })</code>'], breaks: ['Retrying POST can create duplicates', 'No cap = retry storm against a dying API'] } },
        { id: 'log', label: 'loggingInterceptor', sub: 'timing + errors', icon: '📝', x: 110, y: 390, w: 124, conc: 8, cap: 10,
          info: { what: 'Measures time and logs method/url/status. Sits closest to the backend so it logs every attempt.' } },
        { id: 'fetch', label: 'FetchBackend', sub: 'fetch()', icon: '📡', x: 110, y: 460, conc: 6, cap: 8,
          info: { what: 'Final link: calls the browser <code>fetch</code>, turns the Response into HttpEvents.', see: 'http-client' } },
        { id: 'api', label: 'API', sub: 'cap 1.5 / sec', icon: '🖥️', x: 110, y: 530, kind: 'ext', conc: 2, cap: 1.5, maxWait: 4,
          info: { what: 'Your backend. Rejects with 429/503 when overloaded (modelled by a short queue).', breaks: ['Every client retry adds load when it is already struggling'] } },
        { id: 'tok', label: 'Token store', sub: 'session / refresh', icon: '🗝️', x: 290, y: 250, kind: 'sec', conc: 4, cap: 6,
          info: { what: 'Where the auth interceptor reads (and refreshes) the token. If it cannot supply a valid token, the call fails before reaching the API.' } },
        { id: 'err', label: 'Error UI', sub: 'toast / retry button', icon: '🛑', x: 290, y: 320, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Where failures end after retries: a message with a Retry button. Without it the user stares at a spinner forever.' } },
      ],
      links: [
        { from: 'ui', to: 'cmp', label: 'event' },
        { from: 'cmp', to: 'http', sync: true },
        { from: 'http', to: 'auth', sync: true },
        { from: 'auth', to: 'retry', sync: true },
        { from: 'auth', to: 'tok', dash: true, label: 'token', at: 0.5 },
        { from: 'retry', to: 'log', sync: true },
        { from: 'log', to: 'fetch', sync: true },
        { from: 'fetch', to: 'api', sync: true, label: 'GET' },
        { from: 'retry', to: 'err', fail: true, label: 'gave up' },
      ],
      scenarios: [
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>The API is unreachable.</b> Each request fails at the API, comes back up the chain, and the <b>retry interceptor</b> tries again (amber) before giving up and sending the failure to the <b>Error UI</b> (red). In real life add a cap and jitter so thousands of clients do not retry in lockstep.' },
        { id: 'slow', label: 'Slow API', slow: { api: 0.25 }, desc: '<b>The API answers at a quarter speed.</b> Sync links keep every stage busy while it waits, so requests pile up in front of the slowest stage. This is where timeouts, cancellation (<code>switchMap</code>) and a spinner with a skeleton matter.' },
        { id: 'auth', label: '401 / no token', down: ['tok'], desc: '<b>The token store cannot give a valid token</b> (expired session, refresh failed). Requests fail in the auth interceptor and are dropped (red x) without ever reaching the API (compare its counter with Normal). The usual fix: one shared refresh, then replay; or redirect to login.' },
        { id: 'crowd', label: '6× users', load: 6, desc: '<b>Traffic jumps six times.</b> Look at how many requests are still waiting or rejected at the narrow API. In real life your retry interceptor then <b>adds</b> traffic: a retry storm. Prefer backoff with jitter, a retry budget, and caching so fewer calls are needed.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One GET, from click to Response', diagram: 'httpchain',
      desc: 'Follow a single request down the chain and back.',
      steps: [
        { t: 'The component subscribes', links: ['ui>cmp'], nodes: ['cmp'], d: '<p><code>this.api.list().subscribe(...)</code> (or <code>toSignal</code>, async pipe, <code>httpResource</code>). HttpClient returns a <b>cold</b> Observable, so the work starts only now.</p>' },
        { t: 'HttpClient builds an HttpRequest', links: ['cmp>http'], d: '<p>Method, URL, <code>HttpParams</code>, headers, <code>HttpContext</code>, <code>responseType</code> go into one immutable <code>HttpRequest</code>. It enters the interceptor chain.</p>' },
        { t: 'Auth interceptor clones the request', links: ['http>auth', 'auth>tok'], d: '<p>It reads the token (<code>inject(AuthService)</code>) and passes <code>next(req.clone({ setHeaders }))</code>. The original request is untouched.</p>', tip: 'Only attach the token to your own API origin, never to third-party URLs.' },
        { t: 'Retry wraps the rest of the chain', links: ['auth>retry'], d: '<p>It calls <code>next(req).pipe(retry(...))</code>. If the inner chain errors with 0 or 5xx, <code>retry</code> <b>re-subscribes</b>: the inner interceptors and the backend run again (with the auth header recomputed).</p>' },
        { t: 'Logging measures and passes on', links: ['retry>log', 'log>fetch'], d: '<p>It notes the start time and taps the event stream; on the <code>Response</code> event it logs status and duration. Because it is inside retry, it logs every attempt.</p>' },
        { t: 'The backend calls fetch()', links: ['fetch>api'], d: '<p><code>FetchBackend</code> turns the request into a <code>fetch()</code> call, emits <code>Sent</code>, then reads headers, body (with progress when asked) and emits <code>HttpResponse</code>.</p>' },
        { t: 'The response travels back up', links: ['api>fetch', 'fetch>log', 'log>retry', 'retry>auth', 'auth>http'], d: '<p>Every interceptor sees the events again (RxJS <code>map</code>, <code>tap</code>, <code>catchError</code>). The caller gets the body (or the full event stream if you used <code>observe</code>).</p>' },
        { t: 'Failure path: give up and show it', links: ['retry>err'], d: '<p>After the last retry the error reaches your <code>error</code> callback or an outer <code>catchError</code>. Show a message and a Retry button; do not leave a spinner running.</p>', warn: 'Always handle the error branch. An unhandled Observable error in a component is silently logged and the UI stays stuck.' },
      ],
    },
  ],

  options: {
    intro: 'Ways to talk to HTTP APIs from Angular, and the default for new code.',
    cols: ['', 'HttpClient + RxJS', 'HttpClient + toSignal', 'httpResource', 'fetch() directly', 'TanStack Query', 'Generated client (OpenAPI)'],
    rows: [
      ['Interceptors / DI', 'Yes', 'Yes', 'Yes (uses HttpClient)', 'No, you write wrappers', 'Via HttpClient as fetcher', 'Usually yes (HttpClient inside)'],
      ['Loading / error state', 'Manual', 'Manual', 'Built in signals', 'Manual', 'Built in', 'Depends on how you call it'],
      ['Cancellation', 'Unsubscribe / switchMap', 'Auto on destroy', 'Auto on input change', 'AbortController', 'Auto', 'Same as underlying'],
      ['Caching', 'DIY (shareReplay)', 'DIY', 'No built-in cache (SSR transfer cache only)', 'DIY', 'Yes, rich', 'No'],
      ['Mutations (POST/PUT)', 'Best fit', 'Best fit', 'Not meant for writes', 'Fine', 'useMutation', 'Typed methods'],
      ['Testing', 'HttpTestingController', 'HttpTestingController', 'HttpTestingController', 'Mock fetch', 'Mock/testing controller', 'Mock the service'],
      ['Status', 'Stable, the baseline', 'Stable', 'Check the docs for its current status (it began as experimental)', 'Stable', 'Community, stable', 'Community tooling'],
    ],
    best: [
      { name: 'HttpClient + functional interceptors (default)', when: 'Every app. It is the one place for auth, errors, logging, base URL and testing.' },
      { name: 'httpResource for reads in components', when: 'A GET that depends on signals (id, page, filter) and you want value/isLoading/error as signals.' },
      { name: 'HttpClient + RxJS for writes and streams', when: 'POST/PUT/DELETE, uploads with progress, polling, or combining several calls with <code>forkJoin</code>/<code>switchMap</code>.' },
      { name: 'TanStack Query', when: 'Many screens share server data and you need caching, invalidation, retries and devtools out of the box.' },
      { name: 'Generated OpenAPI client', when: 'A large, stable API: you want types for every route and no hand-written URLs.' },
      { name: 'Raw fetch', when: 'Almost never inside Angular: you lose interceptors, testing tools and XSRF handling.' },
    ],
  },
  decide: {
    title: 'How should this call be made?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a read (GET) driven by signals or route params, shown in a component?', a: [['Yes', 'q2'], ['No, a write / stream / upload', 'rClient']] },
      q2: { q: 'Do several screens share this data and need caching, invalidation or optimistic updates?', a: [['Yes, a lot of shared server state', 'rQuery'], ['No, mostly one screen', 'rRes']] },
      rClient: { r: 'HttpClient (+ RxJS where useful)', why: 'Mutations, progress events, polling and chaining are what Observables are good at. Handle errors in an interceptor plus locally.' },
      rQuery: { r: 'TanStack Query (or a signal cache service) on top of HttpClient', why: 'It gives staleTime, dedupe, invalidation and devtools. See the data patterns chapter.' },
      rRes: { r: 'httpResource', why: 'One declaration gives request, cancellation on change and loading/error signals.' },
    },
  },

  cost: {
    intro: 'A <b>latency budget</b> for loading one screen. HTTP round trips dominate on mobile, so the way you issue requests matters more than the interceptor code. Edit the numbers.',
    measure: { suffix: ' ms', per: ' until all data arrived', unit: 'ms' },
    inputs: [
      { id: 'calls', label: 'API calls needed for the screen', min: 1, max: 20, val: 5, unit: '' },
      { id: 'rtt', label: 'Round trip per request (4G ~ 150-400)', min: 20, max: 1500, val: 250, log: true, unit: 'ms' },
      { id: 'retry', label: 'Share of calls that need one retry', min: 0, max: 50, val: 5, unit: '%' },
    ],
    plans: [
      { name: 'Chained (one after another)', note: 'each call starts in the previous subscribe callback', items: [
        { label: 'Sequential round trips', unit: 'ms', price: 1, qty: v => v.calls * v.rtt },
        { label: 'Retries (expected)', unit: 'ms', price: 1, qty: v => v.calls * v.rtt * v.retry / 100 * 2 },
      ] },
      { name: 'Parallel (forkJoin / separate resources)', note: 'independent calls start together', items: [
        { label: 'One round trip', unit: 'ms', price: 1, qty: v => v.rtt },
        { label: 'Slowest call retried (expected)', unit: 'ms', price: 1, qty: v => v.rtt * Math.min(1, v.calls * v.retry / 100) * 2 },
      ] },
      { name: 'Parallel + one aggregate endpoint', note: 'a BFF merges the calls on the server', items: [
        { label: 'One round trip', unit: 'ms', price: 1, qty: v => v.rtt + 30 },
        { label: 'Retry (expected)', unit: 'ms', price: 1, qty: v => v.rtt * v.retry / 100 * 2 },
      ] },
    ],
    tips: [
      'Independent requests must start together; nested subscribes create waterfalls.',
      'Use <code>forkJoin</code> or several <code>httpResource</code> declarations for parallel loads. Use <code>switchMap</code> only when the second call needs the first result.',
      'A BFF / aggregate endpoint turns N mobile round trips into one server-side fan-out.',
      'Retries multiply when many calls fail together; cap them.',
    ],
  },

  playground: [
    {
      title: 'Interceptor chain + typed request (fake server)',
      desc: 'Two functional interceptors (auth, logging) wrap the client. The component acts as the server with <code>HttpTestingController</code>. Open the Console to see the order of the chain.',
      try: ['Swap the order of the two interceptors in <code>withInterceptors</code>: the logging line no longer shows the Authorization header.', 'Click "broken" to see a 500 become an <code>HttpErrorResponse</code>.', 'Add a third param with <code>params.set(\'page\', 2)</code> and read <code>urlWithParams</code>.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpParams, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { tap } from 'rxjs';

type Product = { id: number; name: string; price: number };

const authInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { Authorization: 'Bearer demo-token' } }));

const loggingInterceptor: HttpInterceptorFn = (req, next) => {
  console.log('-> ' + req.method + ' ' + req.urlWithParams + ' | auth=' + req.headers.get('Authorization'));
  return next(req).pipe(tap(e => { if (e instanceof HttpResponse) console.log('<- ' + e.status); }));
};

const appProviders = [
  provideHttpClient(withInterceptors([authInterceptor, loggingInterceptor])),
  provideHttpClientTesting(),
];

@Component({
  selector: 'app-root',
  template: \`
    <h3>Shop</h3>
    <button (click)="load('kitchen')">Load kitchen</button>
    <button (click)="load('broken')">Load broken</button>
    @if (error()) { <p style="color:#c00">Error: {{ error() }}</p> }
    <ul>@for (p of products(); track p.id) { <li>{{ p.name }} - {{ p.price }}</li> }</ul>
    <small>{{ products().length }} products</small>
  \`,
})
export class App {
  private http = inject(HttpClient);
  private backend = inject(HttpTestingController);
  products = signal<Product[]>([]);
  error = signal('');

  constructor() { this.load('kitchen'); }

  load(category: string) {
    this.error.set('');
    const params = new HttpParams().set('category', category);
    this.http.get<Product[]>('/api/products', { params }).subscribe({
      next: list => this.products.set(list),
      error: (e: HttpErrorResponse) => this.error.set(e.status + ' ' + e.statusText),
    });
    // the "server": answer the request that was just made
    const req = this.backend.expectOne(r => r.url === '/api/products');
    if (category === 'broken') req.flush('boom', { status: 500, statusText: 'Server Error' });
    else req.flush([{ id: 1, name: 'Kettle', price: 29 }, { id: 2, name: 'Toaster', price: 35 }]);
  }
}` },
    {
      title: 'Retry with exponential backoff',
      desc: 'A retry interceptor re-subscribes after 503 errors with growing delays. The fake server fails the first two attempts and answers the third.',
      try: ['Change <code>count: 2</code> to <code>1</code>: the request now fails for good.', 'Change the server rule to fail 5 times and watch the error state.', 'Return <code>throwError</code> for 4xx so they are never retried (already done for status below 500).'],
      code: `import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { retry, throwError, timer } from 'rxjs';

const retryInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(retry({
    count: 2,
    delay: (err: HttpErrorResponse, attempt) => {
      if (req.method !== 'GET' || (err.status !== 0 && err.status < 500)) return throwError(() => err);
      console.log('attempt ' + attempt + ' failed with ' + err.status + ', waiting ' + 100 * 2 ** attempt + ' ms');
      return timer(100 * 2 ** attempt);
    },
  }));

const appProviders = [provideHttpClient(withInterceptors([retryInterceptor])), provideHttpClientTesting()];

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="load()">Check health</button>
    <p>Status: <b>{{ status() }}</b></p>
    <p>Attempts seen by server: {{ attempts() }}</p>
  \`,
})
export class App {
  private http = inject(HttpClient);
  private backend = inject(HttpTestingController);
  status = signal('idle');
  attempts = signal(0);

  constructor() { this.load(); }

  load() {
    this.status.set('loading');
    this.attempts.set(0);
    this.http.get<{ ok: boolean }>('/api/health').subscribe({
      next: () => this.status.set('ok'),
      error: (e: HttpErrorResponse) => this.status.set('failed (' + e.status + ')'),
    });
    const timerId = setInterval(() => {
      for (const r of this.backend.match('/api/health')) {
        if (r.cancelled) continue;
        this.attempts.update(n => n + 1);
        if (this.attempts() < 3) r.flush('down', { status: 503, statusText: 'Unavailable' });
        else { r.flush({ ok: true }); clearInterval(timerId); }
      }
    }, 50);
  }
}` },
    {
      title: 'HttpContext, progress events and cancellation',
      desc: 'A context token turns the auth header off for one call, a download reports progress, and unsubscribing cancels a request (the testing controller shows <code>cancelled</code>).',
      try: ['Remove the context from the public call and see the Authorization header appear.', 'Add a second <code>req.event(...)</code> with loaded: 80.', 'Subscribe to the slow request with <code>.pipe(take(1))</code> instead of unsubscribing.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpContext, HttpContextToken, HttpEventType, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

const authInterceptor: HttpInterceptorFn = (req, next) =>
  req.context.get(SKIP_AUTH) ? next(req) : next(req.clone({ setHeaders: { Authorization: 'Bearer t' } }));

const appProviders = [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()];

@Component({
  selector: 'app-root',
  template: \`
    <p>Private header: {{ privateAuth() }}</p>
    <p>Public header: {{ publicAuth() }}</p>
    <p>Download: {{ pct() }}%</p>
    <p>Slow request cancelled by unsubscribe: {{ cancelled() }}</p>
  \`,
})
export class App {
  private http = inject(HttpClient);
  private backend = inject(HttpTestingController);
  privateAuth = signal('?');
  publicAuth = signal('?');
  pct = signal(0);
  cancelled = signal('?');

  constructor() {
    this.http.get('/api/me').subscribe();
    const a = this.backend.expectOne('/api/me');
    this.privateAuth.set(String(a.request.headers.get('Authorization')));
    a.flush({});

    this.http.get('/public/config', { context: new HttpContext().set(SKIP_AUTH, true) }).subscribe();
    const b = this.backend.expectOne('/public/config');
    this.publicAuth.set(String(b.request.headers.get('Authorization')));
    b.flush({});

    this.http.get('/api/report', { reportProgress: true, observe: 'events', responseType: 'text' }).subscribe(e => {
      if (e.type === HttpEventType.DownloadProgress) this.pct.set(Math.round(100 * e.loaded / (e.total ?? 1)));
      if (e.type === HttpEventType.Response) this.pct.set(100);
    });
    const c = this.backend.expectOne('/api/report');
    c.event({ type: HttpEventType.DownloadProgress, loaded: 40, total: 100 });
    c.flush('report-body');

    const sub = this.http.get('/api/slow').subscribe();
    sub.unsubscribe();
    this.cancelled.set(String(this.backend.expectOne('/api/slow').cancelled));
  }
}` },
  ],

  build: {
    intro: 'Add a production-style HTTP layer to a small shop app: one provider setup, an auth interceptor, a global error interceptor, a retry interceptor for GETs, a typed API service and tests.',
    arch: 'Angular CLI app. <code>app.config.ts</code> registers <code>provideHttpClient(withFetch(), withInterceptors([...]))</code>. <code>ProductApi</code> wraps the endpoints. Tests use <code>provideHttpClientTesting()</code>.',
    verify: ['Network tab shows <code>Authorization</code> on <code>/api/*</code> calls and none on public URLs.', 'Throttle the network, stop the API: GETs retry with growing gaps, then the Error UI shows.', 'A unit test answers a request with 500 and asserts the error branch.'],
    steps: [
      { t: 'Create the app', d: 'Standalone app with routing.', shell: 'ng new shop --routing --style=css\ncd shop\nng generate service product-api\nng generate interceptor auth' },
      { t: 'Register HttpClient', d: 'One place, ordered chain.', code: '// src/app/app.config.ts\nimport { ApplicationConfig } from \'@angular/core\';\nimport { provideRouter } from \'@angular/router\';\nimport { provideHttpClient, withFetch, withInterceptors } from \'@angular/common/http\';\nimport { routes } from \'./app.routes\';\nimport { authInterceptor } from \'./auth.interceptor\';\nimport { retryInterceptor } from \'./retry.interceptor\';\nimport { errorInterceptor } from \'./error.interceptor\';\n\nexport const appConfig: ApplicationConfig = {\n  providers: [\n    provideRouter(routes),\n    provideHttpClient(withFetch(), withInterceptors([errorInterceptor, retryInterceptor, authInterceptor])),\n  ],\n};' },
      { t: 'Auth and error interceptors', d: 'Add the header; map 401 to a redirect and rethrow.', code: '// src/app/auth.interceptor.ts\nimport { HttpInterceptorFn } from \'@angular/common/http\';\nimport { inject } from \'@angular/core\';\nimport { AuthService } from \'./auth.service\';\n\nexport const authInterceptor: HttpInterceptorFn = (req, next) => {\n  const token = inject(AuthService).token();\n  return token && req.url.startsWith(\'/api/\')\n    ? next(req.clone({ setHeaders: { Authorization: \'Bearer \' + token } }))\n    : next(req);\n};\n\n// src/app/error.interceptor.ts\nimport { HttpErrorResponse, HttpInterceptorFn } from \'@angular/common/http\';\nimport { inject } from \'@angular/core\';\nimport { Router } from \'@angular/router\';\nimport { catchError, throwError } from \'rxjs\';\n\nexport const errorInterceptor: HttpInterceptorFn = (req, next) => {\n  const router = inject(Router);\n  return next(req).pipe(catchError((e: HttpErrorResponse) => {\n    if (e.status === 401) router.navigate([\'/login\']);\n    return throwError(() => e);\n  }));\n};' },
      { t: 'Typed API service', d: 'Return Observables, keep URLs in one place.', code: '// src/app/product-api.service.ts\nimport { Injectable, inject } from \'@angular/core\';\nimport { HttpClient } from \'@angular/common/http\';\n\nexport interface Product { id: number; name: string; price: number }\n\n@Injectable({ providedIn: \'root\' })\nexport class ProductApi {\n  private http = inject(HttpClient);\n  list(category: string) { return this.http.get<Product[]>(\'/api/products\', { params: { category } }); }\n  get(id: number) { return this.http.get<Product>(\'/api/products/\' + id); }\n  create(p: Omit<Product, \'id\'>) { return this.http.post<Product>(\'/api/products\', p); }\n}' },
      { t: 'Dev proxy so /api reaches your backend', d: 'No CORS in development.', config: '// proxy.conf.json\n{ "/api": { "target": "http://localhost:3000", "secure": false } }\n\n// angular.json -> projects.shop.architect.serve.options\n"proxyConfig": "proxy.conf.json"' },
      { t: 'Test the service', d: 'Answer requests by hand and verify none are left over.', test: 'import { TestBed } from \'@angular/core/testing\';\nimport { provideHttpClient } from \'@angular/common/http\';\nimport { HttpTestingController, provideHttpClientTesting } from \'@angular/common/http/testing\';\nimport { ProductApi } from \'./product-api.service\';\n\ndescribe(\'ProductApi\', () => {\n  it(\'loads products\', () => {\n    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });\n    const api = TestBed.inject(ProductApi);\n    const backend = TestBed.inject(HttpTestingController);\n    let got: unknown;\n    api.list(\'kitchen\').subscribe(r => (got = r));\n    backend.expectOne(r => r.url === \'/api/products\').flush([{ id: 1, name: \'Kettle\', price: 29 }]);\n    expect(got).toEqual([{ id: 1, name: \'Kettle\', price: 29 }]);\n    backend.verify();\n  });\n});' },
    ],
  },

  pitfalls: [
    { t: 'Nothing happens on the network', symptom: 'You call <code>api.list()</code> and no request appears.', cause: 'The Observable is cold and nobody subscribed.', fix: 'Subscribe, use the <code>async</code> pipe / <code>toSignal</code> / <code>httpResource</code>, or return it to a caller that does.' },
    { t: 'Two subscribers, two requests', symptom: 'The same endpoint is called twice on page load.', cause: 'Two <code>async</code> pipes or two subscribes on the same cold Observable.', fix: 'Subscribe once and share: <code>shareReplay({ bufferSize: 1, refCount: true })</code>, or store the result in a signal.' },
    { t: 'Immutable params / headers', symptom: 'Query parameters are missing.', cause: '<code>params.set(\'a\', 1)</code> was called without using its return value.', fix: 'Reassign, chain, or pass a plain object <code>{ params: { a: 1 } }</code>.' },
    { t: 'Retrying a POST', symptom: 'An order is created twice after a flaky network.', cause: 'The retry interceptor retries non-idempotent requests.', fix: 'Retry only GET (or idempotent calls with an idempotency key). Use a context token to opt out.' },
    { t: 'Retry storm', symptom: 'A small outage becomes a big one; the API never recovers.', cause: 'Every client retries immediately and many times.', fix: 'Exponential backoff with jitter, low cap, honour <code>Retry-After</code>, circuit-breaker on the server side.' },
    { t: 'Interceptor order surprises', symptom: 'The retry sends an expired token / logs show no auth header.', cause: 'The array order puts interceptors in the wrong sequence relative to retry.', fix: 'Draw the chain: what must re-run on each attempt belongs <b>inside</b> retry. Add a test that asserts the final request headers.' },
    { t: 'Status 0 errors', symptom: '<code>HttpErrorResponse</code> with status 0 and no body.', cause: 'No HTTP response: CORS rejection, offline, DNS, blocked by a browser extension, aborted.', fix: 'Check the browser console for CORS; configure the server; distinguish 0 from 5xx in your UI and retry rules.' },
    { t: 'Token sent to the wrong origin', symptom: 'A third-party service receives your bearer token.', cause: 'The auth interceptor adds the header to every request.', fix: 'Match your API base URL only (prefix or origin check) and use <code>SKIP_AUTH</code> for the rest.' },
    { t: 'Typed generic trusted blindly', symptom: 'Runtime error "undefined is not a function" on a field the type says exists.', cause: '<code>get&lt;Product&gt;</code> does not validate JSON.', fix: 'Validate at the boundary (Zod/Valibot) or generate clients from a contract; add contract tests.' },
  ],

  checklist: [
    '<code>provideHttpClient(withFetch(), withInterceptors([...]))</code> in one place; no <code>HttpClientModule</code> in new code.',
    'Interceptor order drawn and tested (auth inside retry, error handler outermost).',
    'Auth header only for your API origin; secrets never in the bundle.',
    'GET-only retries with backoff + jitter + cap; POSTs never retried blindly.',
    'Every request has a loading, error and empty state in the UI.',
    'Searches and route-driven loads cancel stale requests (<code>switchMap</code>, <code>httpResource</code>, <code>takeUntilDestroyed</code>).',
    'Responses at trust boundaries are validated or generated from a contract.',
    'XSRF configured to match the backend (cookie/header names) or consciously disabled.',
    'Tests use <code>provideHttpClientTesting()</code> and call <code>backend.verify()</code>.',
  ],

  quiz: [
    { q: 'You call <code>http.get(\'/api/x\')</code> and never subscribe. What happens?', a: ['The request is sent once, lazily', 'No request is sent', 'The request is sent when the component is destroyed', 'It is sent as soon as the service is created'], c: 1, why: 'HttpClient returns a cold Observable. The request starts on subscribe, and every subscribe starts a new one.' },
    { q: 'What is the right way to add a header inside an interceptor?', a: ['<code>req.headers.set(...)</code> and pass req on', '<code>next(req.clone({ setHeaders: {...} }))</code>', 'Mutate <code>req.url</code>', 'Add it in the component'], c: 1, why: 'Requests are immutable. <code>clone</code> returns a modified copy.' },
    { q: 'With <code>withInterceptors([a, b, c])</code> in which order do request objects reach the backend?', a: ['c, b, a', 'a, b, c', 'Random', 'All in parallel'], c: 1, why: 'The first interceptor wraps the others. Responses travel back in reverse: c, b, a.' },
    { q: 'Which requests are safe to retry automatically?', a: ['Any request', 'Idempotent ones such as GET, on 0/5xx errors, with backoff', 'Only POST', 'Only 4xx errors'], c: 1, why: 'Retrying POST may duplicate effects; 4xx errors mean the request itself is wrong.' },
    { q: '<code>HttpErrorResponse.status === 0</code> usually means:', a: ['Success', 'Server returned 500', 'No HTTP response was received (network, CORS, abort)', 'The JSON was invalid'], c: 2, why: 'The browser never produced an HTTP status. Look at CORS and connectivity.' },
    { q: 'How do you cancel an in-flight request?', a: ['Call <code>http.cancel()</code>', 'Unsubscribe from the Observable', 'Set a header', 'It cannot be cancelled'], c: 1, why: 'Unsubscribing aborts the underlying fetch/XHR. <code>switchMap</code> does it for you when a new value arrives.' },
    { q: 'What is <code>HttpContext</code> for?', a: ['Sending data to the server in headers', 'Passing typed per-request flags to interceptors', 'Storing cookies', 'Choosing GET or POST'], c: 1, why: 'It carries internal switches such as SKIP_AUTH that never go on the wire.' },
    { q: 'Where do you put <code>provideHttpClientTesting()</code> relative to <code>provideHttpClient()</code>?', a: ['Before', 'After, so it replaces the backend and keeps the interceptors', 'Instead of it, never both', 'It does not matter'], c: 1, why: 'Later providers win. Testing replaces only the backend, so the whole chain is exercised.' },
  ],
});

BOOK.add({
  id: 'data-patterns', part: 9, order: 2, icon: '🗃️', minutes: 50,
  title: 'Data patterns: caching, pagination, real-time',
  tagline: 'shareReplay, signal caches, httpResource, TanStack Query, SSR transfer cache, optimistic updates, paging, SSE/WebSockets, BFF and offline.',
  summary: 'Most screens show <b>server state</b>: data you do not own, that can change at any time. Good apps <b>cache it</b> so navigation is instant, <b>update it optimistically</b> so clicks feel instant, <b>page it</b> so big lists stay small, and <b>stream it</b> when it must be live. Angular gives you the primitives (<code>HttpClient</code>, RxJS, signals, <code>httpResource</code>, the SSR transfer cache, the service worker); libraries such as TanStack Query add policy on top.',
  analogy: 'Think of a <b>newsstand</b>. The cache is yesterday\'s paper on the shelf: instant, maybe out of date. <i>Stale-while-revalidate</i> means you hand over the old paper and ask the printer for a new one in the background. An <i>optimistic update</i> is writing "paid" on the till before the card machine answers (and crossing it out if it declines). <i>Polling</i> is walking to the newsstand every five minutes; <i>SSE/WebSocket</i> is the vendor calling you when something happens.',
  points: [
    '<b>Cache by identity</b>: URL + params (or a key). Decide <b>freshness</b> (how long it is trusted), <b>sharing</b> (one request for many readers) and <b>invalidation</b> (when it is thrown away).',
    '<code>shareReplay</code> in a service is the minimum cache; a <b>signal cache</b> or <code>httpResource</code> is the modern, template-friendly form; <b>TanStack Query</b> is the full toolkit.',
    'With SSR, the <b>HTTP transfer cache</b> reuses responses fetched on the server in the browser so the first view does not request them twice.',
    '<b>Optimistic update</b> = change local state first, send the request, <b>roll back</b> on failure (revert only the touched item, not the whole list).',
    'Pagination: <b>offset/page</b> (simple, jumpable), <b>cursor/keyset</b> (stable under inserts, best for feeds), infinite scroll = cursor pages appended.',
    'Real-time ladder: <b>polling</b> (simplest) &lt; <b>SSE</b> (one-way, auto-reconnect) &lt; <b>WebSocket</b> (two-way). Fall back to polling when the socket is down.',
    'A <b>BFF</b> (backend for frontend) or API gateway shapes data for the UI: fewer round trips, secrets off the client, one place for caching and auth.',
    'Offline/PWA with <code>@angular/service-worker</code>: cache the app shell and (selected) API responses with <code>ngsw-config.json</code>.',
  ],
  read: [
    { h: 'The caching approaches at a glance', p: `
      <table><tr><th>Approach</th><th>Where the cache lives</th><th>Strength</th><th>Weakness</th></tr>
      <tr><td><b>HTTP cache headers</b> (<code>Cache-Control</code>, ETag)</td><td>Browser / CDN</td><td>Free, works for everything, no code</td><td>You do not control invalidation from the app</td></tr>
      <tr><td><b>shareReplay in a service</b></td><td>A <code>Map</code> of Observables in a service</td><td>Tiny, dedupes in-flight calls</td><td>Never expires unless you code it; error caching pitfalls</td></tr>
      <tr><td><b>Signal cache service</b></td><td>A <code>signal(Map)</code> or per-key signals</td><td>Simple template use, explicit invalidation</td><td>You write the staleness and refetch rules</td></tr>
      <tr><td><b>httpResource / resource</b></td><td>Per resource instance</td><td>Loading/error as signals, cancels on param change</td><td>No shared cache between instances; put it in a service to share</td></tr>
      <tr><td><b>TanStack Query</b> (<code>@tanstack/angular-query-experimental</code>)</td><td>QueryClient (global)</td><td>staleTime, gcTime, dedupe, invalidation, retries, devtools</td><td>Extra dependency; the package name says "experimental" (check its status)</td></tr>
      <tr><td><b>NgRx SignalStore / state lib</b></td><td>A store</td><td>One place for domain state + loading flags</td><td>More boilerplate; you still write the policy</td></tr>
      <tr><td><b>SSR transfer cache</b></td><td>HTML payload (<code>TransferState</code>)</td><td>Server fetch is reused on the client</td><td>Only for the first render; not a runtime cache</td></tr></table>
      <p>These stack: CDN headers for static-ish GETs, a Query/signal cache for the session, transfer cache for the first paint.</p>` },
    { h: 'How it works inside: shareReplay and signal caches', p: `
      <p><code>HttpClient</code> returns a <b>cold</b> Observable, so every subscriber sends a request. <code>shareReplay</code> puts a <code>ReplaySubject</code> between subscribers and one upstream subscription: the first subscriber triggers the call, the others join it, late subscribers get the replayed value. The cache is the <b>Observable itself</b>:</p>
      <pre><code>@Injectable({ providedIn: 'root' })
export class ProductCache {
  private http = inject(HttpClient);
  private entries = new Map&lt;number, Observable&lt;Product&gt;&gt;();

  get(id: number): Observable&lt;Product&gt; {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = this.http.get&lt;Product&gt;('/api/products/' + id).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError(err =&gt; { this.entries.delete(id); return throwError(() =&gt; err); }) // never cache failures
      );
      this.entries.set(id, entry);
    }
    return entry;
  }
  invalidate(id: number) { this.entries.delete(id); }
}</code></pre>
      <p><b>Staleness</b>: store a timestamp next to the entry and drop it when older than your <code>staleTime</code>. <b>Signal variant</b>: keep <code>items = signal&lt;Record&lt;number, Product&gt;&gt;({})</code> plus an <code>inFlight</code> map; <code>get(id)</code> returns <code>computed(() =&gt; items()[id])</code> and starts a fetch when missing. Signals make the template read-only and glitch-free; RxJS makes in-flight sharing easy. Many teams use <b>both</b>: Observable for the request, signal for the result.</p>
      <p><code>refCount: false</code> keeps the cached value after all subscribers leave (what a cache wants); <code>refCount: true</code> unsubscribes upstream (and cancels the request) when nobody listens.</p>` },
    { h: 'httpResource, TanStack Query and the SSR transfer cache', p: `
      <pre><code>// signal-driven read (resource family)
orderId = input.required&lt;string&gt;();
order = httpResource&lt;Order&gt;(() =&gt; '/api/orders/' + this.orderId());
// template: order.value(), order.isLoading(), order.error(), order.reload()</code></pre>
      <p><code>httpResource</code> wraps <code>HttpClient</code> (interceptors and the testing controller still apply). The request function runs in a reactive context: when the signals it reads change, the resource <b>cancels the old request and starts a new one</b>. It also exposes <code>headers()</code>, <code>statusCode()</code> and <code>progress()</code>, and has <code>.text</code>, <code>.blob</code>, <code>.arrayBuffer</code> variants. It is a <b>read tool</b>: do mutations with <code>HttpClient</code>. It has no cross-component cache by itself; put it in a root service to share it. See <a href="#/c/resource">Resources</a>. Check angular.dev for its current stability label.</p>
      <pre><code>// TanStack Query for Angular
provideTanStackQuery(new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }))

todos = injectQuery(() =&gt; ({
  queryKey: ['todos', this.filter()],
  queryFn: () =&gt; lastValueFrom(this.http.get&lt;Todo[]&gt;('/api/todos', { params: { f: this.filter() } })),
}));
toggle = injectMutation(() =&gt; ({ mutationFn: (t: Todo) =&gt; lastValueFrom(this.http.patch('/api/todos/' + t.id, t)),
  onSuccess: () =&gt; this.queryClient.invalidateQueries({ queryKey: ['todos'] }) }));</code></pre>
      <p>Signals in, signals out (<code>todos.data()</code>, <code>todos.isPending()</code>). You get cache keys, <code>staleTime</code>/<code>gcTime</code>, retries, window-focus refetch, <code>keepPreviousData</code> and devtools. Function and package names have changed between releases; follow the docs for your version.</p>
      <p><b>SSR transfer cache</b>: with <code>provideClientHydration()</code> the server stores GET/HEAD responses made during rendering in the page (<code>TransferState</code>) and the browser <code>HttpClient</code> answers the same requests from it instead of hitting the network again. Requests with <code>Authorization</code>-type headers are skipped by default; configure with <code>withHttpTransferCacheOptions({ includePostRequests, filter, includeHeaders })</code> or per request <code>transferCache: false</code>. After hydration the cache is dropped, so use it for the first paint only. See <a href="#/c/hydration">Hydration</a>.</p>` },
    { h: 'Optimistic updates and rollback', p: `
      <pre><code>toggle(todo: Todo) {
  const before = todo.done;
  this.todos.update(list =&gt; list.map(t =&gt; t.id === todo.id ? { ...t, done: !before } : t));   // 1. instant UI
  this.http.patch('/api/todos/' + todo.id, { done: !before }).subscribe({                          // 2. real request
    error: () =&gt; {
      this.todos.update(list =&gt; list.map(t =&gt; t.id === todo.id ? { ...t, done: before } : t));   // 3. revert this item only
      this.toast.show('Could not save. Change undone.');
    },
  });
}</code></pre>
      <ul>
        <li><b>Revert only what you changed.</b> Restoring a whole saved snapshot overwrites edits made meanwhile.</li>
        <li><b>Order and races</b>: two quick toggles = two requests. Use <code>concatMap</code> per item (keep order) or <code>switchMap</code> when only the last value matters.</li>
        <li><b>Server wins</b>: after success you may reconcile with the response (ids, timestamps) or refetch.</li>
        <li><b>When not to</b>: payments, irreversible actions, validation the server must do first. Show a pending state instead.</li>
        <li>With TanStack Query the same flow is <code>onMutate</code> (snapshot + <code>setQueryData</code>), <code>onError</code> (restore), <code>onSettled</code> (invalidate).</li>
      </ul>` },
    { h: 'Pagination and infinite scroll', p: `
      <table><tr><th>Style</th><th>Request</th><th>Good for</th><th>Watch out</th></tr>
      <tr><td>Offset / page</td><td><code>?page=3&amp;size=20</code></td><td>Tables with page numbers, jump to page 50</td><td>Slow on huge offsets; rows shift when data is inserted</td></tr>
      <tr><td>Cursor / keyset</td><td><code>?after=ord_981&amp;limit=20</code></td><td>Feeds, infinite scroll, large data</td><td>No random page jump; opaque cursors</td></tr>
      <tr><td>Load more button</td><td>cursor, appended</td><td>Accessible, simple</td><td>Keep focus and scroll position sensible</td></tr></table>
      <pre><code>// infinite scroll with a signal list and cursor
items = signal&lt;Order[]&gt;([]);
cursor: string | null = null;
loading = signal(false);

loadMore() {
  if (this.loading() || this.done) return;
  this.loading.set(true);
  this.http.get&lt;{ items: Order[]; next: string | null }&gt;('/api/orders', { params: this.cursor ? { after: this.cursor } : {} })
    .subscribe(r =&gt; { this.items.update(l =&gt; [...l, ...r.items]); this.cursor = r.next; this.done = !r.next; this.loading.set(false); });
}
// trigger from an IntersectionObserver on a sentinel element, or @defer (on viewport)</code></pre>
      <p>For very long lists add <b>virtual scrolling</b> (CDK <code>cdk-virtual-scroll-viewport</code>) so the DOM stays small; always give <code>@for</code> a stable <code>track</code>. For page-number UIs with <code>httpResource</code> put the page in a signal: changing it cancels the old request and loads the new one (see Try it).</p>` },
    { h: 'Real-time: polling, SSE and WebSockets', p: `
      <table><tr><th></th><th>Polling</th><th>Server-Sent Events</th><th>WebSocket</th></tr>
      <tr><td>Direction</td><td>Client asks repeatedly</td><td>Server to client</td><td>Both ways</td></tr>
      <tr><td>Transport</td><td>Plain HTTP</td><td>One long HTTP response (<code>EventSource</code>)</td><td>Upgraded TCP connection</td></tr>
      <tr><td>Reconnect</td><td>Free</td><td>Automatic (browser)</td><td>You write it (backoff)</td></tr>
      <tr><td>Proxies / auth</td><td>Easy</td><td>Easy (cookies; custom headers need a polyfill)</td><td>Needs sticky routing, care with auth</td></tr>
      <tr><td>Use for</td><td>Dashboards, "good enough" freshness</td><td>Notifications, progress, live feed, AI tokens</td><td>Chat, collaboration, games</td></tr></table>
      <pre><code>// polling with RxJS (stops when the component dies, retries on error)
status = toSignal(
  timer(0, 5000).pipe(
    switchMap(() =&gt; this.http.get&lt;Status&gt;('/api/status')),
    retry({ delay: 10000 })),
  { initialValue: null });

// SSE as an Observable
function sse&lt;T&gt;(url: string): Observable&lt;T&gt; {
  return new Observable(sub =&gt; {
    const es = new EventSource(url);
    es.onmessage = e =&gt; sub.next(JSON.parse(e.data));
    es.onerror = () =&gt; { /* browser reconnects; surface it if you need */ };
    return () =&gt; es.close();                       // teardown = unsubscribe
  });
}

// WebSocket with rxjs/webSocket (reconnect + backoff)
const socket$ = webSocket&lt;Msg&gt;('wss://example.test/chat').pipe(
  retry({ delay: (_e, n) =&gt; timer(Math.min(30000, 1000 * 2 ** n)) }));
messages = toSignal(socket$.pipe(scan((all, m) =&gt; [...all, m], [] as Msg[])), { initialValue: [] });</code></pre>
      <p>Rules that save you: run sockets <b>outside Angular's render path</b> (they feed a signal), <b>close on destroy</b> (teardown), <b>resync after reconnect</b> (messages were missed: refetch or use a "since" cursor), and never trust the socket as the only source: the cache should be fixable by a plain GET.</p>` },
    { h: 'BFF and API gateway approaches', p: `
      <ul>
        <li><b>Direct to microservices</b>: the browser calls many APIs. Many round trips, CORS everywhere, tokens exposed to the page.</li>
        <li><b>API gateway</b>: one front door (routing, auth, rate limits, TLS). Still resource-shaped endpoints.</li>
        <li><b>BFF (backend for frontend)</b>: a small server owned by the UI team that returns <b>screen-shaped</b> data (<code>/api/dashboard</code> merges 5 calls), keeps tokens in HTTP-only cookies, can cache and transform, and may be your SSR server too.</li>
        <li><b>GraphQL</b> as a BFF: the client asks for exactly the fields; use Apollo Angular or plain <code>HttpClient</code> posts; caching is harder than REST.</li>
      </ul>
      <p>Choose a BFF when screens need data from several services, when mobile latency matters or when you want the browser to hold no secrets. Do not add one for a single simple CRUD API.</p>` },
    { h: 'Offline and PWA with @angular/service-worker', p: `
      <pre><code>ng add @angular/pwa            // manifest, icons, ngsw-config.json, provideServiceWorker

// app.config.ts
provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })

// ngsw-config.json (excerpt)
{ "dataGroups": [{
    "name": "products-api",
    "urls": ["/api/products/**"],
    "cacheConfig": { "strategy": "freshness", "maxSize": 100, "maxAge": "1h", "timeout": "5s" }
}]}</code></pre>
      <p>The service worker sits <b>between the browser and the network</b>. <code>assetGroups</code> pre-cache the app shell (so the app opens offline) and <code>dataGroups</code> cache API calls: <b>freshness</b> (network first, fall back to cache after a timeout) or <b>performance</b> (cache first, refresh after <code>maxAge</code>). Use <code>SwUpdate</code> to detect new versions and ask the user to reload. Offline <b>writes</b> need your own queue (IndexedDB + retry on reconnect, or Background Sync where supported). Never cache authenticated personal data on shared devices without thinking about logout.</p>` },
  ],
  terms: [
    ['Server state', 'Data owned by a server that the UI only mirrors; it can change without the client knowing.'],
    ['Stale-while-revalidate', 'Show cached data immediately, refresh it in the background, then update the screen.'],
    ['staleTime / gcTime', 'TanStack Query settings: how long data counts as fresh, and how long unused data stays in memory.'],
    ['shareReplay', 'RxJS operator that shares one upstream subscription and replays the last value(s) to late subscribers.'],
    ['Deduplication', 'Combining identical in-flight requests into one network call.'],
    ['Invalidation', 'Marking cached data as no longer trustworthy so the next read refetches it.'],
    ['Transfer cache', 'SSR feature: responses fetched on the server are embedded in the HTML and reused by the browser <code>HttpClient</code>.'],
    ['Optimistic update', 'Updating the UI before the server confirms, and rolling back on failure.'],
    ['Cursor pagination', 'Paging with an opaque pointer to the last item seen instead of a page number.'],
    ['Infinite scroll', 'Appending the next page when the user nears the end of the list.'],
    ['SSE', 'Server-Sent Events: a one-way stream from server to browser over HTTP via <code>EventSource</code>.'],
    ['WebSocket', 'A persistent two-way connection between browser and server.'],
    ['BFF', 'Backend for Frontend: a server that exposes UI-shaped endpoints for one client.'],
    ['Service worker', 'A script between the app and the network that can cache requests and serve them offline.'],
    ['ngsw-config.json', 'Configuration file for the Angular service worker: asset groups, data groups, navigation URLs.'],
  ],
  links: [
    ['Angular: httpResource', 'https://angular.dev/guide/http/http-resource'],
    ['Angular: HTTP transfer cache (SSR)', 'https://angular.dev/guide/hydration'],
    ['Angular: Service workers', 'https://angular.dev/ecosystem/service-workers'],
    ['TanStack Query for Angular', 'https://tanstack.com/query/latest/docs/framework/angular/overview'],
    ['RxJS: webSocket', 'https://rxjs.dev/api/webSocket/webSocket'],
    ['MDN: Server-sent events', 'https://developer.mozilla.org/docs/Web/API/Server-sent_events'],
  ],
  related: ['http-client', 'resource', 'state-services', 'hydration'],

  arch: [
    {
      id: 'cachepath', title: 'Cache in front of the API', vb: [360, 560],
      desc: 'Components read data through a <b>cache</b>. Fresh entries are served from memory (a hit); stale or missing ones go through <code>HttpClient</code> to the API. Compare the API counter in each scenario: the cache <b>shields</b> a slow or dead API.',
      normal: 'Normal: most reads are cache hits; only a fraction reaches the API.',
      labels: { sent: 'reads', done: 'served', waiting: 'waiting', retry: 'retries', dlq: 'error UI', failed: 'dropped' },
      zones: [{ label: 'Browser', x: 8, y: 80, w: 344, h: 250, tone: 'net' }, { label: 'Server', x: 8, y: 370, w: 344, h: 180, tone: 'ext' }],
      nodes: [
        { id: 'ui', label: 'Components', sub: 'reads (3 screens)', icon: '🧩', x: 180, y: 40, kind: 'source', rate: 2.4,
          info: { what: 'List, header and detail all need the same product data. Each read is one tick.' } },
        { id: 'cache', label: 'Data cache', sub: 'key + freshness', icon: '🗃️', x: 180, y: 130, conc: 12, cap: 30,
          info: { what: 'Signal cache / shareReplay Map / Query cache. Decides: fresh (hit), stale (hit + refetch), missing (fetch), in flight (join).', how: ['Key = URL + params', 'Entry has a fetched-at timestamp', 'In-flight map dedupes'], breaks: ['No invalidation after a write: users see old data', 'Caching errors: one failure sticks forever'], see: 'data-patterns' } },
        { id: 'hit', label: 'View update', sub: 'signal read', icon: '⚡', x: 85, y: 235, kind: 'store', conc: 12, cap: 40,
          info: { what: 'The component reads the signal; the template updates. No network involved.' } },
        { id: 'http', label: 'HttpClient', sub: 'interceptors', icon: '📦', x: 275, y: 235, conc: 4, cap: 6, retries: 2, retryDelay: 1,
          info: { what: 'Miss path: build the request, run interceptors, call the backend. Retries transient failures.', see: 'http-client' } },
        { id: 'api', label: 'API', sub: 'rate limited', icon: '🖥️', x: 275, y: 410, kind: 'ext', conc: 2, cap: 1.5, maxWait: 4,
          info: { what: 'Your backend or BFF. Rejects with 429 when overloaded.' } },
        { id: 'db', label: 'Database', sub: 'source of truth', icon: '🗄️', x: 275, y: 490, kind: 'store', conc: 6, cap: 12,
          info: { what: 'The real data.' } },
        { id: 'err', label: 'Error banner', sub: 'banner + retry', icon: '🛑', x: 85, y: 410, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'After retries fail: show the last cached value with a "could not refresh" banner, or an error state if there is none.' } },
      ],
      links: [
        { from: 'ui', to: 'cache', label: 'read' },
        { from: 'cache', to: 'hit', label: 'fresh', w: 4 },
        { from: 'cache', to: 'http', label: 'miss / stale', w: 1, sync: true },
        { from: 'http', to: 'api', sync: true, label: 'GET' },
        { from: 'api', to: 'db' },
        { from: 'http', to: 'err', fail: true, label: 'gave up', via: [[180, 320], [85, 320]] },
      ],
      scenarios: [
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>The API is unreachable.</b> Fresh reads still succeed (green, no network). Only misses fail: they retry (amber) and end in the error/stale UI (red). The cache turned a full outage into a partial one.' },
        { id: 'slow', label: 'Slow API', slow: { api: 0.2 }, desc: '<b>The API is five times slower.</b> Hits stay instant; misses wait. Use stale-while-revalidate so the user sees old data immediately and the refresh happens quietly.' },
        { id: 'crowd', label: '5× traffic', load: 5, desc: '<b>Traffic grows fivefold.</b> Misses pile up at the narrow API. Longer freshness, dedupe of in-flight requests and CDN caching reduce what reaches it.' },
      ],
    },
    {
      id: 'realtime', title: 'Live updates with fallback', vb: [360, 520],
      desc: 'The server pushes events over an <b>SSE/WebSocket connection</b> into a signal store that feeds the screen. If the connection drops, the client <b>falls back to polling</b> (dashed red) until it reconnects. Try "Socket down".',
      normal: 'Normal: events stream in, the store updates, the view re-renders.',
      labels: { sent: 'events', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'via polling', failed: 'lost' },
      zones: [{ label: 'Server', x: 8, y: 20, w: 344, h: 80, tone: 'ext' }, { label: 'Browser', x: 8, y: 150, w: 344, h: 340, tone: 'net' }],
      nodes: [
        { id: 'srv', label: 'Server events', sub: 'orders, alerts', icon: '📣', x: 180, y: 60, kind: 'source', rate: 1.2,
          info: { what: 'Something changes on the server (new order, price update). It is pushed to connected clients.' } },
        { id: 'conn', label: 'SSE / WebSocket', sub: 'persistent link', icon: '🔌', x: 180, y: 190, kind: 'ext', conc: 8, cap: 10,
          info: { what: 'A long-lived connection. SSE reconnects by itself; a WebSocket needs your own backoff.', breaks: ['Proxies that buffer or time out idle streams', 'Missed events during a reconnect'] } },
        { id: 'svc', label: 'Realtime svc', sub: 'parse + apply', icon: '⚙️', x: 180, y: 275, conc: 8, cap: 10,
          info: { what: 'A root service that parses messages and applies them to the signal store. Closes the socket in <code>ngOnDestroy</code> / teardown.' } },
        { id: 'store', label: 'Signal store', sub: 'single source', icon: '🗃️', x: 180, y: 355, conc: 8, cap: 12,
          info: { what: 'The same store the REST reads fill. Live events and fetched pages merge here.' } },
        { id: 'view', label: 'View', sub: 'template updates', icon: '🖥️', x: 180, y: 435, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Components read the signals; change detection updates only what changed.' } },
        { id: 'poll', label: 'Polling', sub: 'every 5 s', icon: '⏱️', x: 300, y: 275, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Fallback: <code>timer(0, 5000).pipe(switchMap(() =&gt; http.get(...)))</code>. Slower, but works through any proxy.' } },
      ],
      links: [
        { from: 'srv', to: 'conn', label: 'push', sync: true },
        { from: 'srv', to: 'poll', fail: true, label: 'socket down', via: [[300, 60]] },
        { from: 'conn', to: 'svc' },
        { from: 'svc', to: 'store' },
        { from: 'store', to: 'view' },
      ],
      scenarios: [
        { id: 'down', label: 'Socket down', down: ['conn'], desc: '<b>The connection is dead.</b> Events can no longer arrive over the socket; the client switches to <b>polling</b> (red). Real apps also refetch on reconnect to fill the gap.' },
        { id: 'burst', label: 'Event burst', load: 6, desc: '<b>A burst of events.</b> Batch updates (<code>bufferTime</code>, one <code>signal.update</code> per animation frame) so the UI does not redraw hundreds of times per second.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A read with stale-while-revalidate', diagram: 'cachepath',
      steps: [
        { t: 'A component asks for data', links: ['ui>cache'], d: '<p>It calls <code>cache.get(key)</code> or reads a resource. The cache looks the key up.</p>' },
        { t: 'Fresh: serve from memory', links: ['cache>hit'], d: '<p>Younger than <code>staleTime</code>: return the signal value. No request. This is why back-navigation is instant.</p>' },
        { t: 'Stale or missing: go to the network', links: ['cache>http'], d: '<p>Stale entries are shown immediately <b>and</b> a refresh starts. Missing entries show a loading state. If another reader already started the same request, join it (dedupe).</p>' },
        { t: 'HttpClient and the API', links: ['http>api', 'api>db'], d: '<p>Interceptors add auth, the API reads the database and answers JSON.</p>' },
        { t: 'Success: store and notify', nodes: ['cache', 'hit'], d: '<p>The new value replaces the old one with a new fetched-at time; signals notify every reader; the view updates in the next change detection.</p>' },
        { t: 'Failure: keep what you have', links: ['http>err'], d: '<p>After retries, keep the previous data on screen and show a small "could not refresh" banner. Do not cache the error.</p>', warn: 'Do not replace good stale data with an empty error screen.' },
      ],
    },
  ],

  options: {
    intro: 'Realistic ways to cache and share server data in an Angular app.',
    cols: ['', 'HTTP cache headers', 'shareReplay service', 'Signal cache service', 'httpResource', 'TanStack Query', 'State library (NgRx)'],
    rows: [
      ['Setup effort', 'Server config', 'Low', 'Low-medium', 'Lowest', 'Medium (dependency)', 'High'],
      ['Dedupe in-flight', 'Browser does', 'Yes', 'You write it', 'Per instance', 'Yes', 'You write it / effects'],
      ['Staleness rules', 'max-age, ETag', 'DIY', 'DIY', 'None (reload manually)', 'staleTime, gcTime', 'DIY'],
      ['Invalidation', 'Hard', 'Delete entry', 'Delete / refetch', 'reload()', 'invalidateQueries', 'Actions'],
      ['Loading / error state', 'None', 'DIY', 'DIY', 'Built in', 'Built in', 'In the store'],
      ['Optimistic updates', 'No', 'DIY', 'DIY', 'Write with HttpClient + local signal', 'Patterns documented', 'Patterns documented'],
      ['Best for', 'Static-ish GETs, CDN', 'Small apps', 'App-wide reference data', 'Signal-driven reads', 'Data-heavy dashboards', 'Complex domain logic, many writers'],
    ],
    best: [
      { name: 'httpResource (+ HTTP cache headers)', when: 'Default for reads tied to signals: route id, filter, page. Let the CDN/browser handle immutable data.' },
      { name: 'Signal cache service', when: 'Reference data used on many screens (countries, categories, current user).' },
      { name: 'TanStack Query', when: 'A lot of server state, background refresh, invalidation after mutations, devtools.' },
      { name: 'shareReplay', when: 'A tiny app or a one-off shared call; remember it never expires on its own.' },
      { name: 'NgRx / SignalStore', when: 'Domain state beyond cached responses (workflows, undo, cross-feature rules).' },
    ],
  },
  decide: {
    title: 'How should I cache this?', start: 'q1',
    nodes: {
      q1: { q: 'Is the data public, rarely changing, and the same for everyone (images, config, catalogue)?', a: [['Yes', 'rHeaders'], ['No, per user or changes often', 'q2']] },
      q2: { q: 'Is it read on many screens and updated by user actions (needs invalidation / optimistic update)?', a: [['Yes', 'q3'], ['No, one screen reads it', 'rRes']] },
      q3: { q: 'Do you want staleTime, background refetch, retries and devtools without writing them?', a: [['Yes', 'rQuery'], ['No, a simple store is enough', 'rSignal']] },
      rHeaders: { r: 'HTTP cache headers / CDN', why: 'Zero code, benefits every user, no invalidation logic in the app. Version the URL for changes.' },
      rRes: { r: 'httpResource driven by signals', why: 'Loading, error and cancellation come built in; reload() after writes.' },
      rQuery: { r: 'TanStack Query', why: 'The full policy toolkit, tested by many apps.' },
      rSignal: { r: 'Signal cache service (or SignalStore)', why: 'Small, explicit, easy to test; you own invalidation.' },
    },
  },

  playground: [
    {
      title: 'shareReplay cache: three readers, one request',
      desc: 'A service keeps one cached Observable per id. Three subscribers read product 1, but the fake server sees only one request. A later read is answered from the cache.',
      try: ['Click "Invalidate then read" to drop the entry: a new request appears.', 'Change <code>refCount: false</code> to <code>true</code> and observe what happens when the last subscriber leaves.', 'Add a timestamp and treat entries older than 5 seconds as stale.'],
      code: `import { Component, Injectable, inject, signal } from '@angular/core';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable, shareReplay } from 'rxjs';

type Product = { id: number; name: string };

@Injectable({ providedIn: 'root' })
class ProductCache {
  private http = inject(HttpClient);
  private entries = new Map<number, Observable<Product>>();
  get(id: number) {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = this.http.get<Product>('/api/products/' + id).pipe(shareReplay({ bufferSize: 1, refCount: false }));
      this.entries.set(id, entry);
    }
    return entry;
  }
  invalidate(id: number) { this.entries.delete(id); }
}

const appProviders = [provideHttpClient(), provideHttpClientTesting()];

@Component({
  selector: 'app-root',
  template: \`
    <p>Readers: {{ readers() }} | Server requests seen: <b>{{ requests() }}</b> | Name: {{ name() }}</p>
    <button (click)="read()">Read again</button>
    <button (click)="invalidateAndRead()">Invalidate then read</button>
  \`,
})
export class App {
  private cache = inject(ProductCache);
  private backend = inject(HttpTestingController);
  readers = signal(0);
  requests = signal(0);
  name = signal('-');

  constructor() {
    this.read(); this.read(); this.read();
  }
  read() {
    this.readers.update(n => n + 1);
    this.cache.get(1).subscribe(p => this.name.set(p.name));
    this.answer();
  }
  invalidateAndRead() { this.cache.invalidate(1); this.read(); }
  private answer() {
    const open = this.backend.match('/api/products/1');
    this.requests.update(n => n + open.length);
    open.forEach(r => r.flush({ id: 1, name: 'Kettle' }));
  }
}` },
    {
      title: 'Optimistic update with rollback',
      desc: 'Toggling a todo changes the UI at once, then a request is sent. The fake server answers after 700 ms; tick "server fails" to see the change rolled back for that item only.',
      try: ['Toggle an item with "server fails" ticked and watch it flip back.', 'Add a <code>pending</code> flag per item and grey it out until the answer arrives.', 'Make the failure message include the todo title.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

type Todo = { id: number; title: string; done: boolean };

const appProviders = [provideHttpClient(), provideHttpClientTesting()];

@Component({
  selector: 'app-root',
  template: \`
    <label><input type="checkbox" [checked]="fail()" (change)="fail.set($any($event.target).checked)"> server fails</label>
    <ul>
      @for (t of todos(); track t.id) {
        <li><label><input type="checkbox" [checked]="t.done" (change)="toggle(t)"> {{ t.title }}</label></li>
      }
    </ul>
    <p>{{ message() }}</p>
  \`,
})
export class App {
  private http = inject(HttpClient);
  private backend = inject(HttpTestingController);
  fail = signal(false);
  message = signal('');
  todos = signal<Todo[]>([
    { id: 1, title: 'Write chapter', done: false },
    { id: 2, title: 'Review quiz', done: true },
  ]);

  toggle(todo: Todo) {
    const before = todo.done;
    this.setDone(todo.id, !before);                    // 1. optimistic
    this.message.set('Saving...');
    this.http.patch('/api/todos/' + todo.id, { done: !before }).subscribe({
      next: () => this.message.set('Saved'),
      error: () => { this.setDone(todo.id, before); this.message.set('Failed, change undone'); },   // 3. rollback this item
    });
    setTimeout(() => {                                  // 2. the slow "server"
      const req = this.backend.expectOne('/api/todos/' + todo.id);
      if (this.fail()) req.flush('nope', { status: 500, statusText: 'Server Error' });
      else req.flush({});
    }, 700);
  }
  private setDone(id: number, done: boolean) {
    this.todos.update(list => list.map(t => (t.id === id ? { ...t, done } : t)));
  }
}` },
    {
      title: 'Pagination with httpResource',
      desc: '<code>httpResource</code> reads a page signal. Changing the page cancels the old request and starts a new one. A timer plays the server and answers whatever is pending.',
      try: ['Click Next quickly several times: older requests are cancelled and only the last page is shown.', 'Change the "server" delay or the page size.', 'Show <code>items.status()</code> next to the list.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { httpResource, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

type Page = { page: number; total: number; items: { id: number; title: string }[] };

const appProviders = [provideHttpClient(), provideHttpClientTesting()];

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="go(-1)" [disabled]="page() === 1">Prev</button>
    Page {{ page() }} of 5
    <button (click)="go(1)" [disabled]="page() === 5">Next</button>
    @if (orders.isLoading()) { <p>Loading page {{ page() }}...</p> }
    @if (orders.error()) { <p>Failed</p> }
    <ul>
      @for (o of orders.value()?.items ?? []; track o.id) { <li>#{{ o.id }} {{ o.title }}</li> }
    </ul>
  \`,
})
export class App {
  private backend = inject(HttpTestingController);
  page = signal(1);
  orders = httpResource<Page>(() => '/api/orders?page=' + this.page());

  constructor() {
    setInterval(() => {                                 // the fake server
      for (const req of this.backend.match(() => true)) {
        if (req.cancelled) continue;
        const p = Number(new URL(req.request.urlWithParams, 'http://x.test').searchParams.get('page'));
        req.flush({ page: p, total: 5, items: [1, 2, 3].map(n => ({ id: (p - 1) * 3 + n, title: 'Order ' + ((p - 1) * 3 + n) })) });
      }
    }, 150);
  }
  go(step: number) { this.page.update(p => p + step); }
}` },
  ],

  build: {
    intro: 'Build an orders screen with a signal cache service, stale-while-revalidate, an optimistic status change and an SSE live feed. Plain Angular, no extra library.',
    arch: '<code>OrderStore</code> (root service) holds <code>orders = signal&lt;Order[]&gt;</code>, <code>fetchedAt</code> and an in-flight flag. Components read it; <code>LiveService</code> pushes SSE events into it.',
    verify: ['Navigate away and back within 30 s: no request in the Network tab.', 'After 30 s the list shows instantly and a background request updates it.', 'Kill the API: the list stays, a banner appears.', 'An SSE message updates one row without reloading the list.'],
    steps: [
      { t: 'Generate the pieces', d: 'A store service and a page.', shell: 'ng generate service order-store\nng generate service live\nng generate component orders' },
      { t: 'Signal cache with staleness', d: 'Serve fresh data, refresh stale data in the background, dedupe in-flight calls.', code: '// src/app/order-store.service.ts\nimport { Injectable, inject, signal } from \'@angular/core\';\nimport { HttpClient } from \'@angular/common/http\';\n\nexport interface Order { id: number; status: string }\n\n@Injectable({ providedIn: \'root\' })\nexport class OrderStore {\n  private http = inject(HttpClient);\n  private fetchedAt = 0;\n  private inFlight = false;\n  readonly orders = signal<Order[]>([]);\n  readonly error = signal<string | null>(null);\n  readonly staleMs = 30_000;\n\n  load(force = false) {\n    const fresh = Date.now() - this.fetchedAt < this.staleMs;\n    if (this.inFlight || (fresh && !force)) return;\n    this.inFlight = true;\n    this.http.get<Order[]>(\'/api/orders\').subscribe({\n      next: list => { this.orders.set(list); this.fetchedAt = Date.now(); this.error.set(null); this.inFlight = false; },\n      error: () => { this.error.set(\'Could not refresh\'); this.inFlight = false; },\n    });\n  }\n}' },
      { t: 'Optimistic status change', d: 'Update locally, revert that row on failure.', code: '// in OrderStore\nsetStatus(id: number, status: string) {\n  const before = this.orders().find(o => o.id === id)?.status;\n  this.patch(id, status);\n  this.http.patch(\'/api/orders/\' + id, { status }).subscribe({\n    error: () => { if (before) this.patch(id, before); this.error.set(\'Update failed\'); },\n  });\n}\nprivate patch(id: number, status: string) {\n  this.orders.update(l => l.map(o => o.id === id ? { ...o, status } : o));\n}' },
      { t: 'Live feed over SSE', d: 'Teardown closes the connection; events patch the store.', code: '// src/app/live.service.ts\nimport { Injectable, DestroyRef, inject } from \'@angular/core\';\nimport { OrderStore } from \'./order-store.service\';\n\n@Injectable({ providedIn: \'root\' })\nexport class LiveService {\n  private store = inject(OrderStore);\n  private es?: EventSource;\n  constructor() { inject(DestroyRef).onDestroy(() => this.es?.close()); }\n  start() {\n    this.es = new EventSource(\'/api/orders/stream\');\n    this.es.onmessage = e => { const o = JSON.parse(e.data); this.store.orders.update(l => l.map(x => x.id === o.id ? o : x)); };\n  }\n  stop() { this.es?.close(); }\n}' },
      { t: 'Use it in the page', d: 'Signals in the template; trigger load on creation.', code: '// src/app/orders/orders.ts\n@Component({\n  selector: \'app-orders\',\n  template: `\n    @if (store.error()) { <p role="alert">{{ store.error() }}</p> }\n    <ul>@for (o of store.orders(); track o.id) {\n      <li>#{{ o.id }} {{ o.status }} <button (click)="store.setStatus(o.id, \'shipped\')">Ship</button></li>\n    }</ul>`,\n})\nexport class Orders {\n  store = inject(OrderStore);\n  constructor() { this.store.load(); inject(LiveService).start(); }\n}' },
      { t: 'Optional: offline shell', d: 'Add a service worker so the app opens offline.', shell: 'ng add @angular/pwa\nng build\nnpx http-server -p 8080 dist/shop/browser' },
    ],
  },

  pitfalls: [
    { t: 'Cache never invalidated', symptom: 'After saving, other screens still show old data.', cause: 'Writes do not touch the cache.', fix: 'After a mutation: update the cached entry from the response, or invalidate/refetch. Centralise this in the store/service.' },
    { t: 'Caching errors', symptom: 'One failed request makes the screen broken until reload.', cause: '<code>shareReplay</code> replays the error forever, or an error object was stored as data.', fix: 'Remove the entry in <code>catchError</code>; never store failures as values.' },
    { t: 'Cache shared between users', symptom: 'After logout/login a user briefly sees the previous user\'s data.', cause: 'A root-level cache or service worker cache survives sign-out.', fix: 'Clear caches (and the SW data group) on logout; key by user id.' },
    { t: 'Whole-snapshot rollback', symptom: 'A failed save wipes other edits.', cause: 'The rollback restores the full list taken before the request.', fix: 'Revert only the changed item or use a per-item version.' },
    { t: 'Out-of-order responses', symptom: 'Search shows results for an older query.', cause: 'Requests return in a different order than sent.', fix: '<code>switchMap</code> (or httpResource) cancels the previous one.' },
    { t: 'Infinite scroll duplicates', symptom: 'The same row appears twice after new data arrives.', cause: 'Offset pagination while rows are inserted.', fix: 'Use cursor pagination and de-duplicate by id when appending.' },
    { t: 'Socket leak', symptom: 'Several connections and doubled messages after navigating.', cause: 'The connection is opened in a component and never closed.', fix: 'Own it in a service with one instance; close on teardown/destroy.' },
    { t: 'Missed events after reconnect', symptom: 'A live list is slightly wrong after a network blip.', cause: 'Events sent while disconnected are gone.', fix: 'On reconnect refetch (or request "since last id"), then resume streaming.' },
    { t: 'Transfer cache surprises', symptom: 'Authenticated data is fetched twice in SSR apps, or a POST is not reused.', cause: 'Requests with auth headers and POSTs are not cached by default.', fix: 'Configure <code>withHttpTransferCacheOptions</code> or per-request <code>transferCache</code> consciously.' },
  ],

  checklist: [
    'Every cached thing has a key, a freshness rule and an invalidation trigger.',
    'In-flight requests are deduped; failures are never cached.',
    'Mutations update or invalidate the cache; optimistic updates revert per item.',
    'Large lists are paged (cursor for feeds) and virtualised if long; <code>@for</code> uses <code>track</code>.',
    'Search/typeahead cancels stale requests.',
    'Live connections are owned by one service, closed on teardown and resynced on reconnect, with a polling fallback.',
    'Caches and service-worker data are cleared on logout.',
    'SSR apps use the transfer cache on purpose (and know what it excludes).',
    'Offline behaviour is defined: what is cached, what queues writes, how updates are announced (<code>SwUpdate</code>).',
  ],

  quiz: [
    { q: 'What does <code>shareReplay({ bufferSize: 1, refCount: false })</code> give you in a service?', a: ['One upstream HTTP call shared by all subscribers, with the last value replayed to late ones', 'A new HTTP call for each subscriber', 'Automatic expiry after 5 minutes', 'A signal'], c: 0, why: 'It multicasts one subscription and replays the latest value. It never expires by itself.' },
    { q: 'Which pagination style is best for a feed where new items are inserted often?', a: ['Offset/page numbers', 'Cursor (keyset)', 'Load everything', 'Random access by id'], c: 1, why: 'A cursor points at the last item seen, so inserts do not shift your position or cause duplicates.' },
    { q: 'You roll back an optimistic update after a 500. What is safest?', a: ['Restore the full list from before the request', 'Revert only the changed item', 'Reload the page', 'Ignore the error'], c: 1, why: 'A full snapshot can overwrite edits made while the request was in flight.' },
    { q: 'When is SSE a better fit than a WebSocket?', a: ['Two-way chat', 'One-way server push (notifications, progress), with automatic reconnect', 'Binary game state', 'Uploading files'], c: 1, why: 'SSE is plain HTTP, one-way and reconnects by itself.' },
    { q: 'What does the SSR HTTP transfer cache do?', a: ['Caches every request for a day in the browser', 'Reuses responses fetched on the server so the browser does not request them again on first render', 'Compresses responses', 'Replaces HttpClient'], c: 1, why: 'Server responses are embedded in the HTML (TransferState) and used by the client HttpClient during hydration.' },
    { q: 'Why does <code>httpResource</code> help with search-as-you-type races?', a: ['It debounces for you', 'It cancels the previous request when the signals it reads change', 'It retries forever', 'It caches all results'], c: 1, why: 'A new value of the request signal starts a new request and drops the old one.' },
    { q: 'What does a BFF mainly provide?', a: ['A replacement for the database', 'UI-shaped endpoints, fewer round trips and secrets kept on the server', 'A faster compiler', 'A state library'], c: 1, why: 'It aggregates backend calls for one client and is a safe place for tokens and caching.' },
    { q: 'In <code>ngsw-config.json</code>, which data-group strategy tries the network first and falls back to cache after a timeout?', a: ['performance', 'freshness', 'prefetch', 'lazy'], c: 1, why: '"freshness" is network-first; "performance" is cache-first with a max age.' },
  ],
});
