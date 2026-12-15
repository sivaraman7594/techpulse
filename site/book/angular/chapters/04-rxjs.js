BOOK.add({
  id: 'rxjs', part: 4, order: 1, icon: '🌊', minutes: 50,
  title: 'RxJS essentials for Angular',
  tagline: 'Observables, subjects, operators, the four flattening operators, error handling, multicasting and unsubscription — what you need to read and write Angular code.',
  summary: 'RxJS models <b>values arriving over time</b> as an <b>Observable</b>: a lazy recipe that you start with <code>subscribe()</code> and can stop with <code>unsubscribe()</code>. Operators (<code>map</code>, <code>debounceTime</code>, <code>switchMap</code>, <code>retry</code>) are small functions that you chain with <code>pipe()</code>. Angular still uses RxJS in <code>HttpClient</code>, the router, forms <code>valueChanges</code> and many libraries, and it is the right tool whenever <b>time</b> matters: debouncing, cancelling, retrying, combining streams.',
  analogy: 'An Observable is a <b>conveyor belt in a factory</b> that only starts moving when somebody stands at the end and subscribes. Operators are <b>stations along the belt</b>: one paints items (<code>map</code>), one removes defects (<code>filter</code>), one waits until the belt pauses (<code>debounceTime</code>). A <b>Subject</b> is a <b>loudspeaker</b>: anything you say into it is heard by everyone currently listening.',
  points: [
    'An <b>Observable</b> is lazy: nothing happens until <code>subscribe()</code>. Each subscription (for a cold Observable) runs the producer <b>again</b>.',
    'The contract: zero or more <code>next</code> values, then at most one of <code>error</code> or <code>complete</code>. After that, nothing more is emitted. <code>unsubscribe()</code> runs the teardown.',
    '<b>Cold</b> = producer created per subscriber (HTTP request, <code>of</code>, <code>timer</code>). <b>Hot</b> = producer shared outside (DOM events, a <code>Subject</code>, a websocket you share).',
    'Operators do not modify the source; each returns a <b>new</b> Observable wrapping the previous one. <code>pipe()</code> just composes them.',
    'The most important decision: <b>which flattening operator</b> for "each value starts an async job": <code>switchMap</code> (latest wins), <code>mergeMap</code> (all in parallel), <code>concatMap</code> (queue in order), <code>exhaustMap</code> (ignore while busy).',
    'Every long-lived subscription needs a stop rule: <code>async</code> pipe, <code>takeUntilDestroyed()</code>, <code>toSignal()</code>, or <code>take/first</code>. <code>HttpClient</code> completes by itself.',
    '<code>share()</code> / <code>shareReplay()</code> turn a cold source into a multicast one so five subscribers cause one request.',
    'In modern Angular: <b>signals for state, RxJS for events and streams</b>. Convert at the edge (next chapter).',
  ],
  read: [
    { h: 'The Observable contract and how it works inside', p: `
      <p>An Observable is <b>a function that takes an observer and returns a teardown</b>. That is all. <code>new Observable(subscriber =&gt; { ... return teardown; })</code> is the whole primitive:</p>
      <pre><code>import { Observable } from 'rxjs';

const ticks$ = new Observable&lt;number&gt;(subscriber =&gt; {
  let n = 0;
  const id = setInterval(() =&gt; subscriber.next(++n), 1000);   // producer
  return () =&gt; clearInterval(id);                              // teardown on unsubscribe
});

const sub = ticks$.subscribe({
  next: v =&gt; console.log(v),
  error: e =&gt; console.error(e),
  complete: () =&gt; console.log('done'),
});
// later
sub.unsubscribe();     // runs the teardown: the interval stops</code></pre>
      <ul>
        <li><b>Lazy:</b> the function above does not run until <code>subscribe</code>. Two subscribers = two intervals (cold).</li>
        <li><b>Grammar:</b> <code>next*</code> then optionally one <code>error</code> <i>or</i> <code>complete</code>. After a terminal notification the subscription is closed and the teardown runs.</li>
        <li><b>Synchronous or async:</b> <code>of(1,2,3)</code> emits synchronously during <code>subscribe</code>; <code>timer(1000)</code> later. The Observable does not decide, the producer does.</li>
        <li><b>Operators are functions <code>Observable -&gt; Observable</code>.</b> <code>source$.pipe(map(f))</code> creates a new Observable whose subscribe function subscribes to <code>source$</code> and forwards transformed values. A chain of operators is a <b>chain of subscribers</b>: unsubscribing from the end unsubscribes the whole chain back to the producer. That is how <code>switchMap</code> cancels an inner HTTP request.</li>
        <li><b>Subscriptions combine:</b> a <code>Subscription</code> can hold child subscriptions; closing the parent closes them all.</li>
        <li><b>Promise vs Observable:</b> a Promise is eager, one value, not cancellable. An Observable is lazy, many values, cancellable. <code>firstValueFrom(obs$)</code> and <code>lastValueFrom</code> convert to a Promise when you want <code>await</code>.</li>
      </ul>` },
    { h: 'Creating and transforming: the operators you will actually use', p: `
      <table><tr><th>Kind</th><th>Operators</th><th>Angular use</th></tr>
      <tr><td>Create</td><td><code>of</code>, <code>from</code>, <code>fromEvent</code>, <code>interval</code>, <code>timer</code>, <code>defer</code>, <code>throwError</code>, <code>EMPTY</code></td><td>Mock data, polling, DOM events, lazy creation</td></tr>
      <tr><td>Transform</td><td><code>map</code>, <code>scan</code>, <code>pairwise</code>, <code>startWith</code></td><td>Shape API data, running totals</td></tr>
      <tr><td>Filter</td><td><code>filter</code>, <code>take</code>, <code>takeWhile</code>, <code>takeUntil</code>, <code>distinctUntilChanged</code>, <code>debounceTime</code>, <code>throttleTime</code>, <code>auditTime</code></td><td>Search boxes, scroll, resize</td></tr>
      <tr><td>Combine</td><td><code>combineLatest</code>, <code>forkJoin</code>, <code>merge</code>, <code>concat</code>, <code>withLatestFrom</code>, <code>zip</code>, <code>race</code></td><td>Join filters, parallel requests</td></tr>
      <tr><td>Flatten (higher-order)</td><td><code>switchMap</code>, <code>mergeMap</code>, <code>concatMap</code>, <code>exhaustMap</code></td><td>Start an async job per value</td></tr>
      <tr><td>Errors</td><td><code>catchError</code>, <code>retry</code>, <code>timeout</code>, <code>finalize</code></td><td>Resilient requests</td></tr>
      <tr><td>Side effect</td><td><code>tap</code></td><td>Logging, loading flags (sparingly)</td></tr>
      <tr><td>Multicast</td><td><code>share</code>, <code>shareReplay</code>, <code>connectable</code></td><td>Cache a request, share a socket</td></tr></table>
      <p><b>Combination quick guide:</b> <code>combineLatest</code> = "latest of each, whenever any changes" (needs every source to have emitted once); <code>forkJoin</code> = "wait for all to complete, give last values" (like <code>Promise.all</code>); <code>merge</code> = interleave; <code>zip</code> = pair by index; <code>withLatestFrom</code> = "when A fires, also take the current value of B".</p>
      <p class="note"><b>Import paths:</b> in RxJS 7+ import everything from <code>'rxjs'</code> (operators too). <code>'rxjs/operators'</code> still works but is deprecated. Always build streams with <code>pipe()</code>, never the old chained-method style.</p>` },
    { h: 'Marble thinking', p: `
      <p>Marble diagrams draw streams on a time line: each character is a time slot (10 ms in tests), letters are values, <code>|</code> is complete, <code>#</code> is error, <code>-</code> is silence, parentheses group simultaneous emissions.</p>
      <pre><code>source:   --a--b----c--|
map(x=&gt;x*2):  --A--B----C--|

clicks:   -x-x-xx------x|
debounce: ----------x-----x|        (emits after a quiet gap)

outer:    --1---2---3-|
inner(n): each n becomes  -a-b|     (an inner stream per value)
switchMap:--a-a-b-a-b|    (1's inner is cut off when 2 arrives)</code></pre>
      <p>Reading code as marbles is the fastest way to predict what an operator chain does. For tests, <code>TestScheduler</code> (from <code>rxjs/testing</code>) runs marble strings in virtual time, so a test for a 300 ms debounce takes no real time. For simple cases prefer <code>fakeAsync</code>/<code>tick</code> or Vitest fake timers, or convert with <code>toSignal</code> and assert on the signal.</p>` },
    { h: 'Cold vs hot, and Subjects', p: `
      <p><b>Cold:</b> each subscriber triggers its own execution of the producer. <code>http.get()</code> called with two subscribers sends two requests. <b>Hot:</b> the producer exists independently of subscribers; subscribers just listen from now on (mouse events, a socket, a <code>Subject</code>).</p>
      <p>A <b>Subject</b> is both an Observable and an observer: you can call <code>next()</code> on it and every current subscriber receives the value. Subjects are the bridge between imperative code and streams.</p>
      <table><tr><th>Type</th><th>Remembers</th><th>New subscriber gets</th><th>Use for</th></tr>
      <tr><td><code>Subject</code></td><td>nothing</td><td>only future values</td><td>Events: "save clicked", a search term stream</td></tr>
      <tr><td><code>BehaviorSubject(init)</code></td><td>latest value (always has one)</td><td>latest immediately, then future</td><td>Current state (legacy store pattern). <code>.value</code> reads it synchronously.</td></tr>
      <tr><td><code>ReplaySubject(n)</code></td><td>last <i>n</i> values (optionally within a time window)</td><td>the last n, then future</td><td>Late subscribers needing history</td></tr>
      <tr><td><code>AsyncSubject</code></td><td>last value, only on complete</td><td>last value after complete</td><td>Rare; one result at the end</td></tr></table>
      <pre><code>class SearchService {
  private term$ = new Subject&lt;string&gt;();                 // private: only the service pushes
  results$ = this.term$.pipe(debounceTime(300), distinctUntilChanged(), switchMap(t =&gt; this.api.search(t)));
  search(t: string) { this.term$.next(t); }
}</code></pre>
      <p><b>Rules:</b> expose <code>asObservable()</code> (or a derived stream), not the Subject; do not call <code>next()</code> from outside the owner. A <code>BehaviorSubject</code> for state is now usually replaced by a <b>signal</b>.</p>` },
    { h: 'Higher-order mapping: switchMap, mergeMap, concatMap, exhaustMap', p: `
      <p>Whenever each outer value should <b>start another async job</b> (an HTTP call, a timer, a nested Observable), you use a flattening operator. They differ in <b>what to do when a new outer value arrives while the previous inner job is still running</b>:</p>
      <table><tr><th>Operator</th><th>New value arrives while busy</th><th>Order of results</th><th>Use for</th></tr>
      <tr><td><code>switchMap</code></td><td><b>Cancel</b> the old inner, start the new</td><td>Only the latest result</td><td>Search-as-you-type, route param to data, "load for the selected id"</td></tr>
      <tr><td><code>mergeMap</code> (flatMap)</td><td>Run <b>in parallel</b>, no limit (or <code>concurrent</code> arg)</td><td>Whatever finishes first</td><td>Independent fire-and-forget jobs, bulk uploads with a limit</td></tr>
      <tr><td><code>concatMap</code></td><td><b>Queue</b>; start after the previous completes</td><td>Same as input order</td><td>Saves that must stay in order, sequential writes</td></tr>
      <tr><td><code>exhaustMap</code></td><td><b>Ignore</b> the new value</td><td>Only the first, until done</td><td>Login/submit buttons, "refresh" taps, avoid double-submit</td></tr></table>
      <pre><code>// search: only the latest matters
term$.pipe(debounceTime(300), distinctUntilChanged(), switchMap(t =&gt; api.search(t)))

// save clicks must not overlap and must stay in order
save$.pipe(concatMap(doc =&gt; api.save(doc)))

// a submit button: ignore clicks while the request is running
submit$.pipe(exhaustMap(() =&gt; api.submit(form.value)))

// upload 20 files, 3 at a time
from(files).pipe(mergeMap(f =&gt; api.upload(f), 3))</code></pre>
      <p><b>Inside:</b> each of them subscribes to the inner Observable created by your function and forwards its values to the output. They differ only in the bookkeeping: <code>switchMap</code> keeps one inner subscription and unsubscribes it (cancelling the request) on the next outer value; <code>mergeMap</code> keeps a set; <code>concatMap</code> is <code>mergeMap</code> with concurrency 1 plus a buffer; <code>exhaustMap</code> drops outer values while an inner is active. See the live diagram and the first playground.</p>
      <p class="note"><b>Danger:</b> <code>switchMap</code> for <b>writes</b> (POST/DELETE) can cancel the browser request after the server already acted. Use <code>concatMap</code>/<code>exhaustMap</code> for mutations.</p>` },
    { h: 'Error handling and retry', p: `
      <p>An <code>error</code> notification <b>terminates the stream</b>. If an error propagates through a long-lived chain (a search box), the box stops working forever. Catch errors <b>inside</b> the inner Observable so the outer stream survives:</p>
      <pre><code>term$.pipe(
  switchMap(t =&gt; api.search(t).pipe(
    retry({ count: 2, delay: 500 }),                       // try again twice, 500 ms apart
    catchError(err =&gt; of({ items: [], failed: true })),    // recover with a fallback value
  )),
)</code></pre>
      <ul>
        <li><code>catchError(err =&gt; obs)</code>: replace the failed stream with another (fallback value, <code>EMPTY</code>, or rethrow with <code>throwError(() =&gt; new Error(...))</code>).</li>
        <li><code>retry({ count, delay, resetOnSuccess })</code>: resubscribe to the source. <b>delay</b> can be a number or a function returning an Observable for exponential back-off: <code>delay: (err, i) =&gt; timer(2 ** i * 500)</code>.</li>
        <li>Never retry non-idempotent writes blindly; retry only safe operations or use idempotency keys.</li>
        <li><code>timeout({ first: 5000 })</code> turns silence into an error; <code>finalize()</code> runs on complete, error or unsubscribe (loading flags).</li>
        <li><b>Unhandled errors:</b> a <code>subscribe</code> with no error callback reports to the global error handler. Always handle errors for user-facing flows.</li>
        <li><b>Retry vs catchError placement:</b> <code>retry</code> before <code>catchError</code> so retries happen first; both <b>inside</b> <code>switchMap</code>.</li>
      </ul>` },
    { h: 'Multicasting: share and shareReplay', p: `
      <pre><code>// without sharing: two requests
const user$ = http.get&lt;User&gt;('/api/me');
user$.subscribe(...); user$.subscribe(...);

// with sharing: one request, both receive it
const user$ = http.get&lt;User&gt;('/api/me').pipe(shareReplay({ bufferSize: 1, refCount: true }));</code></pre>
      <table><tr><th>Operator</th><th>Behaviour</th></tr>
      <tr><td><code>share()</code></td><td>One shared subscription to the source while there is at least one subscriber (refCount). Late subscribers get <b>only future</b> values. When all unsubscribe or the source completes, it resets, so a later subscriber starts a new run.</td></tr>
      <tr><td><code>shareReplay(n)</code></td><td>Shares and <b>replays the last n values</b> to late subscribers, so it acts like a cache. Pass <code>{ bufferSize, refCount: true }</code> if the source should be torn down when nobody listens; the plain <code>shareReplay(1)</code> keeps the source subscription alive forever (a classic leak for infinite streams).</td></tr>
      <tr><td><code>share({ connector: () =&gt; new ReplaySubject(1), resetOnComplete: false ... })</code></td><td>Fully configurable: choose the Subject, and reset behaviour on error/complete/refCount zero.</td></tr></table>
      <p>Inside, <code>share</code> puts a <b>Subject</b> between source and subscribers and subscribes to the source once. Use it for: a config/user request used in many places, a websocket, expensive computed streams. For simple "current value" state prefer a <b>signal</b> or <code>toSignal</code>.</p>` },
    { h: 'Unsubscription strategies', p: `
      <p>A subscription to something that never completes (<code>interval</code>, <code>valueChanges</code>, a socket, a Subject) <b>leaks</b> if you do not stop it. Ranked by modern preference:</p>
      <ol>
        <li><b><code>toSignal()</code></b> or the <b><code>async</code> pipe</b>: the framework subscribes and unsubscribes with the component. No code.</li>
        <li><b><code>takeUntilDestroyed()</code></b> (from <code>@angular/core/rxjs-interop</code>): <code>x$.pipe(takeUntilDestroyed()).subscribe(...)</code> in a constructor/field initialiser; outside an injection context pass a <code>DestroyRef</code>: <code>takeUntilDestroyed(this.destroyRef)</code>.</li>
        <li><b>Completing operators:</b> <code>take(1)</code>, <code>first()</code>, <code>takeWhile</code>, <code>takeUntil(stop$)</code>. <code>HttpClient</code> and <code>of</code> complete on their own.</li>
        <li><b>Manual <code>Subscription</code></b> with <code>ngOnDestroy</code>: legacy but still valid; keep one <code>Subscription</code> and <code>add()</code> children.</li>
      </ol>
      <p><b>Not needed:</b> unsubscribing from a finite <code>HttpClient</code> call after it responded; cleaning up subscriptions to a <b>service Subject owned by the same lifetime</b>. <b>Needed:</b> <code>fromEvent(window, ...)</code>, <code>interval</code>, <code>router.events</code>, form <code>valueChanges</code> on a long-lived form, store selectors, any subscription from a component to a root-provided stream.</p>` },
    { h: 'RxJS inside Angular today', p: `
      <ul>
        <li><b>HttpClient:</b> returns cold, single-value Observables that complete. Interceptors are functions over Observables (<code>next(req).pipe(...)</code>).</li>
        <li><b>Router:</b> <code>router.events</code>, and <code>ActivatedRoute.paramMap</code> are Observables; with <code>withComponentInputBinding()</code> you can get params as signal inputs instead.</li>
        <li><b>Forms:</b> reactive forms expose <code>valueChanges</code> and <code>statusChanges</code> Observables.</li>
        <li><b>Zoneless caveat:</b> a <code>subscribe</code> callback that only mutates a plain field will not refresh the view. Write to a signal, use <code>toSignal</code>, or the <code>async</code> pipe.</li>
        <li><b>Where RxJS still wins:</b> debounce/throttle, cancellation, retry/back-off, combining several async sources, websockets, drag gestures, polling with conditions.</li>
        <li><b>Where signals/resource win:</b> plain state, derived values, "load X when this changes" (<code>resource</code>/<code>httpResource</code>), simple loading/error status.</li>
        <li><b>Future:</b> RxJS is a normal npm dependency, not part of Angular core; core only provides the interop helpers.</li>
      </ul>` },
  ],
  terms: [
    ['Observable', 'A lazy producer of 0..n values over time that you start with <code>subscribe()</code>. Described as a function taking a subscriber and returning a teardown.'],
    ['Observer / Subscriber', 'The receiver of notifications: <code>next</code>, <code>error</code>, <code>complete</code> callbacks.'],
    ['Subscription', 'The handle returned by <code>subscribe()</code>; <code>unsubscribe()</code> stops the producer and runs teardown.'],
    ['Teardown', 'The cleanup function an Observable returns (clear timer, close socket).'],
    ['Cold Observable', 'Producer created per subscription; each subscriber gets its own execution (HTTP, <code>timer</code>).'],
    ['Hot Observable', 'Producer exists independently of subscribers (events, Subjects); subscribers listen from now on.'],
    ['Subject', 'Observable and observer in one: <code>next()</code> pushes a value to all current subscribers (multicast).'],
    ['BehaviorSubject', 'Subject that holds the latest value and replays it to new subscribers; has <code>.value</code>.'],
    ['ReplaySubject', 'Subject that replays the last N values (optionally within a time window) to new subscribers.'],
    ['Operator', 'A function <code>Observable -&gt; Observable</code>, applied with <code>pipe()</code>. Pure: does not change the source.'],
    ['Higher-order Observable', 'An Observable that emits Observables (what <code>map(x =&gt; http.get(x))</code> produces). Flattening operators subscribe to the inners.'],
    ['switchMap / mergeMap / concatMap / exhaustMap', 'Flattening operators: cancel previous / run all in parallel / queue in order / ignore new while busy.'],
    ['Marble diagram', 'ASCII time-line notation (<code>--a--b-|</code>) used to reason about and test streams.'],
    ['share / shareReplay', 'Multicasting operators that share one source subscription among many subscribers, optionally replaying values.'],
    ['catchError / retry', 'Operators to recover from errors with a fallback stream or by resubscribing to the source.'],
    ['takeUntilDestroyed', 'Angular interop operator that completes a stream when the component/service is destroyed.'],
    ['async pipe', 'Template pipe that subscribes to an Observable, returns its latest value and unsubscribes on destroy.'],
  ],
  links: [
    ['rxjs.dev: Overview', 'https://rxjs.dev/guide/overview'],
    ['rxjs.dev: Operator decision tree', 'https://rxjs.dev/operator-decision-tree'],
    ['rxjs.dev: Observable', 'https://rxjs.dev/guide/observable'],
    ['rxjs.dev: Subject', 'https://rxjs.dev/guide/subject'],
    ['rxjs.dev: Testing with marble diagrams', 'https://rxjs.dev/guide/testing/marble-testing'],
    ['angular.dev: RxJS interop', 'https://angular.dev/ecosystem/rxjs-interop'],
  ],

  arch: [
    {
      id: 'flatten', title: 'Four flattening operators, one stream', vb: [360, 430],
      desc: 'The same click stream feeds <b>switchMap</b>, <b>mergeMap</b>, <b>concatMap</b> and <b>exhaustMap</b>; each starts a slow request per click. Compare how each lane copes. Note: the simulator drops <i>new</i> items where a real <code>switchMap</code> would drop (cancel) the <i>old</i> one, so read the descriptions for the exact rule.',
      normal: 'Normal day: clicks are slow enough that every lane keeps up.',
      labels: { sent: 'clicks', done: 'requests done', waiting: 'queued', retry: 'retries', dlq: 'cancelled / ignored', failed: 'lost' },
      zones: [{ label: 'Operators and their requests', x: 2, y: 150, w: 356, h: 190, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Clicks', sub: 'outer Observable', icon: '🖱️', x: 180, y: 34, kind: 'source', rate: 1.2, w: 120,
          info: { what: 'The outer stream: each value (a click, a typed term) should start an async job.' } },
        { id: 'fan', label: 'Same stream', sub: 'to all four', icon: '🔀', x: 180, y: 104, fanout: true, w: 120, conc: 8, cap: 30,
          info: { what: 'For the demo the same values are given to four operators side by side.' } },
        { id: 'sw', label: 'switchMap', sub: 'latest wins', icon: '🔁', x: 44, y: 190, w: 80, h: 44, conc: 6, cap: 20,
          info: { what: 'Keeps one inner subscription. A new outer value <b>unsubscribes the old inner</b> (cancelling its request) and starts a new one.', how: ['Result: only the latest request completes', 'Perfect for search and route-driven loads'], breaks: ['Cancelling writes (POST) can leave the server state unknown'] } },
        { id: 'mg', label: 'mergeMap', sub: 'all parallel', icon: '🧵', x: 137, y: 190, w: 80, h: 44, conc: 6, cap: 20,
          info: { what: 'Subscribes to every inner at once. Results arrive in completion order.', how: ['Limit with <code>mergeMap(fn, 3)</code>'], breaks: ['Unbounded parallelism can flood the API; responses can arrive out of order'] } },
        { id: 'cc', label: 'concatMap', sub: 'in order queue', icon: '📥', x: 229, y: 190, w: 80, h: 44, conc: 6, cap: 20,
          info: { what: 'Buffers outer values and runs one inner at a time, in order.', how: ['Same as <code>mergeMap(fn, 1)</code>'], breaks: ['Slow inner jobs build an unbounded queue'] } },
        { id: 'ex', label: 'exhaustMap', sub: 'ignore if busy', icon: '🚫', x: 316, y: 190, w: 80, h: 44, conc: 6, cap: 20,
          info: { what: 'While an inner is running, new outer values are <b>ignored</b>. After it completes, the next value starts a new one.', how: ['Ideal for submit buttons and login'], breaks: ['A click that arrives during the request is silently lost'] } },
        { id: 'rsw', label: 'request', sub: 'one at a time', icon: '🌐', x: 44, y: 280, kind: 'ext', w: 80, h: 44, conc: 1, cap: 1.5, maxWait: 0,
          info: { what: 'The inner HTTP request of this lane. For switchMap only the newest request may run; older ones are unsubscribed.' } },
        { id: 'rmg', label: 'requests', sub: 'all at once', icon: '🌐', x: 137, y: 280, kind: 'ext', w: 80, h: 44, conc: 12, cap: 1.5,
          info: { what: 'Every value gets its own request, running in parallel.' } },
        { id: 'rcc', label: 'request', sub: 'queued in order', icon: '🌐', x: 229, y: 280, kind: 'ext', w: 80, h: 44, conc: 1, cap: 1.5, maxWait: 200,
          info: { what: 'One request at a time; the rest wait their turn (the queue grows when the API is slow).' } },
        { id: 'rex', label: 'request', sub: 'one, ignore rest', icon: '🌐', x: 316, y: 280, kind: 'ext', w: 80, h: 44, conc: 1, cap: 1.5, maxWait: 0,
          info: { what: 'The one running request; clicks during it are ignored.' } },
        { id: 'cx', label: 'Cancelled', sub: 'old inner aborted', icon: '✂️', x: 44, y: 380, kind: 'dlq', queue: true, qmax: 30, w: 84,
          info: { what: 'switchMap: the previous request is unsubscribed (the browser aborts the XHR/fetch).' } },
        { id: 'ig', label: 'Ignored', sub: 'dropped while busy', icon: '🗑️', x: 316, y: 380, kind: 'dlq', queue: true, qmax: 30, w: 84,
          info: { what: 'exhaustMap: the new click is dropped because a request is already running.' } },
      ],
      links: [
        { from: 'src', to: 'fan' },
        { from: 'fan', to: 'sw' },
        { from: 'fan', to: 'mg' },
        { from: 'fan', to: 'cc' },
        { from: 'fan', to: 'ex' },
        { from: 'sw', to: 'rsw', sync: true },
        { from: 'mg', to: 'rmg', sync: true },
        { from: 'cc', to: 'rcc', sync: true },
        { from: 'ex', to: 'rex', sync: true },
        { from: 'sw', to: 'cx', fail: true, via: [[3, 190], [3, 380]] },
        { from: 'ex', to: 'ig', fail: true, via: [[357, 190], [357, 380]] },
      ],      scenarios: [
        { id: 'fast', label: 'Typing fast ×3', load: 3, desc: '<b>Clicks arrive 3× faster</b> than the API answers. <b>switchMap</b> cancels most requests (left red box; real switchMap cancels the old one and keeps the newest), <b>exhaustMap</b> ignores most (right red box), <b>concatMap</b> builds a queue (waiting grows), <b>mergeMap</b> floods the API with parallel calls.' },
        { id: 'slow', label: 'API very slow', slow: { api: 0.25 }, desc: '<b>The API takes several seconds.</b> concatMap backs up badly (order preserved, latency explodes); switchMap and exhaustMap stay responsive by discarding work; mergeMap keeps many requests in flight.' },
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>Every request fails.</b> None of the lanes has error handling, so errors travel upstream and the items are lost (red ✕). In real code put <code>catchError</code> <b>inside</b> the inner Observable so the outer stream survives.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What each operator does when clicks pile up', diagram: 'flatten',
      steps: [
        { t: 'One stream, four operators', links: ['src>fan'], d: '<p>Imagine the user clicks three times quickly: values 1, 2, 3 on the outer Observable, 100 ms apart. Each value should start a 600 ms request.</p>' },
        { t: 'switchMap', links: ['fan>sw', 'sw>cx'], d: '<p>1 starts a request. 2 arrives: the inner for 1 is <b>unsubscribed</b> (request aborted), a request for 2 starts. 3 arrives: 2 is aborted. <b>Only the reply for 3 is emitted.</b></p>', tip: 'Output: 3' },
        { t: 'mergeMap', links: ['fan>mg'], d: '<p>All three requests run at once. Replies are emitted <b>as they finish</b>, possibly out of order (e.g. 2, 3, 1).</p>', warn: 'Out-of-order replies are exactly the race condition switchMap prevents.' },
        { t: 'concatMap', links: ['fan>cc'], d: '<p>Request 1 runs. 2 and 3 wait in a buffer. When 1 completes, 2 starts, then 3. Replies come in order 1, 2, 3 and the total time is the sum.</p>', tip: 'Output: 1, 2, 3 (slowest, safest order)' },
        { t: 'exhaustMap', links: ['fan>ex', 'ex>ig'], d: '<p>Request 1 runs. 2 and 3 arrive while it is busy and are <b>ignored</b>. Only reply 1 is emitted.</p>', tip: 'Output: 1' },
        { t: 'All of them call the inner Observable', links: ['sw>rsw', 'mg>rmg', 'cc>rcc', 'ex>rex'], d: '<p>Each operator subscribes to the Observable your function returned (<code>http.get(...)</code>). Unsubscribing from it is what aborts a request, which is why cold, cancellable inners matter.</p>' },
        { t: 'Choose by the rule you need', nodes: ['rmg'], d: '<p>Read the result as a business rule: "only the latest matters" (switch), "do all of them" (merge), "do all, in order" (concat), "one at a time, ignore extras" (exhaust).</p>' },
      ],
    },
  ],

  options: {
    intro: 'The four flattening operators are the realistic choices when each value starts an async job. Pick the one that matches the <b>rule</b> you want.',
    cols: ['', 'switchMap', 'mergeMap', 'concatMap', 'exhaustMap'],
    rows: [
      ['New value while busy', 'Cancel old, start new', 'Start in parallel', 'Queue it', 'Ignore it'],
      ['Result order', 'Latest only', 'Completion order', 'Input order', 'First only'],
      ['Concurrency', '1', 'Unlimited (or n)', '1', '1'],
      ['Cancels in-flight request?', '<b>Yes</b>', 'No', 'No', 'No'],
      ['Loses values?', 'Old results dropped', 'No', 'No', '<b>New</b> values dropped'],
      ['Safe for writes?', 'Risky', 'If independent', '<b>Yes</b>', '<b>Yes</b> (single-flight)'],
      ['Typical use', 'Search box, route params, typeahead', 'Bulk uploads, analytics pings', 'Ordered saves, sequential API steps', 'Login, submit, refresh button'],
    ],
    best: [
      { name: 'switchMap', when: '<b>Default for reads</b> driven by changing input: only the latest result matters and stale requests should be cancelled.' },
      { name: 'concatMap', when: 'Writes that must all happen, in order (autosave, queue of edits).' },
      { name: 'exhaustMap', when: 'User actions that must not double-fire while running (submit, login, pay).' },
      { name: 'mergeMap', when: 'Independent jobs where parallelism is wanted; always add a concurrency limit when the source is large.' },
      { name: 'No operator: signals/resource', when: 'If the whole thing is "load X when signal changes", <code>resource</code>/<code>httpResource</code> already apply switchMap semantics for you.' },
    ],
  },
  decide: {
    title: 'Which flattening operator?', start: 'q1',
    nodes: {
      q1: { q: 'Is the job a write/side effect that must not be cancelled midway?', a: [['Yes', 'q2'], ['No, it is a read', 'q3']] },
      q2: { q: 'Must extra requests during a running one be dropped (double-submit protection)?', a: [['Yes, drop them', 'rExhaust'], ['No, run them all in order', 'rConcat']] },
      q3: { q: 'Does only the latest result matter (typing, selected id)?', a: [['Yes', 'rSwitch'], ['No, I need every result', 'q4']] },
      q4: { q: 'Must results keep the input order?', a: [['Yes', 'rConcat'], ['No, parallel is fine', 'rMerge']] },
      rSwitch: { r: 'switchMap', why: 'Cancels the previous request and keeps only the latest. Combine with <code>debounceTime</code> and <code>distinctUntilChanged</code> for typed input.' },
      rExhaust: { r: 'exhaustMap', why: 'Ignores new triggers until the current job finishes; ideal for submit buttons.' },
      rConcat: { r: 'concatMap', why: 'Queues jobs and runs them one after another, in order.' },
      rMerge: { r: 'mergeMap (with a concurrency limit)', why: 'Runs jobs in parallel; <code>mergeMap(fn, 3)</code> caps parallelism.' },
    },
  },

  cost: {
    intro: 'A <b>load budget</b> for a search box: how many HTTP requests one typed query causes under different operator choices. Fewer requests mean lower server cost and faster perceived results.',
    measure: { suffix: ' req', per: ' per search', unit: 'req' },
    inputs: [
      { id: 'chars', label: 'Characters typed per query', min: 2, max: 40, val: 12, unit: '' },
      { id: 'pauses', label: 'Pauses longer than the debounce (typing bursts)', min: 1, max: 10, val: 2, unit: '' },
      { id: 'dupes', label: 'Repeated values (%), e.g. backspace and retype', min: 0, max: 50, val: 15, unit: '%' },
    ],
    plans: [
      { name: 'mergeMap, no debounce', note: 'a request per keystroke, all completing', items: [
        { label: 'Requests (one per character)', unit: 'req', price: 1, qty: v => v.chars },
      ] },
      { name: 'switchMap, no debounce', note: 'requests still sent, old ones cancelled', items: [
        { label: 'Requests started (server may still do work)', unit: 'req', price: 1, qty: v => v.chars },
      ] },
      { name: 'debounceTime + distinctUntilChanged + switchMap', note: 'only settled, changed text is sent', items: [
        { label: 'Requests after debounce and de-duplication', unit: 'req', price: 1, qty: v => v.pauses * (1 - v.dupes / 100) },
      ] },
    ],
    tips: [
      'Debounce typed input at 250 to 400 ms and add <code>distinctUntilChanged()</code>.',
      'Require a minimum length (for example 2 characters) with <code>filter</code> before searching.',
      'Cancelling in the browser (<code>switchMap</code>) saves bandwidth but the server may still process the request: prefer to send fewer.',
      'Cache repeated queries with <code>shareReplay</code> or a keyed map to turn repeats into zero requests.',
    ],
  },

  playground: [
    {
      title: 'switchMap vs mergeMap vs concatMap vs exhaustMap',
      desc: 'Three clicks, 200 ms apart, each starts a 600 ms "request". Pick an operator and read the log to see which replies come back, in which order, and which requests are cancelled.',
      try: ['Run <b>switchMap</b>: requests 1 and 2 are cancelled; only reply 3 arrives.', 'Run <b>exhaustMap</b>: only request 1 is served; 2 and 3 never start.', 'Run <b>concatMap</b>: replies in order, total time about 1800 ms.', 'Change the inner delay of request 2 to 100 ms and run <b>mergeMap</b>: reply 2 overtakes 1.'],
      code: `import { Component, signal } from '@angular/core';
import { interval, timer } from 'rxjs';
import { map, take, tap, switchMap, mergeMap, concatMap, exhaustMap } from 'rxjs/operators';

const OPS: Record<string, any> = { switchMap, mergeMap, concatMap, exhaustMap };

@Component({
  selector: 'app-root',
  template: \`
    @for (m of modes; track m) { <button (click)="run(m)">{{ m }}</button> }
    @for (l of log(); track $index) { <div>{{ l }}</div> }
  \`,
})
export class App {
  modes = ['switchMap', 'mergeMap', 'concatMap', 'exhaustMap'];
  log = signal<string[]>([]);
  private t0 = 0;
  private say(s: string) { this.log.update(l => [...l, (Date.now() - this.t0) + ' ms  ' + s]); }

  run(mode: string) {
    this.log.set([mode + ':']);
    this.t0 = Date.now();
    const request = (n: number) => {
      this.say('start request ' + n);
      return timer(600).pipe(
        map(() => 'reply ' + n),
        tap({ unsubscribe: () => this.say('  request ' + n + ' CANCELLED') }),
      );
    };
    interval(200).pipe(take(3), map(i => i + 1), OPS[mode]((n: number) => request(n)))
      .subscribe((r: any) => this.say('  got ' + r));
  }
}`,
    },
    {
      title: 'Cold, share() and shareReplay()',
      desc: 'A cold source that counts how many times its producer ran. Two subscribers subscribe together; then a late one joins after the value arrived. See which variants cause a second run.',
      try: ['Cold: two subscribers = two producer runs.', '<code>share()</code>: one run for simultaneous subscribers, but the late one triggers a new run (source completed, so it resets).', '<code>shareReplay(1)</code>: one run, the late subscriber gets the cached value.'],
      code: `import { Component, signal } from '@angular/core';
import { timer } from 'rxjs';
import { map, tap, share, shareReplay } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  template: \`
    @for (v of variants; track v) { <button (click)="run(v)">{{ v }}</button> }
    <p>producer runs: <b>{{ runs() }}</b></p>
    @for (l of out(); track $index) { <div>{{ l }}</div> }
  \`,
})
export class App {
  variants = ['cold', 'share()', 'shareReplay(1)'];
  runs = signal(0);
  out = signal<string[]>([]);

  run(variant: string) {
    this.runs.set(0);
    this.out.set([variant + ':']);
    const say = (s: string) => this.out.update(o => [...o, s]);
    const base = timer(300).pipe(
      tap(() => this.runs.update(n => n + 1)),
      map(() => 'value #' + Math.floor(Math.random() * 100)),
    );
    const src = variant === 'cold' ? base : variant === 'share()' ? base.pipe(share()) : base.pipe(shareReplay(1));
    src.subscribe(v => say('A got ' + v));
    src.subscribe(v => say('B got ' + v));
    setTimeout(() => src.subscribe(v => say('late C got ' + v)), 700);
  }
}`,
    },
    {
      title: 'Retry, catchError and a BehaviorSubject with the async pipe',
      desc: 'A flaky "server" fails twice then succeeds. <code>retry</code> tries again with a delay; <code>catchError</code> gives a fallback if all attempts fail. The cart count is a <code>BehaviorSubject</code> rendered with the <code>async</code> pipe.',
      try: ['Press Load: watch attempts climb to 3 and succeed.', 'Set <code>retry count</code> to 1: the fallback message appears.', 'Add items: the BehaviorSubject updates the badge through <code>async</code>.'],
      code: `import { Component, signal } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { BehaviorSubject, defer, of, throwError } from 'rxjs';
import { retry, catchError } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  imports: [AsyncPipe],
  template: \`
    <button (click)="load()">Load</button>
    <p>attempts: {{ attempts() }} | result: <b>{{ result() }}</b></p>
    <button (click)="cart$.next(cart$.value + 1)">Add item</button>
    <p>Cart: {{ cart$ | async }}</p>
  \`,
})
export class App {
  attempts = signal(0);
  result = signal('-');
  cart$ = new BehaviorSubject(0);

  load() {
    this.attempts.set(0);
    this.result.set('loading...');
    defer(() => {
      this.attempts.update(a => a + 1);
      return this.attempts() < 3 ? throwError(() => new Error('503')) : of('ok after ' + this.attempts() + ' attempts');
    }).pipe(
      retry({ count: 2, delay: 400 }),
      catchError(err => of('fallback: server unavailable (' + err.message + ')')),
    ).subscribe(v => this.result.set(v));
  }
}`,
    },
  ],

  build: {
    intro: 'Build a robust typeahead search service in a CLI project: debounce, distinct, switchMap, retry, a shared stream and correct teardown, with a marble-style test.',
    arch: 'A <code>SearchService</code> (Subject + operator chain), a component that renders results with <code>toSignal</code>, and a test using virtual time.',
    steps: [
      { t: 'Create the project and service', d: 'The CLI scaffolds a standalone app; the service owns the stream.',
        shell: 'ng new rx-lab --style=css --ssr=false\ncd rx-lab\nng generate service search\nnpm ls rxjs' },
      { t: 'The operator chain', d: 'Errors are caught <b>inside</b> <code>switchMap</code> so the typeahead survives; the stream is shared with a bounded cache.',
        code: `// src/app/search.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, filter, map, retry, shareReplay, switchMap } from 'rxjs/operators';

export interface Hit { id: number; name: string; }

@Injectable({ providedIn: 'root' })
export class Search {
  private http = inject(HttpClient);
  private term$ = new Subject<string>();

  readonly results$ = this.term$.pipe(
    map(t => t.trim()),
    debounceTime(300),
    distinctUntilChanged(),
    filter(t => t.length >= 2),
    switchMap(t => this.http.get<Hit[]>('/api/search', { params: { q: t } }).pipe(
      retry({ count: 2, delay: 400 }),
      catchError(() => of([] as Hit[])),
    )),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  search(t: string) { this.term$.next(t); }
}` },
      { t: 'Consume it as a signal', d: '<code>toSignal</code> subscribes and unsubscribes with the component; no <code>ngOnDestroy</code>.',
        code: `// src/app/app.ts
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Search } from './search';

@Component({
  selector: 'app-root',
  template: \`
    <input (input)="svc.search($any($event.target).value)" placeholder="search..." />
    <ul>@for (h of hits(); track h.id) { <li>{{ h.name }}</li> }</ul>
  \`,
})
export class App {
  svc = inject(Search);
  hits = toSignal(this.svc.results$, { initialValue: [] });
}` },
      { t: 'Test with virtual time', d: 'Use <code>TestScheduler</code> so the 300 ms debounce costs no real time.',
        test: `// search.spec.ts
import { TestScheduler } from 'rxjs/testing';
import { debounceTime } from 'rxjs/operators';

it('debounce emits only the last value after a quiet gap', () => {
  const ts = new TestScheduler((actual, expected) => expect(actual).toEqual(expected));
  ts.run(({ cold, expectObservable }) => {
    const input = cold('a-b-c 400ms |', { a: 'a', b: 'ab', c: 'abc' });
    expectObservable(input.pipe(debounceTime(300))).toBe('304ms c 100ms |', { c: 'abc' });
  });
});` },
      { t: 'Check for leaks', d: 'Navigate away and back several times; no subscription should remain.',
        steps: '1. Open DevTools > Performance monitor > "JS event listeners" and "Heap".\n2. Navigate to the page and away 10 times.\n3. Confirm the counts return to baseline.\n4. Search the code for subscribe( calls: each one must be in takeUntilDestroyed, an async pipe, toSignal or complete by itself.' },
    ],
    verify: [
      'Typing quickly sends one request after the pause; DevTools shows earlier ones cancelled (if any started).',
      'Killing the API shows an empty list, not a frozen search box (error caught inside switchMap).',
      'No <code>subscribe</code> outside of <code>takeUntilDestroyed</code>, async pipe or <code>toSignal</code>.',
    ],
  },

  pitfalls: [
    { t: 'Nested subscribes', symptom: 'Callback pyramids, leaks, out-of-order data, impossible to cancel.', cause: 'Calling <code>subscribe</code> inside another <code>subscribe</code>.', fix: 'Flatten with <code>switchMap</code>/<code>concatMap</code>/<code>combineLatest</code> and subscribe once at the end (or use <code>toSignal</code>).' },
    { t: 'Forgetting to unsubscribe', symptom: 'Memory growth, duplicate handlers, callbacks firing after navigation.', cause: 'Long-lived Observable (<code>interval</code>, <code>valueChanges</code>, <code>fromEvent</code>) subscribed in a component with no stop rule.', fix: 'Use <code>takeUntilDestroyed()</code>, <code>async</code> pipe or <code>toSignal</code>.' },
    { t: 'catchError on the outer stream', symptom: 'After one failed request the search box never works again.', cause: 'The error terminates the outer chain; <code>catchError</code> there replaces the whole stream.', fix: 'Put <code>catchError</code> inside the <code>switchMap</code> on the inner Observable.' },
    { t: 'Wrong flattening operator', symptom: 'Double submits, out-of-order saves, cancelled POSTs, or flooding the API.', cause: 'switchMap for writes, mergeMap without limit, exhaustMap for must-run work.', fix: 'Choose by rule: read-latest = switch, ordered writes = concat, single-flight = exhaust, parallel = merge with limit.' },
    { t: 'Two HTTP calls from two subscribers', symptom: 'The network tab shows the same request twice.', cause: 'Cold Observable subscribed twice (often <code>async</code> pipe used twice in a template).', fix: '<code>shareReplay({ bufferSize: 1, refCount: true })</code>, or one <code>async</code> with <code>@let</code>/<code>as</code>, or convert to a signal once.' },
    { t: 'shareReplay(1) keeps a socket open forever', symptom: 'A websocket or interval keeps running after the last subscriber left.', cause: '<code>shareReplay(1)</code> without <code>refCount: true</code> never unsubscribes from the source.', fix: '<code>shareReplay({ bufferSize: 1, refCount: true })</code> or <code>share()</code>.' },
    { t: 'Using Subject as state', symptom: 'Late subscribers see no value; components need <code>.next()</code> before init.', cause: 'A plain <code>Subject</code> remembers nothing.', fix: 'Use a signal (or <code>BehaviorSubject</code>/<code>ReplaySubject(1)</code> in legacy code).' },
    { t: 'Plain field updated in subscribe (zoneless)', symptom: 'Data arrives (console shows it) but the screen does not change.', cause: 'No zone.js; a plain property is invisible to Angular.', fix: 'Write to a <code>signal</code>, use <code>toSignal</code> or the <code>async</code> pipe.' },
    { t: 'Side effects in map', symptom: 'Logging/loading flags fire unpredictably, twice, or never.', cause: '<code>map</code> and <code>tap</code> run per subscription; a cold source subscribed twice runs both again.', fix: 'Keep <code>map</code> pure; put side effects in <code>tap</code> sparingly and know how many subscribers exist.' },
  ],

  checklist: [
    'Each flattening operator is chosen deliberately (switch for reads, concat/exhaust for writes).',
    'Typed input is debounced, de-duplicated and length-filtered before hitting the network.',
    '<code>catchError</code>/<code>retry</code> sit on the <b>inner</b> Observable so the outer stream survives.',
    'Every long-lived <code>subscribe</code> has <code>takeUntilDestroyed</code>, an <code>async</code> pipe or <code>toSignal</code>.',
    'Subjects are private; the public API is <code>asObservable()</code> or a derived stream.',
    'Shared streams use <code>shareReplay({ bufferSize: 1, refCount: true })</code> deliberately.',
    'No nested subscribes; no <code>subscribe</code> inside <code>tap</code>.',
    'Imports come from <code>\'rxjs\'</code> (not the deprecated operators path) and chains use <code>pipe()</code>.',
    'Streams that produce UI state end in a signal or <code>async</code> pipe, not a plain field.',
  ],
  quiz: [
    { q: 'What does an Observable do until you subscribe?', a: ['Runs eagerly', 'Nothing: it is lazy', 'Caches the first value', 'Throws'], c: 1, why: 'Observables are lazy recipes; the producer starts on subscribe (for cold ones, per subscriber).' },
    { q: 'A user types "a", "ab", "abc" quickly. Which operator keeps only the latest request and cancels the earlier ones?', a: ['mergeMap', 'concatMap', 'switchMap', 'exhaustMap'], c: 2, why: 'switchMap unsubscribes the previous inner Observable when a new outer value arrives.' },
    { q: 'Which operator is best for a "Pay now" button so double clicks do not send two payments?', a: ['switchMap', 'exhaustMap', 'mergeMap', 'map'], c: 1, why: 'exhaustMap ignores new clicks while the current request runs.' },
    { q: 'Two components subscribe to the same <code>http.get()</code> Observable. How many requests are sent?', a: ['One', 'Two (cold)', 'Zero', 'Depends on the zone'], c: 1, why: 'HttpClient Observables are cold; each subscription starts a request unless you share.' },
    { q: 'Where should <code>catchError</code> go in a typeahead so it keeps working after a failure?', a: ['At the end of the outer pipe', 'Inside the switchMap inner pipe', 'Before debounceTime', 'In ngOnDestroy'], c: 1, why: 'An error ends the stream it passes through; handling it on the inner stream keeps the outer one alive.' },
    { q: 'What does a <code>BehaviorSubject</code> give a late subscriber?', a: ['Nothing', 'Only future values', 'The latest value immediately', 'The full history'], c: 2, why: 'It always holds a current value and replays it, unlike a plain Subject.' },
    { q: 'What does <code>shareReplay(1)</code> do compared with <code>share()</code>?', a: ['Nothing different', 'Replays the last value to late subscribers', 'Cancels the source', 'Makes it cold'], c: 1, why: 'It caches the latest value; add refCount: true to avoid keeping the source alive forever.' },
    { q: 'Which is the preferred way to stop a component subscription in modern Angular?', a: ['setTimeout', 'takeUntilDestroyed() or toSignal/async pipe', 'Ignore it', 'unsubscribe in ngDoCheck'], c: 1, why: 'These tie the subscription to the component lifetime automatically.' },
  ],
  related: ['rxjs-interop', 'resource', 'signals', 'http-client', 'ref-rxjs'],
});

BOOK.add({
  id: 'rxjs-interop', part: 4, order: 2, icon: '🔀', minutes: 40,
  title: 'Signals ↔ RxJS interop',
  tagline: 'toSignal, toObservable, takeUntilDestroyed, outputFromObservable: use signals for state and RxJS for events and streams, and convert at the edge.',
  summary: 'Angular ships a small package, <code>@angular/core/rxjs-interop</code>, that connects the two reactive worlds. <code>toSignal()</code> turns an Observable into a signal (for templates and computeds); <code>toObservable()</code> turns a signal into an Observable (to apply operators like <code>debounceTime</code>); <code>takeUntilDestroyed()</code> ends subscriptions with the component; <code>outputFromObservable()</code> / <code>outputToObservable()</code> bridge component outputs. The rule of thumb: <b>signals for state, RxJS for events and streams</b>.',
  analogy: 'Signals are the <b>scoreboard</b> (always shows the current number, readable at a glance). RxJS is the <b>commentator\'s radio feed</b> (things happening over time, with the power to delay, merge or cancel). The interop helpers are the <b>cable that hooks the radio to the scoreboard</b>: the feed updates the board, and the board can be listened to as a feed.',
  points: [
    '<code>toSignal(obs$, { initialValue })</code> subscribes <b>immediately</b>, unsubscribes when the owner is destroyed, and gives a signal of the latest value. Without <code>initialValue</code> the type includes <code>undefined</code>.',
    'An Observable error is <b>stored and re-thrown when the signal is read</b>. Handle errors (<code>catchError</code>) before converting.',
    '<code>requireSync: true</code> tells Angular the Observable emits synchronously (<code>BehaviorSubject</code>, <code>of</code>): the signal never holds <code>undefined</code>, and it throws if the source does not.',
    '<code>toObservable(sig)</code> is built on an <b>effect</b>: it emits the current value, then the <b>latest</b> value after each change, asynchronously and coalesced (writes in the same tick produce one emission).',
    'Both need an <b>injection context</b> (or <code>{ injector }</code>). <code>toSignal</code> must <b>not</b> be called inside a reactive context (a <code>computed</code> or <code>effect</code>): it would subscribe again each time.',
    '<code>takeUntilDestroyed()</code> replaces <code>Subject + takeUntil + ngOnDestroy</code> for manual subscriptions.',
    '<code>async</code> pipe still works and is fine; <code>toSignal</code> is better when you also want to <b>compute from</b> the value or read it in TypeScript.',
    'For "load when X changes", prefer <code>rxResource</code> / <code>httpResource</code>; use interop when you need RxJS time operators in the middle.',
  ],
  read: [
    { h: 'The boundary: where each tool is strong', p: `
      <table><tr><th>Concern</th><th>Signal</th><th>Observable</th></tr>
      <tr><td>Has a value right now</td><td>Always</td><td>Not necessarily (may not have emitted)</td></tr>
      <tr><td>Read synchronously</td><td><code>sig()</code></td><td>No (subscribe, or <code>.value</code> only on BehaviorSubject)</td></tr>
      <tr><td>Glitch-free derived values</td><td><code>computed</code></td><td><code>combineLatest</code> can emit intermediate combinations</td></tr>
      <tr><td>Time: debounce, throttle, delay</td><td>No</td><td>Yes</td></tr>
      <tr><td>Cancellation, retry, back-off</td><td>No (resource gives some)</td><td>Yes</td></tr>
      <tr><td>Multiple values over time (events)</td><td>Only the latest is visible</td><td>Every value is delivered</td></tr>
      <tr><td>Completion and errors</td><td>No concept</td><td>Part of the contract</td></tr>
      <tr><td>Template binding</td><td>Direct <code>sig()</code></td><td><code>async</code> pipe</td></tr></table>
      <p><b>Rule of thumb:</b> if you want <i>the current value</i> (state, form content, "selected id"), it is a signal. If you want <i>each thing that happened</i> or need time/cancellation (clicks, keystrokes, messages, requests), it is an Observable. A signal <b>drops intermediate values</b> by design; an Observable delivers them all. Pick based on whether losing intermediate values is acceptable.</p>
      <p>Typical flow: <b>signal → Observable (time logic) → signal</b>. Keep the RxJS part as small as possible and short-lived.</p>` },
    { h: 'toSignal(): Observable to signal', p: `
      <pre><code>import { toSignal } from '@angular/core/rxjs-interop';

export class Dashboard {
  private api = inject(Api);

  // 1) with an initial value: Signal&lt;Stats[]&gt;
  stats = toSignal(this.api.stats$, { initialValue: [] });

  // 2) without: Signal&lt;User | undefined&gt; until the first emission
  user = toSignal(this.api.user$);

  // 3) synchronous source: Signal&lt;number&gt;, never undefined
  cartCount = toSignal(this.cart.count$, { requireSync: true });   // count$ is a BehaviorSubject

  // 4) derive in TypeScript like any signal
  hasStats = computed(() =&gt; this.stats().length &gt; 0);
}</code></pre>
      <table><tr><th>Option</th><th>Meaning</th></tr>
      <tr><td><code>initialValue</code></td><td>Value before the first emission; removes <code>undefined</code> from the type.</td></tr>
      <tr><td><code>requireSync</code></td><td>Observable must emit synchronously on subscribe; otherwise a runtime error (NG0601). Mutually exclusive with <code>initialValue</code>.</td></tr>
      <tr><td><code>injector</code></td><td>Use outside an injection context (e.g. in a method).</td></tr>
      <tr><td><code>manualCleanup</code></td><td>Do not tie to the owner's destroy; the subscription lasts until the Observable completes. Use for module-level/global streams.</td></tr>
      <tr><td><code>equal</code></td><td>Equality for the resulting signal (like computed).</td></tr>
      <tr><td><code>debugName</code></td><td>Name in dev tools.</td></tr></table>
      <p><b>How it works inside:</b> <code>toSignal</code> creates a signal holding a small state object (<i>no value yet</i>, <i>value</i>, or <i>error</i>), subscribes to the Observable straight away and updates that state on <code>next</code>/<code>error</code>. The returned signal is a <code>computed</code> over it: it returns the value, the <code>initialValue</code> if nothing emitted, or <b>throws the stored error</b>. It registers an <code>onDestroy</code> on the current <code>DestroyRef</code> that unsubscribes. When the Observable completes, the signal keeps the last value.</p>
      <p class="note"><b>Never</b> call <code>toSignal</code> inside a <code>computed</code>, <code>effect</code> or a template method: each evaluation would create another subscription (Angular throws in dev mode). Create it once as a field and read it anywhere.</p>` },
    { h: 'toObservable(): signal to Observable', p: `
      <pre><code>import { toObservable } from '@angular/core/rxjs-interop';

term = signal('');

results = toSignal(
  toObservable(this.term).pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap(t =&gt; t.length &lt; 2 ? of([]) : this.api.search(t)),
  ),
  { initialValue: [] },
);</code></pre>
      <p><b>How it works inside:</b> <code>toObservable</code> creates a <code>ReplaySubject(1)</code> and an <b>effect</b> that reads the signal and pushes each value into the subject; it completes when the injector is destroyed. Consequences:</p>
      <ul>
        <li><b>Asynchronous:</b> emissions happen when effects run (during the next change-detection flush), not inside <code>set()</code>.</li>
        <li><b>Coalesced:</b> three <code>set()</code> calls in one tick produce <b>one</b> emission with the last value. Signals drop intermediate values; if you need every event, model it as a <code>Subject</code>, not a signal.</li>
        <li><b>Replays the current value</b> to new subscribers (ReplaySubject), starting with the value present at the first effect run.</li>
        <li><b>Equality applies:</b> setting an equal value does not emit.</li>
        <li><b>Errors:</b> if reading the signal throws (a computed that throws), the Observable errors.</li>
      </ul>
      <p>This is why the pair <b>toObservable → operators → toSignal</b> is the standard way to put <code>debounceTime</code> on a signal. For simple "load on change" you may not need it at all: use <code>resource</code>.</p>` },
    { h: 'takeUntilDestroyed(): stop manual subscriptions', p: `
      <pre><code>export class Ticker {
  private destroyRef = inject(DestroyRef);

  constructor() {
    // in an injection context: no argument needed
    interval(1000).pipe(takeUntilDestroyed()).subscribe(n =&gt; this.count.set(n));
  }

  start() {
    // outside an injection context: pass the DestroyRef
    timer(0, 5000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() =&gt; this.poll());
  }
}</code></pre>
      <p>Inside, it is <code>takeUntil(destroyed$)</code> where <code>destroyed$</code> emits when the <code>DestroyRef</code> callback fires. Put it <b>last</b> in the pipe (before <code>subscribe</code>) so it also ends operators like <code>switchMap</code>'s inner streams. Works in components, directives, pipes and services (the service's injector must be destroyed to trigger, root services live as long as the app).</p>
      <p>If you can express the result as a signal, <code>toSignal</code> is shorter: no <code>subscribe</code> at all.</p>` },
    { h: 'Outputs and RxJS', p: `
      <pre><code>import { outputFromObservable, outputToObservable } from '@angular/core/rxjs-interop';

export class SearchBox {
  private term$ = new Subject&lt;string&gt;();
  // an output whose emissions come from a stream
  searched = outputFromObservable(this.term$.pipe(debounceTime(300), distinctUntilChanged()));
  type(v: string) { this.term$.next(v); }
}

// consuming an output as an Observable (e.g. with createComponent or in tests)
const searched$ = outputToObservable(componentRef.instance.searched);</code></pre>
      <ul>
        <li><code>outputFromObservable(obs$)</code> must be called in an injection context (field initialiser). Each parent listener subscribes to <code>obs$</code>; it unsubscribes when the component is destroyed. Subscribing to the output after destroy throws (NG0953).</li>
        <li><code>outputToObservable(ref)</code> completes when the owning component is destroyed.</li>
        <li><b>Why not <code>EventEmitter</code>?</b> A plain <code>output()</code> is not an Observable on purpose (it avoids operators and subscription leaks). When you do want operators, use these two helpers.</li>
      </ul>` },
    { h: 'async pipe vs toSignal', p: `
      <table><tr><th></th><th><code>| async</code></th><th><code>toSignal</code></th></tr>
      <tr><td>Subscribes</td><td>When the view renders (and per use of the pipe!)</td><td>When the field is created</td></tr>
      <tr><td>Unsubscribes</td><td>View destroyed</td><td>Owner destroyed</td></tr>
      <tr><td>Value before first emission</td><td><code>null</code></td><td><code>initialValue</code> / <code>undefined</code></td></tr>
      <tr><td>Use value in TypeScript</td><td>No (only in template)</td><td>Yes: <code>computed</code>, effects, methods</td></tr>
      <tr><td>Errors</td><td>Thrown into the template/ErrorHandler</td><td>Thrown when the signal is read</td></tr>
      <tr><td>Two uses of the same Observable</td><td>Two subscriptions unless shared</td><td>One subscription, any number of readers</td></tr>
      <tr><td>Zoneless / OnPush</td><td>Works (marks view)</td><td>Works (signal)</td></tr></table>
      <p><b>Guideline:</b> new code → <code>toSignal</code> and read the signal in the template. The async pipe is perfectly fine in existing code and for one-off display of a stream; use <code>@if (user$ | async; as user)</code> or <code>@let</code> to avoid subscribing multiple times.</p>` },
    { h: 'Pattern: search as you type', p: `
      <pre><code>@Component({ /* ... */ })
export class Search {
  private api = inject(Api);
  term = signal('');                                         // state

  results = toSignal(
    toObservable(this.term).pipe(                            // signal -&gt; stream
      debounceTime(300),
      map(t =&gt; t.trim()),
      distinctUntilChanged(),
      switchMap(t =&gt; t.length &lt; 2 ? of([] as Hit[]) : this.api.search(t).pipe(
        catchError(() =&gt; of([] as Hit[])),                    // keep the stream alive
      )),
    ),
    { initialValue: [] as Hit[] },                           // stream -&gt; signal
  );
}</code></pre>
      <p><b>Approaches compared:</b></p>
      <table><tr><th>Approach</th><th>Code size</th><th>Debounce</th><th>Cancels stale</th><th>Loading/error</th></tr>
      <tr><td>toObservable → switchMap → toSignal (above)</td><td>Small</td><td>Yes</td><td>Yes</td><td>Hand-made</td></tr>
      <tr><td><code>httpResource</code> + a debounced term signal</td><td>Smallest</td><td>Via a debounce helper</td><td>Yes (abort)</td><td>Built in</td></tr>
      <tr><td><code>rxResource</code> with <code>stream</code></td><td>Small</td><td>Operators inside <code>stream</code> don't debounce params; debounce first</td><td>Yes</td><td>Built in</td></tr>
      <tr><td>Reactive form control <code>valueChanges</code> pipeline</td><td>Medium</td><td>Yes</td><td>Yes</td><td>Hand-made</td></tr>
      <tr><td>Manual subscribe + Subject</td><td>Large</td><td>Yes</td><td>Yes</td><td>Hand-made; easy to leak</td></tr></table>` },
    { h: 'Patterns: polling and websockets', p: `
      <pre><code>// Polling: every 5 s, but stop while the tab is hidden, back off on errors
poll$ = timer(0, 5000).pipe(
  filter(() =&gt; !document.hidden),
  exhaustMap(() =&gt; this.api.status().pipe(retry({ count: 2, delay: 1000 }))),   // never overlap calls
);
status = toSignal(this.poll$, { initialValue: null });

// WebSocket with reconnect: RxJS shines here
messages$ = webSocket&lt;Msg&gt;('wss://example.test/chat').pipe(
  retry({ delay: (err, i) =&gt; timer(Math.min(30000, 1000 * 2 ** i)) }),         // exponential back-off
  share(),                                                                       // one socket for all readers
);
lastMessage = toSignal(this.messages$);                                          // latest message
history = toSignal(this.messages$.pipe(scan((all, m) =&gt; [...all, m], [] as Msg[])), { initialValue: [] });</code></pre>
      <ul>
        <li><b>Polling:</b> use <code>exhaustMap</code> so a slow response never overlaps the next tick; <code>timer(0, ms)</code> fires immediately then repeatedly. The same can be done with <code>rxResource</code> whose <code>stream</code> is the poll Observable.</li>
        <li><b>WebSocket:</b> <code>webSocket()</code> from <code>rxjs/webSocket</code> gives a Subject-like wrapper; add reconnect (<code>retry</code> with delay function) and share one connection. A signal only shows the <b>latest</b> message: if every message matters, accumulate with <code>scan</code> or keep a Subject for events.</li>
        <li><b>Server-sent events:</b> wrap <code>EventSource</code> in <code>new Observable</code> with a teardown that calls <code>close()</code>.</li>
      </ul>` },
    { h: 'Rules of thumb and gotchas', p: `
      <ul>
        <li><b>State as signals.</b> Services expose readonly signals; use <code>toSignal</code> only at the boundary where data enters from a stream.</li>
        <li><b>Events as Observables/Subjects</b> when you need operators; otherwise plain methods and <code>output()</code>.</li>
        <li><b>Convert once.</b> Do not bounce signal → Observable → signal → Observable. One conversion pair per pipeline.</li>
        <li><b>Initial value matters:</b> give <code>toSignal</code> an <code>initialValue</code> so templates do not need null checks.</li>
        <li><b>Errors:</b> <code>catchError</code> before <code>toSignal</code>, or the read of the signal throws and can break a template.</li>
        <li><b>Injection context:</b> create conversions in constructors/field initialisers; in methods pass <code>{ injector }</code>.</li>
        <li><b>SSR:</b> a stream that never emits on the server leaves a signal at its initial value; use <code>pendingUntilEvent()</code> (interop operator) to hold app stability until the first event when SSR should wait.</li>
        <li><b>Testing:</b> converting to signals often makes tests simpler: flush with <code>TestBed.tick()</code> and read the signal.</li>
        <li><b>Do not</b> use <code>effect</code> + <code>subscribe</code> to hand-convert; the helpers handle cleanup, equality and error state.</li>
      </ul>` },
  ],
  terms: [
    ['rxjs-interop', 'The package <code>@angular/core/rxjs-interop</code> holding <code>toSignal</code>, <code>toObservable</code>, <code>takeUntilDestroyed</code>, <code>outputFromObservable</code>, <code>outputToObservable</code>, <code>rxResource</code>, <code>pendingUntilEvent</code>.'],
    ['toSignal', 'Subscribes to an Observable now and exposes its latest value as a read-only signal; unsubscribes with the owner.'],
    ['toObservable', 'Exposes a signal as an Observable that emits its latest values (via an effect, coalesced and asynchronous).'],
    ['initialValue', 'toSignal option: value used before the Observable emits; removes <code>undefined</code> from the type.'],
    ['requireSync', 'toSignal option asserting the Observable emits synchronously on subscribe.'],
    ['manualCleanup', 'toSignal option: do not auto-unsubscribe on destroy; the subscription ends when the Observable completes.'],
    ['takeUntilDestroyed', 'Operator that completes a stream when a <code>DestroyRef</code> (component, service, directive) is destroyed.'],
    ['DestroyRef', 'Injectable handle with <code>onDestroy(cb)</code>; the owner\'s lifecycle hook for cleanup.'],
    ['outputFromObservable', 'Creates a component output whose emissions come from an Observable.'],
    ['outputToObservable', 'Converts an output ref into an Observable that completes when the component is destroyed.'],
    ['Injection context', 'Code running where <code>inject()</code> is allowed; needed by <code>toSignal</code>, <code>toObservable</code>, <code>takeUntilDestroyed</code> unless you pass an injector or DestroyRef.'],
    ['Coalescing', 'Several synchronous signal writes produce a single downstream emission carrying the last value.'],
    ['pendingUntilEvent', 'Operator that keeps the app "unstable" (SSR waits) until the Observable emits, completes or errors.'],
    ['exhaustMap polling', 'Pattern: <code>timer(0, n).pipe(exhaustMap(call))</code> so a slow call never overlaps the next tick.'],
    ['Back-off', 'Increasing delay between retries, often <code>retry({ delay: (e, i) =&gt; timer(2 ** i * 500) })</code>.'],
    ['async pipe', 'Template pipe that subscribes to an Observable, renders the latest value and unsubscribes on destroy.'],
  ],
  links: [
    ['angular.dev: RxJS interop with Angular signals', 'https://angular.dev/ecosystem/rxjs-interop'],
    ['angular.dev: takeUntilDestroyed', 'https://angular.dev/ecosystem/rxjs-interop/take-until-destroyed'],
    ['angular.dev: Output interop', 'https://angular.dev/ecosystem/rxjs-interop/output-interop'],
    ['rxjs.dev: retry', 'https://rxjs.dev/api/index/function/retry'],
    ['rxjs.dev: webSocket', 'https://rxjs.dev/api/webSocket/webSocket'],
    ['angular.dev: Signals', 'https://angular.dev/guide/signals'],
  ],

  arch: [
    {
      id: 'bridge', title: 'Signal to stream to signal', vb: [360, 590],
      desc: 'A typed term lives in a <b>signal</b>. <code>toObservable</code> turns it into a stream (via an effect), RxJS operators debounce and cancel, an API call runs, and <code>toSignal</code> hands the result back to the template. Use the scenarios to see debouncing and errors.',
      normal: 'Normal day: typing bursts are debounced, one request per settled term.',
      labels: { sent: 'keystrokes', done: 'results shown', waiting: 'waiting', retry: 'retries', dlq: 'dropped / recovered', failed: 'lost' },
      zones: [{ label: 'RxJS world', x: 8, y: 142, w: 344, h: 270, tone: 'net' }],
      nodes: [
        { id: 'key', label: 'Typing', sub: 'user input', icon: '⌨️', x: 180, y: 34, kind: 'source', rate: 2,
          info: { what: 'Each keystroke calls <code>term.set(value)</code>.' } },
        { id: 'sig', label: 'term signal', sub: 'state', icon: '📡', x: 180, y: 105, conc: 6, cap: 20,
          info: { what: 'The signal holds the <b>current</b> text. Intermediate values can be skipped.', see: 'signals' } },
        { id: 'tob', label: 'toObservable', sub: 'effect-based', icon: '🔀', x: 180, y: 180, conc: 4, cap: 10,
          info: { what: 'An effect pushes the signal\'s latest value into a ReplaySubject(1). Emits on the next flush, coalescing writes made in the same tick.' } },
        { id: 'deb', label: 'debounceTime', sub: 'wait 300 ms', icon: '⏱️', x: 180, y: 255, conc: 1, cap: 2, maxWait: 2,
          info: { what: 'Emits only after the input has been quiet for 300 ms; earlier values are discarded.', cost: 'Cuts requests dramatically.' } },
        { id: 'sw', label: 'switchMap', sub: 'cancel previous', icon: '🔁', x: 180, y: 330, conc: 2, cap: 4,
          info: { what: 'Starts the request for the settled term and cancels the previous one.', how: ['Put <code>catchError</code> inside, so one failure does not end the stream'] } },
        { id: 'api', label: 'Search API', sub: 'HttpClient', icon: '🌐', x: 180, y: 405, kind: 'ext', conc: 3, cap: 2,
          info: { what: 'The backend request. Cancelled by unsubscribe when switchMap moves on.' } },
        { id: 'tsg', label: 'toSignal', sub: 'initialValue: []', icon: '📥', x: 180, y: 470, conc: 6, cap: 20,
          info: { what: 'Subscribes once, stores the latest result in a signal, unsubscribes on destroy. Errors would be re-thrown on read, so recover first.' } },
        { id: 'tpl', label: 'Template', sub: 'results()', icon: '🖥️', x: 180, y: 540, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'Reads <code>results()</code> like any signal; no async pipe.' } },
        { id: 'drop', label: 'Debounced', sub: 'discarded values', icon: '🗑️', x: 295, y: 180, kind: 'dlq', queue: true, qmax: 40, w: 96,
          info: { what: 'Keystrokes that were superseded before the quiet period ended. This is the saving.' } },
        { id: 'rec', label: 'catchError', sub: 'fallback []', icon: '🩹', x: 295, y: 330, kind: 'dlq', queue: true, qmax: 20, w: 96,
          info: { what: 'Request failed; the inner stream recovers with an empty list so the search box keeps working.' } },
      ],
      links: [
        { from: 'key', to: 'sig', label: 'set' },
        { from: 'sig', to: 'tob' },
        { from: 'tob', to: 'deb' },
        { from: 'deb', to: 'sw' },
        { from: 'sw', to: 'api', sync: true, label: 'GET' },
        { from: 'api', to: 'tsg' },
        { from: 'tsg', to: 'tpl' },
        { from: 'tob', to: 'drop', fail: true, label: 'debounced' },
        { from: 'sw', to: 'rec', fail: true, label: 'error' },
      ],
      scenarios: [
        { id: 'burst', label: 'Fast typist ×3', load: 3, desc: '<b>Typing is 3× faster.</b> The debounce stage rejects most values (right red box "Debounced"): only the settled term reaches the API. Without debounce each keystroke would be a request.' },
        { id: 'slowapi', label: 'API slow', slow: { api: 0.2 }, desc: '<b>The backend is slow.</b> switchMap cancels outdated requests so results never arrive out of order; the template keeps showing the previous results until the latest answers.' },
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>The API is unreachable.</b> The error is caught <b>inside</b> the switchMap (red "catchError"), so the stream survives and the list shows the fallback; the box still works when the API returns.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A keystroke through the bridge', diagram: 'bridge',
      steps: [
        { t: 'Write the signal', links: ['key>sig'], d: '<p>The input handler runs <code>term.set(text)</code>. The signal bumps its version; consumers (including the effect inside <code>toObservable</code>) are marked dirty.</p>' },
        { t: 'The effect forwards the latest value', links: ['sig>tob'], d: '<p>On the next flush the internal effect reads the signal and calls <code>subject.next(value)</code>. If the user typed three letters in that tick, only the last is forwarded (coalescing).</p>', tip: 'Signals describe state, not every event.' },
        { t: 'debounceTime waits', links: ['tob>deb', 'tob>drop'], d: '<p>Each value restarts a 300 ms timer. If another value arrives first, the earlier one is dropped. Only after a quiet gap does a value pass.</p>' },
        { t: 'switchMap starts the request', links: ['deb>sw', 'sw>api'], d: '<p>The settled term starts an <code>HttpClient</code> call. If an earlier request is still running it is <b>unsubscribed</b> (the browser aborts it).</p>' },
        { t: 'Result flows back', links: ['api>tsg'], d: '<p>The response is emitted; <code>toSignal</code> stores it as the new value (<code>initialValue</code> was <code>[]</code> until now).</p>' },
        { t: 'Template re-renders', links: ['tsg>tpl'], d: '<p>Views that read <code>results()</code> are marked dirty and updated in the next tick, with no <code>async</code> pipe and no manual subscription.</p>' },
        { t: 'Failure path', links: ['sw>rec'], d: '<p>If the request fails, <code>catchError</code> inside <code>switchMap</code> emits <code>[]</code> instead. The outer stream is untouched; the next keystroke works normally.</p>', warn: 'Without catchError the error would end the stream and make <code>toSignal</code> throw on read.' },
      ],
    },
  ],

  options: {
    intro: 'Realistic ways to connect async sources to a signal-based UI. The <b>recommended default</b> is the one that uses the least RxJS that still meets the requirement.',
    cols: ['', 'resource / httpResource', 'toObservable → RxJS → toSignal', 'rxResource', 'async pipe', 'Manual subscribe + takeUntilDestroyed'],
    rows: [
      ['Best for', '"Load when signals change"', 'Debounce / throttle / combine on signal values', 'Observable data layers, streams', 'Existing Observable code', 'Side effects without UI value'],
      ['Time operators', 'No (debounce the param)', '<b>Yes</b>', 'Yes (inside stream)', 'Yes (upstream)', 'Yes'],
      ['Cancels stale work', 'Yes (abort)', 'With switchMap', 'Yes', 'With switchMap', 'With switchMap'],
      ['Loading / error state', 'Built in', 'Hand-made', 'Built in', 'Hand-made', 'Hand-made'],
      ['Unsubscribe', 'Automatic', 'Automatic (toSignal)', 'Automatic', 'Automatic', '<code>takeUntilDestroyed()</code>'],
      ['Value in TypeScript', 'Yes', 'Yes', 'Yes', 'No', 'Via callback'],
      ['Boilerplate', 'Lowest', 'Low', 'Low', 'Low', 'Medium'],
    ],
    best: [
      { name: 'resource / httpResource', when: '<b>Recommended default</b> for loading data driven by signals.' },
      { name: 'toObservable → operators → toSignal', when: 'You need <code>debounceTime</code>, <code>throttle</code>, <code>combineLatest</code> or retry logic on a signal.' },
      { name: 'rxResource', when: 'The data comes as an Observable stream and you want status/error signals for free.' },
      { name: 'async pipe', when: 'A stream is only displayed once in a template and you do not need the value in code.' },
      { name: 'subscribe + takeUntilDestroyed', when: 'Fire-and-forget reactions (logging, analytics, calling an imperative API) with no value to render.' },
    ],
  },
  decide: {
    title: 'Signal or Observable at this spot?', start: 'q1',
    nodes: {
      q1: { q: 'Is this the <b>current value</b> of something shown in the UI (state)?', a: [['Yes', 'q2'], ['No, it is a series of events or messages', 'q3']] },
      q2: { q: 'Does it come from an Observable you cannot change (HttpClient, valueChanges, a store)?', a: [['Yes', 'rToSignal'], ['No', 'rSignal']] },
      q3: { q: 'Do you need time logic (debounce, throttle, retry, cancel previous)?', a: [['Yes', 'q4'], ['No, just react to each event', 'rOutput']] },
      q4: { q: 'Is the starting point a signal (for example a search term)?', a: [['Yes', 'rBridge'], ['No, it is a DOM event, Subject or socket', 'rStream']] },
      rToSignal: { r: 'toSignal(obs$, { initialValue })', why: 'Subscribe once at the boundary, read it like any signal. Handle errors before converting.' },
      rSignal: { r: 'signal() / computed()', why: 'Plain state needs no Observable.' },
      rOutput: { r: 'A method or output()', why: 'No operators needed. Use <code>outputFromObservable</code> only if a stream feeds the output.' },
      rBridge: { r: 'toObservable → operators → toSignal (or a resource)', why: 'Bridge only for the time logic, then return to a signal.' },
      rStream: { r: 'Keep it in RxJS (Subject / fromEvent / webSocket) and convert the result with toSignal', why: 'Streams with time semantics belong in RxJS; expose the outcome as a signal.' },
    },
  },

  cost: {
    intro: 'A <b>request budget</b> for a real-time dashboard. Compare how many HTTP calls and wasted seconds different data-update strategies cost per user session.',
    measure: { suffix: ' req', per: ' per session', unit: 'req' },
    inputs: [
      { id: 'mins', label: 'Minutes the dashboard stays open', min: 1, max: 480, val: 30, log: true, unit: 'min' },
      { id: 'every', label: 'Poll interval', min: 1, max: 60, val: 5, unit: 's' },
      { id: 'hidden', label: 'Share of time the tab is hidden (%)', min: 0, max: 90, val: 40, unit: '%' },
      { id: 'changes', label: 'Real data changes per minute', min: 0, max: 30, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Naive polling', note: 'interval + subscribe, always on', items: [
        { label: 'Requests (every interval, even hidden)', unit: 'req', price: 1, qty: v => v.mins * 60 / v.every },
      ] },
      { name: 'Polling with visibility + exhaustMap', note: 'pauses when hidden, never overlaps', items: [
        { label: 'Requests while visible', unit: 'req', price: 1, qty: v => v.mins * 60 / v.every * (1 - v.hidden / 100) },
      ] },
      { name: 'WebSocket push (shared)', note: 'one connection; messages only on change', items: [
        { label: 'Connection setup', unit: 'req', price: 1, qty: v => 1 },
        { label: 'Messages received (changes)', unit: 'req', price: 0.1, qty: v => v.mins * v.changes },
      ] },
    ],
    tips: [
      'Pause polling when the tab is hidden (<code>document.hidden</code> / visibility events).',
      'Use <code>exhaustMap</code> for polling so slow responses never stack up.',
      'Prefer push (WebSocket/SSE) when updates are rare but must be instant.',
      'Share one connection for all readers with <code>share()</code> (with refCount).',
    ],
  },

  playground: [
    {
      title: 'toSignal, toObservable and coalescing',
      desc: 'A signal is bridged to an Observable (log in the Console). Press "set 3 times": three writes in one tick produce <b>one</b> emission. A ticking Observable is exposed with <code>toSignal</code>.',
      try: ['Press "set 3 times": the Console shows a single <code>toObservable emitted 3</code>.', 'Press "+1": each click emits once.', 'Remove <code>initialValue: 0</code> from <code>seconds</code> and see the <code>undefined</code> typing and "-" in the template.'],
      code: `import { Component, signal } from '@angular/core';
import { toSignal, toObservable } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { map } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="n.update(v => v + 1)">+1</button>
    <button (click)="three()">set 3 times</button>
    <p>n = {{ n() }} | seen by RxJS: {{ lastSeen() }}</p>
    <p>seconds (toSignal): <b>{{ seconds() }}</b></p>
  \`,
})
export class App {
  n = signal(0);
  lastSeen = signal(-1);
  seconds = toSignal(interval(1000).pipe(map(i => i + 1)), { initialValue: 0 });

  constructor() {
    toObservable(this.n).subscribe(v => {
      console.log('toObservable emitted', v);
      this.lastSeen.set(v);
    });
  }
  three() {
    this.n.set(10);
    this.n.set(11);
    this.n.set(12);   // only 12 is emitted
  }
}`,
    },
    {
      title: 'Search as you type: signal to RxJS to signal',
      desc: 'The full pipeline from the diagram: <code>toObservable</code> with <code>debounceTime</code>, <code>distinctUntilChanged</code> and <code>switchMap</code> into a fake API, then <code>toSignal</code>. The counters show how many requests were really made.',
      try: ['Type "coffee" quickly: keystrokes counts up, requests stays small.', 'Type "fail": the request errors and <code>catchError</code> returns an empty list; typing again still works.', 'Lower <code>debounceTime(400)</code> to 0 and compare the request counter.'],
      code: `import { Component, signal } from '@angular/core';
import { toSignal, toObservable } from '@angular/core/rxjs-interop';
import { of, throwError, timer } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, map, catchError, mergeMap, tap } from 'rxjs/operators';

const NAMES = ['coffee', 'cocoa', 'cold brew', 'tea', 'toast', 'cookie'];

@Component({
  selector: 'app-root',
  template: \`
    <input placeholder="type..." (input)="onType($any($event.target).value)" />
    <p>keystrokes: {{ keys() }} | requests: <b>{{ calls() }}</b></p>
    <ul>@for (r of results(); track r) { <li>{{ r }}</li> } @empty { <li>no results</li> }</ul>
  \`,
})
export class App {
  term = signal('');
  keys = signal(0);
  calls = signal(0);

  private api(q: string) {
    return timer(400).pipe(
      tap(() => this.calls.update(c => c + 1)),
      mergeMap(() => q === 'fail' ? throwError(() => new Error('500')) : of(NAMES.filter(n => n.includes(q)))),
    );
  }

  results = toSignal(
    toObservable(this.term).pipe(
      debounceTime(400),
      map(t => t.trim()),
      distinctUntilChanged(),
      switchMap(t => t.length < 2 ? of([] as string[]) : this.api(t).pipe(catchError(() => of([] as string[])))),
    ),
    { initialValue: [] as string[] },
  );

  onType(v: string) { this.keys.update(k => k + 1); this.term.set(v); }
}`,
    },
    {
      title: 'takeUntilDestroyed and outputFromObservable',
      desc: 'A child component starts an <code>interval</code> with <code>takeUntilDestroyed()</code> and exposes an output built from an Observable. Toggle the child: the Console shows the interval stops when it is destroyed.',
      try: ['Click "Toggle child" to destroy it: ticks stop and "child destroyed" logs.', 'Click "ping" in the child: the parent counter increases through the Observable-based output.', 'Remove <code>takeUntilDestroyed()</code> and toggle again: the ticks keep logging (a leak).'],
      code: `import { Component, signal, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed, outputFromObservable, toSignal } from '@angular/core/rxjs-interop';
import { Subject, interval } from 'rxjs';
import { map, scan } from 'rxjs/operators';

@Component({
  selector: 'app-child',
  template: \`<button (click)="clicks$.next()">ping</button> ticks: {{ ticks() }}\`,
})
export class Child {
  clicks$ = new Subject<void>();
  pinged = outputFromObservable(this.clicks$.pipe(scan(n => n + 1, 0)));
  ticks = signal(0);

  constructor() {
    interval(1000).pipe(takeUntilDestroyed()).subscribe(n => {
      console.log('child tick', n);
      this.ticks.set(n + 1);
    });
    inject(DestroyRef).onDestroy(() => console.log('child destroyed'));
  }
}

@Component({
  selector: 'app-root',
  imports: [Child],
  template: \`
    <button (click)="show.set(!show())">Toggle child</button>
    @if (show()) { <app-child (pinged)="pings.set($event)" /> }
    <p>pings seen by parent: {{ pings() }}</p>
  \`,
})
export class App {
  show = signal(true);
  pings = signal(0);
}`,
    },
  ],

  build: {
    intro: 'Build a live status panel: polling with visibility awareness, a WebSocket-style stream with reconnect, and a typeahead, all exposed to the template as signals.',
    arch: 'A <code>StatusService</code> with RxJS streams converted by <code>toSignal</code>, and a component that only reads signals. Tests use <code>TestBed.tick()</code> and fake timers.',
    steps: [
      { t: 'Create the project and service', d: 'The CLI makes a standalone app; add a service for the streams.',
        shell: 'ng new status-lab --style=css --ssr=false\ncd status-lab\nng generate service status' },
      { t: 'Polling that pauses when hidden', d: '<code>exhaustMap</code> prevents overlapping calls; <code>retry</code> absorbs blips; <code>catchError</code> keeps the poller alive.',
        code: `// src/app/status.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, fromEvent, merge, of, timer } from 'rxjs';
import { catchError, exhaustMap, filter, map, retry, startWith, switchMap } from 'rxjs/operators';

export interface Status { ok: boolean; queue: number; }

@Injectable({ providedIn: 'root' })
export class StatusService {
  private http = inject(HttpClient);

  private visible$ = fromEvent(document, 'visibilitychange').pipe(
    startWith(null), map(() => !document.hidden));

  readonly status = toSignal(
    this.visible$.pipe(
      switchMap(visible => visible ? timer(0, 5000) : EMPTY),          // stop while hidden
      exhaustMap(() => this.http.get<Status>('/api/status').pipe(
        retry({ count: 2, delay: 1000 }),
        catchError(() => of({ ok: false, queue: -1 } as Status)),
      )),
    ),
    { initialValue: { ok: true, queue: 0 } as Status },
  );
}` },
      { t: 'Reconnecting stream, shared', d: 'One connection for any number of readers; exponential back-off on failure.',
        code: `// src/app/feed.ts
import { Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { webSocket } from 'rxjs/webSocket';
import { timer } from 'rxjs';
import { retry, scan, share } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class Feed {
  private messages$ = webSocket<{ text: string }>('wss://example.test/feed').pipe(
    retry({ delay: (_err, attempt) => timer(Math.min(30000, 1000 * 2 ** attempt)) }),
    share(),
  );
  readonly last = toSignal(this.messages$);                               // latest message
  readonly history = toSignal(
    this.messages$.pipe(scan((all, m) => [...all, m].slice(-50), [] as { text: string }[])),
    { initialValue: [] });                                                // last 50 messages
}` },
      { t: 'A component that only reads signals', d: 'No <code>subscribe</code>, no <code>ngOnDestroy</code>, no <code>async</code> pipe.',
        code: `// src/app/app.ts
import { Component, inject } from '@angular/core';
import { StatusService } from './status';
import { Feed } from './feed';

@Component({
  selector: 'app-root',
  template: \`
    <p [class.bad]="!svc.status().ok">Queue: {{ svc.status().queue }}</p>
    <h3>Feed</h3>
    @for (m of feed.history(); track $index) { <p>{{ m.text }}</p> }
  \`,
})
export class App {
  svc = inject(StatusService);
  feed = inject(Feed);
}` },
      { t: 'Test with a fake clock', d: 'Control time instead of waiting; flush effects with <code>TestBed.tick()</code>.',
        test: `// status.spec.ts (Vitest)
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StatusService } from './status';

it('polls every 5 seconds', () => {
  vi.useFakeTimers();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const svc = TestBed.inject(StatusService);
  const http = TestBed.inject(HttpTestingController);
  vi.advanceTimersByTime(0);
  http.expectOne('/api/status').flush({ ok: true, queue: 3 });
  expect(svc.status().queue).toBe(3);
  vi.advanceTimersByTime(5000);
  http.expectOne('/api/status').flush({ ok: true, queue: 4 });
  expect(svc.status().queue).toBe(4);
  vi.useRealTimers();
});` },
    ],
    verify: [
      'The Network tab shows requests only while the tab is visible and never two in parallel.',
      'Disconnecting the network leads to reconnect attempts with growing delays, not a flood.',
      'Navigating away leaves no timers or sockets (Performance monitor).',
      'Templates read only signals; no <code>subscribe</code> in components.',
    ],
  },

  pitfalls: [
    { t: 'toSignal in a computed, effect or method', symptom: 'Error: "toSignal() can only be used within an injection context" or a reactive-context assertion; extra subscriptions.', cause: 'Each evaluation creates a new subscription; it also needs an injection context.', fix: 'Create it once as a field/in the constructor. In a method pass <code>{ injector }</code>, but prefer a field.' },
    { t: 'Observable error thrown on signal read', symptom: 'The template or a computed throws the HTTP error when reading the signal; the page breaks.', cause: 'toSignal stores errors and rethrows on read.', fix: '<code>catchError</code> before <code>toSignal</code> (return a fallback), or wrap the read in a guard.' },
    { t: 'Expecting every value from a signal', symptom: 'Rapid <code>set()</code> calls produce fewer <code>toObservable</code> emissions; events "missing".', cause: 'Signals hold state; toObservable coalesces within a tick.', fix: 'Model events as a <code>Subject</code>/Observable, not as a signal.' },
    { t: 'Undefined before the first emission', symptom: 'Template null checks everywhere, or "cannot read property of undefined".', cause: '<code>toSignal</code> without initialValue yields <code>undefined</code> until it emits.', fix: 'Pass <code>initialValue</code>, or <code>requireSync: true</code> for BehaviorSubject-like sources.' },
    { t: 'requireSync with an async source', symptom: 'NG0601: toSignal() called with requireSync but Observable did not emit synchronously.', cause: 'The Observable (HttpClient, timer) emits later.', fix: 'Use <code>initialValue</code> instead.' },
    { t: 'takeUntilDestroyed outside an injection context', symptom: 'NG0203 error when called in a method or callback.', cause: 'It needs a <code>DestroyRef</code>.', fix: 'Inject <code>DestroyRef</code> in the class and call <code>takeUntilDestroyed(this.destroyRef)</code>.' },
    { t: 'toObservable and signal write order', symptom: 'A value written in a constructor is seen later than expected; tests need extra ticks.', cause: 'It is effect-driven, so it emits during the next flush.', fix: 'In tests call <code>TestBed.tick()</code>; in code do not rely on synchronous emission.' },
    { t: 'Round-tripping signal, Observable, signal', symptom: 'Hard-to-follow timing, extra change detection passes, glitches.', cause: 'Converting back and forth several times.', fix: 'Convert once per pipeline: signal in, operators, signal out. Keep everything in between inside RxJS.' },
    { t: 'async pipe used twice on a cold stream', symptom: 'The same request is sent twice.', cause: 'Each <code>| async</code> subscribes separately.', fix: 'Use <code>toSignal</code>, <code>shareReplay</code>, or a single <code>@if (x$ | async; as x)</code>/<code>@let</code>.' },
  ],

  checklist: [
    'UI state is a signal; Observables are converted with <code>toSignal</code> at the boundary.',
    '<code>toSignal</code> has an <code>initialValue</code> (or <code>requireSync</code> for synchronous sources).',
    'Errors are handled before conversion (<code>catchError</code> inside the inner stream).',
    '<code>toObservable</code> is used only when RxJS time operators are required.',
    'Conversions are created once, in field initialisers/constructors (or with an explicit <code>injector</code>).',
    'Manual subscriptions use <code>takeUntilDestroyed()</code> (with a <code>DestroyRef</code> outside constructors).',
    'Polling uses <code>exhaustMap</code> and pauses when the tab is hidden; sockets are shared and reconnect with back-off.',
    'Events that must not be dropped are Subjects/Observables, not signals.',
    'Tests flush effects (<code>TestBed.tick()</code>) and control time (fake timers or TestScheduler).',
  ],
  quiz: [
    { q: 'What happens if the Observable given to <code>toSignal</code> errors?', a: ['The signal becomes undefined', 'The error is thrown when the signal is read', 'It retries', 'The app crashes at once'], c: 1, why: 'The error state is stored and re-thrown on read, so handle errors before converting.' },
    { q: 'You call <code>n.set(1); n.set(2); n.set(3);</code> in one tick. How many values does <code>toObservable(n)</code> emit for these writes?', a: ['3', '2', '1 (the last)', '0'], c: 2, why: 'It is effect-based and coalesces: one emission carrying the latest value.' },
    { q: 'Which option removes <code>undefined</code> from the type of <code>toSignal(obs$)</code>?', a: ['manualCleanup', 'initialValue', 'injector', 'equal'], c: 1, why: 'initialValue (or requireSync for synchronous sources) makes the signal always defined.' },
    { q: 'Where is <code>toSignal</code> safe to call?', a: ['Inside a computed', 'In a field initialiser or constructor', 'Inside an effect', 'In a template'], c: 1, why: 'It needs an injection context and must not be re-run by reactive contexts.' },
    { q: 'What replaces <code>takeUntil(this.destroy$)</code> + <code>ngOnDestroy</code> in modern Angular?', a: ['setTimeout', 'takeUntilDestroyed()', 'first()', 'nothing'], c: 1, why: 'takeUntilDestroyed completes the stream when the DestroyRef is destroyed.' },
    { q: 'Best operator to poll an API every 5 seconds without overlapping slow calls?', a: ['switchMap', 'mergeMap', 'exhaustMap', 'concatMap'], c: 2, why: 'exhaustMap ignores ticks while a call is running (concatMap would queue them).' },
    { q: 'When should you prefer a Subject over a signal?', a: ['For current state', 'When every event matters (messages, clicks)', 'For derived values', 'For template binding'], c: 1, why: 'Signals keep state and drop intermediate values; events need a stream.' },
    { q: 'Which function turns an Observable into a component output?', a: ['toSignal', 'outputFromObservable', 'toObservable', 'takeUntilDestroyed'], c: 1, why: 'outputFromObservable (in rxjs-interop) creates an output driven by a stream.' },
  ],
  related: ['rxjs', 'signals', 'resource', 'http-client', 'state-services'],
});
