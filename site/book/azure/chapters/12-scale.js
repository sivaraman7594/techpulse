BOOK.add({
  id: 'scaling', part: 12, order: 1, icon: '📈', minutes: 40,
  title: 'Scaling & performance',
  tagline: 'Scale up vs out, autoscale, Little\'s law, finding the real bottleneck, caching, throttling and load tests.',
  summary: 'Scaling is not "add more servers". A system is as fast as its <b>slowest shared part</b>: usually the database, a downstream API, a connection pool or a throttling limit. This chapter gives you the tools to <b>measure first</b> (Little\'s law, load tests), <b>scale the right thing</b> (autoscale, cache, partition, queue) and <b>plan headroom</b> so peaks do not become outages, without paying for idle machines all month.',
  analogy: 'A supermarket on Sunday. Adding <b>more cashiers</b> (scale out) helps only if there are enough <b>doors, trolleys and stock in the back</b>. If the single warehouse door (the database) lets one pallet in per minute, 20 cashiers just stand idle. Smart managers <b>stock the shelves in advance</b> (cache), <b>give customers a number and let them shop</b> (queue), and <b>open extra tills only at peak hours</b> (autoscale).',
  points: [
    '<b>Scale up</b> = bigger machine (simple, has a ceiling, often needs a restart). <b>Scale out</b> = more machines (needs stateless apps; the real way to grow).',
    '<b>Autoscale</b> reacts to a metric (CPU, queue length, requests per instance). Use it with a sensible minimum, a maximum that your database can survive, and cooldowns.',
    '<b>Little\'s law:</b> concurrency = throughput × latency. It tells you how many requests are in flight, how many connections and threads you need, and why slow dependencies are so dangerous.',
    'Find the <b>bottleneck</b> before you scale: database, downstream API, SNAT ports, thread pool or a service limit. Scaling anything else changes nothing.',
    'Services <b>throttle</b> (HTTP 429/503) to protect themselves. Handle it with retry-after, back-off, batching and higher limits or tiers.',
    '<b>Cache</b> what is read often, <b>queue</b> what can wait, <b>partition</b> what no single node can hold, and <b>load-test</b> before the peak with headroom.',
  ],
  read: [
    { h: 'Scale up or scale out?', p: `
      <table><tr><th></th><th>Scale up (vertical)</th><th>Scale out (horizontal)</th></tr>
      <tr><td>What</td><td>Bigger instance: more vCPU, RAM</td><td>More instances behind a load balancer</td></tr>
      <tr><td>Good for</td><td>Databases, legacy apps with in-memory state, quick fix</td><td>Web, APIs, workers, anything stateless</td></tr>
      <tr><td>Limits</td><td>Biggest SKU; price rises faster than power; single point of failure</td><td>Needs stateless design; shared dependencies (DB) become the limit</td></tr>
      <tr><td>Downtime</td><td>Often a restart or brief failover</td><td>None; instances added gradually</td></tr>
      <tr><td>Resilience</td><td>None by itself</td><td>Survives instance and zone loss</td></tr></table>
      <p><b>Stateless is the key:</b> keep session state in Redis or a cookie, uploads in Blob Storage, jobs in a queue, never on local disk or in process memory. Then any instance can serve any request and scale-out works. Databases are different: scale up first (or use Hyperscale / read replicas / serverless), then partition when a single node is not enough.</p>` },
    { h: 'Autoscale across Azure services', p: `
      <table><tr><th>Service</th><th>How it scales</th><th>Good signal</th><th>Notes</th></tr>
      <tr><td><b>App Service</b></td><td>Autoscale rules (metrics or schedule) on the plan; Premium v3 also has "automatic scaling" with pre-warmed instances</td><td>CPU, memory, HTTP queue length, requests</td><td>Up to about 30 instances per plan (more in an ASE). Scale out fast (1 min windows), scale in slowly (10–15 min cooldown)</td></tr>
      <tr><td><b>Functions</b></td><td>The <i>scale controller</i> adds instances per trigger load</td><td>Queue length, event hub partitions, HTTP concurrency</td><td>Consumption about 200 instances (Linux 100), Flex Consumption up to 1,000 with per-function scaling, Premium pre-warmed. Event Hubs: instances &le; partitions</td></tr>
      <tr><td><b>Container Apps / AKS</b></td><td><b>KEDA</b> scalers (HTTP concurrency, Service Bus, Event Hubs, cron, Prometheus) and HPA</td><td>Queue depth, concurrent requests per replica</td><td>Scale to zero is possible on Container Apps; set min replicas &ge; 1 for latency-sensitive APIs</td></tr>
      <tr><td><b>VM Scale Sets</b></td><td>Autoscale on metrics or schedule; flexible orchestration across zones</td><td>CPU, memory (agent), queue, custom</td><td>New VM takes minutes to boot; use images and pre-warm</td></tr>
      <tr><td><b>Azure SQL</b></td><td>Change vCores/DTUs (scale up), serverless auto-scales between min and max vCores and can pause, Hyperscale adds read replicas</td><td>CPU, workers, log IO</td><td>No automatic scale-out of writes</td></tr>
      <tr><td><b>Cosmos DB</b></td><td>Autoscale RU/s (10%–100% of a set maximum) and physical partitions grow with data</td><td>Normalized RU consumption</td><td>Throttles with 429 above the provisioned RU/s</td></tr></table>
      <p><b>Rules of thumb:</b> scale <b>out</b> at 60–70% CPU, scale <b>in</b> below 30–40% (hysteresis, so it does not flap); use a <b>schedule</b> profile for known peaks (month end, 9 a.m.); set a <b>minimum of 2</b> (3 with zones) for availability; set a <b>maximum</b> based on what the database and partners can take and the budget you will accept.</p>` },
    { h: 'Little\'s law: the one formula to remember', p: `
      <p><b>Concurrency = throughput × latency</b> (average number of requests in the system = arrival rate × time each one spends there).</p>
      <p><b>Example 1: sizing.</b> 200 requests per second, each takes 250 ms. Concurrency = 200 × 0.25 = <b>50</b> requests in flight. If one instance handles about 20 concurrent requests comfortably, you need 50 / 20 = 2.5, so 3 instances, plus headroom for a zone failure: 4.</p>
      <p><b>Example 2: connection pool.</b> A database pool of 100 connections, each query 40 ms. Maximum throughput = 100 / 0.04 = <b>2,500 queries per second</b>. If a bad query makes latency 400 ms, the same pool gives only 250 per second: a 10× drop without any traffic change.</p>
      <p><b>Example 3: a slow dependency.</b> Your API gets 100 requests per second and calls a partner that normally takes 100 ms: concurrency = 10. The partner slows to 2 s: concurrency = <b>200</b>. Threads or workers are exhausted, your app looks "down" although it did nothing wrong. This is why <b>timeouts, bulkheads and circuit breakers</b> matter.</p>
      <p><b>Reading it backwards:</b> throughput = concurrency / latency. With 50 slots and 2 s latency you can only do 25 requests per second. To go faster, make the call faster (cache, index, async) or add slots, but only if the next component can take it.</p>` },
    { h: 'Finding the bottleneck', p: `
      <p>Follow one slow request end to end (Application Insights transaction view, <code>operation_Id</code>) and ask "where does the time go, and what is saturated?"</p>
      <table><tr><th>Symptom</th><th>Likely bottleneck</th><th>Check</th></tr>
      <tr><td>App CPU low but requests slow, dependency time high</td><td><b>Database or downstream API</b></td><td>Dependency duration, SQL Query Performance Insight, DTU/CPU/worker %, wait stats</td></tr>
      <tr><td>CPU high on all instances</td><td>App is compute bound: scale out or optimise code</td><td>CPU, profiler, GC time</td></tr>
      <tr><td>Intermittent connection timeouts to the same external host</td><td><b>SNAT port exhaustion</b> (outbound ports per instance are limited, 128 pre-allocated on App Service)</td><td>App Service "SNAT port exhaustion" detector, many <code>TIME_WAIT</code>, reuse HTTP clients, use Private Endpoint / NAT Gateway</td></tr>
      <tr><td>Requests wait but CPU is low, thread count high</td><td><b>Thread pool starvation</b> (blocking calls like <code>.Result</code>, sync I/O in async code)</td><td>Thread pool queue length, use async all the way</td></tr>
      <tr><td>429 / 503 from Azure services</td><td><b>Throttling</b>: RU/s, Service Bus, Storage, Key Vault, OpenAI tokens per minute</td><td>Service metrics for throttled requests</td></tr>
      <tr><td>Fast alone, slow under load; queue lengths grow</td><td>Not enough consumers or a slow downstream</td><td>Queue depth over time, consumer count</td></tr></table>
      <p class="note">The first fix is almost never "scale the web tier". Typical order of wins: <b>fix a slow query or missing index</b> → <b>cache</b> → <b>reduce chatty calls</b> → <b>async/queue</b> → <b>scale out</b> → <b>scale up the database</b> → <b>partition</b>.</p>` },
    { h: 'Throttling and limits (429 is normal)', p: `
      <p>Every service protects itself. When you exceed a limit you get <code>429 Too Many Requests</code> (or <code>503 ServerBusy</code>) often with a <code>Retry-After</code> header. Examples: Cosmos DB RU/s per container, Service Bus per-namespace operations, Storage account about 20,000 requests per second, Key Vault requests per 10 seconds, Azure OpenAI tokens per minute, Azure Resource Manager calls per hour, APIM rate-limit policies you set yourself.</p>
      <ul>
        <li><b>Handle it:</b> respect <code>Retry-After</code>, exponential back-off with jitter (see Resilience patterns), cap concurrency (a semaphore) so you do not exceed the limit yourself.</li>
        <li><b>Reduce it:</b> batch operations (bulk inserts, batched sends), cache reads (secrets in memory for minutes instead of calling Key Vault per request), spread load over partitions.</li>
        <li><b>Raise it:</b> a higher tier or more units (RU/s, messaging units, throughput units), or a quota increase request. Check the limit page before designing for a number.</li>
        <li><b>Protect yourself:</b> rate-limit your own API in APIM or Front Door so one client cannot exhaust the shared database.</li>
      </ul>` },
    { h: 'Cache, partition, offload', p: `
      <p><b>Cache layers</b> (closer to the user is cheaper):</p>
      <ol>
        <li><b>Browser and CDN / Front Door caching</b> for static files and cacheable API responses (<code>Cache-Control</code> headers). The Azure CDN classic tiers are being retired; Front Door has caching built in.</li>
        <li><b>Output / response caching</b> in the app for rendered pages.</li>
        <li><b>Distributed cache</b> (Azure Cache for Redis, and the newer Azure Managed Redis) with the <b>cache-aside</b> pattern: read cache, on a miss read the database and store with a <b>TTL</b>; add random jitter to TTLs so keys do not expire together (cache stampede). Invalidate or version keys on write.</li>
        <li><b>In-process cache</b> for tiny, hot, rarely changing data (configuration, lookups).</li>
      </ol>
      <p><b>Partitioning (sharding):</b> split data by a key (customer, region, date) so no single node holds or serves everything. Cosmos DB and Event Hubs do it for you with a <b>partition key</b>: choose a key with high cardinality and even traffic; a hot key (one big customer) limits throughput to one partition. For SQL, consider table partitioning, elastic pools or one database per tenant.</p>
      <p><b>Async offload:</b> if the user does not need the result now (send email, create PDF, sync to ERP), return <code>202 Accepted</code> and put the job on a queue. Workers autoscale on queue length. This also cuts peak database load because the queue levels the work.</p>
      <p><b>Other cheap wins:</b> compress responses, HTTP/2, keep-alive and reuse of HTTP and DB clients, paging and projection (do not return 50 columns), connection pooling, read replicas for reports, deployment in the same region as the data, and pre-warm.</p>` },
    { h: 'Load testing and capacity planning', p: `
      <p><b>Azure Load Testing</b> is a managed service that runs <b>Apache JMeter</b> (or Locust) scripts from many cloud engines, or a quick URL test with no script. It shows response times, errors and server-side metrics (App Service CPU, SQL DTU) in one view, supports failure criteria (for example "p95 &gt; 800 ms" fails the run) and plugs into CI/CD so every release is tested. Pricing is per virtual-user-hour (about $0.15, check the calculator), so a 30-minute test with 500 users costs little.</p>
      <p><b>Capacity planning in seven steps:</b></p>
      <ol>
        <li><b>Define the target:</b> peak requests per second (from logs, plus business growth), p95 latency, allowed error rate.</li>
        <li><b>Measure one instance:</b> load test with a realistic mix; find the throughput at which p95 is still OK (say 40 req/s per instance at 65% CPU).</li>
        <li><b>Compute instances:</b> peak / per-instance throughput. Example: 300 / 40 = 7.5, so 8.</li>
        <li><b>Add headroom:</b> 30% for growth and noise, plus one zone's worth (with 3 zones, losing one means the other two carry 100%, so provision 150% of the need, or about 12 instances here, at peak).</li>
        <li><b>Check every dependency:</b> database CPU and connections, RU/s, partner quotas, SNAT ports, queue consumers. The weakest one sets the ceiling.</li>
        <li><b>Configure autoscale</b> between a minimum (steady load, zone-redundant) and a maximum (what the database can survive); add schedule profiles for known peaks.</li>
        <li><b>Re-test regularly:</b> after major releases and before known peaks (festival sale, month end, financial year end). Review the cost report monthly.</li>
      </ol>` },
  ],
  terms: [
    ['Scale up / down', 'Changing the size of one instance (vertical scaling).'],
    ['Scale out / in', 'Adding or removing instances (horizontal scaling).'],
    ['Autoscale', 'Rules or controllers that add and remove instances automatically based on metrics or schedules.'],
    ['Little\'s law', 'Average number of requests in the system = arrival rate × average time in the system (concurrency = throughput × latency).'],
    ['Throughput', 'Work completed per unit of time, such as requests per second.'],
    ['Latency / p95', 'Time for one request. p95 is the value below which 95% of requests fall.'],
    ['Bottleneck', 'The most limited component; it sets the maximum throughput of the whole chain.'],
    ['Throttling (429)', 'A service rejecting requests above a limit to protect itself, often with a Retry-After header.'],
    ['SNAT port exhaustion', 'Running out of outbound source ports on an instance, causing connection timeouts to external hosts.'],
    ['Thread pool starvation', 'All worker threads are blocked, so new requests queue even though CPU is low.'],
    ['Cache-aside', 'Pattern: check cache, on miss read the source and store the result with a TTL.'],
    ['TTL', 'Time to live: how long a cache entry stays valid.'],
    ['Partition key', 'The field used to distribute data and load across partitions or shards.'],
    ['KEDA', 'Kubernetes Event-driven Autoscaling; used by Container Apps and AKS to scale on queues, events and other triggers.'],
    ['Headroom', 'Spare capacity kept above the expected peak to absorb growth, noise and failures.'],
  ],
  links: [
    ['Autoscale overview', 'https://learn.microsoft.com/azure/azure-monitor/autoscale/autoscale-overview'],
    ['Azure Functions scale and hosting', 'https://learn.microsoft.com/azure/azure-functions/functions-scale'],
    ['Scaling in Azure Container Apps', 'https://learn.microsoft.com/azure/container-apps/scale-app'],
    ['Azure Load Testing', 'https://learn.microsoft.com/azure/load-testing/overview-what-is-azure-load-testing'],
    ['Caching guidance', 'https://learn.microsoft.com/azure/architecture/best-practices/caching'],
    ['Performance efficiency pillar', 'https://learn.microsoft.com/azure/well-architected/performance-efficiency/'],
    ['Troubleshoot SNAT port exhaustion', 'https://learn.microsoft.com/azure/app-service/troubleshoot-intermittent-outbound-connection-errors'],
  ],

  arch: [
    {
      id: 'scale', title: 'Web tier, cache and database', vb: [360, 330],
      desc: 'Users call an app tier that scales out. Most reads (about 90%) are answered by Redis; only misses reach the database, which cannot scale out writes. Try a spike, a slow database, a lost cache and an autoscaled tier and see where the system gives way.',
      normal: 'Normal day: the app copes, most requests are answered by the cache, the database is lightly loaded.',
      zones: [{ label: 'Azure region', x: 8, y: 74, w: 344, h: 246, tone: 'net' }],
      nodes: [
        { id: 'users', label: 'Users', sub: 'web + mobile', icon: '👥', x: 180, y: 36, kind: 'source', rate: 2,
          info: { what: 'Customers sending requests. Real traffic has peaks (sales, month end).' } },
        { id: 'app', label: 'App tier', sub: 'autoscale 2–8', icon: '🌐', x: 180, y: 130, conc: 12, cap: 5, maxWait: 6,
          info: { what: 'Stateless web/API instances behind a load balancer. Each instance handles a limited number of concurrent requests.', how: ['Autoscale: out above 65% CPU, in below 30%', 'Minimum 2 (zones), maximum chosen from DB capacity'], cost: 'Premium v3 P1v3 about $100 per instance per month.', breaks: ['Max instances too low or autoscale too slow: 503 during the spike', 'Max too high: you overload the database instead'], see: 'app-service' } },
        { id: 'cache', label: 'Redis cache', sub: 'cache-aside', icon: '⚡', x: 95, y: 245, kind: 'proc', conc: 40, cap: 80,
          info: { what: 'In-memory cache. A hit costs well under a millisecond; a miss falls through to the database.', how: ['TTL 5 min with jitter', 'Keys by entity and version'], cost: 'Standard C1 about $100 per month (varies by tier and region).', breaks: ['Cache down: every request hits the database (stampede)', 'All keys expire together'] } },
        { id: 'db', label: 'SQL database', sub: 'one writer', icon: '🗄️', x: 265, y: 245, kind: 'store', conc: 3, cap: 1.6, maxWait: 4,
          info: { what: 'The system of record. Reads can be offloaded to replicas, but there is one writer.', how: ['Pool of connections', 'Slow queries multiply the effect of load (Little\'s law)'], cost: 'General Purpose 4 vCores about $0.5–0.7 per hour (about $400–500 per month).', breaks: ['Missing index: latency up, throughput down', 'Pool exhausted: callers wait'], see: 'sql' } },
      ],
      links: [
        { from: 'users', to: 'app', label: 'HTTPS' },
        { from: 'app', to: 'cache', label: '90% hit', w: 9, sync: true },
        { from: 'app', to: 'db', label: '10% miss', w: 1, sync: true },
        { from: 'app', to: 'db', fail: true, label: 'cache down', bend: -35 },
      ],
      scenarios: [
        { id: 'spike', label: 'Spike, no autoscale', load: 4, desc: '<b>Traffic ×4 and the app tier stays at its fixed size.</b> Demand (8/s) is above capacity (5/s), the app rejects the excess (red ✕, HTTP 503) while the database is still fine. This is the case autoscale solves.' },
        { id: 'scaled', label: 'Spike, autoscaled', load: 4, slow: { app: 3 }, desc: '<b>Same ×4 spike, but the tier scaled out to about 3× capacity.</b> Far fewer requests are rejected. The cache protects the database, but check that it still copes: the next bottleneck is always waiting behind the first.' },
        { id: 'dbslow', label: 'DB slow (bad query)', slow: { db: 0.03 }, desc: '<b>A query regression makes the database ~30× slower.</b> Misses pile up because each call holds an app slot (synchronous call), so the tier fills up, even cache hits suffer and fewer requests complete. Scaling the app would not help; fixing the query would (Little\'s law).' },
        { id: 'cachedown', label: 'Cache down', down: ['cache'], desc: '<b>Redis is unavailable.</b> Requests fall back to the database (the dashed fallback link), which now takes 100% of the load instead of 10% and saturates: work piles up in front of it and fewer requests complete in the same time (compare the done count with a normal day). A cache must be treated as part of capacity, not an optional extra: size the DB for a cold cache or add a circuit breaker.' },
      ],
    },
    {
      id: 'offload', title: 'Queue offload and worker autoscale', vb: [360, 440],
      desc: 'The API accepts work instantly and puts it on a queue. Workers read the queue and write to a database with limited throughput. See how a queue absorbs a spike, and how more workers only move the bottleneck to the database.',
      normal: 'Normal day: the queue stays near empty; workers keep up.',
      zones: [{ label: 'Azure region', x: 8, y: 74, w: 344, h: 356, tone: 'net' }],
      nodes: [
        { id: 'client', label: 'Clients', sub: 'submit jobs', icon: '👥', x: 180, y: 36, kind: 'source', rate: 2,
          info: { what: 'Producers of work: uploads, orders, report requests.' } },
        { id: 'api', label: 'API', sub: 'returns 202', icon: '🌐', x: 180, y: 120, conc: 10, cap: 20,
          info: { what: 'Validates and enqueues, then answers right away. It does almost no work, so it stays fast at any load.', see: 'messaging' } },
        { id: 'q', label: 'Queue', sub: 'Service Bus', icon: '📬', x: 180, y: 205, kind: 'queue', queue: true, cap: 20, qmax: 40,
          info: { what: 'Holds the work. Queue length is the best autoscale signal for workers.', how: ['KEDA / Functions scale controller add workers when messages per worker exceed a target'], see: 'messaging' } },
        { id: 'wk', label: 'Workers', sub: 'autoscale on queue', icon: '⚙️', x: 180, y: 290, conc: 6, cap: 5,
          info: { what: 'Process messages. Each instance has limited concurrency; more instances add parallelism.', how: ['Container Apps scale rule: 1 replica per 50 messages', 'Max replicas limited by DB capacity'], see: 'containers' } },
        { id: 'db', label: 'Database', sub: 'limited writes', icon: '🗄️', x: 180, y: 380, kind: 'store', conc: 4, cap: 5,
          info: { what: 'The shared resource. It throttles (429 or timeouts) when the workers write faster than it can take. Here it finishes about 5 writes per second.', breaks: ['Unlimited worker scale: the DB is overloaded and everything slows'] } },
      ],
      links: [
        { from: 'client', to: 'api', label: 'POST' },
        { from: 'api', to: 'q', label: 'enqueue' },
        { from: 'q', to: 'wk', label: 'peek-lock' },
        { from: 'wk', to: 'db', sync: true, label: 'write' },
      ],
      scenarios: [
        { id: 'spike', label: 'Spike ×4', load: 4, desc: '<b>Four times the jobs.</b> The API stays fast and the <b>queue fills</b>: the spike becomes a delay, not an outage. Workers drain it at their own pace. Autoscale on queue length shortens the delay.' },
        { id: 'more', label: 'Workers ×3 (scaled)', load: 4, slow: { wk: 3 }, desc: '<b>Workers scaled out to 3× while traffic is ×4.</b> More work gets done than in the plain spike, but throughput is now capped by the database (about 5 writes/s), so a backlog still builds. More workers only moved the bottleneck; set the maximum replica count from DB capacity.' },
        { id: 'dbslow', label: 'DB throttling', slow: { db: 0.2 }, desc: '<b>The database slows down (or throttles).</b> Workers wait on each call, the queue grows even at normal traffic. Lower concurrency, batch writes, scale the database, or accept a longer backlog.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens in a traffic spike', diagram: 'scale',
      steps: [
        { t: 'Traffic rises', links: ['users>app'], d: '<p>A sale starts. Requests per second go from 80 to 300 in a few minutes.</p>' },
        { t: 'Instances fill up', nodes: ['app'], d: '<p>Each instance has a concurrency limit (threads / workers). By Little\'s law: 300 req/s × 0.25 s = 75 in flight; at 20 per instance you need 4 instances at 100% load, so 6 for comfort.</p>' },
        { t: 'Autoscale reacts', nodes: ['app'], d: '<p>CPU above 65% for 5–10 minutes triggers scale-out by 1–2 instances. New instances take 1–3 minutes to warm up. That delay is why you also keep headroom and schedule known peaks.</p>', warn: 'Reactive autoscale is slower than a sharp spike. Use a schedule profile or higher minimum before a campaign.' },
        { t: 'Reads hit the cache first', links: ['app>cache'], d: '<p>Cache-aside: product pages are read from Redis (about 90% hits), so the database is protected.</p>' },
        { t: 'Misses go to the database', links: ['app>db'], d: '<p>Only misses and writes reach SQL. Each takes a pooled connection. If queries get slower, the pool becomes the limit.</p>' },
        { t: 'Cache failure or slow DB shows the next limit', links: ['app>db'], d: '<p>Whichever component saturates first sets the ceiling. You read it from metrics: CPU, dependency duration, queue length, 429 counts.</p>', tip: 'Alert on saturation (queue length, pool use, throttled requests), not only on errors.' },
        { t: 'Scale in slowly', nodes: ['app'], d: '<p>After load falls, autoscale removes instances with a longer cooldown so it does not flap.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Pick the cheapest lever that removes the bottleneck. Several levers are usually combined.',
    cols: ['', 'Scale up', 'Scale out + autoscale', 'Cache (Redis / CDN)', 'Queue offload', 'Partition / shard'],
    rows: [
      ['Fixes', 'Single-node limits (CPU, RAM)', 'Compute-bound web/API tier', 'Read-heavy load, repeated queries', 'Spikes and slow downstream', 'Data or throughput beyond one node'],
      ['Effort', 'Very low', 'Low (stateless needed)', 'Medium (invalidation)', 'Medium (async UX, idempotency)', 'High (design, rebalancing)'],
      ['Cost shape', 'Step-wise, grows fast', 'Pay for what you use', 'Fixed cache + savings on DB', 'Small queue + worker cost', 'More nodes, more complexity'],
      ['Risk', 'Ceiling, restart', 'Overloads the database', 'Stale data, stampede', 'Delay, duplicates', 'Hot keys, cross-partition queries'],
      ['Speed to effect', 'Minutes', '1–5 minutes', 'Immediate after warm-up', 'Immediate', 'Weeks'],
    ],
    best: [
      { name: 'Scale out + autoscale', when: 'Stateless web and API tiers with a variable load.' },
      { name: 'Cache', when: 'Reads dominate and data tolerates being a few minutes old. Often the biggest saving.' },
      { name: 'Queue offload', when: 'Work can finish later, or the downstream is slower or less elastic than the front end.' },
      { name: 'Scale up', when: 'Databases or legacy apps that cannot scale out, or a quick fix while you design the real one.' },
      { name: 'Partition', when: 'Data volume or write throughput outgrows the largest single node.' },
    ],
  },
  decide: {
    title: 'What should I do about slowness or load?', start: 'q1',
    nodes: {
      q1: { q: 'Have you found the bottleneck with metrics or a trace (not a guess)?', a: [['Yes', 'q2'], ['No', 'rMeasure']] },
      q2: { q: 'Where is the time spent?', a: [['App CPU / threads', 'q3'], ['Database or downstream call', 'q4'], ['Throttled (429) by an Azure service', 'rThrottle']] },
      q3: { q: 'Is the app stateless?', a: [['Yes', 'rOut'], ['No, in-memory state or local files', 'rState']] },
      q4: { q: 'Is it mostly the same data read again and again?', a: [['Yes', 'rCache'], ['No, writes or unique queries', 'q5']] },
      q5: { q: 'Does the user need the result immediately?', a: [['No', 'rQueue'], ['Yes', 'rDb']] },
      rMeasure: { r: 'Measure first: Application Insights transaction trace + a load test', why: 'Scaling the wrong tier costs money and changes nothing.' },
      rOut: { r: 'Scale out with autoscale', why: 'Add instances on CPU or concurrency, set min 2–3 for zones and a max the database can survive.' },
      rState: { r: 'Make it stateless first', why: 'Move sessions to Redis, files to Blob, jobs to a queue; then scale out.' },
      rCache: { r: 'Add a cache (Redis, plus CDN for static content)', why: 'Cache-aside with TTL and jitter. Biggest win for read-heavy workloads.' },
      rQueue: { r: 'Queue the work and autoscale workers on queue length', why: 'Flattens the peak and protects the database.' },
      rDb: { r: 'Tune the query, add indexes, then scale up or add read replicas', why: 'Use Query Performance Insight; consider Hyperscale or serverless.' },
      rThrottle: { r: 'Back-off + batching + higher tier/quota', why: 'Respect Retry-After, reduce calls, and raise the limit if the business case is real.' },
    },
  },

  cost: {
    intro: 'Same web app and database, four ways to handle the peak. Enter your traffic; the calculator sizes instances using the capacity per instance you measured in a load test (headroom 30%). App Service P1v3 is about $100 per instance per month; edit prices freely.',
    inputs: [
      { id: 'peak', label: 'Peak requests per second', min: 10, max: 5000, val: 300, log: true, unit: 'req/s' },
      { id: 'avg', label: 'Average requests per second', min: 5, max: 2000, val: 80, log: true, unit: 'req/s' },
      { id: 'per', label: 'Capacity of one instance (from load test)', min: 5, max: 200, val: 40, unit: 'req/s' },
      { id: 'db', label: 'Database cost at full size', min: 50, max: 20000, val: 600, log: true, unit: 'USD/month' },
    ],
    plans: [
      { name: 'Fixed size for the peak', note: 'always on, simplest', items: [
        { label: 'App instances (peak + 30% headroom)', note: 'about $100 each', unit: 'instance', price: 100, qty: v => Math.ceil(v.peak * 1.3 / v.per) },
        { label: 'Database', unit: 'USD', price: 1, qty: v => v.db },
      ] },
      { name: 'Autoscale (2 to peak)', note: 'pays for average load plus a buffer', items: [
        { label: 'Average instances (avg load + 30% headroom, +20% for scale lag)', unit: 'instance', price: 100, qty: v => Math.max(2, Math.ceil(v.avg * 1.3 * 1.2 / v.per)) },
        { label: 'Database', unit: 'USD', price: 1, qty: v => v.db },
      ] },
      { name: 'Autoscale + Redis cache', note: 'cache absorbs most reads', items: [
        { label: 'Average instances (15% fewer)', unit: 'instance', price: 100, qty: v => Math.max(2, Math.ceil(v.avg * 1.3 * 1.2 * 0.85 / v.per)) },
        { label: 'Redis Standard C1', note: 'about $100', unit: 'month', price: 100, qty: v => 1 },
        { label: 'Database (about 50% smaller thanks to the cache)', unit: 'USD', price: 1, qty: v => v.db * 0.5 },
      ] },
      { name: 'Scale up only (2 × P3v3)', noBest: true, note: 'big fixed machines, limited ceiling', items: [
        { label: 'P3v3 instances, about $400 each', unit: 'instance', price: 400, qty: v => Math.max(2, Math.ceil(v.peak * 1.3 / (v.per * 4))) },
        { label: 'Database', unit: 'USD', price: 1, qty: v => v.db },
      ] },
    ],
    tips: [
      'A cache often pays for itself by letting the database be a size smaller; the DB is usually the most expensive component to scale.',
      'Autoscale saves most when the peak lasts only a few hours a day. Constant load gains little; use reservations or savings plans for the always-on base.',
      'Do not set the autoscale maximum higher than the database can serve. Cap it with a number from a load test.',
      'Serverless options (Functions, Container Apps scale-to-zero, SQL serverless) shine for spiky or idle workloads and cost more than fixed capacity for steady 24x7 load.',
      'Load tests are cheap compared with an outage: a 30-minute run costs a few dollars.',
    ],
  },

  build: {
    intro: 'Add autoscale to an App Service plan, a queue-driven worker, a cache-aside layer and a load test with failure criteria. Then watch the metrics that matter.',
    arch: 'App Service plan <code>plan-shop-prod</code> (autoscale 2 to 8 on CPU) · Redis cache <code>redis-shop-prod</code> with cache-aside · worker app scaled on queue length · Azure Load Testing resource with a pass/fail test.',
    steps: [
      { t: 'Autoscale an App Service plan', d: 'Scale out fast at 65% CPU (10-minute average), scale in slowly below 30%. Minimum 2, maximum 8.',
        cli: 'PLAN_ID=$(az appservice plan show -g rg-shop-prod -n plan-shop-prod --query id -o tsv)\naz monitor autoscale create -g rg-shop-prod -n as-shop --resource $PLAN_ID \\\n  --resource-type Microsoft.Web/serverfarms --min-count 2 --max-count 8 --count 2\naz monitor autoscale rule create -g rg-shop-prod --autoscale-name as-shop \\\n  --condition "CpuPercentage > 65 avg 10m" --scale out 1 --cooldown 5\naz monitor autoscale rule create -g rg-shop-prod --autoscale-name as-shop \\\n  --condition "CpuPercentage < 30 avg 15m" --scale in 1 --cooldown 10',
        bicep: "resource autoscale 'Microsoft.Insights/autoscalesettings@2022-10-01' = {\n  name: 'as-shop'\n  location: resourceGroup().location\n  properties: {\n    enabled: true\n    targetResourceUri: plan.id\n    profiles: [ {\n      name: 'default'\n      capacity: { minimum: '2', maximum: '8', default: '2' }\n      rules: [\n        { metricTrigger: { metricName: 'CpuPercentage', metricResourceUri: plan.id, timeGrain: 'PT1M', statistic: 'Average', timeWindow: 'PT10M', timeAggregation: 'Average', operator: 'GreaterThan', threshold: 65 }\n          scaleAction: { direction: 'Increase', type: 'ChangeCount', value: '1', cooldown: 'PT5M' } }\n        { metricTrigger: { metricName: 'CpuPercentage', metricResourceUri: plan.id, timeGrain: 'PT1M', statistic: 'Average', timeWindow: 'PT15M', timeAggregation: 'Average', operator: 'LessThan', threshold: 30 }\n          scaleAction: { direction: 'Decrease', type: 'ChangeCount', value: '1', cooldown: 'PT10M' } }\n      ]\n    } ]\n  }\n}",
        portal: '1. Open the App Service plan → <b>Scale out (App Service plan)</b>.\n2. Choose <b>Custom autoscale</b>, minimum 2, maximum 8.\n3. Add rule: CPU Percentage &gt; 65 (10 min average) → increase count by 1, cool down 5 min.\n4. Add rule: CPU &lt; 30 (15 min) → decrease by 1, cool down 10 min. Save.' },
      { t: 'Scale a worker on queue length (Container Apps)', d: 'One replica per 50 messages, between 1 and 10 replicas. Cap the maximum by what the database can take.',
        bicep: "resource worker 'Microsoft.App/containerApps@2024-03-01' = {\n  name: 'ca-worker'\n  location: resourceGroup().location\n  properties: {\n    managedEnvironmentId: env.id\n    template: {\n      containers: [ { name: 'worker', image: 'contoso.azurecr.io/worker:1.0', resources: { cpu: json('0.5'), memory: '1Gi' } } ]\n      scale: {\n        minReplicas: 1\n        maxReplicas: 10\n        rules: [ {\n          name: 'queue-length'\n          custom: {\n            type: 'azure-servicebus'\n            metadata: { queueName: 'orders', messageCount: '50' }\n            identity: 'system'\n          }\n        } ]\n      }\n    }\n  }\n}",
        cli: '# HTTP-based alternative for an API: one replica per 50 concurrent requests\naz containerapp update -g rg-shop-prod -n ca-api --min-replicas 2 --max-replicas 10 \\\n  --scale-rule-name http --scale-rule-type http --scale-rule-http-concurrency 50' },
      { t: 'Create a Redis cache and use cache-aside', d: 'TLS only, with TTL and jitter so keys do not expire together. Treat a cache failure as a miss.',
        cli: 'az redis create -g rg-shop-prod -n redis-shop-prod -l centralindia \\\n  --sku Standard --vm-size c1 --minimum-tls-version 1.2',
        code: "# pip install redis\nimport json, random, redis\n\nr = redis.Redis(host='redis-shop-prod.redis.cache.windows.net', port=6380, ssl=True,\n                password=ACCESS_KEY, socket_timeout=0.2)   # fail fast: a slow cache is worse than none\n\ndef get_product(pid, db):\n    key = f'product:v1:{pid}'\n    try:\n        hit = r.get(key)\n        if hit: return json.loads(hit)\n    except redis.RedisError:\n        pass                                  # cache down -> go to the database\n    row = db.query_one('SELECT * FROM Product WHERE Id = ?', pid)\n    try:\n        r.setex(key, 300 + random.randint(0, 60), json.dumps(row))   # TTL 5-6 min with jitter\n    except redis.RedisError:\n        pass\n    return row" },
      { t: 'Create a load test with failure criteria', d: 'JMeter script plus a YAML that fails the run when p95 is slow or errors appear. Works from CI/CD too.',
        cli: 'az extension add -n load --only-show-errors\naz load create -g rg-shop-prod -n lt-shop -l centralindia\naz load test create --load-test-resource lt-shop -g rg-shop-prod --test-id shop-peak \\\n  --display-name "Peak 300 rps" --test-plan shop.jmx --engine-instances 2\naz load test-run create --load-test-resource lt-shop -g rg-shop-prod --test-id shop-peak \\\n  --test-run-id run-001 --display-name "baseline"',
        code: "# config.yaml (used by the Azure Load Testing GitHub Action / Azure DevOps task)\nversion: v0.1\ntestId: shop-peak\ndisplayName: Peak 300 rps\ntestPlan: shop.jmx\ndescription: Ramp to peak, hold 10 minutes\nengineInstances: 2\nfailureCriteria:\n  - avg(response_time_ms) > 500\n  - percentage(error) > 1\n  - GetCustomerDetails: p95(response_time_ms) > 800" },
      { t: 'Do the Little\'s law arithmetic in your runbook', d: 'A tiny helper keeps capacity decisions honest and repeatable.',
        code: "import math\n\ndef sizing(peak_rps, latency_s, per_instance_conc, zones=3, headroom=0.3):\n    concurrency = peak_rps * latency_s                     # Little's law\n    base = math.ceil(concurrency * (1 + headroom) / per_instance_conc)\n    survive_zone_loss = math.ceil(base * zones / (zones - 1)) # N+1 across zones\n    return concurrency, base, survive_zone_loss\n\nprint(sizing(300, 0.25, 20))   # -> (75.0, 5, 8): 75 in flight, 5 instances, 8 to survive a zone loss" },
      { t: 'Watch throttling and saturation', d: 'Alert on the things that run out first, not only on errors.',
        code: "// requests rejected by throttling (429/503) per 5 minutes\nAppRequests\n| where TimeGenerated > ago(6h) and ResultCode in ('429', '503')\n| summarize Throttled = sum(ItemCount) by bin(TimeGenerated, 5m) | render timechart\n\n// slowest dependencies: is it the database or a partner?\nAppDependencies\n| where TimeGenerated > ago(1h)\n| summarize p95 = percentile(DurationMs, 95), Calls = sum(ItemCount) by Type, Target\n| top 10 by p95 desc" },
    ],
    verify: [
      'Run the load test: instance count rises during the ramp (App Service plan → Metrics → Instance count) and falls again 15–30 minutes later.',
      'During the test, database CPU/DTU stays below ~70% and no throttled requests appear.',
      'Stop Redis on purpose in a test environment: requests still succeed (slower) and the database survives.',
      'The test fails (as intended) when you tighten the failure criteria below your real p95.',
    ],
  },

  pitfalls: [
    { t: 'Scaling the wrong tier', symptom: 'You doubled the web instances and latency did not change.', cause: 'The database or a downstream API is the bottleneck.', fix: 'Look at dependency duration and saturation metrics first; fix queries, cache or partition.' },
    { t: 'Autoscale too slow for spikes', symptom: '503s for the first 5–10 minutes of a campaign.', cause: 'Reactive rules wait for averaged metrics and new instances need warm-up.', fix: 'Scheduled profiles before known peaks, higher minimum, faster scale-out rule (shorter window), pre-warmed instances.' },
    { t: 'Autoscale flapping', symptom: 'Instance count goes up and down every few minutes.', cause: 'Scale-in threshold too close to scale-out, short cooldown.', fix: 'Gap between thresholds (65 / 30), cooldowns 5 and 10+ minutes, scale in by one.' },
    { t: 'Unlimited scale-out overloads the database', symptom: 'More instances, more errors; DB CPU 100%, connection timeouts.', cause: 'Every instance opens its own pool; max instances × pool size exceeds DB limits.', fix: 'Cap max instances, size pools (max pool = DB limit ÷ instances), use read replicas and queues.' },
    { t: 'SNAT port exhaustion', symptom: 'Random timeouts calling an external API or a database over the internet, worse under load.', cause: 'New outbound connection per request; limited ports per instance.', fix: 'Reuse HttpClient/connections, keep-alive, Private Endpoints or service endpoints, a NAT Gateway.' },
    { t: 'Thread pool starvation', symptom: 'Latency climbs while CPU stays low.', cause: 'Blocking calls inside async code, or a slow dependency holding threads.', fix: 'Async end to end, timeouts, bulkheads, circuit breakers.' },
    { t: 'Cache stampede', symptom: 'Every few minutes the database spikes.', cause: 'Many keys with the same TTL expire together, or the cache restarted empty.', fix: 'TTL with jitter, request coalescing / locking on rebuild, cache warm-up, DB sized for a cold cache.' },
    { t: 'Hot partition', symptom: 'Cosmos DB 429 although total RU/s usage is low.', cause: 'One partition key value takes most traffic.', fix: 'Better key (add a suffix or composite key), spread writes, check partition metrics.' },
    { t: 'Load testing production by accident (or never)', symptom: 'First real test happens during the sale.', cause: 'No performance testing in the pipeline, test data not realistic.', fix: 'Azure Load Testing in CI against a production-like environment with realistic data and think time.' },
  ],

  checklist: [
    'Per-instance capacity measured with a load test, not guessed.',
    'Peak, p95 latency and error targets written down.',
    'App tier is stateless; autoscale has min (2–3 for zones), max (from DB capacity) and cooldowns.',
    'Schedule profiles for known peaks (campaigns, month end).',
    'Headroom of 30% plus one zone of spare capacity at peak.',
    'Every dependency limit checked: DB connections, RU/s, SNAT ports, partner quotas, service throttles.',
    'Cache-aside with TTL jitter; the system survives a cold or failed cache.',
    'Slow work goes through a queue; workers scale on queue length with a safe maximum.',
    'Alerts on saturation and throttling (429s), not only on errors.',
    'Load test in the release pipeline with pass/fail criteria.',
  ],
  quiz: [
    { q: 'You get 120 requests per second and each takes 0.5 s. How many requests are in flight on average?', a: ['12', '60', '120', '240'], c: 1, why: 'Little\'s law: 120 × 0.5 = 60 concurrent requests.' },
    { q: 'A pool of 50 connections, each query 25 ms. Maximum query throughput?', a: ['500 per second', '1,250 per second', '2,000 per second', '50 per second'], c: 2, why: 'Throughput = concurrency / latency = 50 / 0.025 = 2,000 per second.' },
    { q: 'CPU on the web tier is 15% but requests are slow. First step?', a: ['Scale up the web plan', 'Check dependency duration (database, downstream)', 'Add a CDN', 'Restart the app'], c: 1, why: 'Low CPU with high latency points to waiting on a dependency; find the bottleneck before scaling.' },
    { q: 'What is the usual best signal to autoscale queue workers?', a: ['Web CPU', 'Queue length (messages per worker)', 'Disk space', 'Time of day only'], c: 1, why: 'Queue depth directly shows unprocessed work; KEDA and Functions scale on it.' },
    { q: 'A service returns 429 with Retry-After: 2. You should:', a: ['Retry immediately 10 times', 'Wait at least 2 seconds (with back-off/jitter) and reduce concurrency', 'Ignore it', 'Delete the cache'], c: 1, why: 'Throttling is a signal to slow down; respect Retry-After and avoid retry storms.' },
    { q: 'Why add random jitter to cache TTLs?', a: ['To save memory', 'So keys do not all expire at once and stampede the database', 'To make the cache faster', 'Redis requires it'], c: 1, why: 'Simultaneous expiry causes a burst of misses that hit the database together.' },
  ],
});





