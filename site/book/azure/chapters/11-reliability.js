BOOK.add({
  id: 'resilience-patterns', part: 11, order: 1, icon: '🛡️', minutes: 40,
  title: 'Resilience patterns',
  tagline: 'Retries, timeouts, circuit breakers, idempotency and sagas: how to survive the things that go wrong in the cloud.',
  summary: 'In the cloud, small failures are normal: a network blip, a throttled call, a restarting instance. <b>Resilience</b> is designing so that these <b>transient faults</b> are absorbed (retry, timeout), contained (circuit breaker, bulkhead), replayed safely (idempotency, queues) and undone when needed (compensation, saga). Done badly, the same retries turn a small slowdown into an outage.',
  analogy: 'A courier cannot deliver because the gate is locked. A good courier <b>waits a little and tries again</b> (retry with back-off), <b>stops after a few tries</b> and does not stand at the gate all day (timeout, circuit breaker), <b>leaves the parcel with a neighbour</b> (queue, fallback), and <b>never delivers two parcels for one order</b> (idempotency). A bad courier knocks every second until the gate breaks.',
  points: [
    'Most failures in Azure are <b>transient</b> (seconds): 429 throttling, 503, timeouts, connection resets. Retrying helps, but only the right way.',
    '<b>Retry with exponential back-off and jitter</b>, a small limit (3–5), and only for errors that can succeed later. Never retry a 400 or 401.',
    'Always set a <b>timeout</b> shorter than the caller\'s timeout. No timeout means a slow dependency holds your threads forever.',
    'A <b>circuit breaker</b> stops calling a failing dependency for a while, so it can recover and so you fail fast or use a fallback. It is the antidote to retry storms.',
    'Retries mean duplicates. Make operations <b>idempotent</b> with an <b>idempotency key</b>, so a repeated request has the same effect as one.',
    'Use a <b>queue</b> to level load, a <b>saga</b> with compensation for multi-step business work, a <b>poison queue</b> for hopeless messages, and <b>reconciliation</b> to catch what slipped through.',
  ],
  read: [
    { h: 'Transient faults and what to retry', p: `
      <p>A <b>transient fault</b> goes away if you wait and try again. Typical examples: <code>429 Too Many Requests</code> and <code>503 Service Unavailable</code> (throttling, restarts), <code>408</code> timeouts, TCP resets, SQL error 40613 (database moving), Service Bus <code>ServerBusy</code>, Cosmos DB 429 with a <code>retry-after</code> header.</p>
      <table><tr><th>Retry</th><th>Do not retry</th></tr>
      <tr><td>408, 429, 500 (sometimes), 502, 503, 504, network errors</td><td>400 bad request, 401/403 auth, 404 not found, 409 conflict (unless designed), validation errors</td></tr>
      <tr><td>Idempotent calls (GET, PUT, DELETE, POST with an idempotency key)</td><td>POST that creates something without a key (you may create it twice)</td></tr></table>
      <p>Azure SDKs already retry for you (default about 3 tries with exponential back-off). <b>Do not add your own retry loop around an SDK that retries</b>, or retries multiply: 3 × 3 × 3 = 27 calls for one request. Tune the SDK options instead.</p>` },
    { h: 'Retry with exponential back-off and jitter', p: `
      <p>If 1,000 clients all retry after exactly 1 second, the recovering service gets a spike every second. Two fixes combined:</p>
      <ul>
        <li><b>Exponential back-off:</b> wait 1 s, 2 s, 4 s, 8 s … (double each time, up to a maximum).</li>
        <li><b>Jitter:</b> add a random amount, for example wait a random time between 0 and the back-off value ("full jitter"), so clients spread out.</li>
        <li><b>A limit:</b> 3–5 attempts, and an overall deadline (for example 30 seconds). Honour <code>Retry-After</code> headers.</li>
      </ul>
      <p class="note"><b>Retry budget:</b> as a rule, retries should add at most about 10–20% extra traffic. If every call is being retried, you are not recovering, you are attacking your own dependency.</p>` },
    { h: 'Timeouts, circuit breaker and bulkhead', p: `
      <p><b>Timeouts:</b> set a connect and a read timeout on every outgoing call. Chain them: client timeout 30 s &gt; API timeout 20 s &gt; database timeout 10 s. If the inner timeout is longer than the outer one, work continues after the caller gave up.</p>
      <p><b>Circuit breaker</b> has three states:</p>
      <ul>
        <li><b>Closed</b> – normal; calls pass; failures are counted.</li>
        <li><b>Open</b> – after N failures (or a failure rate above, say, 50% over 10 calls) calls are <b>rejected immediately</b> for a cool-down (for example 30 s). Fast failure, no load on the sick service, threads freed.</li>
        <li><b>Half-open</b> – after the cool-down, one or a few trial calls pass. Success closes the circuit; failure opens it again.</li>
      </ul>
      <p><b>Bulkhead</b> (ship compartments): give each dependency its own limited pool (threads, connections, semaphore). If the payment partner hangs, it can use up its own 10 slots but not the 200 slots your whole app needs. Container Apps / App Service: separate apps or plans for critical vs. bulk work.</p>
      <p><b>Libraries:</b> .NET <code>Microsoft.Extensions.Http.Resilience</code> (Polly), Java Resilience4j, Python <code>tenacity</code> (retry) and <code>pybreaker</code>, Node <code>cockatiel</code>. Service meshes and APIM policies (<code>retry</code>, <code>limit-concurrency</code>) can do some of this centrally.</p>` },
    { h: 'Idempotency: making retries safe', p: `
      <p>Networks lose answers, not only requests. A client that times out cannot know if the server did the work. So it retries, and the server must not do the work twice (a double charge, two bookings).</p>
      <ul>
        <li><b>Idempotency key:</b> client sends a unique key (<code>Idempotency-Key: 7f1c…</code>, or the business ID). Server stores key + result for 24 hours (a table with a unique constraint). A repeat returns the stored result.</li>
        <li><b>Natural idempotency:</b> <code>PUT /orders/42</code> and "set status = Paid" are safe to repeat; "add 100 to balance" is not. Prefer upserts keyed by business ID.</li>
        <li><b>Messages:</b> Service Bus duplicate detection (by MessageId) or a processed-ID table in the consumer.</li>
        <li><b>Optimistic concurrency:</b> ETag / <code>If-Match</code> or a version column to stop two writers overwriting each other.</li>
      </ul>` },
    { h: 'Queues, saga and compensation', p: `
      <p><b>Queue-based load levelling:</b> put a queue between a bursty producer and a slower consumer (see Messaging). The queue absorbs the spike; the consumer works at its steady pace. Combined with autoscale on queue length it is the cheapest way to survive peaks.</p>
      <p><b>Saga:</b> a business process over several services cannot use one database transaction. A saga is a sequence of <b>local transactions</b>; if step N fails, run <b>compensating actions</b> for the earlier steps (refund the payment, release the stock). Compensation is a new business action, not a rollback, and it must be idempotent and retryable too.</p>
      <ul>
        <li><b>Orchestration:</b> one coordinator (Durable Functions, Logic Apps, a workflow engine) tells each step what to do and tracks state. Easier to follow and debug; recommended to start.</li>
        <li><b>Choreography:</b> each service reacts to events from others. Loose coupling but hard to see the whole flow.</li>
      </ul>
      <p><b>Durable Functions</b> gives you orchestrations with automatic checkpointing, retries (<code>RetryOptions</code>), timers and <code>try/catch</code> around activities, which makes sagas short to write.</p>` },
    { h: 'Health, degradation, poison messages, reconciliation', p: `
      <ul>
        <li><b>Health endpoint monitoring:</b> expose <code>/health</code> (liveness: process alive) and <code>/ready</code> (readiness: dependencies OK). Load balancers, App Service <b>Health check</b>, Front Door probes and Kubernetes use them to remove bad instances. Keep the check light and do not make a failing optional dependency (like a cache) mark the app unhealthy.</li>
        <li><b>Graceful degradation:</b> decide in advance what still works when a part fails. Recommendation engine down: show a static list. Cache down: read the database more slowly. Payment partner down: accept the order as "pending payment".</li>
        <li><b>Poison messages:</b> a message that always fails must not block the queue. Limit deliveries (MaxDeliveryCount), move to a dead-letter or <code>-poison</code> queue, alert, and have a runbook to fix and replay.</li>
        <li><b>Reconciliation:</b> assume something will slip through. A daily job compares systems (orders in the shop vs. ERP) and lists or repairs differences. It is the safety net behind everything above and is how real-world integrations stay correct.</li>
        <li><b>Chaos and failure testing:</b> Azure Chaos Studio can inject faults (kill a VM, add latency, block a dependency) to prove the patterns work before production does it for you.</li>
      </ul>` },
  ],
  terms: [
    ['Transient fault', 'A short-lived error that disappears if you try again after a moment (throttling, restart, network blip).'],
    ['Exponential back-off', 'Increasing the wait between retries, for example 1 s, 2 s, 4 s, 8 s.'],
    ['Jitter', 'A random amount added to the wait so many clients do not retry at the same instant.'],
    ['Retry storm', 'A wave of retries from many callers that overloads a recovering service and keeps it down.'],
    ['Timeout', 'The maximum time you wait for an answer before giving up.'],
    ['Circuit breaker', 'A guard that stops calls to a failing dependency for a cool-down period (closed, open, half-open).'],
    ['Bulkhead', 'Separate resource pools per dependency so one failure cannot use up everything.'],
    ['Idempotent', 'Doing the operation again has the same effect as doing it once.'],
    ['Idempotency key', 'A unique ID sent with a request so the server can recognise and ignore duplicates.'],
    ['Load levelling', 'Using a queue to smooth bursts so the consumer processes at a steady rate.'],
    ['Saga', 'A multi-step business transaction made of local transactions with compensating actions for failure.'],
    ['Compensation', 'A business action that undoes the effect of an earlier completed step (refund, release stock).'],
    ['Poison message', 'A message that fails every time it is processed.'],
    ['Graceful degradation', 'Continuing with reduced features when a dependency is unavailable.'],
    ['Reconciliation', 'Periodic comparison of two systems to find and fix differences.'],
  ],
  links: [
    ['Transient fault handling', 'https://learn.microsoft.com/azure/architecture/best-practices/transient-faults'],
    ['Retry pattern', 'https://learn.microsoft.com/azure/architecture/patterns/retry'],
    ['Circuit Breaker pattern', 'https://learn.microsoft.com/azure/architecture/patterns/circuit-breaker'],
    ['Saga pattern', 'https://learn.microsoft.com/azure/architecture/patterns/saga'],
    ['Compensating Transaction pattern', 'https://learn.microsoft.com/azure/architecture/patterns/compensating-transaction'],
    ['Azure Chaos Studio', 'https://learn.microsoft.com/azure/chaos-studio/chaos-studio-overview'],
  ],

  arch: [
    {
      id: 'retry', title: 'Naive retry vs circuit breaker', vb: [360, 410],
      desc: 'Orders go to a partner API. Half use a <b>naive client</b> that retries 4 times immediately. Half use a <b>protected client</b> with a circuit breaker: when the partner fails it stops calling and parks the order in a retry queue. Watch retries, lost items and the queue in each scenario.',
      normal: 'Normal day: the partner copes, both clients succeed, no retries needed.',
      zones: [{ label: 'Our system', x: 8, y: 80, w: 344, h: 90, tone: 'net' }, { label: 'Partner and parking', x: 8, y: 190, w: 344, h: 200, tone: 'ext' }],
      nodes: [
        { id: 'orders', label: 'Orders', sub: 'incoming work', icon: '🛒', x: 180, y: 36, kind: 'source', rate: 1.4,
          info: { what: 'Customer orders that must call the partner (shipping, payment, tax).' } },
        { id: 'naive', label: 'Naive client', sub: '4 quick retries', icon: '🔁', x: 90, y: 128, conc: 4, cap: 8, retries: 4, retryDelay: 0.4,
          info: { what: 'Calls the partner and on any failure immediately calls again, up to 4 times, without back-off, jitter or breaker.', how: ['Looks "reliable" in a quiet system', 'Under failure it multiplies traffic by up to 5×'], breaks: ['Retry storm: a slow partner gets more load exactly when it is weakest', 'Threads blocked waiting; the whole app slows down'] } },
        { id: 'safe', label: 'Breaker client', sub: 'open after failures', icon: '🔌', x: 270, y: 128, conc: 4, cap: 8,
          info: { what: 'Counts failures. After a threshold the circuit <b>opens</b>: calls are not sent for 30 s and the order goes to the retry queue instead.', how: ['Closed → Open → Half-open', 'Timeout 5 s on each call', 'Parks the order, tells the user "accepted, processing"'], breaks: ['Threshold too sensitive: opens on a single blip', 'No alert on the open state'] } },
        { id: 'partner', label: 'Partner API', sub: '3 calls at a time', icon: '🌐', x: 100, y: 260, kind: 'ext', conc: 3, cap: 3, maxWait: 3,
          info: { what: 'An external service with limited capacity. When overloaded it answers 429 / 503.', how: ['Rate limit about 3 calls/s'], breaks: ['Maintenance window', 'Slow responses under load'] } },
        { id: 'park', label: 'Retry queue', sub: 'replay later', icon: '📬', x: 270, y: 260, kind: 'queue', queue: true, cap: 0.5, qmax: 40,
          info: { what: 'A durable queue where the order waits until the partner is healthy again. A replay worker drains it slowly with back-off.', how: ['Service Bus queue with scheduled retries', 'Alert if older than 30 minutes'], see: 'messaging' } },
        { id: 'done', label: 'Fulfilled', sub: 'order confirmed', icon: '✅', x: 100, y: 348, kind: 'store', conc: 10, cap: 30,
          info: { what: 'Orders that were completed.' } },
      ],
      links: [
        { from: 'orders', to: 'naive', label: 'half', w: 1, at: 0.45 },
        { from: 'orders', to: 'safe', label: 'half', w: 1, at: 0.45 },
        { from: 'naive', to: 'partner', sync: true, label: 'HTTPS' },
        { from: 'safe', to: 'partner', sync: true, label: 'HTTPS', at: 0.6 },
        { from: 'safe', to: 'park', fail: true, label: 'breaker open' },
        { from: 'partner', to: 'done' },
      ],
      scenarios: [
        { id: 'down', label: 'Partner outage', down: ['partner'], desc: '<b>The partner is down.</b> The naive client retries 4 times per order (watch the retry counter) and then the order is <b>lost</b> (red). The breaker client fails fast and <b>parks</b> the order in the queue: nothing is lost and the partner is not hammered.' },
        { id: 'slow', label: 'Partner slow', slow: { partner: 0.15 }, desc: '<b>The partner is 7× slower.</b> Slots stay busy longer, the partner starts rejecting, and the naive client adds retries on top. This is how a <b>retry storm</b> keeps a weak service down. The breaker client diverts to the queue.' },
        { id: 'peak', label: 'Peak ×6', load: 6, desc: '<b>Six times the orders.</b> Demand is far above the partner limit (3 calls at a time). Most calls just wait for a free slot, so only a fraction finish in the same time. With real timeouts the naive client would now start retrying and add even more load, while the breaker client can park the excess. A queue turns the peak into delay instead of errors.' },
      ],
    },
    {
      id: 'saga', title: 'Order saga with compensation', vb: [360, 520],
      desc: 'An order passes payment, inventory and shipping. If a later step fails, the saga does not roll back a database; it runs a <b>compensating action</b> (refund) through a queue. Try breaking inventory or shipping.',
      normal: 'Normal day: all steps succeed and the order is completed.',
      zones: [{ label: 'Orchestrator (Durable Functions)', x: 8, y: 80, w: 190, h: 430, tone: 'net' }, { label: 'Compensation', x: 214, y: 290, w: 138, h: 200, tone: 'sec' }],
      nodes: [
        { id: 'chk', label: 'Checkout', sub: 'places order', icon: '🛒', x: 100, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'The customer submits an order with an idempotency key.' } },
        { id: 'orch', label: 'Orchestrator', sub: 'saga state', icon: '🎼', x: 100, y: 118, conc: 8, cap: 12,
          info: { what: 'Runs the steps in order, remembers progress, retries each step, and starts compensation on failure.', how: ['Durable Functions orchestration', 'Each step is an idempotent activity'], see: 'functions' } },
        { id: 'pay', label: 'Payment', sub: 'capture funds', icon: '💳', x: 100, y: 200, conc: 4, cap: 8,
          info: { what: 'Step 1: take the money. Compensation: refund.', breaks: ['Charged twice without an idempotency key'] } },
        { id: 'inv', label: 'Inventory', sub: 'reserve stock', icon: '📦', x: 100, y: 282, conc: 4, cap: 8,
          info: { what: 'Step 2: reserve items. Compensation: release the reservation.' } },
        { id: 'ship', label: 'Shipping', sub: 'book courier', icon: '🚚', x: 100, y: 364, kind: 'ext', conc: 4, cap: 8,
          info: { what: 'Step 3: book the delivery. Compensation: cancel the booking.', breaks: ['Courier API unavailable'] } },
        { id: 'ok', label: 'Completed', sub: 'order confirmed', icon: '✅', x: 100, y: 450, kind: 'store', conc: 10, cap: 30,
          info: { what: 'All steps succeeded.' } },
        { id: 'comp', label: 'Undo queue', sub: 'compensations', icon: '↩️', x: 280, y: 330, kind: 'queue', queue: true, cap: 6, qmax: 30, w: 100,
          info: { what: 'Durable queue of compensation commands. Retried until they succeed, because "refund the customer" must not be forgotten.', see: 'messaging' } },
        { id: 'undo', label: 'Refund / release', sub: 'compensating act', icon: '💸', x: 280, y: 420, kind: 'store', conc: 6, cap: 10, w: 100,
          info: { what: 'Executes the opposite business action: refund, release stock. It must be idempotent.', breaks: ['Compensation itself fails and nobody is alerted: money stuck. Alert and reconcile.'] } },
      ],
      links: [
        { from: 'chk', to: 'orch', label: 'start', sync: true },
        { from: 'orch', to: 'pay', sync: true },
        { from: 'pay', to: 'inv', sync: true },
        { from: 'inv', to: 'ship', sync: true },
        { from: 'ship', to: 'ok' },
        { from: 'inv', to: 'comp', fail: true, label: 'refund', via: [[190, 282], [190, 330]], at: 0.6 },
        { from: 'pay', to: 'comp', fail: true, via: [[200, 200], [280, 200], [280, 308]] },
        { from: 'comp', to: 'undo' },
      ],
      scenarios: [
        { id: 'shipdown', label: 'Shipping down', down: ['ship'], desc: '<b>The courier API fails after payment and stock were done.</b> The saga does not leave the customer charged for nothing: it sends compensations (red) to the undo queue, which refunds and releases stock. Completed orders stop, but money and stock stay consistent.' },
        { id: 'invdown', label: 'Inventory down', down: ['inv'], desc: '<b>Inventory fails after payment.</b> Only payment needs compensation: a refund goes to the undo queue. Compare with the shipping case, where two steps are undone.' },
        { id: 'undoslow', label: 'Refund system slow', down: ['ship'], slow: { undo: 0.1 }, desc: '<b>Shipping is down and the refund system is also slow.</b> Compensations wait in the durable queue, they are not lost. Customers wait longer for refunds, which is why the queue needs an age alert.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A call that fails, retries and trips the breaker', diagram: 'retry',
      steps: [
        { t: 'Order arrives', links: ['orders>safe'], d: '<p>The order is sent to the protected client with an idempotency key (the order ID).</p>' },
        { t: 'Call with a short timeout', links: ['safe>partner'], d: '<p>The client calls the partner with a 5-second timeout. The call counts as a failure if it times out or returns 429/5xx.</p>' },
        { t: 'Retry with back-off and jitter', nodes: ['safe'], d: '<p>First failure: wait about 1 s plus a random amount, try again; then 2 s, 4 s. Honour <code>Retry-After</code>. The same idempotency key makes the retry safe.</p>', tip: 'Keep the total retry time shorter than the caller\'s own timeout.' },
        { t: 'The failure rate crosses the threshold', nodes: ['safe'], d: '<p>For example 5 failures out of the last 10 calls. The breaker <b>opens</b> for 30 seconds: no calls leave the app.</p>', warn: 'A breaker nobody sees is dangerous. Log state changes and alert on "open".' },
        { t: 'Park the work', links: ['safe>park'], d: '<p>While the circuit is open, new orders go to the retry queue, and the user sees "accepted". Nothing is lost.</p>' },
        { t: 'Half-open: one trial call', links: ['safe>partner'], d: '<p>After 30 s one call is allowed. If it succeeds the circuit closes and the queue is drained at a gentle rate; if it fails the circuit opens again.</p>' },
        { t: 'Replay and reconcile', links: ['safe>park', 'partner>done'], d: '<p>A worker replays parked orders with idempotency keys. A daily reconciliation compares orders accepted vs fulfilled and lists the gaps.</p>' },
      ],
    },
    {
      title: 'A saga that has to undo itself', diagram: 'saga',
      steps: [
        { t: 'Checkout starts the saga', links: ['chk>orch'], d: '<p>The orchestrator stores the saga state (order ID, step) durably, so a crash resumes where it stopped.</p>' },
        { t: 'Step 1: payment captured', links: ['orch>pay'], d: '<p>Local transaction in the payment service. Retries use the same idempotency key.</p>' },
        { t: 'Step 2: stock reserved', links: ['pay>inv'], d: '<p>Inventory marks items as reserved, not removed. Reservations expire if the saga never finishes.</p>' },
        { t: 'Step 3: courier booked', links: ['inv>ship'], d: '<p>The external courier is the least reliable step, so it is last: fewer things to undo if it fails.</p>', tip: 'Order steps so the risky and hard-to-undo ones come last.' },
        { t: 'Failure: compensate backwards', links: ['inv>comp'], d: '<p>If shipping fails after retries, the orchestrator queues compensations in reverse order: release stock, then refund. Each is retried until it works.</p>' },
        { t: 'Customer and operations are told', links: ['comp>undo'], d: '<p>The order is marked "failed - refunded", the customer is notified, and a metric/alert counts sagas that needed compensation or got stuck.</p>', warn: 'Do not delete saga state. Keep it for support and audits.' },
      ],
    },
  ],

  options: {
    intro: 'Each pattern fixes one kind of failure. You usually combine several.',
    cols: ['', 'Retry + back-off', 'Timeout', 'Circuit breaker', 'Bulkhead', 'Queue / load levelling', 'Saga / compensation'],
    rows: [
      ['Handles', 'Short blips', 'Hanging calls', 'Longer outages of a dependency', 'Slow dependency taking all resources', 'Bursts and slow consumers', 'Partial failure across services'],
      ['Risk if misused', 'Retry storm, duplicates', 'Too short: false errors', 'Opens too easily or never', 'Pools sized wrongly', 'Delay, backlog, duplicates', 'Complexity, stuck sagas'],
      ['Needs', 'Idempotent calls', 'Chain of timeouts', 'Fallback or parking', 'Separate pools/plans', 'Idempotent consumers, DLQ', 'Idempotent steps and compensations'],
      ['Where in Azure', 'SDK options, Polly, APIM retry policy', 'HttpClient, SDK, APIM forward-request timeout', 'Polly, Resilience4j, mesh', 'Separate App Service plans, Container Apps, concurrency limits', 'Service Bus, Storage queue, Event Hubs', 'Durable Functions, Logic Apps, workflow engine'],
      ['Cost', 'Free', 'Free', 'Free', 'Some extra compute', 'Queue cost (small)', 'Development effort'],
    ],
    best: [
      { name: 'Retry + back-off + jitter', when: 'Calls to Azure services and partners that sometimes return 429/503. Always combined with a timeout.' },
      { name: 'Circuit breaker', when: 'A dependency can be down for minutes and you can fail fast or use a fallback.' },
      { name: 'Queue', when: 'Work can wait. The default for anything that does not need an immediate answer.' },
      { name: 'Saga', when: 'A business flow spans several services or systems and must end consistent.' },
      { name: 'Bulkhead', when: 'One optional or unreliable dependency could drag down critical flows.' },
    ],
  },
  decide: {
    title: 'How should I protect this call?', start: 'q1',
    nodes: {
      q1: { q: 'Does the caller need an immediate answer?', a: [['No, the work can wait', 'rQueue'], ['Yes', 'q2']] },
      q2: { q: 'Is the call idempotent (or can you add an idempotency key)?', a: [['Yes', 'q3'], ['No', 'rKey']] },
      q3: { q: 'Can the dependency be down for minutes, not just seconds?', a: [['Yes', 'q4'], ['No, only short blips', 'rRetry']] },
      q4: { q: 'Is there a sensible fallback (cache, default, "pending")?', a: [['Yes', 'rBreaker'], ['No', 'rBreakerFail']] },
      rQueue: { r: 'Queue the work (Service Bus) with retries and a DLQ', why: 'Turns outages into delay and absorbs peaks. Return 202 Accepted.' },
      rKey: { r: 'Add an idempotency key first, then retry', why: 'Without idempotency, retries create duplicates. Fix this before anything else.' },
      rRetry: { r: 'Timeout + retry with exponential back-off and jitter', why: '3–5 tries, honour Retry-After, total time below the caller\'s timeout.' },
      rBreaker: { r: 'Retry + circuit breaker + fallback', why: 'Fail fast when open, serve the fallback, probe in half-open state.' },
      rBreakerFail: { r: 'Circuit breaker with fast, clear errors', why: 'Return 503 with Retry-After quickly instead of making users wait, and alert on open circuits.' },
    },
  },

  cost: {
    intro: 'Resilience costs extra requests and some infrastructure. Compare the monthly bill of one integration under three designs. A retry storm during a partner outage also burns compute and egress.',
    inputs: [
      { id: 'rpd', label: 'Calls to the partner per day', min: 1000, max: 5000000, val: 100000, log: true, unit: '/day' },
      { id: 'outh', label: 'Partner outage hours per month', min: 0, max: 40, val: 6, unit: 'hours' },
      { id: 'val', label: 'Cost of one lost order', min: 0, max: 500, val: 5, unit: 'USD' },
    ],
    plans: [
      { name: 'Naive retries, no queue', note: 'lost orders during outages', items: [
        { label: 'Extra retry calls (compute + egress)', note: 'about $0.30 per million calls', unit: 'million', price: 0.30, qty: v => v.rpd * 30 * 0.2 / 1e6 + v.rpd * v.outh / 24 * 4 / 1e6 },
        { label: 'Orders lost during outages', note: 'business impact', unit: 'order', price: 1, qty: v => v.rpd * v.outh / 24 * v.val },
      ] },
      { name: 'Retry + circuit breaker + fallback', note: 'fails fast, some orders still lost', items: [
        { label: 'Extra retry calls', unit: 'million', price: 0.30, qty: v => v.rpd * 30 * 0.05 / 1e6 },
        { label: 'Orders lost (half of them have a usable fallback)', unit: 'order', price: 1, qty: v => v.rpd * v.outh / 24 * v.val * 0.4 },
      ] },
      { name: 'Queue + breaker + DLQ + reconciliation', note: 'recommended for business data', items: [
        { label: 'Service Bus Standard base', note: 'about $10', unit: 'month', price: 9.81, qty: v => 1 },
        { label: 'Queue operations above 13M', unit: 'million ops', price: 0.80, qty: v => Math.max(0, v.rpd * 30 * 3 / 1e6 - 13) },
        { label: 'Reconciliation job (small Function)', unit: 'month', price: 3, qty: v => 1 },
        { label: 'Orders lost', unit: 'order', price: 1, qty: v => 0 },
      ] },
    ],
    tips: [
      'The queue design costs about $10–30 a month. One lost bulk order usually costs more.',
      'Cap retries. Each retry costs compute, egress and can cost money at the partner (per-call billing).',
      'Make the retry queue alert on age (oldest message older than X), not only on length.',
      'Do not over-engineer: internal reports can retry and fail; payments and orders need the full set.',
    ],
  },

  build: {
    intro: 'Add resilience to a Python service that calls a partner API and consumes a Service Bus queue: SDK retry options, a timeout, a circuit breaker with parking, an idempotency table, and a poison-message alert.',
    arch: 'HTTP call: timeout 5 s + 3 retries (jitter) → breaker (5 failures opens 30 s) → on open, send to queue <code>partner-retry</code>. Consumer upserts by idempotency key. Alert on dead letters.',
    steps: [
      { t: 'Configure retries on the Azure SDK clients', d: 'Do not wrap SDK calls in your own loop. Tune the built-in retry policy instead.',
        code: "# pip install azure-servicebus azure-identity\nfrom azure.identity import DefaultAzureCredential\nfrom azure.servicebus import ServiceBusClient\n\nclient = ServiceBusClient(\n    'sb-shop-prod-01.servicebus.windows.net',\n    DefaultAzureCredential(),\n    retry_total=5,            # attempts\n    retry_backoff_factor=0.8, # seconds, grows exponentially\n    retry_backoff_max=30,     # cap in seconds\n    retry_mode='exponential',\n)" },
      { t: 'Wrap the partner call with timeout, retry and jitter', d: 'Retry only transient status codes, and total time below the caller\'s limit.',
        code: "# pip install requests tenacity\nimport requests\nfrom tenacity import retry, stop_after_attempt, stop_after_delay, wait_random_exponential, retry_if_exception_type\n\nclass Transient(Exception): pass\n\n@retry(\n    retry=retry_if_exception_type(Transient),\n    wait=wait_random_exponential(multiplier=1, max=10),   # exponential back-off with jitter\n    stop=stop_after_attempt(4) | stop_after_delay(25),\n    reraise=True)\ndef call_partner(payload, key):\n    try:\n        r = requests.post('https://partner.contoso.example/orders', json=payload,\n                          headers={'Idempotency-Key': key}, timeout=(2, 5))  # connect, read\n    except (requests.ConnectionError, requests.Timeout) as e:\n        raise Transient(str(e))\n    if r.status_code in (408, 429, 500, 502, 503, 504):\n        raise Transient(f'status {r.status_code}')\n    r.raise_for_status()   # 4xx are NOT retried\n    return r.json()" },
      { t: 'Add a circuit breaker and a parking queue', d: 'When the circuit is open, do not call the partner. Park the order and answer 202.',
        code: "# pip install pybreaker\nimport pybreaker, json\nfrom azure.servicebus import ServiceBusMessage\n\nbreaker = pybreaker.CircuitBreaker(fail_max=5, reset_timeout=30)\n\ndef submit(order):\n    try:\n        return breaker.call(call_partner, order, order['id'])\n    except (pybreaker.CircuitBreakerError, Transient):\n        with client.get_queue_sender('partner-retry') as s:\n            s.send_messages(ServiceBusMessage(json.dumps(order), message_id=order['id'],\n                scheduled_enqueue_time_utc=None))\n        return {'status': 'accepted'}   # 202 to the user; processed later" },
      { t: 'Make the consumer idempotent', d: 'A unique key in a table turns duplicates into no-ops. Azure SQL example with a unique constraint.',
        code: "-- run once\nCREATE TABLE dbo.ProcessedOrders (\n  OrderId   NVARCHAR(64) NOT NULL PRIMARY KEY,\n  Result    NVARCHAR(MAX) NULL,\n  CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()\n);\n\n-- in the consumer: try to claim the key first\n-- INSERT INTO dbo.ProcessedOrders (OrderId) VALUES (@id);\n-- on duplicate-key error (2627/2601): already processed, complete the message and return" },
      { t: 'Queue with dead-lettering and a health endpoint', d: 'Five attempts, then dead-letter. The app exposes /health for App Service Health check.',
        cli: 'az servicebus queue create -g rg-shop-prod --namespace-name sb-shop-prod-01 \\\n  -n partner-retry --max-delivery-count 5 --lock-duration PT1M \\\n  --enable-dead-lettering-on-message-expiration true --default-message-time-to-live P2D\n\naz webapp config set -g rg-shop-prod -n app-shop-prod --generic-configurations \'{"healthCheckPath": "/health"}\'',
        bicep: "resource retryQueue 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {\n  parent: sb\n  name: 'partner-retry'\n  properties: {\n    maxDeliveryCount: 5\n    lockDuration: 'PT1M'\n    deadLetteringOnMessageExpiration: true\n    defaultMessageTimeToLive: 'P2D'\n  }\n}" },
      { t: 'Alert on breaker state, queue age and dead letters', d: 'A breaker that opens silently or a queue that never drains is an incident.',
        code: "// log the breaker state change as a trace, then alert on it\nAppTraces\n| where TimeGenerated > ago(15m) and Message has 'circuit opened'\n| summarize Opens = count() by AppRoleName\n\n// oldest waiting message age: use the Service Bus metric 'ActiveMessages' + alert on dead letters\nAzureMetrics\n| where ResourceProvider == 'MICROSOFT.SERVICEBUS' and MetricName == 'DeadletteredMessages'\n| summarize max(Maximum) by bin(TimeGenerated, 5m)" },
    ],
    verify: [
      'Point the partner URL to a stub that returns 503: calls retry 3 times with growing, random delays, then the breaker opens and orders appear in <code>partner-retry</code>.',
      'Restore the stub: after the reset timeout one trial call succeeds and the queue drains.',
      'Send the same order twice with the same key: only one row exists in <code>ProcessedOrders</code>.',
      'Break the consumer on purpose: after 5 attempts the message is in the DLQ and the alert fires.',
    ],
  },

  pitfalls: [
    { t: 'Retry storm', symptom: 'A short partner slowdown becomes a 30-minute outage; request volume doubles.', cause: 'Immediate retries from many clients, often at several layers (SDK + code + gateway).', fix: 'One retry layer, exponential back-off with jitter, a retry budget, and a circuit breaker.' },
    { t: 'Retry without idempotency', symptom: 'Customers charged twice, duplicate orders after timeouts.', cause: 'The first request succeeded but the answer was lost.', fix: 'Idempotency key stored with the result; unique constraints; upserts.' },
    { t: 'Missing or huge timeouts', symptom: 'Threads and connections pile up, the whole app is slow when one dependency is.', cause: 'Default timeouts of 100 seconds or none.', fix: 'Explicit connect/read timeouts on every call, nested from outside to inside.' },
    { t: 'Timeouts longer than the caller\'s', symptom: 'Work is done twice; users see an error but the order exists.', cause: 'Inner call keeps working after the outer caller gave up.', fix: 'Inner timeout shorter than outer, plus idempotency.' },
    { t: 'Breaker without fallback or alert', symptom: 'Users get errors for 30 s again and again; nobody knows why.', cause: 'The breaker opens but returns a raw exception and nothing is logged.', fix: 'Fallback or park; log and alert on state changes; show the user a clear message.' },
    { t: 'Health check that is too deep', symptom: 'All instances are removed from the load balancer at the same time.', cause: '<code>/health</code> checks the database and an optional cache; both blip, every instance looks sick.', fix: 'Liveness is simple; readiness checks only critical dependencies; use thresholds.' },
    { t: 'Poison message blocks the flow', symptom: 'The same message fails over and over; backlog grows.', cause: 'Unlimited retries or lock lost loops.', fix: 'MaxDeliveryCount, DLQ, alert and runbook.' },
    { t: 'Compensation not tested', symptom: 'Refunds fail silently; customers charged for failed orders.', cause: 'Only the happy path was tested.', fix: 'Test failure paths (chaos tests), make compensations idempotent, alert on stuck sagas, reconcile daily.' },
  ],

  checklist: [
    'Every outgoing call has explicit connect and read timeouts, shorter on the inside.',
    'Retries: one layer only, exponential back-off with jitter, limited attempts, only for transient errors.',
    'Idempotency keys or natural idempotency on every operation that can be retried.',
    'Circuit breaker (or equivalent) on dependencies that can be down for minutes, with fallback or parking.',
    'Work that can wait goes through a queue with MaxDeliveryCount, DLQ and an alert.',
    'Multi-step business flows are sagas with tested, idempotent compensations.',
    'Health endpoints separate liveness and readiness; load balancers use them.',
    'A reconciliation job compares systems and reports differences.',
    'Failure tests (Chaos Studio or manual) run before each major release.',
  ],
  quiz: [
    { q: 'Why add jitter to exponential back-off?', a: ['To make retries faster', 'So clients do not all retry at the same moment', 'To save money', 'To avoid timeouts'], c: 1, why: 'Random delay spreads retries, so a recovering service is not hit by synchronized waves.' },
    { q: 'A POST that creates an order timed out. What makes a retry safe?', a: ['A longer timeout', 'An idempotency key stored by the server', 'Retrying faster', 'Using GET'], c: 1, why: 'The key lets the server recognise the repeated request and return the first result.' },
    { q: 'What does an open circuit breaker do?', a: ['Sends all calls faster', 'Rejects calls immediately for a cool-down', 'Deletes the queue', 'Doubles retries'], c: 1, why: 'It stops calls to the failing dependency so it can recover and callers fail fast.' },
    { q: 'Which status codes should you normally NOT retry?', a: ['503 and 429', '408 and 504', '400 and 401', 'Network resets'], c: 2, why: '400 and 401 are permanent client errors; retrying cannot fix them.' },
    { q: 'Your saga failed at step 3. Step 1 took payment. What do you do?', a: ['Roll back the DB transaction', 'Run a compensating action (refund)', 'Ignore it', 'Retry step 1'], c: 1, why: 'There is no distributed transaction; you undo with a new, business-level action.' },
    { q: 'You use an Azure SDK that retries 3 times and wrap it in your own loop of 3. How many calls can one request make?', a: ['3', '6', '9', '12'], c: 2, why: 'Retries multiply: 3 × 3 = 9. Tune the SDK retry options instead of adding another layer.' },
  ],
});


BOOK.add({
  id: 'ha-dr', part: 11, order: 2, icon: '🌏', minutes: 40,
  title: 'High availability & disaster recovery',
  tagline: 'SLAs, zones, regions, RTO and RPO, backups, failover and drills: pick the right level of protection for the money.',
  summary: '<b>High availability (HA)</b> keeps the app running through small failures (a server, a rack, a data centre) using redundancy inside a region. <b>Disaster recovery (DR)</b> restores service after a big failure (a whole region, a bad deployment, ransomware, a deleted database). You choose the level by two numbers: how long you can be down (<b>RTO</b>) and how much data you can lose (<b>RPO</b>). Each step down costs more money.',
  analogy: 'HA is a car with a <b>spare tyre and two headlights</b>: a small failure and you keep driving. DR is the <b>second car in another city</b> plus the insurance papers: when the first car is gone, you are back on the road after some hours. A <b>drill</b> is checking the second car actually starts, once a year, before you need it.',
  points: [
    '<b>SLA</b> is a promise of availability for one service. Your app\'s real availability is the <b>product</b> of the SLAs of everything in its chain (composite SLA), lower than any single one.',
    '<b>Availability zones</b> (separate data centres in a region) protect from a data-centre failure with very low latency. <b>Region pairs / second region</b> protect from a regional disaster.',
    '<b>RTO</b> = how fast you must be back. <b>RPO</b> = how much recent data you can afford to lose. They drive every design and cost decision.',
    '<b>Backup is not DR and replication is not backup.</b> A replica copies your mistakes (drop table) instantly; you need point-in-time restore and immutable backups too.',
    'Strategies from cheap to expensive: <b>backup/restore → pilot light → warm standby → active-active</b>. Most business apps need only the first two or three.',
    'A DR plan you never tested is a hope. <b>Run drills</b>, measure real RTO/RPO, and fix the runbook.',
  ],
  read: [
    { h: 'SLA math: why 99.95% + 99.95% is not 99.95%', p: `
      <p>An SLA gives a monthly uptime percentage and a service credit if it is missed, not a guarantee of that uptime. Typical published numbers (check the current SLA page): App Service 99.95%, Azure SQL Database 99.99% (zone-redundant, business critical), Storage 99.9–99.99% depending on redundancy, Service Bus Premium 99.9%, Front Door 99.99%. VMs: 99.99% for 2+ VMs in different zones.</p>
      <p><b>In a chain (serial):</b> multiply. Front Door 99.99% × App Service 99.95% × SQL 99.99% × Service Bus 99.9% ≈ <b>99.83%</b> (about 74 minutes a month). Each extra dependency lowers the total.</p>
      <p><b>In parallel (redundant):</b> the chance that both fail is small. Two independent regions each at 99.95%: 1 − (0.0005 × 0.0005) = <b>99.999975%</b> on paper. In practice shared parts (DNS, your own deployment pipeline, bugs, data replication) limit you; do not promise more than 99.99%.</p>
      <table><tr><th>Availability</th><th>Downtime per month</th><th>Per year</th></tr>
      <tr><td>99%</td><td>7 h 18 min</td><td>3.65 days</td></tr><tr><td>99.9%</td><td>43 min</td><td>8.8 h</td></tr><tr><td>99.95%</td><td>22 min</td><td>4.4 h</td></tr><tr><td>99.99%</td><td>4.3 min</td><td>53 min</td></tr></table>
      <p class="note">Ask the business for a number first. "Always up" is not a requirement. "Orders can be down 4 hours a year, and we lose at most 5 minutes of data" is.</p>` },
    { h: 'Zones, regions and where failures happen', p: `
      <ul>
        <li><b>Availability zone (AZ):</b> physically separate data centres in one region, each with its own power, cooling and network, connected with low latency (a few ms). <b>Zone-redundant</b> services (App Service Premium v3 with 3 instances, zone-redundant SQL, ZRS storage, Service Bus Premium) survive the loss of a zone automatically. Central India has availability zones; check others.</li>
        <li><b>Region:</b> a geography with one or more data centres. A whole-region outage is rare but happens. <b>Region pairs</b> (for example Central India and South India) are Microsoft-defined partner regions; they receive staged updates (not both at once) and priority recovery. You can choose any second region, but pairing helps with geo-redundant storage (GRS) and data residency within India.</li>
        <li><b>Common real causes of downtime:</b> bad deployment or configuration (the most common!), expired certificate or secret, quota/limit, dependency outage, human deletion. Regional disasters are far less frequent, so <b>zones + good deployment practice + backups</b> give most of the benefit.</li>
      </ul>
      <table><tr><th>Protection</th><th>Covers</th><th>Extra cost</th></tr>
      <tr><td>Single instance</td><td>Nothing</td><td>None</td></tr>
      <tr><td>2+ instances, one zone</td><td>Instance / host failure</td><td>About 2× compute</td></tr>
      <tr><td>Zone-redundant (3 zones)</td><td>Data-centre failure</td><td>Often small to 1.5×; some services charge nothing extra</td></tr>
      <tr><td>Second region</td><td>Regional disaster</td><td>From 5–10% (backup) to 100%+ (active-active)</td></tr></table>` },
    { h: 'RTO, RPO and the four strategies', p: `
      <p><b>RTO</b> (recovery time objective): maximum acceptable downtime. <b>RPO</b> (recovery point objective): maximum acceptable data loss, measured in time. RPO 5 minutes means you may lose the last 5 minutes of transactions.</p>
      <table><tr><th>Strategy</th><th>What runs in the 2nd region</th><th>Typical RTO</th><th>Typical RPO</th><th>Cost vs. primary</th></tr>
      <tr><td><b>Backup &amp; restore</b></td><td>Only backups (geo-redundant) and Bicep/IaC</td><td>Hours to a day</td><td>Minutes to 24 h</td><td>About +5–10%</td></tr>
      <tr><td><b>Pilot light</b></td><td>Data replicated (database replica), compute defined but switched off or tiny</td><td>30–120 min</td><td>Seconds to minutes</td><td>About +25–40%</td></tr>
      <tr><td><b>Warm standby</b></td><td>Everything running at reduced size, scaled up on failover</td><td>5–30 min</td><td>Seconds to minutes</td><td>About +50–70%</td></tr>
      <tr><td><b>Active-active</b></td><td>Full copy serving traffic at the same time</td><td>Seconds to minutes</td><td>Near zero (needs multi-write data)</td><td>About +100% and more complexity</td></tr></table>
      <p><b>Choose by criticality tier:</b> tier 0 (payments, core order flow): warm standby or active-active; tier 1 (internal ERP integration): pilot light; tier 2–3 (reports, dev tools): backup &amp; restore.</p>` },
    { h: 'Backup and point-in-time restore', p: `
      <ul>
        <li><b>Azure Backup</b> (Recovery Services vault or Backup vault): VMs, Azure Files, SQL in VM, blobs (operational and vaulted), disks, PostgreSQL. Use <b>GRS</b> or cross-region restore for DR, <b>immutable vaults</b> and soft delete against ransomware and accidents.</li>
        <li><b>Azure SQL Database:</b> automatic backups with <b>point-in-time restore (PITR)</b> default 7 days (up to 35), optional long-term retention (LTR) up to 10 years. Backups are geo-redundant by default, so you can restore into another region (RPO about 1 hour for geo-restore, RTO hours).</li>
        <li><b>Cosmos DB:</b> continuous backup (7 or 30 days PITR) or periodic; <b>Storage:</b> soft delete, versioning, blob PITR; <b>Key Vault:</b> soft delete and purge protection (on by default).</li>
        <li>An untested backup is not a backup. Do a restore test each quarter and time it.</li>
      </ul>` },
    { h: 'Replication and failover options by data service', p: `
      <table><tr><th>Service</th><th>Replication choice</th><th>Failover</th><th>Typical RPO</th></tr>
      <tr><td>Azure SQL Database / MI</td><td><b>Active geo-replication</b> or <b>Failover groups</b> (readable secondary, one listener name)</td><td>Manual or automatic with grace period</td><td>Seconds</td></tr>
      <tr><td>Cosmos DB</td><td>Add regions; multi-region writes optional</td><td>Automatic or manual; service-managed failover</td><td>Near zero to bounded staleness</td></tr>
      <tr><td>Storage account</td><td>LRS &lt; ZRS &lt; GRS &lt; GZRS (+ RA- read access)</td><td>Customer-managed account failover (data loss possible)</td><td>Usually &lt; 15 min, no SLA on replication time</td></tr>
      <tr><td>Service Bus Premium</td><td>Geo-disaster recovery (metadata only) or geo-replication (messages)</td><td>Manual promote of the secondary</td><td>Metadata only vs. near real-time</td></tr>
      <tr><td>VMs</td><td><b>Azure Site Recovery</b> replicates disks continuously</td><td>Recovery plans, test failover without impact</td><td>Seconds to minutes</td></tr>
      <tr><td>App Service / Functions / Container Apps</td><td>No data replication; deploy the same app to region 2 from IaC and pipeline</td><td>Front Door routing</td><td>n/a</td></tr></table>
      <p class="note"><b>Replication copies mistakes.</b> A <code>DELETE</code> without WHERE reaches the replica in seconds. Keep PITR and immutable backups as well.</p>` },
    { h: 'Traffic failover: DNS, Front Door, Traffic Manager', p: `
      <ul>
        <li><b>Azure Front Door</b> (global, layer 7): health probes every 30 s by default (configurable, as low as 5 s), priority or weighted origins, automatic switch in about a minute, TLS and WAF at the edge. Best default for web and APIs.</li>
        <li><b>Traffic Manager</b> (DNS-based): cheap, works with any protocol/endpoint, but clients cache DNS (TTL) so failover takes minutes. Use a TTL of 30–60 s for critical names.</li>
        <li><b>Application Gateway / Load Balancer</b> work inside a region (zone-aware); <b>cross-region Load Balancer</b> exists for layer 4.</li>
        <li><b>Do not</b> keep the failover button only in someone\'s head: write the runbook (promote database, scale up region 2, switch traffic, verify, communicate) and automate the repeated parts.</li>
        <li><b>Failback</b> (returning to the primary) is a separate planned operation with its own data sync; plan it.</li>
      </ul>` },
    { h: 'DR drills and the runbook', p: `
      <ol>
        <li><b>Write down</b> tiers, RTO/RPO per app, dependencies and the people with permissions (also when the primary region is down: do not store the runbook only in that region!).</li>
        <li><b>Test failover</b> in a non-production copy at least yearly (twice for tier 0). Site Recovery and SQL failover groups support test failovers without touching production.</li>
        <li><b>Game days:</b> practise a zone failure, a deleted database (restore PITR), an expired certificate and a failed deployment (rollback).</li>
        <li><b>Measure</b> real time and data loss; compare with RTO/RPO; fix gaps; record the date of the last successful drill.</li>
        <li><b>Check the supporting pieces:</b> DNS, certificates, secrets and Key Vault in region 2, identity (Entra ID is global), quotas in region 2 (request them in advance), firewall rules and private DNS, partner IP allow-lists.</li>
      </ol>` },
  ],
  terms: [
    ['SLA', 'Service Level Agreement: published monthly availability target for a service, with credits if missed.'],
    ['Composite SLA', 'The combined availability of several dependent services; serial chains multiply, redundant parts combine in parallel.'],
    ['Availability zone', 'An isolated data centre (or group) inside an Azure region with independent power, cooling and network.'],
    ['Region pair', 'Two regions in the same geography paired by Microsoft for staged updates and recovery priority.'],
    ['RTO', 'Recovery Time Objective: the longest outage you accept.'],
    ['RPO', 'Recovery Point Objective: the most data (measured in time) you accept to lose.'],
    ['Zone-redundant', 'A resource spread over several zones, surviving the loss of one automatically.'],
    ['Point-in-time restore (PITR)', 'Restoring a database or storage to any moment within the retention window.'],
    ['Failover group', 'Azure SQL feature that replicates databases to another region and gives one stable listener endpoint with automatic or manual failover.'],
    ['Azure Site Recovery (ASR)', 'Service that continuously replicates VMs to another region and orchestrates failover with recovery plans.'],
    ['Pilot light', 'A minimal always-on core (usually the data) in region 2; compute is started on demand.'],
    ['Warm standby', 'A reduced-size but running copy in region 2, scaled up on failover.'],
    ['Active-active', 'Two or more regions serving users at the same time.'],
    ['Failback', 'Returning production traffic to the original region after recovery.'],
    ['Immutable backup', 'A backup that cannot be changed or deleted during its retention period.'],
  ],
  links: [
    ['Reliability pillar: Azure Well-Architected', 'https://learn.microsoft.com/azure/well-architected/reliability/'],
    ['Azure availability zones', 'https://learn.microsoft.com/azure/reliability/availability-zones-overview'],
    ['Azure SQL failover groups', 'https://learn.microsoft.com/azure/azure-sql/database/failover-group-sql-db'],
    ['Azure Backup overview', 'https://learn.microsoft.com/azure/backup/backup-overview'],
    ['Azure Site Recovery', 'https://learn.microsoft.com/azure/site-recovery/site-recovery-overview'],
    ['Azure Front Door routing and health probes', 'https://learn.microsoft.com/azure/frontdoor/health-probes'],
    ['Azure SLAs', 'https://www.microsoft.com/licensing/docs/view/Service-Level-Agreements-SLA-for-Online-Services'],
  ],

  arch: [
    {
      id: 'dr', title: 'Two regions, active-passive', vb: [360, 470],
      desc: 'Front Door sends all traffic to the primary region (Central India). The database replicates asynchronously to the secondary (South India), where a warm app waits. When the primary fails, Front Door routes to the secondary. Try the failures and look at lost items and the replication backlog (your RPO).',
      normal: 'Normal day: all traffic goes to the primary region; the replica keeps up.',
      zones: [{ label: 'Central India (primary)', x: 8, y: 150, w: 168, h: 170, tone: 'net' }, { label: 'South India (secondary)', x: 184, y: 150, w: 168, h: 170, tone: 'ext' }],
      nodes: [
        { id: 'users', label: 'Users', sub: 'web + mobile', icon: '👥', x: 180, y: 36, kind: 'source', rate: 1.3,
          info: { what: 'Customers using the app.' } },
        { id: 'fd', label: 'Front Door', sub: 'health probes', icon: '🚪', x: 180, y: 106, conc: 10, cap: 20,
          info: { what: 'Global entry. Probes both origins; sends to the primary by priority and to the secondary when the primary is unhealthy.', how: ['Priority 1 primary, priority 2 secondary', 'Probe interval 30 s (can be 5–30 s), 3 of 4 samples', 'Failover in about 1–2 minutes'], cost: 'Standard about $35 per month base + usage; Premium about $330.', see: 'front-door-appgw' } },
        { id: 'appP', label: 'App', sub: '3 zones', icon: '🌐', x: 92, y: 200, conc: 6, cap: 8,
          info: { what: 'The production app, zone-redundant (3 instances across zones).', see: 'app-service' } },
        { id: 'appS', label: 'App (standby)', sub: 'warm, 1 instance', icon: '🌐', x: 268, y: 200, conc: 6, cap: 8,
          info: { what: 'The same app deployed from the same pipeline, running at small size. Scale it up on failover (or autoscale).', how: ['Deployed by the same Bicep and CI/CD', 'Reads/writes the local database'] } },
        { id: 'sqlP', label: 'SQL primary', sub: 'read-write', icon: '🗄️', x: 92, y: 275, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Azure SQL Database (zone-redundant) as the primary of a failover group.', see: 'sql' } },
        { id: 'sqlS', label: 'SQL secondary', sub: 'readable replica', icon: '🗄️', x: 268, y: 275, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Geo-replica. Becomes read-write after failover (automatic with a grace period, or manual).', how: ['Failover group listener name stays the same: no connection-string change'], cost: 'Same price as the primary compute (about 1× extra database cost).' } },
        { id: 'repl', label: 'Replication', sub: 'async log shipping', icon: '🔁', x: 180, y: 380, kind: 'queue', queue: true, cap: 4, qmax: 30,
          info: { what: 'Transaction log records waiting to be applied in the second region. Data in this backlog is <b>at risk</b>: it is your RPO if the primary dies now.', how: ['Typical lag: seconds', 'Measure with <code>sys.dm_geo_replication_link_status</code>'], breaks: ['Link or secondary problem: backlog grows, RPO grows'] } },
      ],
      links: [
        { from: 'users', to: 'fd', label: 'HTTPS' },
        { from: 'fd', to: 'appP', label: 'priority 1' },
        { from: 'fd', to: 'appS', fail: true, label: 'failover' },
        { from: 'appP', to: 'sqlP', sync: true },
        { from: 'appS', to: 'sqlS', sync: true },
        { from: 'sqlP', to: 'repl', label: 'commits', dash: true, via: [[92, 345], [180, 345]] },
        { from: 'repl', to: 'sqlS', label: 'apply', dash: true, via: [[268, 380]] },
      ],
      scenarios: [
        { id: 'region', label: 'Primary region down', down: ['appP', 'sqlP'], desc: '<b>The whole primary region is lost.</b> Front Door detects unhealthy probes and shifts traffic to the secondary (red markers, then success on the secondary path). The database must be failed over too. Data not yet replicated (the backlog at the moment of failure) is lost: that is your RPO.' },
        { id: 'dbonly', label: 'Primary DB down', down: ['sqlP'], desc: '<b>Only the primary database fails.</b> The app errors, probes fail, and traffic moves to the secondary region, which has its own database copy. A failover group can also promote the replica so the primary app keeps its endpoint.' },
        { id: 'lag', label: 'Replication lag', slow: { sqlS: 0.05 }, desc: '<b>The secondary applies changes very slowly.</b> The replication backlog grows: if the primary failed now you would lose everything in the backlog. Alert on lag so RPO is known, not assumed.' },
        { id: 'both', label: 'DR never tested', down: ['appP', 'sqlS'], desc: '<b>The primary fails and the standby\'s database is not usable</b> (never promoted, firewall or secret missing, quota). Failover reaches the standby app, but its calls fail and orders are lost (red). Standby that is never exercised is a false comfort: run drills.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A regional failover, step by step', diagram: 'dr',
      steps: [
        { t: 'Everything normal', links: ['users>fd', 'fd>appP', 'appP>sqlP'], d: '<p>Front Door sends users to the primary app. Writes commit in the primary database.</p>' },
        { t: 'Data is replicated asynchronously', links: ['sqlP>repl', 'repl>sqlS'], d: '<p>Commits are shipped to the secondary after they are done in the primary (asynchronous), so users are not slowed. The gap is your RPO.</p>', tip: 'Use the replication lag metric in your alerts.' },
        { t: 'The primary region fails', nodes: ['appP', 'sqlP'], d: '<p>Probes from Front Door get timeouts or 5xx from the primary origin.</p>' },
        { t: 'Front Door marks the origin unhealthy', links: ['fd>appP'], d: '<p>After several failed probes (about 1–2 minutes with defaults) the origin is removed from rotation.</p>', warn: 'Tune probe interval and sample thresholds against your RTO, but avoid flapping.' },
        { t: 'Database failover', nodes: ['sqlS'], d: '<p>A failover group promotes the secondary after a grace period (automatic policy, for example 1 hour default, often shortened) or an operator forces it. Forced failover accepts data loss.</p>', tip: 'Decide in advance who may press the button and who is on call.' },
        { t: 'Traffic goes to the secondary', links: ['fd>appS', 'appS>sqlS'], d: '<p>The standby app serves users. Scale it up (autoscale or a runbook step) and check quotas, certificates and secrets there.</p>' },
        { t: 'Verify and communicate', nodes: ['appS'], d: '<p>Run smoke tests (login, create order, read), tell users and partners, check queues and scheduled jobs (they must not run in both regions).</p>' },
        { t: 'Failback later', nodes: ['sqlP'], d: '<p>When the primary is healthy, re-establish replication in the reverse direction, test, and switch back in a quiet window. It is as risky as the failover itself.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Compare the four DR strategies for the same application. Cost is relative to one production region (1.0×).',
    cols: ['', 'Backup & restore', 'Pilot light', 'Warm standby', 'Active-active'],
    rows: [
      ['RTO', 'Hours to a day', '30–120 min', '5–30 min', 'Seconds to minutes'],
      ['RPO', 'Minutes to 24 h', 'Seconds to minutes', 'Seconds to minutes', 'Near zero'],
      ['Region 2 runs', 'Nothing (backups only)', 'Database replica only', 'Small full copy', 'Full copy, serving'],
      ['Extra cost', 'About 1.05–1.10×', 'About 1.25–1.4×', 'About 1.5–1.7×', 'About 2×+'],
      ['Complexity', 'Low (IaC + restore tests)', 'Medium', 'Medium-high', 'High (data conflicts, routing)'],
      ['Needs', 'IaC, geo-redundant backups, runbook', 'Geo-replica, IaC to build compute', 'Same pipeline to both regions, Front Door', 'Multi-write data (Cosmos DB) or partitioning by region'],
      ['Typical fit', 'Internal tools, reports', 'ERP integration, back office', 'Customer-facing web and orders', 'Payments at huge scale, global apps'],
    ],
    best: [
      { name: 'Backup & restore', when: 'You can live with hours of downtime. Cheapest; do not skip restore tests.' },
      { name: 'Pilot light', when: 'Data must be nearly current but a one-hour recovery is fine. Good default for business integrations.' },
      { name: 'Warm standby', when: 'Revenue stops when the site is down. Recovery in minutes without the cost of two full systems.' },
      { name: 'Active-active', when: 'Near-zero downtime is required and the team can handle multi-region data and operations.' },
    ],
  },
  decide: {
    title: 'How much DR do I need?', start: 'q1',
    nodes: {
      q1: { q: 'Is a whole-region outage in your risk list at all (versus bad deployments, deletions, a zone failure)?', a: [['Yes', 'q2'], ['Mostly the other risks', 'rZone']] },
      q2: { q: 'Can the business accept more than 4 hours of downtime?', a: [['Yes', 'q3'], ['No', 'q4']] },
      q3: { q: 'Can it accept losing up to a day of data?', a: [['Yes', 'rBackup'], ['No', 'rPilot']] },
      q4: { q: 'Must recovery be under a few minutes with almost no data loss?', a: [['Yes', 'rActive'], ['No, 15–60 minutes is fine', 'rWarm']] },
      rZone: { r: 'Zone-redundant deployment + backups + PITR + safe deployments', why: 'Covers the most likely failures at low cost. Add a restore drill and IaC to rebuild elsewhere.' },
      rBackup: { r: 'Backup & restore (geo-redundant backups + IaC)', why: 'Lowest cost. Restore tests prove the RTO.' },
      rPilot: { r: 'Pilot light', why: 'Geo-replicated database, compute built by IaC on demand. RPO seconds, RTO about an hour.' },
      rWarm: { r: 'Warm standby with Front Door', why: 'Small running copy, scale up on failover. Good balance of cost and speed.' },
      rActive: { r: 'Active-active', why: 'Highest cost and complexity. Use multi-write data and test regional isolation often.' },
    },
  },

  cost: {
    intro: 'Same application, four DR strategies. Enter your monthly production cost (compute and database separately); the calculator adds the second-region cost. Percentages are typical assumptions and editable via the unit prices.',
    inputs: [
      { id: 'comp', label: 'Production compute (app tier) per month', min: 100, max: 50000, val: 1500, log: true, unit: 'USD' },
      { id: 'db', label: 'Production database per month', min: 100, max: 50000, val: 1000, log: true, unit: 'USD' },
      { id: 'tb', label: 'Backup / data size', min: 0.1, max: 50, val: 1, unit: 'TB' },
    ],
    plans: [
      { name: 'Backup & restore', note: 'region 2 empty', items: [
        { label: 'Geo-redundant backup storage', note: 'about $0.10 per GB-month', unit: 'GB-month', price: 0.10, qty: v => v.tb * 1024 * 2 },
        { label: 'Restore drill (temporary resources, 2 days a year)', unit: 'USD', price: 1, qty: v => (v.comp + v.db) * 2 / 30 / 12 },
      ] },
      { name: 'Pilot light', note: 'database replica + tiny compute', items: [
        { label: 'Geo-replica database', unit: 'USD', price: 1, qty: v => v.db },
        { label: 'Minimal compute (10% of production)', unit: 'USD', price: 1, qty: v => v.comp * 0.1 },
        { label: 'Replication transfer', note: 'about $0.02 per GB, assume 3× data per month', unit: 'GB', price: 0.02, qty: v => v.tb * 1024 * 3 },
        { label: 'Backups', unit: 'GB-month', price: 0.10, qty: v => v.tb * 1024 },
      ] },
      { name: 'Warm standby', note: 'half-size copy + Front Door', items: [
        { label: 'Geo-replica database', unit: 'USD', price: 1, qty: v => v.db },
        { label: 'Standby compute (40% of production)', unit: 'USD', price: 1, qty: v => v.comp * 0.4 },
        { label: 'Front Door Standard', note: 'about $35 base + traffic', unit: 'month', price: 60, qty: v => 1 },
        { label: 'Replication transfer', unit: 'GB', price: 0.02, qty: v => v.tb * 1024 * 3 },
        { label: 'Backups', unit: 'GB-month', price: 0.10, qty: v => v.tb * 1024 },
      ] },
      { name: 'Active-active', noBest: true, note: 'full second region, serving traffic', items: [
        { label: 'Second full database (multi-write)', unit: 'USD', price: 1, qty: v => v.db * 1.2 },
        { label: 'Full second compute', unit: 'USD', price: 1, qty: v => v.comp },
        { label: 'Front Door Premium', note: 'about $330 base', unit: 'month', price: 330, qty: v => 1 },
        { label: 'Replication transfer', unit: 'GB', price: 0.02, qty: v => v.tb * 1024 * 6 },
        { label: 'Extra operations effort (monitoring, tests)', unit: 'USD', price: 1, qty: v => 400 },
      ] },
    ],
    tips: [
      'The numbers show the <b>extra</b> cost of DR on top of production. Compare it with the real cost of an hour of downtime.',
      'Zone redundancy is usually the best first step: often free or only slightly more expensive, and it removes the most likely infrastructure failure.',
      'In pilot light and warm standby, keep the standby app at the smallest SKU that can still start, and use autoscale or a runbook to scale up.',
      'Reserved instances / savings plans apply to standby compute too, but only if it runs continuously.',
      'Stop paying for drills you do not run: create the test environment from Bicep, test, delete.',
    ],
  },

  build: {
    intro: 'Build a pilot-light-to-warm-standby setup: zone-redundant primary, SQL failover group to a second region, Front Door with priority routing, and a PITR restore drill.',
    arch: 'Front Door (priority 1 = <code>centralindia</code>, priority 2 = <code>southindia</code>) → App Service in each region → SQL failover group (primary Central India, secondary South India). Backups are geo-redundant; restore tested.',
    steps: [
      { t: 'Zone-redundant primary', d: 'Premium v3 plan with 3 instances across zones. Zone redundancy must be chosen at creation.',
        cli: 'az group create -n rg-shop-prod-cin -l centralindia\naz appservice plan create -g rg-shop-prod-cin -n plan-shop-cin \\\n  --sku P1v3 --is-linux --zone-redundant --number-of-workers 3\naz webapp create -g rg-shop-prod-cin -p plan-shop-cin -n app-shop-cin \\\n  --runtime "PYTHON:3.12"',
        bicep: "resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {\n  name: 'plan-shop-cin'\n  location: 'centralindia'\n  kind: 'linux'\n  sku: { name: 'P1v3', tier: 'PremiumV3', capacity: 3 }\n  properties: { reserved: true, zoneRedundant: true }\n}" },
      { t: 'Deploy the same app to the second region', d: 'Same Bicep module, different location and a small size; the pipeline deploys to both.',
        cli: 'az group create -n rg-shop-prod-sin -l southindia\naz appservice plan create -g rg-shop-prod-sin -n plan-shop-sin --sku P1v3 --is-linux --number-of-workers 1\naz webapp create -g rg-shop-prod-sin -p plan-shop-sin -n app-shop-sin --runtime "PYTHON:3.12"' },
      { t: 'SQL failover group', d: 'A second logical server in the second region and a failover group. Apps use the listener names (read-write and read-only), so a failover needs no code change.',
        cli: 'az sql server create -g rg-shop-prod-sin -n sql-shop-sin -l southindia \\\n  --enable-ad-only-auth --external-admin-principal-type Group \\\n  --external-admin-name sg-sql-admins --external-admin-sid <group-object-id>\naz sql failover-group create -g rg-shop-prod-cin -s sql-shop-cin -n fog-shop \\\n  --partner-server sql-shop-sin --partner-resource-group rg-shop-prod-sin \\\n  --add-db shopdb --failover-policy Automatic --grace-period 1\n# connect to: fog-shop.database.windows.net (follows the primary)',
        bicep: "resource fog 'Microsoft.Sql/servers/failoverGroups@2023-05-01-preview' = {\n  parent: sqlPrimary\n  name: 'fog-shop'\n  properties: {\n    readWriteEndpoint: { failoverPolicy: 'Automatic', failoverWithDataLossGracePeriodMinutes: 60 }\n    partnerServers: [ { id: sqlSecondary.id } ]\n    databases: [ shopDb.id ]\n  }\n}" },
      { t: 'Front Door with priority origins', d: 'Priority 1 for the primary, priority 2 for the standby. Probe a real /health endpoint.',
        cli: 'az afd profile create -g rg-shop-global -n afd-shop --sku Standard_AzureFrontDoor\naz afd endpoint create -g rg-shop-global --profile-name afd-shop -n shop --enabled-state Enabled\naz afd origin-group create -g rg-shop-global --profile-name afd-shop -n og-web \\\n  --probe-request-type GET --probe-protocol Https --probe-path /health --probe-interval-in-seconds 30 \\\n  --sample-size 4 --successful-samples-required 3 --additional-latency-in-milliseconds 50\naz afd origin create -g rg-shop-global --profile-name afd-shop --origin-group-name og-web -n cin \\\n  --host-name app-shop-cin.azurewebsites.net --origin-host-header app-shop-cin.azurewebsites.net --priority 1 --weight 1000 --enabled-state Enabled\naz afd origin create -g rg-shop-global --profile-name afd-shop --origin-group-name og-web -n sin \\\n  --host-name app-shop-sin.azurewebsites.net --origin-host-header app-shop-sin.azurewebsites.net --priority 2 --weight 1000 --enabled-state Enabled' },
      { t: 'Backups and a restore drill', d: 'Raise PITR retention, keep a long-term backup, and practise restoring to a new database name.',
        cli: 'az sql db str-policy set -g rg-shop-prod-cin -s sql-shop-cin -n shopdb --retention-days 14\naz sql db ltr-policy set -g rg-shop-prod-cin -s sql-shop-cin -n shopdb \\\n  --weekly-retention P4W --monthly-retention P12M --week-of-year 1\n\n# DRILL: restore to 10 minutes ago into a new database\naz sql db restore -g rg-shop-prod-cin -s sql-shop-cin -n shopdb --dest-name shopdb-drill \\\n  --time "2026-01-15T10:30:00Z"' },
      { t: 'Test failover and time it', d: 'Run in a test environment first. Measure the time from "go" to "first successful order" and the data you lost.',
        cli: '# planned failover (no data loss) - promote the secondary\naz sql failover-group set-primary -g rg-shop-prod-sin -s sql-shop-sin -n fog-shop\n\n# forced failover (primary is gone, data loss possible)\n# az sql failover-group set-primary -g rg-shop-prod-sin -s sql-shop-sin -n fog-shop --allow-data-loss' },
    ],
    verify: [
      'Stop the primary web app: within about 1–2 minutes the Front Door endpoint serves from the South India origin.',
      'Run the planned failover: the listener name <code>fog-shop</code> keeps working and the app writes to the new primary.',
      'Restore <code>shopdb-drill</code> from PITR and compare a known table: row counts match the chosen point.',
      'Write the measured RTO/RPO and the date of the drill in the runbook.',
    ],
  },

  pitfalls: [
    { t: 'SLA confusion', symptom: 'The business expects 99.99% because "the database has 99.99%".', cause: 'Ignoring that the chain multiplies and that SLA is a credit policy, not a guarantee.', fix: 'Compute the composite SLA, show the downtime in minutes, and agree a target by tier.' },
    { t: 'Replication treated as backup', symptom: 'A bad script deletes data and it vanishes from both regions.', cause: 'Replicas copy every change.', fix: 'PITR, long-term retention, soft delete, immutable backups, and a tested restore.' },
    { t: 'Untested standby', symptom: 'Failover works in the diagram, then the standby app fails with an expired secret or no quota.', cause: 'Region 2 drifted: stale deployment, missing Key Vault secrets, no capacity quota.', fix: 'Same pipeline deploys both regions, quotas requested in advance, and a yearly drill.' },
    { t: 'DR runbook inside the failed region', symptom: 'Nobody can open the plan during the outage.', cause: 'Wiki, secrets and pipelines live only in the primary region.', fix: 'Keep the runbook and break-glass access outside the primary region.' },
    { t: 'Duplicate scheduled jobs after failover', symptom: 'Jobs run in both regions and double-process data.', cause: 'Timers and queue consumers are active in both.', fix: 'Disable them in the passive region or use leader election / a regional flag.' },
    { t: 'DNS TTL too long', symptom: 'Failover happens, but users reach the old region for an hour.', cause: 'Traffic Manager or DNS records with a TTL of 3600 s.', fix: 'Use Front Door, or set a TTL of 30–60 s on critical names.' },
    { t: 'Zone redundancy forgotten', symptom: 'A single-zone event takes the app down although it has "3 instances".', cause: 'All instances landed in one zone because zone redundancy was not enabled.', fix: 'Enable zone redundancy at creation (it often cannot be changed later) and verify with the portal or CLI.' },
    { t: 'Failover without failback plan', symptom: 'The secondary becomes the main region permanently, undersized and unprotected.', cause: 'No plan to rebuild replication in the other direction.', fix: 'The runbook has a failback section; after failover, restore redundancy first.' },
  ],

  checklist: [
    'Each application has a tier with agreed RTO and RPO, signed off by the business.',
    'Composite SLA calculated and communicated in minutes of downtime.',
    'Zone-redundant deployment for tier 0 and tier 1 services in regions that support it.',
    'Backups with PITR, long-term retention where required, soft delete and immutability.',
    'A restore drill done in the last 3 months, with measured time.',
    'Region 2 (if needed) is created from the same IaC and pipeline; quotas and secrets are in place.',
    'Traffic failover tested (Front Door or DNS) and TTL values checked.',
    'Runbook stored outside the primary region; roles for who may fail over are defined.',
    'Replication lag monitored and alerted.',
    'Annual full DR drill, results reviewed and gaps tracked.',
  ],
  quiz: [
    { q: 'Front Door 99.99%, App Service 99.95%, SQL 99.99% in a chain. The best simple estimate?', a: ['99.99%', 'About 99.93% (multiply)', '99.95%', 'The average of the three'], c: 1, why: 'Serial dependencies multiply: 0.9999 × 0.9995 × 0.9999 ≈ 0.9993.' },
    { q: 'RPO of 5 minutes means:', a: ['The service must be back in 5 minutes', 'You may lose up to 5 minutes of data', 'Backups run every 5 hours', 'Replication is synchronous'], c: 1, why: 'RPO is about data loss; RTO is about time to recover.' },
    { q: 'An engineer deletes a table by mistake. Which protects you?', a: ['Geo-replication only', 'Point-in-time restore or an immutable backup', 'A second availability zone', 'Front Door'], c: 1, why: 'Replication copies the delete; PITR and backups let you go back in time.' },
    { q: 'Which DR strategy keeps a replicated database but compute switched off or tiny?', a: ['Backup and restore', 'Pilot light', 'Active-active', 'Single region'], c: 1, why: 'Pilot light keeps the core (data) alive and builds the rest on demand.' },
    { q: 'What do availability zones protect against?', a: ['Regional disasters', 'A data-centre failure inside a region', 'A bad deployment', 'Accidental deletion'], c: 1, why: 'Zones are separate data centres in one region; for a regional disaster you need a second region.' },
    { q: 'Why do DR drills matter?', a: ['They are required by Azure', 'They prove the real RTO/RPO and find drift and missing quotas or secrets', 'They reduce the bill', 'They replace backups'], c: 1, why: 'Only an exercised recovery is trustworthy.' },
  ],
});




