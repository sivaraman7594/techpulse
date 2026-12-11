BOOK.add({
  id: 'case-integration', part: 17, order: 1, icon: '🧩', minutes: 40,
  title: 'Case: a fragile booking integration, redesigned',
  tagline: 'Contoso\'s dealer-to-ERP pipeline loses bookings. See why, then rebuild it properly.',
  summary: 'Contoso\'s dealers post vehicle bookings that must reach an on-premises ERP. The first version "worked" in testing but silently lost bookings in production: one retry, a short lock, swallowed errors, a single gateway, a retry job that times out, and nobody watching the dead-letter queue. This case walks through <b>every failure, the redesign, the cost, the migration steps and the runbooks</b>.',
  analogy: 'Imagine a courier company with one van, one driver, and no tracking. If the van breaks down, parcels go straight to a "lost" shelf nobody checks. The fix is not a faster van: it is a second van, a sorting room that holds parcels safely, a driver who tries again later, a tracking number on every parcel, and a manager who gets a call when the "lost" shelf is not empty.',
  points: [
    'The pipeline lost data because of <b>five small settings and habits</b>, not because Azure is unreliable: MaxDeliveryCount 1, lock shorter than the ERP call, swallowed exceptions, a single gateway node, and no DLQ alert.',
    'The redesign keeps the same building blocks (Service Bus, Functions, gateway) but <b>uses them as intended</b>: APIM front door, topic + subscription, 5–10 tries, lock renewal, idempotent worker, delayed retry queue, clustered gateway.',
    '<b>Every booking has one ID</b> that travels through APIM, Service Bus, the worker, the ERP and the tracking DB. Support can answer "where is booking BK-1042?" in one KQL query.',
    '<b>Managed identity everywhere</b>: no connection strings in code, no hard-coded passwords.',
    'A <b>daily reconciliation job</b> compares source and ERP, so even a bug nobody thought of is caught within 24 hours.',
    'The "after" design costs about <b>$20–$160 per month more</b> for infrastructure, and saves many hours of firefighting. Cost is not the reason it was broken.',
  ],
  read: [
    { h: 'The business problem', p: `
      <p>Contoso sells vehicles through 300 dealers. Each dealer system posts a <b>booking</b> (customer, vehicle, price, advance payment). The ERP, which lives in Contoso\'s data centre, must receive every booking exactly once, because finance, stock and invoicing all start from it.</p>
      <p>Volume: about 3,000 bookings a day, 10× that in a festival week. The ERP is old, slow (1–5 seconds per call, 20+ seconds at month-end) and has a maintenance window every Sunday night.</p>
      <p class="note">Success is not "the app is up". Success is <b>every booking from every dealer appears once in the ERP</b>, and if it cannot, someone knows within minutes.</p>` },
    { h: 'The "before" architecture', p: `
      <ol>
        <li>Dealer system → HTTP POST → <b>Azure Function</b> (ingest).</li>
        <li>The function sends the booking to a <b>Service Bus queue</b> with <code>MaxDeliveryCount = 1</code> and the default <b>1-minute lock</b>.</li>
        <li>A <b>middleware Function</b> reads the queue and calls the ERP <b>synchronously</b> through an <b>on-premises data gateway installed on one machine</b>.</li>
        <li>The code wraps everything in <code>try / catch</code>, logs, and returns normally. The <b>tracking database</b> is written with a <b>hard-coded connection string</b> (SQL login and password in the source).</li>
        <li>A <b>timer Function every 30 minutes</b> tries to re-push failed bookings. It loops over all failed rows in one run, so when there are many it hits the 5-minute Consumption timeout and dies half-way.</li>
        <li>Nobody has an alert on the dead-letter queue.</li>
      </ol>` },
    { h: 'What actually went wrong (root causes)', p: `
      <table><tr><th>Symptom users saw</th><th>Real cause</th><th>Why it happens</th></tr>
      <tr><td>Bookings missing after a Sunday patch</td><td>Single gateway machine rebooted. <code>MaxDeliveryCount = 1</code>.</td><td>First failure = dead-lettered at once. No second chance.</td></tr>
      <tr><td>The same booking twice in the ERP</td><td>ERP took 90 s; lock was 60 s.</td><td>Lock expired, message reappeared, a second worker called the ERP again. The ERP had no idempotency check.</td></tr>
      <tr><td>Dashboard green, bookings missing</td><td>Swallowed exceptions.</td><td>The function returned normally, so Service Bus completed (deleted) the message.</td></tr>
      <tr><td>Backlog of 40,000 at month-end</td><td>Synchronous call to a slow ERP, 3 workers.</td><td>Each worker slot waits for the ERP; throughput equals the ERP\'s speed, and the queue silently grows.</td></tr>
      <tr><td>Retry job never finishes</td><td>30-minute timer, one big loop, 5-minute limit.</td><td>The same oldest items are retried first and block the rest. Items that fail again are never delayed.</td></tr>
      <tr><td>Found out from a dealer phone call</td><td>No DLQ alert.</td><td>Dead letters piled up for 9 days.</td></tr>
      <tr><td>Security audit finding</td><td>SQL password in source control.</td><td>Copy-paste from the portal; nobody rotated it in 2 years.</td></tr></table>` },
    { h: 'Design principles for the redesign', p: `
      <ul>
        <li><b>Accept fast, process later.</b> The dealer gets <code>202 Accepted</code> once the booking is safely on the broker. The ERP is never in the dealer\'s request path.</li>
        <li><b>Assume every step fails sometimes.</b> Tries, back-off, delayed retry, and a final parking place with an alert.</li>
        <li><b>Make every step idempotent.</b> Duplicates are normal in at-least-once delivery. The booking ID is the key everywhere (Service Bus <code>MessageId</code>, ERP external reference, tracking-DB primary key).</li>
        <li><b>Never swallow an exception.</b> Let it throw, or dead-letter with a reason.</li>
        <li><b>Timeout &lt; lock.</b> The ERP call timeout (for example 45 s) must be shorter than the lock (for example 2–3 min with renewal).</li>
        <li><b>No single points of failure</b> on the path: two gateway nodes, zone-redundant Azure services where cheap.</li>
        <li><b>Observe by business ID.</b> One correlation ID, one KQL query.</li>
        <li><b>Verify independently.</b> A reconciliation job that does not trust the pipeline.</li>
      </ul>` },
    { h: 'The "after" architecture', p: `
      <ol>
        <li><b>API Management</b> is the front door: subscription key or OAuth per dealer, JSON schema validation, rate limit per dealer, and a correlation header. See <b>apim</b>.</li>
        <li>APIM forwards to a small <b>ingest Function</b> (or sends straight to Service Bus with a policy). It uses a managed identity and sets <code>MessageId = bookingId</code>.</li>
        <li>A <b>topic</b> <code>bookings</code> with duplicate detection. Subscription <code>erp</code> has <code>MaxDeliveryCount = 8</code>, a 3-minute lock and dead-letter on expiry. Other subscriptions (analytics, notifications) can be added later without touching the sender.</li>
        <li>The <b>worker</b> checks the tracking DB first ("already done?"), calls the ERP with a 45 s timeout and two quick in-process retries, then <b>upserts</b> the result and completes the message.</li>
        <li>After the broker gives up on a message, it goes to a <b>retry queue</b> where it is re-sent with a <b>scheduled delay</b> (5 min, 15 min, 1 h, 4 h). Only after the last step does it reach the <b>DLQ</b>.</li>
        <li>The <b>data gateway is a cluster of two nodes</b> on different hosts. Outbound-only connection to Azure.</li>
        <li><b>Managed identity</b> for Service Bus, Key Vault and SQL (Entra authentication). No secrets in code.</li>
        <li><b>Application Insights</b> with the booking ID as a custom dimension; alerts on DLQ &gt; 0, backlog age, worker failures; a nightly <b>reconciliation</b> job.</li>
      </ol>` },
    { h: 'Why each choice (and the alternatives)', p: `
      <table><tr><th>Choice</th><th>Why</th><th>Alternative</th></tr>
      <tr><td>APIM Consumption (small) or Basic v2</td><td>Per-dealer keys, throttling, validation without code. Pay per call.</td><td>Front Door + Function with its own checks; fine for 1–2 clients.</td></tr>
      <tr><td>Service Bus Standard topic</td><td>DLQ, sessions, scheduled messages, duplicate detection. About $10/month.</td><td>Storage queue: cheaper, but no topics, no scheduled retry per message, no built-in DLQ.</td></tr>
      <tr><td>Functions (Consumption/Flex)</td><td>Scales to zero, Service Bus trigger with lock renewal built in.</td><td>Container Apps with KEDA scaler when you need longer runs.</td></tr>
      <tr><td>Gateway cluster</td><td>Two nodes remove the reboot outage. No VPN needed, outbound 443 only.</td><td>VPN/ExpressRoute + private endpoints + a hybrid connection when the network team allows.</td></tr>
      <tr><td>Retry queue with scheduled delay</td><td>Back-off without a timer job that can time out; each message retries on its own clock.</td><td>Durable Functions with a timer, or a Logic App with retry policy.</td></tr>
      <tr><td>Reconciliation job</td><td>Detects what you did not predict.</td><td>Nothing replaces it; some teams do it hourly.</td></tr></table>` },
    { h: 'Migration plan (from broken to fixed, without a big bang)', p: `
      <ol>
        <li><b>Week 0 – stop the bleeding.</b> Add DLQ and backlog alerts to the existing queue. Raise <code>MaxDeliveryCount</code> to 8 and the lock to 3 minutes. Remove swallowed exceptions. These are config and small code changes; deploy today.</li>
        <li><b>Week 1 – recover.</b> Build the reconciliation query (source vs ERP) and replay the missing bookings through the runbook.</li>
        <li><b>Week 2 – secure.</b> Move the tracking DB to Entra authentication with a managed identity; delete the hard-coded string and rotate the SQL password.</li>
        <li><b>Week 3 – harden the path.</b> Install the second gateway node and form the cluster. Make the worker idempotent (check tracking DB, upsert).</li>
        <li><b>Week 4 – retry queue.</b> Replace the 30-minute timer with scheduled-delay retries. Run both for a week, then switch the timer off.</li>
        <li><b>Week 5 – front door.</b> Put APIM in front, publish the new URL to dealers in batches, keep the old Function URL alive for 30 days.</li>
        <li><b>Week 6 – topic.</b> Create the topic and subscription; switch the ingest function to the topic; remove the old queue after it is empty.</li>
      </ol>
      <p class="note">Each step is independently useful and reversible. Never combine "new design" and "data fix" in one release.</p>` },
    { h: 'Runbooks you should write on day one', p: `
      <table><tr><th>Runbook</th><th>Trigger</th><th>Steps</th></tr>
      <tr><td>DLQ not empty</td><td>Alert: <code>DeadletteredMessages &gt; 0</code></td><td>1) Peek the DLQ, read <code>DeadLetterReason</code>. 2) If the cause is a platform outage (gateway, ERP), wait for recovery. 3) If a data problem, fix the data or the code. 4) Resubmit with a new <code>MessageId</code> suffix (<code>-r1</code>) and check the tracking DB afterwards.</td></tr>
      <tr><td>Backlog growing</td><td>Active messages &gt; 500 for 15 min, or oldest message age &gt; 30 min</td><td>Check ERP latency in App Insights. If ERP is slow, do nothing but inform the business; do not add workers (you would overload the ERP).</td></tr>
      <tr><td>Gateway node down</td><td>Gateway status alert or Function failures calling the ERP</td><td>Cluster keeps working on node 2. Fix node 1 within the day.</td></tr>
      <tr><td>Reconciliation mismatch</td><td>Daily job finds booking IDs missing in the ERP</td><td>Look up the ID in App Insights; replay from the tracking DB or the DLQ.</td></tr>
      <tr><td>ERP maintenance window</td><td>Planned</td><td>No action. Messages wait; the retry queue takes over after the broker tries.</td></tr></table>` },
    { h: 'Observability: one ID, end to end', p: `
      <p>The dealer sends <code>X-Booking-Id: BK-1042</code> (or APIM generates one). Every hop copies it into the message <code>correlation_id</code> / application property and into the telemetry as a custom dimension <code>bookingId</code>.</p>
      <p>One KQL query then answers support:</p>
      <p><code>union requests, dependencies, traces, exceptions | where customDimensions.bookingId == 'BK-1042' | order by timestamp asc</code></p>
      <p>You see: APIM accepted at 10:01:02, worker attempt 1 failed (gateway timeout) at 10:01:50, retry scheduled 10:06, ERP accepted at 10:06:12, tracking DB updated. See <b>monitor-insights</b> and <b>kql-alerts</b>.</p>` },
  ],
  terms: [
    ['Idempotent worker', 'A worker whose result is the same if the same booking arrives twice (check "already done?", upsert by booking ID).'],
    ['MaxDeliveryCount', 'How many times Service Bus hands a message out before dead-lettering it. 1 means "no second chance".'],
    ['Lock duration', 'How long a received message is hidden from others. Must be longer than normal processing or auto-renewed.'],
    ['Lock renewal', 'The client extends the lock while a long operation is still running (Functions: <code>maxAutoLockRenewalDuration</code>).'],
    ['Dead-letter queue', 'Sub-queue that stores messages that could not be processed, with a reason. Needs an alert and a runbook.'],
    ['Scheduled retry', 'Re-sending a message with <code>ScheduledEnqueueTime</code> in the future so retries are spaced out (back-off).'],
    ['Data gateway cluster', 'Two or more gateway installations registered as one cluster. If one node is offline, calls use another.'],
    ['Managed identity', 'An identity Azure gives to an app; it gets tokens without any stored password. See rbac-mi.'],
    ['Correlation ID', 'An ID copied through every hop so logs from different services can be joined.'],
    ['Reconciliation', 'An independent comparison of two systems of record (source vs ERP) to find differences.'],
    ['Back-off', 'Waiting longer between each retry (for example 5 min, 15 min, 1 h) so a recovering system is not hit by a flood.'],
    ['Poison message', 'A message that fails every time (bad data). Retrying forever never helps; it needs a human or a code fix.'],
    ['Upsert', 'Insert if new, update if it exists. Safe to repeat.'],
    ['Claim check', 'Store a big payload in Blob and send only a reference in the message.'],
  ],
  links: [
    ['Service Bus dead-letter queues', 'https://learn.microsoft.com/azure/service-bus-messaging/service-bus-dead-letter-queues'],
    ['Service Bus message locks and settlement', 'https://learn.microsoft.com/azure/service-bus-messaging/message-transfers-locks-settlement'],
    ['Service Bus scheduled messages', 'https://learn.microsoft.com/azure/service-bus-messaging/message-deferral'],
    ['On-premises data gateway clusters', 'https://learn.microsoft.com/data-integration/gateway/service-gateway-high-availability-clusters'],
    ['Reliable web app pattern: retry and circuit breaker', 'https://learn.microsoft.com/azure/architecture/patterns/retry'],
    ['Idempotent consumer pattern (Service Bus duplicate detection)', 'https://learn.microsoft.com/azure/service-bus-messaging/duplicate-detection'],
    ['App Insights telemetry correlation', 'https://learn.microsoft.com/azure/azure-monitor/app/distributed-trace-data'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'before', title: 'BEFORE: the fragile pipeline', vb: [360, 540],
      desc: 'Dealer → Function → queue (1 try, 1 min lock) → middleware → <b>single</b> gateway → ERP. A 30-minute timer tries to rescue dead letters. Click each scenario and watch where the bookings go.',
      normal: 'Normal day: bookings flow to the ERP. It looks healthy, which is exactly why nobody notices the missing safety nets.',
      zones: [
        { label: 'Azure', x: 8, y: 70, w: 344, h: 224, tone: 'net' },
        { label: 'On-prem', x: 8, y: 300, w: 190, h: 228, tone: 'onprem' },
      ],
      nodes: [
        { id: 'src', label: 'Dealer system', sub: 'posts bookings', icon: '🏪', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Dealer software that POSTs a booking. It retries on timeout with no idempotency key.', breaks: ['A timeout then a retry means two bookings'] } },
        { id: 'api', label: 'Ingest Function', sub: 'HTTP → queue', icon: '⚡', x: 180, y: 108, conc: 8, cap: 14,
          info: { what: 'Receives the POST and sends it to the queue.', how: ['No validation, no dealer throttling', 'Anonymous function key shared by all dealers'], breaks: ['Catches the send exception and still returns 200'], see: 'functions' } },
        { id: 'q', label: 'Queue', sub: '1 try · lock 1 min', icon: '📬', x: 180, y: 180, kind: 'queue', queue: true, cap: 30, qmax: 40, maxDelivery: 1, lock: 1.2,
          info: { what: 'Service Bus queue with <code>MaxDeliveryCount = 1</code> and a 1-minute lock.', how: ['One failed attempt means the message is dead-lettered immediately'], breaks: ['Any blip = DLQ', 'Slow consumer = lock expires = duplicate'], see: 'messaging' } },
        { id: 'dlq', label: 'Dead-letter', sub: 'nobody watches', icon: '☠️', x: 290, y: 180, kind: 'dlq', queue: true, qmax: 30, cap: 0.4,
          info: { what: 'Where failed bookings sit. There is no alert, so they sit for days.', breaks: ['Finance finds out at month-end close'] } },
        { id: 'worker', label: 'Middleware', sub: 'sync ERP call', icon: '⚙️', x: 90, y: 252, conc: 3, cap: 3,
          info: { what: 'Reads the queue and calls the ERP and waits for the answer.', how: ['<code>try { ... } catch { log }</code> then return OK', 'Tracking DB connection string is hard-coded'], breaks: ['A failure is logged and the message is completed: the booking is gone'], see: 'functions' } },
        { id: 'timer', label: '30-min retry', sub: 'timer · times out', icon: '⏱️', x: 290, y: 252, conc: 1, cap: 0.35,
          info: { what: 'Every 30 minutes it loops over failed rows and re-pushes them.', breaks: ['One long loop hits the 5-minute limit, retries the same oldest items first, and has no back-off'] } },
        { id: 'gw', label: 'Gateway', sub: 'ONE machine', icon: '🔌', x: 90, y: 342, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'Single on-premises data gateway. Windows updates reboot it.', breaks: ['Reboot, disk full or network blip = every call fails'], see: 'hybrid' } },
        { id: 'erp', label: 'ERP', sub: 'slow, on-prem', icon: '🏭', x: 90, y: 414, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'System of record. 1–5 s per booking, much slower at month-end.', breaks: ['No idempotency key: a duplicate call creates a duplicate booking'] } },
        { id: 'db', label: 'Tracking DB', sub: 'hard-coded login', icon: '🗄️', x: 90, y: 484, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Status per booking. Password lives in source code.', breaks: ['Leaked credential, rotation impossible without redeploy'], see: 'key-vault' } },
      ],
      links: [
        { from: 'src', to: 'api', label: 'HTTPS POST' },
        { from: 'api', to: 'q', label: 'send' },
        { from: 'q', to: 'worker', label: 'peek-lock' },
        { from: 'q', to: 'dlq', fail: true, label: 'after 1 try' },
        { from: 'worker', to: 'gw', sync: true, label: 'RFC call' },
        { from: 'gw', to: 'erp', sync: true },
        { from: 'erp', to: 'db', label: 'status' },
        { from: 'dlq', to: 'timer', label: 'every 30 min', dash: true },
        { from: 'timer', to: 'gw', sync: true, bend: 20 },
      ],
      scenarios: [
        { id: 'gwdown', label: 'Gateway down', down: ['gw'], desc: '<b>Sunday patching reboots the single gateway.</b> Each booking fails once, goes straight to the <b>dead-letter queue</b> (MaxDeliveryCount 1) and the timer cannot help because it also needs the gateway. Look at the dead-letter and lost counters: bookings are gone until a human notices.' },
        { id: 'erpslow', label: 'ERP slow', slow: { erp: 0.1 }, desc: '<b>The ERP takes 10× longer (month-end).</b> The 3 worker slots are held, the <b>backlog grows</b> (waiting counter) even though nothing is "down". In real life the calls also outlast the 1-minute lock, so messages reappear: duplicates reach the ERP, or the single delivery is used up and they dead-letter.' },
        { id: 'spike', label: 'Festival spike ×5', load: 5, desc: '<b>5× more bookings.</b> The synchronous middleware is capped by the ERP speed, so the <b>queue fills (large waiting counter)</b>. The oldest messages age past their lock and, with one delivery allowed, can dead-letter. Without alerts nobody sees it.' },
        { id: 'timerfail', label: 'ERP down', down: ['erp'], desc: '<b>ERP down for maintenance.</b> Everything fails once: bookings dead-letter. The 30-minute timer retries too slowly and cannot finish the pile. Compare with the "after" design.' },
      ],
    },
    {
      id: 'after', title: 'AFTER: the resilient pipeline', vb: [360, 610],
      desc: 'APIM validates, a topic holds the bookings, the worker is idempotent, retries are delayed with back-off, the gateway is a cluster, and every parked message raises an alert. Run the same scenarios and compare.',
      normal: 'Normal day: same traffic, but every hop has a safety net and an owner.',
      zones: [
        { label: 'Azure', x: 8, y: 68, w: 344, h: 322, tone: 'net' },
        { label: 'On-prem', x: 8, y: 400, w: 190, h: 200, tone: 'onprem' },
      ],
      nodes: [
        { id: 'src', label: 'Dealer system', sub: 'sends X-Booking-Id', icon: '🏪', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Sends the booking with an ID. A retry of the same ID is harmless.', how: ['Receives <code>202 Accepted</code>'] } },
        { id: 'apim', label: 'APIM', sub: 'validate · throttle', icon: '🛡️', x: 180, y: 104, kind: 'sec', conc: 10, cap: 20,
          info: { what: 'The front door: per-dealer subscription key, JSON schema validation, rate limit, correlation header.', how: ['<code>validate-content</code> policy', '<code>rate-limit-by-key</code> per dealer'], cost: 'Consumption tier ≈ $3.50 per million calls (first 1M free). Basic v2 ≈ $150/month.', see: 'apim' } },
        { id: 'ingest', label: 'Ingest', sub: 'managed identity', icon: '⚡', x: 180, y: 168, conc: 8, cap: 14,
          info: { what: 'Sets <code>MessageId = bookingId</code>, sends to the topic, returns 202 only after the send succeeds.', how: ['Role: Service Bus Data Sender'], see: 'rbac-mi' } },
        { id: 'topic', label: 'Topic', sub: 'bookings · dedupe', icon: '📣', x: 180, y: 232, kind: 'queue', queue: true, cap: 40, qmax: 40,
          info: { what: 'Durable store. Duplicate detection drops a second send of the same ID within 10 minutes.', cost: 'Service Bus Standard ≈ $10/month base.', see: 'messaging' } },
        { id: 'sub', label: 'Sub: erp', sub: '8 tries · lock 3 min', icon: '📥', x: 90, y: 296, kind: 'queue', queue: true, cap: 20, qmax: 40, maxDelivery: 8, lock: 5,
          info: { what: 'The ERP\'s copy. Eight tries and a lock long enough for a slow ERP, plus auto-renewal.', how: ['<code>maxDeliveryCount 8</code>', 'Lock 3 min + renewal up to 10 min'] } },
        { id: 'retryq', label: 'Retry queue', sub: 'scheduled back-off', icon: '⏳', x: 290, y: 296, kind: 'queue', queue: true, cap: 4, qmax: 40, maxDelivery: 6, lock: 5,
          info: { what: 'After the broker gives up, the message is re-sent here with a delay: +5 min, +15 min, +1 h, +4 h.', how: ['Each message has its own clock, so one bad item cannot block others'], breaks: ['Without a final DLQ and alert this just delays the loss'] } },
        { id: 'worker', label: 'Worker', sub: 'idempotent · 45s', icon: '⚙️', x: 90, y: 360, conc: 4, cap: 3.5, retries: 2, retryDelay: 1,
          info: { what: 'Checks the tracking DB, calls the ERP with a 45 s timeout and 2 quick retries, upserts the result, completes the message.', how: ['Timeout &lt; lock', 'Throws on failure; never swallows'], see: 'functions' } },
        { id: 'rworker', label: 'Retry worker', sub: 'gentle rate', icon: '🔁', x: 290, y: 360, conc: 1, cap: 0.6,
          info: { what: 'Processes the retry queue slowly so a recovering ERP is not flooded.' } },
        { id: 'gw1', label: 'Gateway 1', sub: 'cluster node', icon: '🔌', x: 58, y: 448, kind: 'ext', w: 84, conc: 4, cap: 6,
          info: { what: 'First node of the gateway cluster, on host A.', see: 'hybrid' } },
        { id: 'gw2', label: 'Gateway 2', sub: 'cluster node', icon: '🔌', x: 148, y: 448, kind: 'ext', w: 84, conc: 4, cap: 6,
          info: { what: 'Second node, on host B. If node 1 is offline, calls use this one.', see: 'hybrid' } },
        { id: 'erp', label: 'ERP', sub: 'external ref = ID', icon: '🏭', x: 100, y: 514, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'The ERP now receives the booking ID as an external reference, so a repeated call is detected and ignored.' } },
        { id: 'db', label: 'Tracking DB', sub: 'upsert · Entra auth', icon: '🗄️', x: 100, y: 576, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Azure SQL with Entra authentication. The worker identity is a contained user with only the rights it needs.', how: ['No password anywhere'], see: 'sql' } },
        { id: 'dlq', label: 'Dead-letter', sub: 'ALERT > 0', icon: '🚨', x: 290, y: 448, kind: 'dlq', queue: true, qmax: 30, cap: 0.05,
          info: { what: 'The last stop. Reached only after all retries: a metric alert pages the team and a runbook explains resubmission.', how: ['Alert: <code>DeadletteredMessages &gt; 0</code>'], see: 'kql-alerts' } },
      ],
      links: [
        { from: 'src', to: 'apim', label: 'HTTPS POST' },
        { from: 'apim', to: 'ingest', label: 'validated' },
        { from: 'ingest', to: 'topic', label: 'send' },
        { from: 'topic', to: 'sub' },
        { from: 'sub', to: 'worker', label: 'peek-lock' },
        { from: 'sub', to: 'retryq', fail: true, label: 'schedule +5 min' },
        { from: 'retryq', to: 'rworker', label: 'delayed' },
        { from: 'retryq', to: 'dlq', fail: true, label: 'last try' },
        { from: 'worker', to: 'gw1', sync: true, w: 1 },
        { from: 'worker', to: 'gw2', sync: true, w: 1 },
        { from: 'rworker', to: 'gw2', sync: true, bend: -20 },
        { from: 'gw1', to: 'erp', sync: true },
        { from: 'gw2', to: 'erp', sync: true },
        { from: 'erp', to: 'db', label: 'upsert' },
      ],
      scenarios: [
        { id: 'gwone', label: 'One gateway down', down: ['gw1'], desc: '<b>Node 1 is rebooted.</b> The worker retries (amber) and lands on node 2. Compare with the "before" gateway-down case: <b>no dead letters, no lost bookings</b>, only retries (amber) and a short wait.' },
        { id: 'gwboth', label: 'Both gateways down', down: ['gw1', 'gw2'], desc: '<b>A network outage hits the whole site.</b> Messages are redelivered, then moved to the retry queue where they <b>wait with a delay</b> instead of being dead-lettered at once. After the outage the retry worker drains them. The DLQ alert only fires if the outage outlasts every retry step.' },
        { id: 'erpslow', label: 'ERP slow', slow: { erp: 0.1 }, desc: '<b>ERP 10× slower.</b> The lock is long and auto-renewed, so you get a <b>backlog, not duplicates</b>. The right action is to inform the business and wait, not to add workers.' },
        { id: 'spike', label: 'Festival spike ×5', load: 5, desc: '<b>5× traffic.</b> APIM throttles abusive dealers, the topic buffers, and the worker drains at the ERP\'s pace. Backlog is visible and alerting on message age tells you the expected delay.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'A booking through the new design', diagram: 'after',
      steps: [
        { t: 'Dealer posts with a booking ID', links: ['src>apim'], d: '<p>HTTPS POST with <code>X-Booking-Id: BK-1042</code> and a subscription key. TLS 1.2 terminates at APIM.</p>' },
        { t: 'APIM validates and throttles', links: ['apim>ingest'], d: '<p>Policies check the JSON schema, the dealer\'s rate limit and add a <code>traceparent</code> header. Bad payloads get <code>400</code> here and never reach the broker.</p>', tip: 'Rejecting garbage at the door avoids poison messages later.' },
        { t: 'Ingest publishes with MessageId = booking ID', links: ['ingest>topic'], d: '<p>The function uses its managed identity. It answers <code>202</code> only after Service Bus confirms the send. A second POST of the same ID within 10 minutes is dropped by duplicate detection.</p>' },
        { t: 'Subscription holds a private copy', links: ['topic>sub'], d: '<p>The ERP subscription has 8 tries and a 3-minute lock. Another consumer (analytics) could be added without touching ingest.</p>' },
        { t: 'Worker locks, checks, calls', links: ['sub>worker', 'worker>gw1'], d: '<p>The worker reads the tracking DB: "is BK-1042 already done?". If yes it just completes. Otherwise it calls the ERP through the gateway cluster with a 45-second timeout.</p>', warn: 'Timeout must stay below the lock; otherwise the lock can expire while you are still waiting.' },
        { t: 'Gateway cluster routes to the ERP', links: ['gw1>erp', 'gw2>erp'], d: '<p>Either gateway node can serve the call. The ERP receives the booking ID as an external reference, so a repeated call is a no-op.</p>' },
        { t: 'Upsert status and complete', links: ['erp>db'], d: '<p>The worker upserts <code>(bookingId, status, erpRef, updatedAt)</code>, then completes the message. If the DB write fails, the message is retried and the ERP call is skipped next time because the reference exists.</p>' },
        { t: 'Failure: delayed retry, then DLQ with alert', links: ['sub>retryq', 'retryq>dlq'], d: '<p>After 8 failed deliveries the message is scheduled again for +5 min, +15 min, +1 h, +4 h. Only after the last step is it dead-lettered, which fires an alert. The reconciliation job at 02:00 catches anything even this missed.</p>' },
      ],
    },
    {
      title: 'How the old design lost a booking', diagram: 'before',
      steps: [
        { t: 'Dealer posts', links: ['src>api'], d: '<p>Anonymous HTTP call with a shared function key. No validation.</p>' },
        { t: 'Function sends to the queue', links: ['api>q'], d: '<p>The booking is stored. From the dealer\'s side it is done.</p>' },
        { t: 'Middleware locks the message', links: ['q>worker'], d: '<p>Lock = 1 minute. <code>DeliveryCount</code> = 1, which is already the <b>maximum</b>.</p>' },
        { t: 'Gateway is rebooting', links: ['worker>gw'], d: '<p>The call to the single gateway fails after the SDK timeout.</p>' },
        { t: 'Exception swallowed or delivery exhausted', links: ['q>dlq'], d: '<p>Two outcomes, both bad: if the code catches the error and returns, the message is <b>completed and lost</b>. If the code throws, the message dead-letters on the first failure.</p>', warn: 'Either way, no alert fires.' },
        { t: 'Timer tries to rescue', links: ['dlq>timer', 'timer>gw'], d: '<p>Thirty minutes later the timer loops over all failed bookings. The gateway may still be down, or the loop exceeds the function timeout, so the same oldest items are retried first and the rest wait another 30 minutes.</p>' },
        { t: 'A dealer calls', nodes: ['dlq'], d: '<p>Nine days later. That is how this team learned about the problem.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Three ways to give the pipeline its safety net. All three are better than the "before"; they differ in effort and network assumptions.',
    cols: ['', 'Fix in place (Service Bus + Functions)', 'Logic Apps workflow', 'Durable Functions orchestration'],
    rows: [
      ['Effort', 'Low: settings and small code changes', 'Low–medium: designer, many connectors', 'Medium: code'],
      ['Retries / back-off', 'Broker tries + scheduled retry queue', 'Built-in retry policy per action', 'Code-defined retry policy and timers'],
      ['Idempotency', 'You write it', 'You write it (check step)', 'You write it'],
      ['Visibility', 'App Insights + DLQ metrics', 'Run history per execution (very good)', 'Instance history via Durable tools'],
      ['Cost at 100k/day', 'Lowest (≈ tens of dollars)', 'Higher: per action billing', 'Low–medium'],
      ['On-prem access', 'Gateway or VPN', 'Gateway connectors built in', 'Gateway or VPN'],
      ['Best skill fit', 'Developers', 'Integration / ops engineers', 'Experienced developers'],
    ],
    best: [
      { name: 'Fix in place (recommended here)', when: 'You already have the Service Bus + Functions pieces. The failures are configuration and habits, so fix those first.' },
      { name: 'Logic Apps workflow', when: 'The ERP has a ready connector, volume is moderate (a few thousand per day) and non-developers must see and rerun runs.' },
      { name: 'Durable Functions', when: 'Each booking needs several ordered steps (ERP, payment check, notify) with compensation if one fails.' },
    ],
  },
  decide: {
    title: 'How do I harden my queue-to-ERP integration?', start: 'q1',
    nodes: {
      q1: { q: 'Do you have a dead-letter alert today?', a: [['No', 'rAlert'], ['Yes', 'q2']] },
      q2: { q: 'Is the consumer idempotent (a duplicate is harmless)?', a: [['No', 'rIdem'], ['Yes', 'q3']] },
      q3: { q: 'Is the on-prem path a single machine or a single network link?', a: [['Yes', 'rHa'], ['No', 'q4']] },
      q4: { q: 'Can the downstream be down for more than a few minutes?', a: [['Yes', 'rRetry'], ['No', 'rDone']] },
      rAlert: { r: 'Do this first: DLQ and backlog alerts', why: 'It costs almost nothing and turns silent loss into a visible incident. Then raise MaxDeliveryCount and the lock.' },
      rIdem: { r: 'Make the worker idempotent', why: 'Check "already done?" and upsert by business ID. Without it, every retry is a risk of duplicates.' },
      rHa: { r: 'Cluster the gateway / add a second path', why: 'Install a second gateway node on another host, or use VPN/ExpressRoute with private endpoints and a redundant link.' },
      rRetry: { r: 'Add a scheduled retry queue with back-off', why: 'Spaced retries outlast maintenance windows without a timer job that can time out.' },
      rDone: { r: 'Add reconciliation and rehearse the runbook', why: 'Your design is solid. A nightly source-vs-ERP check and a tested resubmit procedure complete it.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Rough monthly infrastructure cost for the same traffic before and after. The "firefighting hours" line is the hidden cost: before, a lost booking is a manual investigation. All prices are approximate list prices and editable.',
    inputs: [
      { id: 'bpd', label: 'Bookings per day', min: 500, max: 200000, val: 3000, log: true, unit: '/day' },
      { id: 'hrs', label: 'Hours/month spent chasing lost bookings (before)', min: 0, max: 120, val: 25, unit: 'hours' },
      { id: 'rate', label: 'Cost of an engineer hour', min: 5, max: 80, val: 15, unit: 'USD' },
    ],
    plans: [
      { name: 'Before (as built)', note: 'Standard queue, 2 functions, App Insights, single gateway host', noBest: true, items: [
        { label: 'Service Bus Standard base', unit: 'month', price: 9.81, qty: v => 1 },
        { label: 'Service Bus operations above 13M', unit: 'million', price: 0.80, qty: v => Math.max(0, v.bpd * 30 * 4 / 1e6 - 13) },
        { label: 'Functions (executions + GB-s)', note: 'about', unit: 'million exec', price: 0.2, qty: v => Math.max(0, v.bpd * 30 * 3 / 1e6 - 1) + 0.5 },
        { label: 'Application Insights ingestion', note: 'about 0.5 GB per 1k/day', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.bpd / 1000 * 0.5 * 30 / 30 - 5) },
        { label: 'Gateway host (one small server, share of existing)', note: 'estimate', unit: 'month', price: 15, qty: v => 1 },
        { label: 'Engineer time fixing lost bookings', unit: 'hours', price: 15, qty: v => v.hrs * v.rate / 15 },
      ] },
      { name: 'After (APIM Consumption)', note: 'topic, APIM pay-per-call, 2 gateway hosts, alerts', items: [
        { label: 'Service Bus Standard base', unit: 'month', price: 9.81, qty: v => 1 },
        { label: 'Service Bus operations above 13M', note: 'about 6 ops per booking incl. retries', unit: 'million', price: 0.80, qty: v => Math.max(0, v.bpd * 30 * 6 / 1e6 - 13) },
        { label: 'APIM Consumption calls above 1M', unit: 'million', price: 3.50, qty: v => Math.max(0, v.bpd * 30 / 1e6 - 1) },
        { label: 'Functions (ingest, worker, retry)', unit: 'million exec', price: 0.2, qty: v => Math.max(0, v.bpd * 30 * 4 / 1e6 - 1) + 0.5 },
        { label: 'Application Insights + Log Analytics', note: 'more telemetry, about 1 GB per 1k/day', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.bpd / 1000 * 1.0 - 5) },
        { label: 'Gateway hosts (two small servers)', note: 'estimate', unit: 'month', price: 30, qty: v => 1 },
        { label: 'Alert rules (metric + log)', unit: 'rule', price: 0.10, qty: v => 6 },
        { label: 'Engineer time (about 10% of before)', unit: 'hours', price: 15, qty: v => v.hrs * 0.1 * v.rate / 15 },
      ] },
      { name: 'After (APIM Basic v2)', note: 'same, but APIM with a fixed price and SLA', items: [
        { label: 'API Management Basic v2', note: 'about', unit: 'month', price: 150, qty: v => 1 },
        { label: 'Service Bus Standard base', unit: 'month', price: 9.81, qty: v => 1 },
        { label: 'Service Bus operations above 13M', unit: 'million', price: 0.80, qty: v => Math.max(0, v.bpd * 30 * 6 / 1e6 - 13) },
        { label: 'Functions', unit: 'million exec', price: 0.2, qty: v => Math.max(0, v.bpd * 30 * 4 / 1e6 - 1) + 0.5 },
        { label: 'Application Insights + Log Analytics', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.bpd / 1000 * 1.0 - 5) },
        { label: 'Gateway hosts (two small servers)', unit: 'month', price: 30, qty: v => 1 },
        { label: 'Alert rules', unit: 'rule', price: 0.10, qty: v => 6 },
        { label: 'Engineer time (about 10% of before)', unit: 'hours', price: 15, qty: v => v.hrs * 0.1 * v.rate / 15 },
      ] },
    ],
    tips: [
      'The redesign adds roughly $20–$60 a month at Contoso\'s volume if APIM Consumption is used. The gateway second node and App Insights are the main additions.',
      'Do not choose Service Bus Premium just because it sounds safer. Standard with correct settings is enough until you need private endpoints or thousands of messages per second.',
      'Cap Application Insights with sampling for the ingest function but keep 100% of worker traces: those carry the booking ID you need.',
      'Put the whole thing in one resource group with tags (app, env, owner) so cost reports show the integration as one line.',
      'The biggest saving is not on the invoice: one fewer month-end reconciliation by hand is worth more than the whole Azure bill.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build the hardened path: a Service Bus namespace with a topic, subscription and retry queue; identities; the idempotent worker; alerts; and the reconciliation job. Names are examples in <code>centralindia</code>.',
    arch: 'Dealer → APIM → ingest Function → topic <code>bookings</code> → subscription <code>erp</code> (8 tries, 3 min lock) → worker → gateway cluster → ERP; retry queue <code>bookings-retry</code>; tracking DB with Entra auth; alerts and a nightly reconciliation.',
    steps: [
      { t: 'Namespace, topic, subscription and retry queue', d: 'Standard tier, local auth disabled. The subscription gives eight attempts and a 3-minute lock; the retry queue gets a long TTL and its own DLQ.',
        cli: 'az group create -n rg-booking-prod -l centralindia\naz servicebus namespace create -g rg-booking-prod -n sb-booking-prod-01 -l centralindia --sku Standard\naz servicebus namespace update -g rg-booking-prod -n sb-booking-prod-01 --disable-local-auth true\naz servicebus topic create -g rg-booking-prod --namespace-name sb-booking-prod-01 -n bookings \\\n  --enable-duplicate-detection true --duplicate-detection-history-time-window PT10M --default-message-time-to-live P14D\naz servicebus topic subscription create -g rg-booking-prod --namespace-name sb-booking-prod-01 --topic-name bookings -n erp \\\n  --lock-duration PT3M --max-delivery-count 8 --enable-dead-lettering-on-message-expiration true\naz servicebus queue create -g rg-booking-prod --namespace-name sb-booking-prod-01 -n bookings-retry \\\n  --lock-duration PT3M --max-delivery-count 6 --default-message-time-to-live P7D',
        bicep: "param location string = resourceGroup().location\n\nresource sb 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {\n  name: 'sb-booking-prod-01'\n  location: location\n  sku: { name: 'Standard', tier: 'Standard' }\n  properties: { disableLocalAuth: true, minimumTlsVersion: '1.2' }\n}\n\nresource topic 'Microsoft.ServiceBus/namespaces/topics@2022-10-01-preview' = {\n  parent: sb\n  name: 'bookings'\n  properties: {\n    requiresDuplicateDetection: true\n    duplicateDetectionHistoryTimeWindow: 'PT10M'\n    defaultMessageTimeToLive: 'P14D'\n  }\n}\n\nresource subErp 'Microsoft.ServiceBus/namespaces/topics/subscriptions@2022-10-01-preview' = {\n  parent: topic\n  name: 'erp'\n  properties: {\n    lockDuration: 'PT3M'\n    maxDeliveryCount: 8\n    deadLetteringOnMessageExpiration: true\n  }\n}\n\nresource retryQ 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {\n  parent: sb\n  name: 'bookings-retry'\n  properties: { lockDuration: 'PT3M', maxDeliveryCount: 6, defaultMessageTimeToLive: 'P7D' }\n}" },
      { t: 'Managed identities and roles', d: 'Ingest can only send; the worker can only receive from <code>erp</code> and send to the retry queue. The SQL user is created from the identity name.',
        cli: 'NS_ID=$(az servicebus namespace show -g rg-booking-prod -n sb-booking-prod-01 --query id -o tsv)\nING=$(az functionapp identity assign -g rg-booking-prod -n func-booking-ingest --query principalId -o tsv)\nWRK=$(az functionapp identity assign -g rg-booking-prod -n func-booking-worker --query principalId -o tsv)\naz role assignment create --assignee-object-id $ING --assignee-principal-type ServicePrincipal \\\n  --role "Azure Service Bus Data Sender" --scope $NS_ID/topics/bookings\naz role assignment create --assignee-object-id $WRK --assignee-principal-type ServicePrincipal \\\n  --role "Azure Service Bus Data Receiver" --scope $NS_ID/topics/bookings/subscriptions/erp\naz role assignment create --assignee-object-id $WRK --assignee-principal-type ServicePrincipal \\\n  --role "Azure Service Bus Data Owner" --scope $NS_ID/queues/bookings-retry\n\n# then in the tracking database (as the Entra admin):\n# CREATE USER [func-booking-worker] FROM EXTERNAL PROVIDER;\n# ALTER ROLE db_datareader ADD MEMBER [func-booking-worker];\n# ALTER ROLE db_datawriter ADD MEMBER [func-booking-worker];',
        portal: '1. Each Function app → <b>Identity → System assigned → On</b>.\n2. Topic → <b>Access control (IAM)</b> → add the roles as in the CLI.\n3. SQL database → Microsoft Entra admin set → run the <code>CREATE USER ... FROM EXTERNAL PROVIDER</code> statements.\n4. Delete the hard-coded connection string from code and settings; use <code>Authentication=Active Directory Default</code>.' },
      { t: 'The idempotent worker with scheduled retry', d: 'Throw on failure. When the broker has failed a message several times, schedule it into the retry queue instead of letting it die. The retry worker uses the same <code>process</code> function.',
        code: "# function_app.py (Python v2 model)\nimport json, logging, datetime as dt, azure.functions as func\nfrom azure.servicebus import ServiceBusMessage\n\napp = func.FunctionApp()\nBACKOFF_MIN = [5, 15, 60, 240]                    # minutes: back-off steps\n\ndef process(booking: dict):\n    if tracking_db_status(booking['id']) == 'DONE':   # idempotency check\n        return\n    ref = call_erp(booking, external_ref=booking['id'], timeout=45)\n    upsert_status(booking['id'], 'DONE', ref)          # MERGE by id\n\n@app.service_bus_topic_trigger(arg_name='msg', topic_name='bookings',\n    subscription_name='erp', connection='SB')\ndef erp_worker(msg: func.ServiceBusMessage):\n    b = json.loads(msg.get_body())\n    logging.info('bookingId=%s attempt=%s', b['id'], msg.delivery_count)\n    process(b)                                        # exceptions bubble up\n\n@app.service_bus_queue_trigger(arg_name='msg', queue_name='bookings-retry', connection='SB')\ndef retry_worker(msg: func.ServiceBusMessage):\n    b = json.loads(msg.get_body())\n    props = msg.application_properties or {}\n    step = int(props.get(b'retryStep', 0))\n    try:\n        process(b)\n    except Exception as ex:\n        if step >= len(BACKOFF_MIN):\n            raise                                     # exhausted: goes to DLQ, alert fires\n        # re-send with a delay and the next back-off step; this message is then completed\n        schedule_retry(b, step + 1, dt.datetime.utcnow() + dt.timedelta(minutes=BACKOFF_MIN[step]))\n        logging.warning('bookingId=%s retry step %s: %s', b['id'], step + 1, ex)\n\n# host.json\n# { \"version\": \"2.0\", \"extensions\": { \"serviceBus\": {\n#     \"maxConcurrentCalls\": 4, \"maxAutoLockRenewalDuration\": \"00:10:00\" } } }" },
      { t: 'Cluster the gateway and test failover', d: 'Install the same gateway on a second host and, during setup, choose <b>Add to an existing gateway cluster</b> with the recovery key. Calls then use any online member.',
        portal: '1. On host B install the on-premises data gateway.\n2. Sign in, choose <b>Add to an existing gateway cluster</b>, pick the primary gateway, enter the recovery key.\n3. In the Power Platform / Logic Apps gateway connection, confirm 2 members show <b>Online</b>.\n4. Stop the gateway service on host A and send a test booking: it must still reach the ERP.' },
      { t: 'Alerts on DLQ, backlog and message age', d: 'Silent failure is the real enemy. Alert on dead letters first, then on backlog and on worker failures.',
        cli: 'az monitor metrics alert create -g rg-booking-prod -n sb-dlq-not-empty --scopes $NS_ID \\\n  --condition "max DeadletteredMessages > 0" --window-size 5m --evaluation-frequency 5m --action <action-group-id>\naz monitor metrics alert create -g rg-booking-prod -n sb-backlog --scopes $NS_ID \\\n  --condition "avg ActiveMessages > 500" --window-size 15m --evaluation-frequency 5m --action <action-group-id>',
        code: "// KQL for a log alert: bookings that failed 3+ times in 1 hour\ntraces\n| where timestamp > ago(1h) and message startswith 'bookingId='\n| extend bookingId = tostring(customDimensions.bookingId)\n| summarize attempts = count() by bookingId\n| where attempts >= 3" },
      { t: 'Nightly reconciliation', d: 'An independent job lists yesterday\'s booking IDs from the source (dealer export or tracking DB intake table) and from the ERP, and reports the difference. Never reuse the pipeline code for this.',
        code: "# timer-triggered function, 02:00 IST (UTC 20:30)\n@app.timer_trigger(schedule='0 30 20 * * *', arg_name='t')\ndef reconcile(t: func.TimerRequest):\n    src = fetch_intake_ids(day='yesterday')     # IDs the API accepted (tracking DB)\n    erp = fetch_erp_ids(day='yesterday')        # read-only ERP report / view\n    missing = sorted(set(src) - set(erp))\n    extra   = sorted(set(erp) - set(src))\n    logging.warning('reconcile missing=%s extra=%s', len(missing), len(extra))\n    if missing:\n        notify_team(missing)                    # Teams webhook / e-mail, includes the IDs" },
    ],
    verify: [
      'Send one booking: APIM returns 202, the topic shows 1 message, the ERP shows it once, the tracking DB status is DONE.',
      'Send the same booking ID twice: the ERP has one record (duplicate detection or the idempotency check).',
      'Stop both gateway nodes for 10 minutes: no dead letters, retry queue grows; start them again and it drains.',
      'Force a poison message (invalid data): it ends in <code>bookings-retry/$deadletterqueue</code> and the alert e-mail arrives.',
      'Run the KQL query for one booking ID and see every hop in order.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Timeout longer than the lock', symptom: 'Duplicates in the ERP during slow periods.', cause: 'The HTTP client waits 100 s but the lock is 60 s.', fix: 'Timeout 45 s, lock 3 min, auto-renew on, ERP call idempotent.' },
    { t: 'Retry queue without a last-line alert', symptom: 'Bookings "retry" for days and nobody knows.', cause: 'Back-off hides the failure.', fix: 'Alert on retry queue age and on any DLQ message; keep the reconciliation job.' },
    { t: 'Scaling workers to beat a slow ERP', symptom: 'ERP crashes, outage gets worse.', cause: 'More concurrency means more load on the weakest component.', fix: 'Limit <code>maxConcurrentCalls</code> to what the ERP can take; let the queue buffer.' },
    { t: 'Idempotency check but no unique key', symptom: 'Rare duplicates still appear under parallel processing.', cause: 'Two workers both read "not done" and both call the ERP.', fix: 'Unique constraint on booking ID, or a session per booking, plus the ERP external reference.' },
    { t: 'Resubmitting the whole DLQ blindly', symptom: 'Poison messages loop again, analytics doubled.', cause: 'Messages were not examined first.', fix: 'Group by reason, fix the cause, resubmit in small batches with a changed MessageId suffix.' },
    { t: 'Gateway cluster on the same host or VM', symptom: 'Both nodes die together in a patch window.', cause: 'No real independence.', fix: 'Different hosts, different patch schedules, ideally different racks or subnets.' },
    { t: 'APIM validation too strict', symptom: 'A dealer software update starts failing with 400 and bookings stop.', cause: 'Schema rejects a new optional field.', fix: 'Allow additional properties; version the schema; alert on a rising 4xx rate per dealer.' },
    { t: 'Correlation ID missing in one hop', symptom: 'Support cannot trace a booking past the worker.', cause: 'The ID was not copied into a custom dimension.', fix: 'Add a telemetry initializer and a unit test that checks the dimension exists.' },
  ],

  checklist: [
    'Dealers call through APIM with per-dealer keys, schema validation and rate limits.',
    'Service Bus topic with duplicate detection; subscription MaxDeliveryCount 5–10, lock longer than ERP timeout, auto-renew on.',
    'Worker is idempotent: status check first, upsert by booking ID, ERP external reference.',
    'No swallowed exceptions; failures throw or dead-letter with a reason.',
    'Scheduled retry queue with back-off and a final DLQ.',
    'Gateway is a cluster of at least two nodes on different hosts.',
    'Managed identity for Service Bus, SQL and Key Vault; local auth disabled; no secrets in code.',
    'Alerts: DLQ &gt; 0, backlog, oldest message age, worker failure rate.',
    'Booking ID correlation in App Insights and a saved KQL query.',
    'Nightly reconciliation and a rehearsed resubmit runbook.',
  ],
  quiz: [
    { q: 'Which single setting caused bookings to dead-letter after one network blip?', a: ['Lock duration 1 min', 'MaxDeliveryCount = 1', 'Duplicate detection', 'TTL 14 days'], c: 1, why: 'With one delivery allowed, the first failure moves the message to the DLQ.' },
    { q: 'The ERP takes 90 s and the lock is 60 s. What do you expect?', a: ['Faster processing', 'Duplicate calls to the ERP', 'The message is deleted', 'Nothing special'], c: 1, why: 'The lock expires, the message reappears, and another worker calls the ERP again.' },
    { q: 'A worker catches every exception and returns normally. What happens to a failed booking?', a: ['It is retried', 'It is dead-lettered', 'It is completed and lost', 'It stays locked'], c: 2, why: 'Returning normally completes the message, so it is deleted from the queue.' },
    { q: 'Best way to get back-off between retries without a timer job?', a: ['Higher MaxDeliveryCount', 'Re-send with a scheduled enqueue time', 'Bigger lock', 'Premium tier'], c: 1, why: 'Scheduled messages become visible later; each one has its own clock.' },
    { q: 'The ERP is overloaded at month-end. What should you NOT do?', a: ['Alert on message age', 'Raise worker concurrency a lot', 'Tell the business about the delay', 'Keep messages queued'], c: 1, why: 'More concurrency increases pressure on the bottleneck and can crash it.' },
    { q: 'What catches problems your design did not predict?', a: ['A bigger SKU', 'A daily reconciliation job', 'More retries', 'Disabling the DLQ'], c: 1, why: 'An independent comparison of source and target finds any difference, whatever the cause.' },
    { q: 'How should the worker authenticate to Service Bus and SQL?', a: ['Connection string in code', 'Managed identity', 'Shared key in a Word file', 'Anonymous access'], c: 1, why: 'Managed identity needs no stored secret and can be revoked per app.' },
  ],
});

BOOK.add({
  id: 'case-webapp', part: 17, order: 2, icon: '🌐', minutes: 40,
  title: 'Case: secure, cost-effective web app + API',
  tagline: 'Fabrikam\'s customer portal: Front Door, App Service, SQL, Redis, Blob, with a price for small, medium and large.',
  summary: 'Fabrikam is launching a customer portal (web UI + REST API). It must sign users in with Entra ID, keep the database private, deploy without downtime, survive a datacentre failure when it matters, and cost as little as possible while small. This case builds the <b>standard secure web architecture</b> and shows which parts to add as you grow.',
  analogy: 'A good shop has a security guard at the street door (Front Door + WAF), a shop floor with several counters (App Service instances), a back office with a safe that has no street entrance (SQL with private endpoint), a notice board of quick answers (Redis), a warehouse (Blob), and a rule that new shelf layouts are built in a spare room and swapped in overnight (deployment slots).',
  points: [
    '<b>Front Door + WAF</b> is the only public entry. The app itself only accepts traffic from Front Door.',
    '<b>App Service</b> (or Container Apps) with <b>VNet integration</b> reaches SQL, Redis and Key Vault over <b>private endpoints</b>; those have public access disabled.',
    '<b>Entra ID</b> handles sign-in (App Service Authentication or MSAL in code). The app uses a <b>managed identity</b> for everything else: no passwords.',
    '<b>Deployment slots</b> give zero-downtime releases: deploy to staging, warm up, swap, and swap back if wrong.',
    '<b>Autoscale</b> on CPU or HTTP queue length protects you from spikes; <b>zone redundancy</b> protects you from a datacentre failure and needs at least 2 instances and a Premium v3 plan.',
    'Start small (about $60–$100/month) and add redundancy, Redis and Premium Front Door <b>only when the business case appears</b>.',
  ],
  read: [
    { h: 'The requirement', p: `
      <p>Fabrikam sells insurance. The portal lets customers see policies and download documents. Needs:</p>
      <ul>
        <li>Public internet users, sign-in with company or social accounts (Entra External ID) and staff with Entra ID.</li>
        <li>Personal data: database must not be reachable from the internet.</li>
        <li>Release every week without downtime and with a quick rollback.</li>
        <li>Expected load: 50 requests/second in the first year, peaks of 300/s at renewal time.</li>
        <li>Budget: small at launch, grow with revenue.</li>
      </ul>` },
    { h: 'The reference architecture', p: `
      <ol>
        <li><b>Azure Front Door</b> (Standard or Premium) with a <b>WAF policy</b>: TLS, global edge, caching of static files, DDoS-resistant entry. Custom domain with managed certificate.</li>
        <li><b>App Service</b> (Linux, Premium v3 for production) running the web + API. Alternative: <b>Container Apps</b> if you ship containers or need scale-to-zero.</li>
        <li><b>VNet integration</b> (outbound) puts the app's calls into your VNet. A <b>private endpoint</b> (inbound) can make the app itself private when Front Door Premium uses Private Link.</li>
        <li><b>Azure SQL Database</b> with a private endpoint, public network access disabled, Entra-only authentication.</li>
        <li><b>Azure Cache for Redis</b> (or Azure Managed Redis) with a private endpoint for sessions and hot lookups.</li>
        <li><b>Blob Storage</b> for documents and uploads; the browser downloads via short-lived SAS or via the API. Private endpoint, no anonymous access.</li>
        <li><b>Key Vault</b> for the few secrets that remain (third-party API keys, certificates); the app reads them through Key Vault references and its managed identity.</li>
        <li><b>Application Insights</b> (workspace-based) for requests, dependencies, exceptions and availability tests.</li>
      </ol>` },
    { h: 'Why each choice', p: `
      <table><tr><th>Piece</th><th>Reason</th><th>Alternative</th></tr>
      <tr><td>Front Door</td><td>Global entry, WAF, caching, health probes, failover between origins.</td><td>Application Gateway WAF v2 when everything is inside one region and a VNet (about $250+/month).</td></tr>
      <tr><td>App Service</td><td>No servers to patch, slots, autoscale, built-in auth. Fast to operate.</td><td>Container Apps (scale to zero, Dapr, KEDA), AKS (only with a platform team).</td></tr>
      <tr><td>Azure SQL</td><td>Managed, PITR backups, zone redundancy, Entra auth.</td><td>Cosmos DB for globally distributed JSON; PostgreSQL Flexible Server if you prefer open source.</td></tr>
      <tr><td>Redis</td><td>Takes read load off SQL, holds sessions so any instance can serve any user.</td><td>In-memory cache per instance (cheap, but inconsistent); skip Redis until SQL CPU says you need it.</td></tr>
      <tr><td>Blob</td><td>Cheap durable file storage, lifecycle tiers.</td><td>Files in SQL (expensive, slow) or on the web server (lost on scale-out).</td></tr></table>` },
    { h: 'Identity and secrets', p: `
      <ul>
        <li><b>Users</b>: App Service Authentication ("Easy Auth") with Entra ID redirects unauthenticated users to sign-in and hands your code the identity in headers. For customers outside your tenant use Entra External ID.</li>
        <li><b>API protection</b>: validate the JWT (audience, issuer, scope) in the API; use app roles for staff vs customer.</li>
        <li><b>App to Azure</b>: system-assigned managed identity. SQL: <code>CREATE USER [app-name] FROM EXTERNAL PROVIDER</code>. Blob: role <i>Storage Blob Data Contributor</i>. Key Vault: <i>Key Vault Secrets User</i>.</li>
        <li>Secrets that must exist (partner API key) live in Key Vault; app settings hold <code>@Microsoft.KeyVault(SecretUri=...)</code> references, never the value.</li>
      </ul>
      <p>See <b>entra-id</b>, <b>rbac-mi</b>, <b>key-vault</b>.</p>` },
    { h: 'Network and WAF', p: `
      <ul>
        <li>Front Door Standard supports only custom WAF rules; <b>Premium</b> adds managed rule sets (OWASP), bot protection and <b>Private Link to the origin</b>.</li>
        <li>On Standard, lock the app to Front Door with an access restriction on the service tag <code>AzureFrontDoor.Backend</code> <b>and</b> a header check on <code>X-Azure-FDID</code> (your profile\'s ID). The service tag alone allows other customers\' Front Doors.</li>
        <li>Subnet plan for a /24 VNet: a delegated subnet for App Service integration (at least /26 for growth), a subnet for private endpoints. NSGs deny everything else.</li>
        <li>Private DNS zones (<code>privatelink.database.windows.net</code>, <code>privatelink.redis.cache.windows.net</code>, <code>privatelink.blob.core.windows.net</code>) linked to the VNet, so the app resolves the private IP.</li>
      </ul>
      <p>See <b>front-door-appgw</b>, <b>vnet</b>, <b>private-access</b>.</p>` },
    { h: 'Zero-downtime deployment with slots', p: `
      <ol>
        <li>CI builds an artifact and deploys it to the <b>staging</b> slot (Standard tier and above).</li>
        <li>Automated smoke tests hit the staging URL; the slot is warmed up by App Service (application initialization).</li>
        <li><b>Swap</b>: Azure routes traffic to the new code once warm, and the old code sits in staging.</li>
        <li>Problem found? <b>Swap back</b> in seconds.</li>
      </ol>
      <p class="note">Mark settings that differ per slot (for example a test database) as <b>slot settings</b> (sticky), or the swap will carry them to production.</p>
      <p>Database changes follow the expand/contract rule: add columns first (compatible with old and new code), deploy, then remove old columns later. See <b>cicd</b>.</p>` },
    { h: 'Scaling and zone redundancy decisions', p: `
      <table><tr><th>Question</th><th>Start</th><th>Grow to</th></tr>
      <tr><td>Instances</td><td>1 instance, scale up if CPU high</td><td>Autoscale 2–6 on CPU 65% or HTTP queue length</td></tr>
      <tr><td>Zone redundancy</td><td>No (single zone, cheaper)</td><td>Yes when downtime costs more than the plan: Premium v3 plan, at least 2 instances (App Service can be set to zone redundant), SQL zone-redundant, Redis Premium/Managed Redis with zones</td></tr>
      <tr><td>Region failover</td><td>Backups + IaC (RTO hours)</td><td>Second region behind Front Door, SQL failover group, geo-redundant storage. See <b>ha-dr</b>.</td></tr>
      <tr><td>Database</td><td>S0–S1 or serverless</td><td>General Purpose provisioned or Hyperscale</td></tr></table>
      <p>Scale-up is simple but restarts the app; scale-out is better for availability. Use scheduled autoscale profiles for known peaks (renewal week).</p>` },
    { h: 'Monitoring and operations', p: `
      <ul>
        <li><b>Availability tests</b> from several locations against the Front Door URL, alert on 2 failures out of 5.</li>
        <li>Alerts: HTTP 5xx rate, response time P95, SQL DTU/CPU &gt; 80%, SQL deadlocks, Redis server load, certificate expiry (Key Vault).</li>
        <li><b>Diagnostic settings</b> from Front Door (WAF logs), App Service, SQL (audit) into one Log Analytics workspace.</li>
        <li>A <b>budget</b> with email alerts at 80% and 100% of the monthly figure.</li>
      </ul>` },
  ],
  terms: [
    ['Front Door', 'Global layer-7 entry service with CDN, WAF, TLS and health-based routing to origins.'],
    ['WAF', 'Web application firewall: blocks SQL injection, XSS, bad bots and rate abusers before they reach the app.'],
    ['App Service plan', 'The compute (VM size and count) that one or more web apps share. You pay for the plan, not per app.'],
    ['VNet integration', 'Outbound connection from an App Service into a delegated subnet, so it can reach private endpoints.'],
    ['Private endpoint', 'A private IP inside your VNet for a PaaS service (SQL, Storage, Key Vault, Redis).'],
    ['Deployment slot', 'A live second copy of the app with its own URL. Swapping exchanges staging and production.'],
    ['Autoscale', 'Rules that add or remove instances based on metrics or a schedule.'],
    ['Zone redundancy', 'Spreading instances or replicas over availability zones (separate datacentres in one region).'],
    ['Easy Auth', 'App Service Authentication: sign-in handled by the platform before the request reaches your code.'],
    ['Key Vault reference', 'An app setting whose value is fetched from Key Vault at runtime using the app\'s identity.'],
    ['Cache-aside', 'App checks the cache first; on a miss reads the database and stores the answer in the cache.'],
    ['SAS token', 'A signed URL granting limited, time-boxed access to a blob.'],
    ['Expand/contract', 'Database change style that keeps old and new code working during a deployment.'],
    ['X-Azure-FDID', 'Header Front Door adds with your profile ID; the app checks it to make sure traffic came from your Front Door.'],
  ],
  links: [
    ['Basic web application architecture', 'https://learn.microsoft.com/azure/architecture/web-apps/app-service/architectures/basic-web-app'],
    ['Baseline highly available zone-redundant web app', 'https://learn.microsoft.com/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant'],
    ['Front Door with App Service', 'https://learn.microsoft.com/azure/frontdoor/origin-security'],
    ['App Service deployment slots', 'https://learn.microsoft.com/azure/app-service/deploy-staging-slots'],
    ['App Service VNet integration', 'https://learn.microsoft.com/azure/app-service/overview-vnet-integration'],
    ['Azure SQL private endpoint', 'https://learn.microsoft.com/azure/azure-sql/database/private-endpoint-overview'],
    ['Autoscale in Azure Monitor', 'https://learn.microsoft.com/azure/azure-monitor/autoscale/autoscale-overview'],
  ],

  // ---------------------------------------------------------------- diagrams
  arch: [
    {
      id: 'web', title: 'Request path with two zones', vb: [360, 560],
      desc: 'Users hit Front Door (WAF). Two App Service instances run in different zones. The app reads from Redis first, then SQL or Blob over private endpoints. Try failing a zone, the cache or the database.',
      normal: 'Normal day: both instances share the load; most reads are served by Redis.',
      zones: [
        { label: 'Internet', x: 8, y: 8, w: 344, h: 130, tone: 'ext' },
        { label: 'VNet (private)', x: 8, y: 146, w: 344, h: 404, tone: 'net' },
      ],
      nodes: [
        { id: 'users', label: 'Customers', sub: 'browser / mobile', icon: '👥', x: 180, y: 40, kind: 'source', rate: 1.5,
          info: { what: 'Customers and staff. They only ever see Front Door.' } },
        { id: 'fd', label: 'Front Door', sub: 'WAF · TLS · cache', icon: '🛡️', x: 180, y: 108, kind: 'sec', conc: 20, cap: 40, retries: 2, retryDelay: 0.8,
          info: { what: 'Terminates TLS, applies WAF rules, serves cached static files and routes to healthy origins.', how: ['Health probe every 30 s on <code>/health</code>', 'Removes an unhealthy origin within about a minute'], cost: 'Standard ≈ $35/month base + usage; Premium ≈ $330/month base.', see: 'front-door-appgw' } },
        { id: 'app1', label: 'App zone 1', sub: 'P1v3 instance', icon: '🧱', x: 100, y: 196, conc: 4, cap: 4.5, maxWait: 8,
          info: { what: 'First instance of the App Service plan in availability zone 1.', how: ['Managed identity', 'Slots + autoscale'], cost: 'P1v3 Linux ≈ $125/month per instance.', see: 'app-service' } },
        { id: 'app2', label: 'App zone 2', sub: 'P1v3 instance', icon: '🧱', x: 260, y: 196, conc: 4, cap: 4.5, maxWait: 8,
          info: { what: 'Second instance in zone 2. With two or more instances zone redundancy keeps serving if one zone fails.', see: 'app-service' } },
        { id: 'cache', label: 'Redis', sub: 'private endpoint', icon: '⚡', x: 70, y: 300, kind: 'store', w: 92, conc: 30, cap: 120,
          info: { what: 'Cache-aside for hot reads and sessions. Answers in about a millisecond.', how: ['TTL 5–15 min on cached rows'], cost: 'Basic C0 ≈ $16/month, Standard C1 ≈ $100, Premium P1 ≈ $400. (Azure Managed Redis is the newer family.)' } },
        { id: 'sql', label: 'Azure SQL', sub: 'private · zone-red.', icon: '🗄️', x: 180, y: 300, kind: 'store', w: 92, conc: 6, cap: 10,
          info: { what: 'Primary data. Public access disabled, Entra-only auth.', how: ['Automatic backups, PITR 7–35 days', 'Zone-redundant on General Purpose / Premium'], cost: 'S1 ≈ $30/month; GP 2 vCore ≈ $370/month; serverless auto-pauses.', see: 'sql' } },
        { id: 'blob', label: 'Blob', sub: 'documents', icon: '🪣', x: 290, y: 300, kind: 'store', w: 92, conc: 20, cap: 60,
          info: { what: 'PDFs and uploads. Private endpoint; downloads via API or short SAS.', cost: 'Hot ≈ $0.02/GB-month plus operations.', see: 'storage' } },
      ],
      links: [
        { from: 'users', to: 'fd', label: 'HTTPS' },
        { from: 'fd', to: 'app1', w: 1, label: 'origin group' },
        { from: 'fd', to: 'app2', w: 1 },
        { from: 'app1', to: 'cache', w: 3, sync: true },
        { from: 'app1', to: 'sql', w: 2, sync: true },
        { from: 'app1', to: 'blob', w: 1, sync: true },
        { from: 'app2', to: 'cache', w: 3, sync: true },
        { from: 'app2', to: 'sql', w: 2, sync: true },
        { from: 'app2', to: 'blob', w: 1, sync: true },
      ],
      scenarios: [
        { id: 'zone1', label: 'Zone 1 fails', down: ['app1'], desc: '<b>Availability zone 1 loses power.</b> Front Door\'s health probe marks that origin unhealthy after a few failed probes (about a minute) and then sends everything to zone 2. In this simulation the <b>lost counter shows the requests that were still routed to the dead origin</b> before that happens, while zone 2 keeps serving. Afterwards <b>capacity is halved</b>, so autoscale should add instances.' },
        { id: 'spike', label: 'Renewal spike ×5', load: 5, desc: '<b>5× traffic.</b> Two instances saturate and requests wait or are rejected (429/503). With <b>autoscale</b> a third and fourth instance would join within minutes. Pre-scale with a schedule for known peaks.' },
        { id: 'sqlslow', label: 'SQL slow', slow: { sql: 0.04 }, desc: '<b>A bad query or a DTU limit slows SQL.</b> Calls to SQL hold app threads, so <b>fewer requests complete</b> (done drops, requests pile up in flight) even though the app is healthy. Redis hits are unaffected. Fix: index, scale up the database, cache more.' },
        { id: 'cachedown', label: 'Redis down', down: ['cache'], desc: '<b>Cache unavailable.</b> The app retries other paths, so more traffic falls on SQL. A good app degrades (reads from SQL directly) instead of failing. Watch SQL load rise.' },
        { id: 'sqldown', label: 'SQL down', down: ['sql'], desc: '<b>Database failover or outage.</b> Anything needing SQL fails; cached and blob traffic still works. Retry with back-off in the app and test failover groups.' },
      ],
    },
    {
      id: 'deploy', title: 'Zero-downtime release with slots', vb: [360, 470],
      desc: 'A build goes to the staging slot, is tested, and swapped into production. If staging is unhealthy, production never changes.',
      normal: 'Normal release: build, deploy to staging, warm up, swap.',
      zones: [{ label: 'App Service plan', x: 8, y: 150, w: 344, h: 300, tone: 'net' }],
      nodes: [
        { id: 'dev', label: 'Developer', sub: 'git push', icon: '👩‍💻', x: 180, y: 40, kind: 'source', rate: 0.5,
          info: { what: 'Merges to main. Each item here is a release candidate.' } },
        { id: 'ci', label: 'CI/CD', sub: 'build · test', icon: '🔧', x: 180, y: 110, conc: 3, cap: 2,
          info: { what: 'GitHub Actions or Azure Pipelines builds, runs unit tests, deploys using OIDC federation (no stored secret).', see: 'cicd' } },
        { id: 'stage', label: 'Staging slot', sub: 'warm-up + smoke', icon: '🧪', x: 100, y: 220, conc: 2, cap: 1.5,
          info: { what: 'A full copy of the app on its own URL, same plan, same VNet.', how: ['Application initialization warms it before the swap', 'Sticky slot settings hold test-only values'] } },
        { id: 'swap', label: 'Swap', sub: 'route flip', icon: '🔀', x: 260, y: 220, conc: 2, cap: 3,
          info: { what: 'Exchanges the routing of staging and production; users keep a warm app.', how: ['Swap with preview lets you test with production settings first'] } },
        { id: 'prod', label: 'Production', sub: 'serves users', icon: '🧱', x: 180, y: 320, kind: 'store', conc: 10, cap: 20,
          info: { what: 'The live slot. After the swap, the previous version sits in staging, ready to swap back.' } },
        { id: 'back', label: 'Rollback', sub: 'swap back', icon: '⏪', x: 180, y: 410, kind: 'dlq', queue: true, qmax: 10,
          info: { what: 'If monitoring shows a problem, swap again. Takes seconds.', breaks: ['A database change that is not backwards compatible makes rollback unsafe'] } },
      ],
      links: [
        { from: 'dev', to: 'ci', label: 'commit' },
        { from: 'ci', to: 'stage', label: 'deploy' },
        { from: 'stage', to: 'swap', label: 'tests pass' },
        { from: 'swap', to: 'prod' },
        { from: 'stage', to: 'back', fail: true, label: 'unhealthy', via: [[30, 220], [30, 410]] },
      ],
      scenarios: [
        { id: 'badstage', label: 'Staging unhealthy', down: ['stage'], desc: '<b>The new build fails its smoke test.</b> The release stops at staging and goes to the rollback/parking lane. <b>Production is untouched</b>: users never saw the bad build.' },
        { id: 'busy', label: 'Many releases ×4', load: 4, desc: 'Several merges at once. CI is the bottleneck (queued builds). Slots are not the problem: queue releases and swap one at a time.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One customer request', diagram: 'web',
      steps: [
        { t: 'DNS and TLS', links: ['users>fd'], d: '<p>The browser resolves <code>portal.fabrikam.example</code> to Front Door\'s anycast edge nearest the user and completes TLS 1.2/1.3 with the managed certificate.</p>' },
        { t: 'WAF inspects', nodes: ['fd'], d: '<p>Managed rules (Premium) and custom rules (rate limit per IP, geo filter) run. Blocked requests get <code>403</code> and never touch the app.</p>' },
        { t: 'Route to a healthy origin', links: ['fd>app1', 'fd>app2'], d: '<p>Front Door picks the lowest-latency healthy origin; the health probe is <code>GET /health</code> over HTTPS. The app accepts only traffic with the right <code>X-Azure-FDID</code>.</p>' },
        { t: 'Sign-in check', nodes: ['app1'], d: '<p>Easy Auth sees no session cookie, redirects to Entra ID, receives the token and passes claims to the app in headers.</p>' },
        { t: 'Cache first', links: ['app1>cache'], d: '<p>The app asks Redis for the customer\'s policy list (private endpoint, TLS). A hit returns in about a millisecond.</p>', tip: 'Cache only data that can be a few minutes stale.' },
        { t: 'Miss: database, then store in cache', links: ['app1>sql'], d: '<p>On a miss the app queries SQL with its managed identity token, then stores the result in Redis with a TTL.</p>' },
        { t: 'Documents from Blob', links: ['app1>blob'], d: '<p>The API checks the user may see the document, then streams it or returns a 5-minute SAS URL (user delegation SAS signed via the managed identity).</p>' },
        { t: 'Telemetry', nodes: ['app1'], d: '<p>Application Insights records the request, SQL and Redis dependency calls, with the same operation ID for tracing.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Pick the compute and entry point by team skill and growth, not fashion.',
    cols: ['', 'App Service + Front Door', 'Container Apps + Front Door', 'App Service + Application Gateway', 'Static Web Apps + Functions'],
    rows: [
      ['Best for', 'Standard web + API, small team', 'Containers, microservices, scale to zero', 'Single region, strict VNet, internal apps', 'SPA + light API, lowest cost'],
      ['Deploy model', 'Zip / container + slots', 'Revisions + traffic split', 'Same as App Service', 'Git push, preview environments'],
      ['Scale to zero', 'No (always one instance)', 'Yes', 'No', 'Yes'],
      ['Private origin', 'Premium Front Door Private Link', 'Internal environment or Private Link', 'Natural (same VNet)', 'Limited'],
      ['Starting cost', 'About $60–$100', 'About $20–$80', 'About $300+ (App Gateway WAF)', 'Free to about $10'],
      ['Ops effort', 'Low', 'Low–medium', 'Medium', 'Very low'],
    ],
    best: [
      { name: 'App Service + Front Door', when: 'The default for a business web app and API. Slots, autoscale and Entra login are built in.' },
      { name: 'Container Apps + Front Door', when: 'You already build containers, have several small services, or want scale to zero for spiky/dev workloads.' },
      { name: 'App Service + Application Gateway', when: 'Regional only, internal-facing, or compliance wants the WAF inside your VNet.' },
      { name: 'Static Web Apps', when: 'A front end with a few APIs and low traffic. Cheapest and simplest.' },
    ],
  },
  decide: {
    title: 'What should the portal run on?', start: 'q1',
    nodes: {
      q1: { q: 'Is the front end a static SPA with only a few small API calls?', a: [['Yes', 'rSwa'], ['No', 'q2']] },
      q2: { q: 'Do you ship containers or have several independent services?', a: [['Yes', 'rCa'], ['No', 'q3']] },
      q3: { q: 'Is the app only for staff inside the company network?', a: [['Yes', 'rAg'], ['No — public users', 'q4']] },
      q4: { q: 'Would an outage of a few hours (a zone failure) be costly?', a: [['Yes', 'rZone'], ['No / not yet', 'rSmall']] },
      rSwa: { r: 'Static Web Apps + Functions', why: 'Free tier available, global CDN, built-in auth, preview environments.' },
      rCa: { r: 'Container Apps behind Front Door', why: 'Revisions, KEDA scaling, scale to zero. Use a Workload Profile environment for VNet and predictable cost.' },
      rAg: { r: 'App Service with private endpoint + Application Gateway', why: 'Everything stays in your VNet; corporate DNS and ExpressRoute reach it.' },
      rZone: { r: 'App Service P1v3 x2+ zone-redundant, SQL zone-redundant, Front Door Premium', why: 'Survives a zone loss without manual action. Roughly 3× the cost of the small setup.' },
      rSmall: { r: 'App Service B1/S1 + Front Door Standard + SQL Basic/S0 or serverless', why: 'Cheapest sensible production start. Add Redis and zones when metrics or the business demand it.' },
    },
  },

  cost: {
    intro: 'Three sizes of the same architecture. Small is a safe launch; medium adds two instances and Redis; large is zone-redundant with Premium Front Door. Approximate list prices, Linux, Central India or similar; edit them.',
    inputs: [
      { id: 'gb', label: 'Egress to internet', min: 5, max: 5000, val: 200, log: true, unit: 'GB/month' },
      { id: 'files', label: 'Documents stored', min: 1, max: 5000, val: 100, log: true, unit: 'GB' },
      { id: 'tel', label: 'Telemetry ingested', min: 1, max: 500, val: 10, log: true, unit: 'GB/month' },
    ],
    plans: [
      { name: 'Small', note: '1× S1, SQL S1, no Redis, Front Door Standard, single zone', items: [
        { label: 'App Service S1 (Linux), 1 instance', unit: 'month', price: 70, qty: v => 1 },
        { label: 'Azure SQL Standard S1', unit: 'month', price: 30, qty: v => 1 },
        { label: 'Front Door Standard base', unit: 'month', price: 35, qty: v => 1 },
        { label: 'Front Door data transfer out', note: 'about', unit: 'GB', price: 0.17, qty: v => v.gb },
        { label: 'Blob Storage Hot', unit: 'GB', price: 0.02, qty: v => v.files },
        { label: 'Private endpoints (SQL, Storage, Key Vault)', unit: 'endpoint', price: 7.3, qty: v => 3 },
        { label: 'Key Vault operations', unit: 'month', price: 1, qty: v => 1 },
        { label: 'App Insights ingestion above 5 GB free', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.tel - 5) },
      ] },
      { name: 'Medium', note: '2× P1v3, SQL GP serverless/4 vCore max, Redis C1, Front Door Standard', noBest: true, items: [
        { label: 'App Service P1v3 (Linux), 2 instances', unit: 'instance-month', price: 125, qty: v => 2 },
        { label: 'Azure SQL serverless (about 2 vCore average)', note: 'about', unit: 'month', price: 250, qty: v => 1 },
        { label: 'Azure Cache for Redis Standard C1', unit: 'month', price: 100, qty: v => 1 },
        { label: 'Front Door Standard base', unit: 'month', price: 35, qty: v => 1 },
        { label: 'Front Door data transfer out', unit: 'GB', price: 0.17, qty: v => v.gb },
        { label: 'Blob Storage Hot', unit: 'GB', price: 0.02, qty: v => v.files },
        { label: 'Private endpoints (SQL, Storage, Key Vault, Redis)', unit: 'endpoint', price: 7.3, qty: v => 4 },
        { label: 'App Insights ingestion above 5 GB free', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.tel - 5) },
      ] },
      { name: 'Large', note: '3× P2v3 zone-redundant, SQL GP 4 vCore zone-redundant, Redis Premium, Front Door Premium', noBest: true, items: [
        { label: 'App Service P2v3 (Linux), 3 instances', unit: 'instance-month', price: 250, qty: v => 3 },
        { label: 'Azure SQL GP 4 vCore, zone-redundant', note: 'about', unit: 'month', price: 880, qty: v => 1 },
        { label: 'Azure Cache for Redis Premium P1 (zones)', unit: 'month', price: 400, qty: v => 1 },
        { label: 'Front Door Premium base', unit: 'month', price: 330, qty: v => 1 },
        { label: 'Front Door data transfer out', unit: 'GB', price: 0.17, qty: v => v.gb },
        { label: 'Blob Storage ZRS Hot', unit: 'GB', price: 0.025, qty: v => v.files },
        { label: 'Private endpoints (6)', unit: 'endpoint', price: 7.3, qty: v => 6 },
        { label: 'App Insights ingestion above 5 GB free', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.tel - 5) },
      ] },
    ],
    tips: [
      'Prices vary by region and change; use the Azure Pricing Calculator before committing. These numbers are for sizing conversations.',
      'The biggest levers: the SQL tier, the number of always-on instances, and Front Door Premium. Reservations or Savings Plans cut compute about 30–55% when usage is steady.',
      'Dev/test environments: use B1 or Free/Shared plans, SQL serverless with auto-pause and stop slots/environments at night.',
      'Do not buy Redis until SQL CPU or response times prove you need it; first add indexes and fix N+1 queries.',
      'Front Door Standard is enough for most apps; buy Premium for managed WAF rules, bot protection or Private Link to the origin.',
    ],
  },

  build: {
    intro: 'Build the medium setup with security on from day one: plan with zone-ready instances, app with managed identity, SQL with private endpoint and Entra-only, Front Door with WAF, a staging slot and autoscale.',
    arch: 'Front Door → <code>app-portal-prod</code> (App Service, VNet integrated) → SQL, Redis, Blob and Key Vault over private endpoints; staging slot; autoscale 2–6.',
    steps: [
      { t: 'Resource group, VNet and subnets', d: 'One delegated subnet for App Service outbound traffic and one for private endpoints.',
        cli: 'az group create -n rg-portal-prod -l centralindia\naz network vnet create -g rg-portal-prod -n vnet-portal-prod --address-prefixes 10.20.0.0/16 \\\n  --subnet-name snet-app --subnet-prefixes 10.20.1.0/26\naz network vnet subnet update -g rg-portal-prod --vnet-name vnet-portal-prod -n snet-app \\\n  --delegations Microsoft.Web/serverFarms\naz network vnet subnet create -g rg-portal-prod --vnet-name vnet-portal-prod -n snet-pe \\\n  --address-prefixes 10.20.2.0/26',
        bicep: "resource vnet 'Microsoft.Network/virtualNetworks@2023-11-01' = {\n  name: 'vnet-portal-prod'\n  location: resourceGroup().location\n  properties: {\n    addressSpace: { addressPrefixes: ['10.20.0.0/16'] }\n    subnets: [\n      { name: 'snet-app', properties: { addressPrefix: '10.20.1.0/26', delegations: [ { name: 'web', properties: { serviceName: 'Microsoft.Web/serverFarms' } } ] } }\n      { name: 'snet-pe', properties: { addressPrefix: '10.20.2.0/26' } }\n    ]\n  }\n}" },
      { t: 'App Service plan, web app, identity and slot', d: 'Premium v3 plan with 2 instances, HTTPS only, system-assigned identity, outbound traffic through the VNet, plus a staging slot.',
        cli: 'az appservice plan create -g rg-portal-prod -n plan-portal-prod --is-linux --sku P1v3 --number-of-workers 2\naz webapp create -g rg-portal-prod -p plan-portal-prod -n app-portal-prod --runtime "NODE:20-lts"\naz webapp update -g rg-portal-prod -n app-portal-prod --https-only true\naz webapp identity assign -g rg-portal-prod -n app-portal-prod\naz webapp vnet-integration add -g rg-portal-prod -n app-portal-prod --vnet vnet-portal-prod --subnet snet-app\naz webapp config set -g rg-portal-prod -n app-portal-prod --min-tls-version 1.2 --ftps-state Disabled\naz webapp deployment slot create -g rg-portal-prod -n app-portal-prod --slot staging --configuration-source app-portal-prod',
        bicep: "resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {\n  name: 'plan-portal-prod'\n  location: resourceGroup().location\n  kind: 'linux'\n  sku: { name: 'P1v3', tier: 'PremiumV3', capacity: 2 }\n  properties: { reserved: true, zoneRedundant: false }\n}\n\nresource app 'Microsoft.Web/sites@2023-12-01' = {\n  name: 'app-portal-prod'\n  location: resourceGroup().location\n  kind: 'app,linux'\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    serverFarmId: plan.id\n    httpsOnly: true\n    virtualNetworkSubnetId: vnet.properties.subnets[0].id\n    vnetRouteAllEnabled: true\n    siteConfig: { linuxFxVersion: 'NODE|20-lts', minTlsVersion: '1.2', ftpsState: 'Disabled', alwaysOn: true }\n  }\n}\n\nresource staging 'Microsoft.Web/sites/slots@2023-12-01' = {\n  parent: app\n  name: 'staging'\n  location: resourceGroup().location\n  properties: { serverFarmId: plan.id, httpsOnly: true }\n}\n// zoneRedundant: true needs a Premium v3 plan with 2+ instances, created that way from the start." },
      { t: 'Azure SQL with private endpoint and Entra-only auth', d: 'Disable public access, then give the app identity only the rights it needs.',
        cli: 'az sql server create -g rg-portal-prod -n sql-portal-prod-01 -l centralindia \\\n  --enable-ad-only-auth --external-admin-principal-type Group \\\n  --external-admin-name "sql-admins" --external-admin-sid <group-object-id>\naz sql server update -g rg-portal-prod -n sql-portal-prod-01 --enable-public-network false\naz sql db create -g rg-portal-prod -s sql-portal-prod-01 -n portal --service-objective S1\nSQL_ID=$(az sql server show -g rg-portal-prod -n sql-portal-prod-01 --query id -o tsv)\naz network private-endpoint create -g rg-portal-prod -n pe-sql --vnet-name vnet-portal-prod --subnet snet-pe \\\n  --private-connection-resource-id $SQL_ID --group-id sqlServer --connection-name sql\n# add a private DNS zone privatelink.database.windows.net and link it to the VNet\n# in the database: CREATE USER [app-portal-prod] FROM EXTERNAL PROVIDER; ALTER ROLE db_datareader ADD MEMBER [app-portal-prod]; ALTER ROLE db_datawriter ADD MEMBER [app-portal-prod];' },
      { t: 'Front Door with WAF, locked-down origin', d: 'Front Door profile, origin group with a health probe, a WAF policy in Prevention mode, then restrict the app to this Front Door.',
        cli: 'az afd profile create -g rg-portal-prod --profile-name afd-portal --sku Standard_AzureFrontDoor\naz afd endpoint create -g rg-portal-prod --profile-name afd-portal --endpoint-name portal --enabled-state Enabled\naz afd origin-group create -g rg-portal-prod --profile-name afd-portal --origin-group-name og-app \\\n  --probe-request-type GET --probe-protocol Https --probe-path /health --probe-interval-in-seconds 30 \\\n  --sample-size 4 --successful-samples-required 3\naz afd origin create -g rg-portal-prod --profile-name afd-portal --origin-group-name og-app --origin-name app \\\n  --host-name app-portal-prod.azurewebsites.net --origin-host-header app-portal-prod.azurewebsites.net --http-port 80 --https-port 443\n\nFDID=$(az afd profile show -g rg-portal-prod --profile-name afd-portal --query frontDoorId -o tsv)\naz webapp config access-restriction add -g rg-portal-prod -n app-portal-prod --rule-name afd --priority 100 \\\n  --service-tag AzureFrontDoor.Backend --http-header x-azure-fdid=$FDID\n# create a route (az afd route create) linking endpoint, origin group and your custom domain',
        portal: '1. Create <b>Front Door and CDN profiles</b> → Standard (or Premium).\n2. Add endpoint, origin group (probe <code>/health</code>) and the App Service as origin.\n3. Security policy: attach a <b>WAF policy</b> in <b>Prevention</b> mode with rate-limit custom rule.\n4. App Service → <b>Networking → Access restriction</b>: allow service tag <code>AzureFrontDoor.Backend</code> with header filter <code>X-Azure-FDID</code>.' },
      { t: 'Key Vault references and autoscale', d: 'Secrets come from Key Vault with the app identity. Autoscale keeps 2 to 6 instances on CPU.',
        cli: 'az keyvault create -g rg-portal-prod -n kv-portal-prod-01 --enable-rbac-authorization true --public-network-access Disabled\nAPP_PID=$(az webapp identity show -g rg-portal-prod -n app-portal-prod --query principalId -o tsv)\naz role assignment create --assignee-object-id $APP_PID --assignee-principal-type ServicePrincipal \\\n  --role "Key Vault Secrets User" --scope $(az keyvault show -n kv-portal-prod-01 --query id -o tsv)\naz webapp config appsettings set -g rg-portal-prod -n app-portal-prod \\\n  --settings PARTNER_KEY="@Microsoft.KeyVault(SecretUri=https://kv-portal-prod-01.vault.azure.net/secrets/partner-key/)"\n\naz monitor autoscale create -g rg-portal-prod --resource plan-portal-prod --resource-type Microsoft.Web/serverfarms \\\n  --name as-portal --min-count 2 --max-count 6 --count 2\naz monitor autoscale rule create -g rg-portal-prod --autoscale-name as-portal \\\n  --condition "CpuPercentage > 65 avg 10m" --scale out 1 --cooldown 10\naz monitor autoscale rule create -g rg-portal-prod --autoscale-name as-portal \\\n  --condition "CpuPercentage < 30 avg 15m" --scale in 1 --cooldown 15' },
      { t: 'Release with a swap and verify', d: 'Deploy to staging, smoke test, swap. Roll back with the same command.',
        cli: 'az webapp deploy -g rg-portal-prod -n app-portal-prod --slot staging --src-path app.zip --type zip\ncurl -fsS https://app-portal-prod-staging.azurewebsites.net/health\naz webapp deployment slot swap -g rg-portal-prod -n app-portal-prod --slot staging --target-slot production\n# roll back: run the same swap command again' },
    ],
    verify: [
      'From the internet, <code>https://app-portal-prod.azurewebsites.net</code> returns 403; only the Front Door URL works.',
      'From your laptop, <code>nslookup sql-portal-prod-01.database.windows.net</code> shows a public alias and you cannot connect; inside the app it resolves to 10.20.2.x.',
      'Stop one instance: availability test stays green and Front Door still serves.',
      'Run a load test: autoscale adds instances within 10 minutes and removes them after the test.',
    ],
  },

  pitfalls: [
    { t: 'Origin reachable directly', symptom: 'WAF logs show nothing for attacks that still hit the app.', cause: 'The azurewebsites.net URL is open to the internet.', fix: 'Access restriction for the Front Door service tag plus X-Azure-FDID header, or Private Link with Premium.' },
    { t: 'Slot swap carries test settings', symptom: 'After a swap production points to the test database.', cause: 'Connection settings not marked as slot settings.', fix: 'Tick <b>Deployment slot setting</b> for environment-specific values, or keep them in Key Vault per slot.' },
    { t: 'Private DNS zone not linked', symptom: 'App cannot connect to SQL; name resolves to a public IP.', cause: 'Missing or unlinked <code>privatelink</code> zone.', fix: 'Create the zones, link them to the VNet, check with <code>nslookup</code> from the Kudu console.' },
    { t: 'Subnet too small for VNet integration', symptom: 'Scale-out fails with "not enough IP addresses".', cause: 'A /28 holds few instances and each plan needs addresses.', fix: 'Use /26 or larger for the delegated subnet from the start.' },
    { t: 'One instance called "zone redundant"', symptom: 'A zone outage takes the site down anyway.', cause: 'Zone redundancy needs at least 2 instances (and Premium v3).', fix: 'Minimum capacity 2, test by stopping an instance; check SQL and Redis are zone-redundant too.' },
    { t: 'Autoscale flapping', symptom: 'Instances go 2→3→2→3 all day.', cause: 'Scale-out and scale-in thresholds too close; short cooldown.', fix: 'Wide gap (65% out / 30% in), longer windows, and a minimum of 2.' },
    { t: 'Sessions stored in instance memory', symptom: 'Users are logged out when they hit another instance.', cause: 'In-memory session state with 2+ instances.', fix: 'Use stateless tokens or Redis session store.' },
    { t: 'App Insights cost surprise', symptom: 'Monitoring costs more than compute.', cause: 'Verbose logging and 100% sampling of dependencies.', fix: 'Adaptive sampling, daily cap, drop debug logs in production.' },
  ],

  checklist: [
    'Only Front Door is public; the app accepts traffic from it alone (FDID header or Private Link).',
    'WAF policy in Prevention mode with a rate-limit rule.',
    'SQL, Storage, Key Vault, Redis: public access off, private endpoints, private DNS linked.',
    'Managed identity for all Azure access; no connection strings with passwords.',
    'Entra sign-in; API validates token audience and scopes.',
    'Staging slot with health check path; slot settings marked sticky.',
    'Autoscale rules with min 2 for production; scheduled profile for known peaks.',
    'Zone redundancy decided on purpose and tested for every tier (app, SQL, cache, storage).',
    'Availability test, 5xx and latency alerts, budget alert at 80%.',
    'Infrastructure defined in Bicep/Terraform; a second environment can be rebuilt from code.',
  ],
  quiz: [
    { q: 'What stops attackers from calling the App Service directly and bypassing the WAF?', a: ['A longer app name', 'Access restriction to Front Door (service tag + FDID header) or Private Link', 'Higher plan tier', 'Redis'], c: 1, why: 'Without restricting the origin, the azurewebsites.net URL is still public.' },
    { q: 'Which Front Door tier is needed for managed WAF rule sets and Private Link to the origin?', a: ['Standard', 'Premium', 'Either', 'Neither'], c: 1, why: 'Standard supports custom rules only; Premium adds managed rules, bot protection and Private Link.' },
    { q: 'How do you get zero-downtime releases on App Service?', a: ['Restart at midnight', 'Deployment slots with a swap', 'Two resource groups', 'Scale to zero'], c: 1, why: 'Deploy to staging, warm it up and swap. Swap back to roll back.' },
    { q: 'Minimum for an App Service plan to be zone redundant?', a: ['1 instance', '2 instances on Premium v3', 'Any Basic plan', 'A second region'], c: 1, why: 'Instances are spread over zones, so at least two are needed.' },
    { q: 'Which is the best first step to reduce database load?', a: ['Add Redis immediately', 'Check indexes and queries, then cache hot reads', 'Move to Cosmos DB', 'Disable backups'], c: 1, why: 'Fix cheap problems first; cache what remains.' },
    { q: 'Where should a partner API key live?', a: ['In source code', 'In Key Vault referenced by an app setting', 'In a blob', 'In the browser'], c: 1, why: 'Key Vault references use the managed identity; no secret in settings or code.' },
  ],
});

BOOK.add({
  id: 'case-migration', part: 17, order: 3, icon: '🚚', minutes: 40,
  title: 'Case: from on-prem servers to modern Azure',
  tagline: 'Northwind moves 60 servers: assess, choose a strategy per app, plan waves, cut over by DNS, run hybrid, switch off the old.',
  summary: 'Northwind runs about 60 servers in one data centre whose lease ends in 12 months. A migration is not "copy the VMs". It is <b>assessment, a decision per application, a landing zone, waves, data movement, a rehearsed cutover and a decommission</b>. This case shows the order that works, what it costs, and the mistakes that cause weekend outages.',
  analogy: 'Moving house. First you list everything you own and decide what to throw away, what to move as is, what to replace with new furniture. You prepare the new house (electricity, locks) before the truck arrives, move room by room, keep the old keys for a while, and only hand them back once you are sure nothing is left behind.',
  points: [
    '<b>Assess before you move</b>: Azure Migrate discovers servers, dependencies and sizing, and gives a cost estimate. Surprises found after cutover are 10× more expensive.',
    'Choose a strategy per app: <b>retire</b> it, <b>rehost</b> (lift and shift to VMs), <b>replatform</b> (same app on PaaS, for example SQL to Azure SQL), <b>refactor</b> (change the code), plus <b>retain</b> and <b>repurchase</b> (SaaS).',
    'Build a <b>landing zone first</b> (network, identity, policy, logging, cost tags). Never migrate into an empty subscription.',
    'Move in <b>waves</b> of related apps: pilot first, then easy ones, then the hard ones. Dependencies must be in the same wave or connected by a stable network.',
    'A <b>hybrid period</b> over VPN/ExpressRoute is normal. Design it on purpose; chatty app-to-database calls across a WAN are the classic failure.',
    'Cutover is mostly <b>DNS</b> plus a final data sync. Lower the TTL days earlier, rehearse, keep rollback open, and only then decommission.',
  ],
  read: [
    { h: 'Phase 1: discover and assess', p: `
      <p><b>Azure Migrate</b> is the free hub. A lightweight <b>appliance</b> (a VM on VMware or Hyper-V, or a physical server agent) collects configuration and performance for 2–4 weeks (a full business cycle, include month-end).</p>
      <ul>
        <li><b>Inventory</b>: servers, OS versions, installed software, SQL instances, web apps.</li>
        <li><b>Dependency analysis</b>: which server talks to which on which port. This defines your waves.</li>
        <li><b>Assessments</b>: right-sized Azure VM per server, readiness (OS out of support?), monthly cost with and without reservations and Hybrid Benefit.</li>
        <li><b>Business case</b>: on-prem cost vs Azure estimate for your CFO.</li>
      </ul>
      <p>Right-size from <b>measured performance</b>, not from the old server\'s specs. Most on-prem servers use under 20% CPU; sizing "as is" wastes 40–60% of the bill.</p>` },
    { h: 'Phase 2: choose a strategy per application', p: `
      <table><tr><th>Strategy</th><th>What it means</th><th>Effort</th><th>Use when</th></tr>
      <tr><td><b>Retire</b></td><td>Switch it off</td><td>Lowest</td><td>Nobody has used it for 6 months. Typically 10–20% of an estate.</td></tr>
      <tr><td><b>Retain</b></td><td>Leave on-prem for now</td><td>None</td><td>Hardware dependency, licensing, regulation, planned retirement soon.</td></tr>
      <tr><td><b>Rehost</b> (lift and shift)</td><td>Same server becomes an Azure VM (Azure Migrate replication)</td><td>Low</td><td>Deadline pressure, COTS software, no source code. First step before modernising.</td></tr>
      <tr><td><b>Replatform</b></td><td>Same app, managed platform: SQL Server to Azure SQL / Managed Instance, IIS site to App Service, files to Blob/Files</td><td>Medium</td><td>Biggest win per effort: patching, backups and HA become Azure\'s job.</td></tr>
      <tr><td><b>Refactor</b> / rebuild</td><td>Change the code: containers, Functions, messaging</td><td>High</td><td>The app is strategic and painful; the business needs agility or scale.</td></tr>
      <tr><td><b>Repurchase</b></td><td>Replace with SaaS (Microsoft 365, a SaaS ERP / HR)</td><td>Medium</td><td>Commodity function; SaaS is cheaper than running it.</td></tr></table>
      <p class="note">A common mix: 15% retire, 10% retain, 45% rehost, 25% replatform, 5% refactor. Rehost first, then optimise in Azure, is often faster and safer than modernising during a move.</p>` },
    { h: 'Phase 3: the landing zone first', p: `
      <p>Before any server moves, build the place it lands. At minimum:</p>
      <ul>
        <li><b>Subscriptions and management groups</b> for prod / non-prod, with <b>Azure Policy</b> (allowed regions, required tags, no public IPs).</li>
        <li><b>Hub-and-spoke network</b>: hub with VPN/ExpressRoute gateway and firewall, spoke VNets per workload, address ranges that do <b>not overlap</b> with on-prem.</li>
        <li><b>Identity</b>: Entra ID synced from AD (Entra Connect), RBAC groups, PIM for admins.</li>
        <li><b>Monitoring</b>: Log Analytics, Defender for Cloud, alert action groups.</li>
        <li><b>Backup and DR</b> (Recovery Services vault) and <b>cost management</b> budgets with tags (app, owner, env).</li>
      </ul>
      <p>See <b>landing-zones</b>, <b>governance</b>, <b>vnet</b>, <b>hybrid</b>.</p>` },
    { h: 'Phase 4: plan waves', p: `
      <table><tr><th>Wave</th><th>Content</th><th>Purpose</th></tr>
      <tr><td>0 – pilot</td><td>2–3 low-risk, non-critical servers</td><td>Prove replication, networking, backup, monitoring and the team\'s runbook.</td></tr>
      <tr><td>1 – easy</td><td>Dev/test, file servers, stateless web apps</td><td>Build confidence and speed; shows early savings.</td></tr>
      <tr><td>2 – business apps</td><td>App + database groups from dependency map</td><td>Plan weekend cutovers with rollback.</td></tr>
      <tr><td>3 – hard</td><td>Legacy, tightly coupled, high-volume systems</td><td>Needs refactor or special network (ExpressRoute).</td></tr>
      <tr><td>4 – clean-up</td><td>Retired servers, last file shares, domain controllers</td><td>Decommission and close the data centre.</td></tr></table>
      <p>Rules: keep an app and its database in the <b>same wave</b>; avoid cutting over during month-end; give every wave an owner, a freeze window, a go/no-go checklist and a rollback deadline.</p>` },
    { h: 'Phase 5: moving servers and data', p: `
      <ul>
        <li><b>Servers (rehost)</b>: Azure Migrate <i>Server Migration</i> replicates disks continuously. Test migration into an isolated VNet any time; the final migration does a last delta sync and brings the VM up in Azure.</li>
        <li><b>SQL Server</b>: <b>Azure Database Migration Service (DMS)</b> or the Azure SQL Migration extension in Azure Data Studio. <i>Online</i> mode keeps the target in sync via log shipping/backup restore until cutover (minutes of downtime). <i>Offline</i> mode needs a window. Targets: Azure SQL Database, SQL Managed Instance (best compatibility), or SQL on VM.</li>
        <li><b>Files</b>: Azure File Sync or AzCopy to Blob/Azure Files; <b>Data Box</b> if the data is tens of TB and the line is slow (a 100 Mbps link moves about 1 TB per day at best).</li>
        <li><b>Web apps</b>: App Service Migration Assistant checks IIS sites and moves them to App Service.</li>
        <li><b>Identity</b>: keep AD during the hybrid period; domain controllers in Azure for low-latency logon; plan Entra join later.</li>
      </ul>` },
    { h: 'Phase 6: the hybrid period', p: `
      <p>For weeks or months some servers are in Azure and some on-prem. This works well if you plan it:</p>
      <ul>
        <li><b>Connectivity</b>: Site-to-Site VPN is fine for pilots and small estates (up to about 1 Gbps per tunnel, internet latency). Use <b>ExpressRoute</b> for steady heavy traffic, strict latency or compliance. Use two tunnels/circuits.</li>
        <li><b>Chatty apps</b>: an app server in Azure making hundreds of small queries to a database still on-prem becomes 10× slower (each query pays 20–40 ms of WAN latency). Move app and database together.</li>
        <li><b>DNS</b>: conditional forwarders both ways, or Azure DNS Private Resolver, so names resolve everywhere.</li>
        <li><b>Security</b>: firewall rules between sites; same NSG/firewall discipline as inside Azure.</li>
        <li><b>Costs</b>: you pay both sides; keep the period short and track it.</li>
      </ul>` },
    { h: 'Phase 7: cutover with DNS (and a way back)', p: `
      <ol>
        <li><b>T-7 days</b>: lower the DNS TTL of the application names from 1 hour to 60 seconds. Announce the window.</li>
        <li><b>T-0</b>: freeze changes; stop writes; final data sync (DMS "cutover" or last Azure Migrate delta).</li>
        <li>Start the Azure copy, run smoke tests using a hosts-file entry or the private URL.</li>
        <li>Change DNS (or shift a Traffic Manager / Front Door weight 10% → 50% → 100%).</li>
        <li>Watch error rate, latency and business checks for the agreed time (for example 24 hours).</li>
        <li><b>Rollback decision point</b> (for example 4 hours): if broken, point DNS back and re-sync data in reverse. After this point rollback is not possible without data loss; decide and write it down.</li>
        <li>Raise the TTL again.</li>
      </ol>` },
    { h: 'Phase 8: decommission and optimise', p: `
      <ul>
        <li>Keep old servers powered off but intact for 2–4 weeks ("scream test"), then take a final backup and delete.</li>
        <li>Remove firewall rules, DNS entries, monitoring and backup jobs for the old servers; cancel support contracts and licences.</li>
        <li><b>Optimise</b> within 30–60 days: right-size using real Azure metrics, buy reservations or savings plans for steady VMs, apply Azure Hybrid Benefit, shut down dev/test at night, move VMs to PaaS where it pays.</li>
        <li>Write the <b>lessons learned</b> and refresh the runbooks for the next wave. See <b>finops</b>.</li>
      </ul>` },
    { h: 'Cost: on-prem vs IaaS vs PaaS (rough TCO)', p: `
      <p>For a typical mid-size estate of 60 servers, <b>per month</b> and very roughly:</p>
      <table><tr><th>Model</th><th>What you pay</th><th>Typical result</th></tr>
      <tr><td>On-prem</td><td>Hardware depreciation, power and cooling, rack space, OS and database licences, backup, admin time, DR site</td><td>Baseline (100%). Hidden costs: refresh cycle every 5 years, a second site for DR.</td></tr>
      <tr><td>Azure IaaS (rehost, right-sized)</td><td>VMs, disks, backup, network; reservations cut 40–60%</td><td>About 70–110% of on-prem until you optimise; savings come from right-sizing, Hybrid Benefit and fewer idle servers.</td></tr>
      <tr><td>Azure PaaS (replatform)</td><td>App Service / SQL platform fees; less admin time</td><td>About 50–80% of on-prem including labour, and far better availability and patching.</td></tr></table>
      <p class="note">Do not promise savings in year one. The first-year goal is <b>risk and capacity</b> (no more hardware refresh, DR included). Savings arrive when you optimise and replatform.</p>` },
    { h: 'Why migrations fail (and how to avoid it)', p: `
      <ul>
        <li><b>Hidden dependencies</b>: a batch job on one server calls another by IP. Use dependency analysis and a "listen for connections" week.</li>
        <li><b>Overlapping IP ranges</b> between on-prem and Azure; VPN cannot route. Plan address space first.</li>
        <li><b>Licences and OS out of support</b> (Windows Server 2008 or SQL 2008 need Extended Security Updates or an upgrade).</li>
        <li><b>Latency and chatty apps</b> in the hybrid period; bandwidth saturated by the initial replication.</li>
        <li><b>No rollback plan</b>, or one never rehearsed.</li>
        <li><b>Lift and shift without optimising</b>: Azure bill higher than expected, project judged a failure.</li>
        <li><b>People</b>: operations team not trained; nobody owns monitoring, backup, patching in the new world.</li>
      </ul>` },
  ],
  terms: [
    ['Azure Migrate', 'Free Azure hub for discovery, assessment and migration of servers, databases, web apps and VDI.'],
    ['Appliance', 'A lightweight VM or server you install on-prem that collects inventory and performance for Azure Migrate.'],
    ['Rehost', 'Lift and shift: move the server as it is to an Azure VM.'],
    ['Replatform', 'Move the app to a managed service with minimal code changes (for example SQL Server to Azure SQL).'],
    ['Refactor', 'Change the application design or code to be cloud native.'],
    ['Retire / Retain', 'Switch off an app, or deliberately leave it where it is.'],
    ['Landing zone', 'Pre-built Azure environment (network, identity, policy, logging) where workloads arrive.'],
    ['Wave', 'A group of applications migrated together with one plan and one cutover window.'],
    ['DMS', 'Azure Database Migration Service: moves databases with minimal downtime (online mode).'],
    ['Cutover', 'The moment users switch from the old system to the new one.'],
    ['TTL', 'Time to live of a DNS record. A low TTL makes the switch take effect quickly.'],
    ['Hybrid Benefit', 'Use existing Windows Server / SQL Server licences with Software Assurance to cut Azure VM and SQL prices.'],
    ['ExpressRoute', 'Private circuit from your network to Azure; predictable latency, does not use the internet.'],
    ['Data Box', 'Physical device Microsoft ships to you to copy large data and send back to Azure.'],
    ['Scream test', 'Switch a server off and wait to see who complains before deleting it.'],
  ],
  links: [
    ['Azure Migrate overview', 'https://learn.microsoft.com/azure/migrate/migrate-services-overview'],
    ['Cloud Adoption Framework: migrate', 'https://learn.microsoft.com/azure/cloud-adoption-framework/migrate/'],
    ['The 5 Rs of rationalization', 'https://learn.microsoft.com/azure/cloud-adoption-framework/digital-estate/5-rs-of-rationalization'],
    ['Azure Database Migration Service', 'https://learn.microsoft.com/azure/dms/dms-overview'],
    ['Site-to-Site VPN gateway', 'https://learn.microsoft.com/azure/vpn-gateway/tutorial-site-to-site-portal'],
    ['Azure landing zones', 'https://learn.microsoft.com/azure/cloud-adoption-framework/ready/landing-zone/'],
    ['Azure Hybrid Benefit', 'https://learn.microsoft.com/azure/azure-sql/azure-hybrid-benefit'],
  ],

  // ---------------------------------------------------------------- diagrams
  arch: [
    {
      id: 'hybrid', title: 'Hybrid period over VPN', vb: [360, 590],
      desc: 'Wave 2 is done: the web and API tiers are already in Azure, but the database and a legacy ERP are still on-prem. Every call crosses the VPN. DMS keeps a copy of the database in Azure ready for cutover.',
      normal: 'Normal: users are served; calls cross the VPN; DMS replicates the database.',
      zones: [
        { label: 'Azure spoke', x: 8, y: 66, w: 344, h: 222, tone: 'net' },
        { label: 'On-prem data centre', x: 8, y: 296, w: 344, h: 132, tone: 'onprem' },
        { label: 'Azure target (not live yet)', x: 8, y: 436, w: 344, h: 146, tone: 'sec' },
      ],
      nodes: [
        { id: 'users', label: 'Users', sub: 'staff + customers', icon: '👥', x: 180, y: 36, kind: 'source', rate: 1.4,
          info: { what: 'People using the application. They do not know where it runs.' } },
        { id: 'web', label: 'Web (Azure)', sub: 'rehosted VM', icon: '🖥️', x: 90, y: 118, conc: 5, cap: 6,
          info: { what: 'Web tier already migrated (rehost or App Service).', see: 'app-service' } },
        { id: 'api', label: 'API (Azure)', sub: 'rehosted VM', icon: '🧩', x: 270, y: 118, conc: 5, cap: 6,
          info: { what: 'Business logic tier, also migrated.' } },
        { id: 'vpn', label: 'VPN gateway', sub: 'S2S · 2 tunnels', icon: '🔐', x: 180, y: 232, kind: 'ext', conc: 8, cap: 10,
          info: { what: 'Encrypted link between Azure and the data centre. Adds 15–40 ms per round trip.', how: ['Active-active gateway with two tunnels', 'Consider ExpressRoute for heavy, steady traffic'], cost: 'VpnGw1 ≈ $140/month, ExpressRoute from about $300/month plus provider.', breaks: ['Single tunnel and one on-prem router = single point of failure', 'Bandwidth saturated by initial replication'], see: 'hybrid' } },
        { id: 'db', label: 'SQL Server', sub: 'on-prem, live', icon: '🗄️', x: 90, y: 362, kind: 'store', conc: 4, cap: 6,
          info: { what: 'The system of record, still on-prem until its own cutover.', breaks: ['Chatty queries pay VPN latency on every call'] } },
        { id: 'erp', label: 'Legacy ERP', sub: 'retained on-prem', icon: '🏭', x: 270, y: 362, kind: 'ext', conc: 3, cap: 3,
          info: { what: 'Retained for now (strategy: retain / refactor later).' } },
        { id: 'dms', label: 'DMS sync', sub: 'online replication', icon: '🔄', x: 90, y: 484, conc: 2, cap: 3,
          info: { what: 'Azure Database Migration Service keeps the Azure copy in sync using backups and log restore. At cutover it applies the last log and you switch connection strings.', cost: 'DMS standard tier is free for online migrations to Azure SQL/MI in most cases; you pay for the target.', see: 'sql' } },
        { id: 'sqlaz', label: 'Azure SQL', sub: 'target copy', icon: '☁️', x: 90, y: 548, kind: 'store', conc: 6, cap: 20,
          info: { what: 'The future home of the data: Azure SQL Managed Instance or Database. Read-only until cutover.', see: 'sql' } },
      ],
      links: [
        { from: 'users', to: 'web', label: 'HTTPS' },
        { from: 'users', to: 'api', label: 'HTTPS' },
        { from: 'web', to: 'vpn', sync: true, label: 'queries' },
        { from: 'api', to: 'vpn', sync: true },
        { from: 'vpn', to: 'db', sync: true, w: 3 },
        { from: 'vpn', to: 'erp', sync: true, w: 1 },
        { from: 'db', to: 'dms', label: 'log shipping', dash: true },
        { from: 'dms', to: 'sqlaz' },
      ],
      scenarios: [
        { id: 'vpndown', label: 'VPN down', down: ['vpn'], desc: '<b>The only tunnel drops.</b> Web and API are healthy but cannot reach the database or ERP: every request fails (lost counter climbs). Lesson: two tunnels, two on-prem devices, or migrate app and database in the same wave.' },
        { id: 'vpnslow', label: 'VPN congested', slow: { vpn: 0.1 }, desc: '<b>Replication saturates the line.</b> Latency explodes, app threads wait on slow calls and throughput collapses even though nothing is "down". Throttle DMS/replication or schedule it at night; consider a bigger link.' },
        { id: 'erpdown', label: 'ERP down', down: ['erp'], desc: '<b>The legacy ERP is in maintenance.</b> Only the calls that need it fail; database traffic keeps flowing. In the hybrid state, some failures are partial.' },
        { id: 'peak', label: 'Peak ×4', load: 4, desc: '<b>4× traffic.</b> Azure tiers scale, but all queries still funnel through the tunnel and the on-prem database: the legacy side becomes the bottleneck.' },
      ],
    },
    {
      id: 'cutover', title: 'Cutover by DNS weights', vb: [360, 520],
      desc: 'The database is already in Azure. DNS (or Front Door / Traffic Manager) sends 75% of users to the Azure copy of the app and 25% to the old one, while both use the Azure database. You can move the weights back at any time.',
      normal: 'Canary: 75% on Azure, 25% still on the old servers.',
      zones: [
        { label: 'On-prem', x: 8, y: 150, w: 170, h: 180, tone: 'onprem' },
        { label: 'Azure', x: 190, y: 150, w: 162, h: 358, tone: 'net' },
      ],
      nodes: [
        { id: 'users', label: 'Users', sub: 'same URL', icon: '👥', x: 180, y: 40, kind: 'source', rate: 1.4,
          info: { what: 'Users keep the same web address. Only DNS changes.' } },
        { id: 'dns', label: 'DNS weights', sub: 'TTL 60 s', icon: '🧭', x: 180, y: 108, kind: 'sec', conc: 30, cap: 60,
          info: { what: 'Azure Traffic Manager (weighted) or Front Door origin weights. Shift 10% → 50% → 100%.', how: ['TTL lowered to 60 s a week before', 'Health probes remove an unhealthy side automatically'], see: 'front-door-appgw' } },
        { id: 'oldapp', label: 'Old app', sub: 'on-prem (25%)', icon: '🖥️', x: 85, y: 200, kind: 'ext', w: 96, conc: 4, cap: 5,
          info: { what: 'The previous production servers. They stay online during the observation window.' } },
        { id: 'azapp', label: 'New app', sub: 'Azure (75%)', icon: '☁️', x: 270, y: 200, w: 96, conc: 6, cap: 7,
          info: { what: 'The migrated app (VM or App Service) behind the same hostname.', see: 'app-service' } },
        { id: 'vpn', label: 'VPN', sub: 'old → Azure DB', icon: '🔐', x: 85, y: 280, kind: 'ext', w: 96, conc: 8, cap: 10,
          info: { what: 'The old app now reaches the database in Azure through the tunnel.', breaks: ['If the tunnel drops, the old side fails; users on the new side are fine'] } },
        { id: 'sql', label: 'Azure SQL', sub: 'primary now', icon: '🗄️', x: 270, y: 370, kind: 'store', w: 96, conc: 6, cap: 14,
          info: { what: 'Single source of truth after the data cutover.', how: ['Backups and PITR configured', 'Reverse sync possible for rollback'], see: 'sql' } },
        { id: 'oldb', label: 'Old DB', sub: 'read-only, kept', icon: '🧊', x: 270, y: 450, kind: 'store', w: 96, conc: 2, cap: 4,
          info: { what: 'The previous database, frozen and read-only, for rollback and audit. Deleted after the scream-test period.' } },
      ],
      links: [
        { from: 'users', to: 'dns', label: 'portal.northwind' },
        { from: 'dns', to: 'oldapp', w: 1, label: '25%' },
        { from: 'dns', to: 'azapp', w: 3, label: '75%' },
        { from: 'oldapp', to: 'vpn', sync: true },
        { from: 'vpn', to: 'sql', sync: true, via: [[85, 370]] },
        { from: 'azapp', to: 'sql', sync: true },
        { from: 'sql', to: 'oldb', label: 'frozen copy', dash: true },
      ],
      scenarios: [
        { id: 'azbad', label: 'New app broken', down: ['azapp'], desc: '<b>A bug appears in the Azure copy.</b> The 75% share fails (lost counter). In real life the health probe removes it and DNS weights go back to 100% old within a minute or two. <b>That is why the old side stays up</b> until the observation window ends.' },
        { id: 'tunnel', label: 'VPN down', down: ['vpn'], desc: '<b>Tunnel fails.</b> The 25% still on the old servers fail; Azure users are fine. Shift weights to 100% Azure.' },
        { id: 'dbslow', label: 'DB slow', slow: { sql: 0.1 }, desc: '<b>The new database is under-sized.</b> Both sides wait. Check Query Performance Insight, scale up the tier; right-size from real data.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Cutover weekend', diagram: 'cutover',
      steps: [
        { t: 'Friday: freeze and final sync', nodes: ['oldb', 'sql'], d: '<p>Stop writes on the old app. DMS applies the last transaction log; verify row counts and checksums for key tables. Business owner signs the go/no-go checklist.</p>', warn: 'Rehearse this on a copy first, with a stopwatch.' },
        { t: 'Smoke test the Azure side', nodes: ['azapp', 'sql'], d: '<p>Test with a hosts-file entry or the private URL: sign-in, a read, a write, a report, integrations. Nothing is public yet.</p>' },
        { t: 'Weights: 10% to Azure', links: ['dns>azapp', 'dns>oldapp'], d: '<p>Move a small share. Watch error rate, latency and business KPIs for 30 minutes.</p>' },
        { t: 'Weights: 50%, then 100%', links: ['dns>azapp'], d: '<p>Increase in steps. The TTL of 60 seconds means each change is effective in about a minute. At 100% the old servers receive nothing.</p>' },
        { t: 'Observe 24 hours; rollback point', links: ['oldapp>vpn', 'vpn>sql'], d: '<p>The old app is still reachable and, through the tunnel, uses the same database, so you can flip weights back. After the deadline (for example Monday noon), rollback means a reverse data sync: document who decides.</p>' },
        { t: 'Raise the TTL, freeze the old', nodes: ['oldb'], d: '<p>Set TTL back to 1 hour. Power off the old servers but keep them for 2–4 weeks.</p>' },
        { t: 'Decommission', nodes: ['oldapp', 'oldb'], d: '<p>Final backup, remove DNS, firewall and monitoring entries, release licences, update the CMDB and lessons learned.</p>' },
      ],
    },
    {
      title: 'Where hybrid hurts', diagram: 'hybrid',
      steps: [
        { t: 'User opens a page', links: ['users>web'], d: '<p>The web tier is in Azure and responds fast to the browser.</p>' },
        { t: 'The page needs 40 queries', links: ['web>vpn', 'api>vpn'], d: '<p>Each query is a round trip to the on-prem database through the VPN: 40 × 30 ms = 1.2 s of pure waiting that did not exist when both were on the same LAN.</p>', warn: 'Fix by migrating the app and its database in the same wave, or by batching queries / caching.' },
        { t: 'Database answers', links: ['vpn>db'], d: '<p>The on-prem database is unchanged and healthy.</p>' },
        { t: 'Replication in the background', links: ['db>dms', 'dms>sqlaz'], d: '<p>DMS restores backups and ships log files to the Azure copy. It competes for the same VPN bandwidth: throttle it during business hours.</p>' },
      ],
    },
  ],

  options: {
    intro: 'For each application the question is "how much do I change?". More change costs more now and saves more later.',
    cols: ['', 'Rehost (VM)', 'Replatform (PaaS)', 'Refactor (cloud native)', 'Retire / Repurchase'],
    rows: [
      ['Effort', 'Low', 'Medium', 'High', 'Low–medium'],
      ['Speed', 'Weeks', 'Weeks–months', 'Months', 'Weeks'],
      ['Risk', 'Low', 'Medium (compatibility)', 'High', 'Low (retire) / Medium (data move)'],
      ['Ops burden after', 'Same as on-prem (patch, backup, HA yourself)', 'Much lower', 'Lowest', 'None / vendor'],
      ['Cost vs on-prem', 'About equal to slightly lower', 'Lower', 'Lowest at scale', 'Lowest'],
      ['Needs source code', 'No', 'Usually not', 'Yes', 'No'],
      ['Typical example', 'COTS app on Windows Server', 'SQL Server to Azure SQL MI; IIS to App Service', 'Monolith to containers/Functions', 'Unused report server; in-house HR to SaaS'],
    ],
    best: [
      { name: 'Rehost', when: 'The deadline is fixed, the vendor software cannot be changed, or you want a quick first step and will optimise in Azure.' },
      { name: 'Replatform', when: 'A standard web app or SQL database with no exotic dependencies. Best payback for effort.' },
      { name: 'Refactor', when: 'The app is core, still changing, and needs scale or speed of delivery that the old design blocks.' },
      { name: 'Retire / Repurchase', when: 'Few users or a commodity function. The cheapest migration is the one you do not do.' },
    ],
  },
  decide: {
    title: 'Which strategy for this application?', start: 'q1',
    nodes: {
      q1: { q: 'Has anyone used it in the last 6 months?', a: [['No', 'rRetire'], ['Yes', 'q2']] },
      q2: { q: 'Is it a commodity function a SaaS product already does well (mail, HR, CRM)?', a: [['Yes', 'rBuy'], ['No', 'q3']] },
      q3: { q: 'Must it stay on-prem (hardware, regulation, retiring within a year)?', a: [['Yes', 'rRetain'], ['No', 'q4']] },
      q4: { q: 'Do you have the source code and a team to change it, and a business reason (scale, agility)?', a: [['Yes', 'rRefactor'], ['No', 'q5']] },
      q5: { q: 'Does it use a database or web server that has a managed Azure equivalent (SQL Server, IIS, files)?', a: [['Yes', 'rReplat'], ['No / unsure', 'rRehost']] },
      rRetire: { r: 'Retire', why: 'Back it up, switch it off, do a scream test. Remove it from the migration scope.' },
      rBuy: { r: 'Repurchase (SaaS)', why: 'Migrate data once; stop running servers. Check data residency and integration needs.' },
      rRetain: { r: 'Retain on-prem (for now)', why: 'Connect with VPN/ExpressRoute; revisit at the next planning cycle.' },
      rRefactor: { r: 'Refactor', why: 'Treat as a project: containers or PaaS, messaging, CI/CD. Often best after a first rehost.' },
      rReplat: { r: 'Replatform', why: 'SQL to Azure SQL / Managed Instance, IIS to App Service, files to Azure Files. Migration Assistant tools help.' },
      rRehost: { r: 'Rehost to Azure VMs', why: 'Azure Migrate Server Migration; right-size and apply Hybrid Benefit; optimise later.' },
    },
  },

  cost: {
    intro: 'A rough monthly comparison for an estate of N servers (4 vCPU / 16 GB average, Windows). On-prem includes hardware depreciation, power, space, licences, backup and admin time. All numbers are illustrative; replace them with your own inventory and Azure Migrate assessment.',
    inputs: [
      { id: 'n', label: 'Number of servers', min: 5, max: 400, val: 60, log: true, unit: 'servers' },
      { id: 'db', label: 'of which SQL database servers', min: 0, max: 60, val: 8, unit: 'servers' },
      { id: 'adm', label: 'Admin cost per hour', min: 5, max: 80, val: 15, unit: 'USD' },
    ],
    plans: [
      { name: 'On-premises (5-year view)', note: 'baseline', noBest: true, items: [
        { label: 'Hardware depreciation + support per server', note: 'about', unit: 'server-month', price: 110, qty: v => v.n },
        { label: 'Power, cooling, rack, network share', unit: 'server-month', price: 45, qty: v => v.n },
        { label: 'Windows Server + backup + monitoring licences', unit: 'server-month', price: 70, qty: v => v.n },
        { label: 'SQL Server licences (per DB server)', unit: 'server-month', price: 350, qty: v => v.db },
        { label: 'Admin time (4 hours per server per month)', unit: 'hour', price: 1, qty: v => v.n * 4 * v.adm },
        { label: 'DR site / replication (about 30%)', unit: 'month', price: 1, qty: v => v.n * 70 * 0.3 },
      ] },
      { name: 'Azure IaaS (rehost, right-sized)', note: 'D4s v5-class VMs, 1-year savings plan ~35% off, Hybrid Benefit not counted', items: [
        { label: 'VMs (Windows, D4s v5 ≈ $275 PAYG, about 35% off)', unit: 'VM-month', price: 180, qty: v => v.n * 0.7 },
        { label: 'Managed disks (P10 ×2)', unit: 'VM-month', price: 38, qty: v => v.n },
        { label: 'Azure Backup', unit: 'VM-month', price: 15, qty: v => v.n },
        { label: 'VPN gateway / hub networking and firewall', note: 'about', unit: 'month', price: 600, qty: v => 1 },
        { label: 'Admin time (2.5 hours per VM per month)', unit: 'hour', price: 1, qty: v => v.n * 2.5 * v.adm },
        { label: 'Log Analytics + Defender', unit: 'VM-month', price: 12, qty: v => v.n },
      ] },
      { name: 'Azure PaaS (replatform)', note: 'App Service plans + Azure SQL instead of VMs for most workloads', items: [
        { label: 'App Service P1v3 instances (one hosts about 3 servers\' apps)', unit: 'instance-month', price: 125, qty: v => Math.ceil((v.n - v.db) / 3) },
        { label: 'Azure SQL / Managed Instance for DB servers (about)', unit: 'DB-server-month', price: 450, qty: v => v.db },
        { label: 'Storage, backup, networking share', unit: 'month', price: 400, qty: v => 1 },
        { label: 'Admin time (1 hour per app per month)', unit: 'hour', price: 1, qty: v => (v.n - v.db) * 1 * v.adm },
        { label: 'Log Analytics + Defender', unit: 'month', price: 6, qty: v => v.n },
      ] },
    ],
    tips: [
      'The honest saving comes from three levers: right-size (most servers use under 20% CPU), Azure Hybrid Benefit and reservations/savings plans (30–60%), and removing admin toil via PaaS.',
      'Dev/test: Azure Dev/Test pricing and nightly shutdown often cut non-production cost by more than half.',
      'Do not forget one-off costs: migration labour, parallel running of both sides, ExpressRoute set-up, training, and Extended Security Updates for out-of-support OS.',
      'Run an Azure Migrate business-case report; it uses your real inventory and gives a defensible comparison.',
      'Tag everything with app and owner from day one; without tags nobody can tell which wave is costing what.',
    ],
  },

  build: {
    intro: 'Practical first steps for a pilot wave: connect networks, create the Azure Migrate project, replicate a pilot server, migrate a database online and cut over with DNS. Names are examples.',
    arch: 'On-prem ↔ Site-to-Site VPN ↔ hub VNet; Azure Migrate project with appliance; spoke VNet for the pilot app; Azure SQL target via DMS; DNS record with a low TTL.',
    steps: [
      { t: 'Landing zone basics: hub VNet and VPN gateway', d: 'Choose non-overlapping address space (for example Azure 10.50.0.0/16 while on-prem is 192.168.0.0/16). The gateway takes 30–45 minutes to deploy.',
        cli: 'az group create -n rg-hub-prod -l centralindia\naz network vnet create -g rg-hub-prod -n vnet-hub --address-prefixes 10.50.0.0/16 \\\n  --subnet-name GatewaySubnet --subnet-prefixes 10.50.0.0/27\naz network public-ip create -g rg-hub-prod -n pip-vpngw --sku Standard --allocation-method Static --zone 1 2 3\naz network vnet-gateway create -g rg-hub-prod -n vgw-hub --vnet vnet-hub --public-ip-addresses pip-vpngw \\\n  --gateway-type Vpn --vpn-type RouteBased --sku VpnGw1AZ --no-wait\naz network local-gateway create -g rg-hub-prod -n lgw-onprem --gateway-ip-address <onprem-public-ip> \\\n  --local-address-prefixes 192.168.0.0/16\naz network vpn-connection create -g rg-hub-prod -n cn-onprem --vnet-gateway1 vgw-hub \\\n  --local-gateway2 lgw-onprem --shared-key <generated-secret>' },
      { t: 'Azure Migrate project and appliance', d: 'Create the project, download the appliance, register it with the key and start discovery. Add credentials (read-only) for servers and SQL; enable dependency analysis for the critical servers.',
        portal: '1. Portal → <b>Azure Migrate</b> → <b>Servers, databases and web apps</b> → <b>Create project</b> (geography India).\n2. <b>Discover</b> → choose VMware / Hyper-V / physical → generate the project key.\n3. Deploy the appliance VM on-prem, open the configuration manager, paste the key, add vCenter / host credentials.\n4. Wait 24–48 hours for inventory, 2–4 weeks for performance history.\n5. <b>Assess</b> → Azure VM assessment (as-on-premises vs performance-based) and Azure SQL assessment; export the report.' },
      { t: 'Replicate and test the pilot servers', d: 'Replication is continuous. Test migration creates a copy in an isolated VNet, so you can validate without touching production.',
        portal: '1. Azure Migrate → <b>Migrate</b> → <b>Replicate</b> the pilot servers, target subscription, resource group and spoke VNet.\n2. Pick VM size from the assessment, disk type (Standard SSD unless I/O demands more) and availability option.\n3. Wait for <b>Protected</b> status (initial sync can take hours; limit bandwidth during business hours).\n4. <b>Test migration</b> into an isolated test VNet; log in, run smoke tests; clean up the test.' },
      { t: 'Migrate the database online', d: 'Use the Azure SQL Migration extension in Azure Data Studio (or DMS in the portal). Online mode restores full and log backups continuously; cutover applies the last log.',
        portal: '1. Azure Data Studio → extension <b>Azure SQL Migration</b> → pick source SQL Server, databases and target (Azure SQL Managed Instance / SQL DB / SQL on VM).\n2. Choose <b>Online</b> migration; provide the network share or Azure Blob container with backups; install the self-hosted integration runtime on-prem.\n3. Start migration; monitor until the status is <b>Ready for cutover</b>.\n4. At the window: stop the app, back up the tail log, click <b>Complete cutover</b>, repoint connection strings.',
        cli: '# Azure CLI datamigration extension (preview-style commands may change)\naz extension add -n datamigration\naz datamigration sql-service create -g rg-migrate-prod --sql-migration-service-name dms-northwind -l centralindia' },
      { t: 'DNS: lower TTL, then switch', d: 'Lower the TTL days before the cutover; on the night change the record. Keep the old target ready for rollback.',
        cli: '# a week before\naz network dns record-set a update -g rg-dns -z northwind.example -n portal --set ttl=60\n# at cutover: point to the new frontend\naz network dns record-set a remove-record -g rg-dns -z northwind.example -n portal -a <old-ip>\naz network dns record-set a add-record -g rg-dns -z northwind.example -n portal -a <new-ip>\n# afterwards\naz network dns record-set a update -g rg-dns -z northwind.example -n portal --set ttl=3600',
        bicep: "resource zone 'Microsoft.Network/dnsZones@2018-05-01' existing = {\n  name: 'northwind.example'\n}\n\nresource portal 'Microsoft.Network/dnsZones/A@2018-05-01' = {\n  parent: zone\n  name: 'portal'\n  properties: {\n    TTL: 60\n    ARecords: [ { ipv4Address: '20.1.2.3' } ]\n  }\n}" },
      { t: 'Decommission checklist', d: 'Do it in order and record each step. Nothing is deleted before the scream-test period ends.',
        portal: '1. Power off the old servers; wait 2–4 weeks.\n2. Final full backup to cold storage, keep per retention policy.\n3. Remove DNS records, firewall rules, monitoring, backup and replication jobs for the old servers.\n4. Stop replication in Azure Migrate, delete test resources.\n5. Cancel hardware support, return or recycle hardware, release licences.\n6. Update CMDB, cost reports and the lessons-learned page.' },
    ],
    verify: [
      'The assessment report shows every pilot server as "ready" or "ready with conditions", with a right-sized SKU.',
      'From an Azure VM, <code>Test-NetConnection &lt;onprem-db&gt; -Port 1433</code> succeeds over the VPN; from on-prem you can reach an Azure private IP.',
      'Test migration VM boots and the application passes its smoke tests in an isolated network.',
      'After the DNS change, <code>nslookup portal.northwind.example</code> shows the new address within about a minute.',
      'The rollback procedure has been executed at least once in rehearsal.',
    ],
  },

  pitfalls: [
    { t: 'Overlapping address ranges', symptom: 'VPN is up but traffic to some subnets goes nowhere.', cause: 'Same 10.x or 192.168.x range exists on-prem and in Azure.', fix: 'Plan address space first; if too late, use NAT on the gateway or renumber the Azure side before migrating.' },
    { t: 'Hidden dependency found at cutover', symptom: 'App works but a nightly job or report fails on Monday.', cause: 'A scheduled task or file share on another server was not in the dependency map.', fix: 'Dependency analysis for at least one month-end, interview owners, and test migrations that include scheduled jobs.' },
    { t: 'Chatty app across the WAN', symptom: 'Pages take 5–10 seconds after the web tier moved.', cause: 'Hundreds of small SQL queries each pay 30 ms of VPN latency.', fix: 'Move app and DB together, or cache and batch queries; consider ExpressRoute.' },
    { t: 'Initial replication saturates the link', symptom: 'Users complain the office internet is slow.', cause: 'Replication uses all bandwidth.', fix: 'Throttle by time of day in the Azure Migrate appliance settings; start early; use Data Box for huge volumes.' },
    { t: 'DNS TTL still 24 hours', symptom: 'Half the users hit the old server for a day after cutover.', cause: 'TTL not lowered in advance.', fix: 'Lower TTL a week before; verify with <code>nslookup</code> from different networks.' },
    { t: 'Lift and shift with oversized VMs', symptom: 'Azure bill 40% higher than the business case.', cause: 'VMs sized like the old physical servers.', fix: 'Use performance-based assessment, then right-size again after 30 days of Azure Monitor data; buy reservations only after that.' },
    { t: 'No rollback decision point', symptom: 'Team argues for hours during an incident after cutover.', cause: 'Nobody agreed when rollback stops being possible.', fix: 'Write the go/no-go criteria and rollback deadline in the plan; one named decider.' },
    { t: 'Unsupported OS or software', symptom: 'Replication or boot fails; security audit flags old systems.', cause: 'Windows Server 2008 / old SQL versions.', fix: 'Check readiness in assessment; plan an upgrade, Extended Security Updates, or isolate and retire.' },
  ],

  checklist: [
    'Azure Migrate inventory and performance data cover at least one full business cycle.',
    'Every application has a strategy (retire / retain / rehost / replatform / refactor / repurchase) and an owner.',
    'Landing zone ready: network (non-overlapping ranges), identity, policy, logging, backup, budgets and tags.',
    'Waves defined from dependency analysis; app and its database in the same wave.',
    'Hybrid connectivity redundant (two tunnels or ExpressRoute plus VPN backup) and tested.',
    'Pilot wave completed with a written lessons-learned list.',
    'Cutover plan with go/no-go, DNS TTL lowered, rollback deadline and named decision maker.',
    'Test migration and data validation (row counts, checksums, business checks) done before each cutover.',
    'Old servers kept powered off for a scream-test period, then decommissioned with a documented checklist.',
    'Optimisation after 30–60 days: right-size, reservations/savings plan, Hybrid Benefit, dev/test shutdown.',
  ],
  quiz: [
    { q: 'What is the first thing to do before moving any server?', a: ['Buy ExpressRoute', 'Assess: discovery, dependencies and sizing', 'Delete old backups', 'Resize all VMs to maximum'], c: 1, why: 'Discovery and dependency analysis decide strategy, waves and cost.' },
    { q: 'Which strategy gives the best benefit per effort for a standard SQL Server database?', a: ['Rehost to a VM always', 'Replatform to Azure SQL / Managed Instance', 'Refactor to Cosmos DB', 'Retain forever'], c: 1, why: 'Managed SQL removes patching, backup and HA work with small code change.' },
    { q: 'Why lower the DNS TTL before cutover?', a: ['It speeds up the network', 'So the switch (and a rollback) takes effect in about a minute', 'It saves money', 'Azure requires it'], c: 1, why: 'Clients cache the old address for the TTL; a low TTL shortens that window.' },
    { q: 'A web server moved to Azure, its database stayed on-prem. Pages are now slow. Why?', a: ['Azure is slower', 'Many small queries each pay VPN latency', 'DNS is wrong', 'The VM is too small always'], c: 1, why: 'Chatty database calls multiply WAN round trips.' },
    { q: 'Which is NOT part of a landing zone?', a: ['Network and DNS design', 'Policy and tags', 'Copying application data', 'Identity and RBAC'], c: 2, why: 'A landing zone is the prepared environment; data and servers are migrated into it afterwards.' },
    { q: 'When can you delete the old servers?', a: ['Right after cutover', 'After a scream-test period and a final backup', 'Before the pilot', 'Never'], c: 1, why: 'Keep them off but intact for 2–4 weeks to catch forgotten dependencies.' },
    { q: 'Where do most real savings come from in year one?', a: ['Lift and shift only', 'Retiring unused servers, right-sizing and licence benefits', 'Buying the biggest VM', 'Skipping backups'], c: 1, why: 'Idle and oversized servers plus Hybrid Benefit and reservations drive the savings.' },
  ],
});
