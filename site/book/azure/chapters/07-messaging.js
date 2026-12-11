BOOK.add({
  id: 'messaging', part: 7, order: 1, icon: '📨', minutes: 35,
  title: 'Messaging & events',
  tagline: 'Service Bus, Event Grid, Event Hubs and Storage queues: decouple, buffer, retry.',
  summary: 'Messaging lets one part of a system hand work to another <b>without both having to be up and fast at the same moment</b>. A queue or topic sits in the middle, holds the work, retries it, and parks what cannot be processed in a dead-letter queue so nothing silently disappears.',
  analogy: 'Think of a restaurant. Waiters (senders) pin order slips on a rail (the queue). Cooks (consumers) take a slip when they are free. If the kitchen is busy, slips wait on the rail instead of the waiter standing at the stove. If a dish fails three times, the slip goes to the manager (dead-letter queue) instead of the bin.',
  points: [
    '<b>Queue</b> = one message, one consumer (competing consumers share the load).',
    '<b>Topic + subscriptions</b> = one message copied to every interested subscriber (publish/subscribe).',
    '<b>Event Grid</b> pushes small "something happened" events to many handlers, with retries for up to 24 hours.',
    '<b>Event Hubs</b> is a high-volume stream (telemetry, clicks, logs) read by many readers at their own pace.',
    'Delivery is <b>at least once</b>: design every consumer to be <b>idempotent</b> (safe to process the same message twice).',
    'A message that keeps failing goes to the <b>dead-letter queue (DLQ)</b>. Alert on it — a DLQ nobody watches is silent data loss.',
  ],
  read: [
    { h: 'Why put a queue in the middle?', p: `
      <p>Without messaging, the sender calls the receiver directly. If the receiver is slow, the sender waits. If it is down, the call fails and the caller must decide what to do. Under a traffic spike, everything slows together.</p>
      <p>With a queue in the middle you get four things for free:</p>
      <ul>
        <li><b>Decoupling</b> – sender and receiver can be deployed, scaled and restarted independently.</li>
        <li><b>Load levelling</b> – a spike of 5,000 requests becomes a backlog that consumers drain at their own steady pace.</li>
        <li><b>Reliability</b> – the broker stores the message durably and redelivers it until it is processed or dead-lettered.</li>
        <li><b>Fan-out</b> – with topics, one event can feed SAP, analytics and notifications without the sender knowing about any of them.</li>
      </ul>` },
    { h: 'Message or event? (it changes which service you pick)', p: `
      <table><tr><th></th><th>Message</th><th>Event</th></tr>
      <tr><td>Meaning</td><td>"Please do this" – carries the data and the sender expects it to be processed</td><td>"This happened" – a lightweight notification; the publisher does not care who reacts</td></tr>
      <tr><td>Example</td><td>Create booking BK-1042 in the ERP</td><td>Blob <code>invoice-77.pdf</code> was uploaded</td></tr>
      <tr><td>Azure service</td><td>Service Bus (queue / topic)</td><td>Event Grid (discrete events) or Event Hubs (streams)</td></tr></table>` },
    { h: 'Service Bus in depth', p: `
      <p>Service Bus is the enterprise broker: ordered sessions, transactions, duplicate detection, scheduled delivery and dead-lettering. Everything lives inside a <b>namespace</b> (<code>name.servicebus.windows.net</code>).</p>
      <table><tr><th>Tier</th><th>What you get</th><th>Use when</th></tr>
      <tr><td>Basic</td><td>Queues only, 256 KB messages, no topics, no sessions</td><td>Simple, cheap point-to-point</td></tr>
      <tr><td>Standard</td><td>Queues + topics, sessions, transactions, 256 KB messages, shared capacity, pay per operation</td><td>Most business integrations</td></tr>
      <tr><td>Premium</td><td>Dedicated capacity (messaging units), messages up to 100 MB, private endpoints / VNet, availability zones, predictable latency</td><td>High volume, strict network isolation, no noisy neighbours</td></tr></table>
      <p><b>How a consumer receives (peek-lock):</b> the broker hands the message to one consumer and <i>locks</i> it for the <b>lock duration</b> (default 1 minute, max 5). The consumer then either <b>completes</b> it (deleted), <b>abandons</b> it (available again, delivery count +1), or <b>dead-letters</b> it with a reason. If the lock expires before completion, the message reappears and another consumer may process it again — this is the classic cause of duplicates.</p>
      <p><b>Delivery count and DLQ:</b> every redelivery increases <code>DeliveryCount</code>. When it reaches <code>MaxDeliveryCount</code> (default 10) the message moves to the sub-queue <code>&lt;entity&gt;/$deadletterqueue</code> with reason <code>MaxDeliveryCountExceeded</code>. Expired messages can also be dead-lettered (<code>TTLExpiredException</code>) if you enable it.</p>
      <p><b>Ordering:</b> a plain queue is roughly FIFO but parallel consumers break strict order. For strict order per key (for example per booking or per customer), use <b>sessions</b>: set <code>SessionId</code> and only one consumer handles a session at a time.</p>
      <p class="note"><b>Rule of thumb for lock duration:</b> lock duration must be longer than your slowest normal processing time, or turn on automatic lock renewal in the client (Functions: <code>maxAutoLockRenewalDuration</code>). If the downstream system can take 2 minutes, a 1-minute lock guarantees duplicates.</p>` },
    { h: 'Event Grid in depth', p: `
      <p>Event Grid is a <b>push</b> service. Sources (Blob Storage, Resource Manager, Key Vault, your own apps) publish events; Event Grid pushes each event to every matching <b>event subscription</b> (Function, Logic App, webhook, Service Bus, Storage queue, Event Hubs).</p>
      <ul>
        <li>Filters on event type, subject prefix/suffix and data fields.</li>
        <li>Retries with exponential back-off for up to 24 hours (30 attempts by default), then dead-letters to a blob container you choose.</li>
        <li>Events up to 1 MB, billed per 64 KB chunk. CloudEvents 1.0 schema supported.</li>
        <li>Great for reacting to things happening in Azure. Not a work queue: there is no "take one and lock it".</li>
      </ul>` },
    { h: 'Event Hubs in depth', p: `
      <p>Event Hubs is a distributed log for <b>streams</b>: millions of events per second, kept for a retention period (1–7 days Standard, up to 90 days Premium/Dedicated). Events are split into <b>partitions</b>; order is guaranteed only within a partition (choose the partition key wisely). Each reading application uses its own <b>consumer group</b> and stores its own position (<b>checkpoint</b>), so many readers can read the same stream at different speeds and even replay it.</p>
      <p>It speaks the <b>Kafka</b> protocol (Standard and above), so Kafka clients connect without code changes. <b>Capture</b> writes the raw stream to Blob/Data Lake automatically.</p>` },
    { h: 'Storage queues: the cheap simple option', p: `<p>Part of a Storage account. Messages up to 64 KB, huge capacity, very cheap, at-least-once, no topics, no sessions, no built-in DLQ (Azure Functions moves a message to <code>&lt;queue&gt;-poison</code> after 5 failed tries). Good for simple background jobs where cost matters more than features.</p>` },
    { h: 'Patterns you will use', p: `
      <ul>
        <li><b>Competing consumers</b> – several instances read the same queue; scale out by adding instances.</li>
        <li><b>Publish/subscribe</b> – topic with one subscription per downstream system; add a system without touching the sender.</li>
        <li><b>Claim check</b> – store a large payload in Blob and send only a reference; keeps messages small and cheap.</li>
        <li><b>Retry with delay</b> – instead of hammering a broken system, re-send with <code>ScheduledEnqueueTime</code> (e.g. +5 min), increasing each time.</li>
        <li><b>Transactional outbox</b> – write the business row and an "outbox" row in the same DB transaction, then publish from the outbox. No lost or phantom messages.</li>
        <li><b>Idempotent consumer</b> – keep a processed-ID table or use upserts keyed by business ID so a duplicate does no harm.</li>
      </ul>` },
  ],
  terms: [
    ['Namespace', 'The container and DNS name for Service Bus or Event Hubs entities, e.g. <code>contoso.servicebus.windows.net</code>. Tier and capacity are set here.'],
    ['Queue', 'Point-to-point entity. Each message is processed by one consumer.'],
    ['Topic / Subscription', 'Publish/subscribe. A topic copies each message into every subscription whose filter matches; each subscription behaves like its own queue.'],
    ['Peek-lock', 'Receive mode where the message is locked (not deleted) until the consumer completes, abandons or dead-letters it.'],
    ['Lock duration', 'How long a received message stays locked. Default 1 min, max 5 min. If processing is longer, renew the lock or expect duplicates.'],
    ['Delivery count', 'How many times a message has been handed to a consumer. Reaching MaxDeliveryCount sends it to the DLQ.'],
    ['Dead-letter queue (DLQ)', 'A sub-queue holding messages that could not be delivered or processed, with a reason. Must be monitored and handled.'],
    ['Session', 'A group of messages sharing a SessionId, processed in order by one consumer at a time.'],
    ['Duplicate detection', 'Service Bus drops a message whose MessageId was already seen within a time window (e.g. 10 minutes).'],
    ['Scheduled message', 'A message that becomes visible only at a future time. Useful for delayed retries.'],
    ['Messaging unit (MU)', 'Unit of dedicated CPU/memory in Service Bus Premium. You pay per MU per hour.'],
    ['Partition', 'An ordered slice of an Event Hub. Throughput and ordering are per partition.'],
    ['Consumer group', 'An independent view of an Event Hub stream for one reading application.'],
    ['Throughput unit (TU)', 'Event Hubs Standard capacity: about 1 MB/s or 1,000 events/s in, 2 MB/s out.'],
    ['Idempotent', 'Processing the same message twice has the same effect as processing it once.'],
  ],
  links: [
    ['Service Bus overview', 'https://learn.microsoft.com/azure/service-bus-messaging/service-bus-messaging-overview'],
    ['Compare Azure messaging services', 'https://learn.microsoft.com/azure/service-bus-messaging/compare-messaging-services'],
    ['Dead-letter queues', 'https://learn.microsoft.com/azure/service-bus-messaging/service-bus-dead-letter-queues'],
    ['Event Grid delivery and retry', 'https://learn.microsoft.com/azure/event-grid/delivery-and-retry'],
    ['Event Hubs features', 'https://learn.microsoft.com/azure/event-hubs/event-hubs-features'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'booking', title: 'Booking pipeline with a topic', vb: [360, 600],
      desc: 'A dealer app sends bookings. An API puts them on a topic. One subscription feeds the ERP through an on-premises gateway, another feeds analytics. Try the scenarios to see backlog, retries and dead-lettering.',
      normal: 'Normal day: bookings flow through, both subscriptions stay near empty.',
      zones: [
        { label: 'Azure', x: 8, y: 70, w: 344, h: 300, tone: 'net' },
        { label: 'On-prem', x: 20, y: 370, w: 150, h: 128, tone: 'onprem' },
      ],
      nodes: [
        { id: 'src', label: 'Dealer app', sub: 'sends bookings', icon: '🏪', x: 180, y: 36, kind: 'source', rate: 1.1,
          info: { what: 'Any client that creates work: a web app, a dealer system, a partner.', how: ['Calls the API over HTTPS', 'Gets back <code>202 Accepted</code> immediately, not after the ERP is done'], breaks: ['Retries on timeout without an idempotency key → duplicate bookings'] } },
        { id: 'api', label: 'Ingest API', sub: 'Function · HTTP', icon: '⚡', x: 180, y: 108, conc: 8, cap: 14,
          info: { what: 'Validates the request, stamps an ID, publishes to the topic and answers 202. Keeps no state.', how: ['Azure Functions or Container Apps', 'Uses managed identity with role <i>Azure Service Bus Data Sender</i>', 'Sets <code>MessageId</code> = booking ID so duplicate detection works'], cost: 'Consumption: about $0.20 per million executions plus GB-seconds; first 1M executions free each month.', breaks: ['Catching an exception and still returning 202 → booking lost before it reached the topic'], see: 'functions' } },
        { id: 'topic', label: 'Topic', sub: 'bookings', icon: '📣', x: 180, y: 180, kind: 'queue', queue: true, fanout: true, cap: 40, qmax: 40,
          info: { what: 'Receives each booking once and copies it into every subscription whose filter matches.', how: ['Duplicate detection: 10 min window', 'Default TTL 14 days'], cost: 'Service Bus Standard: ≈ $10/month base incl. 13M operations, then ≈ $0.80 per million.', breaks: ['Basic tier has no topics'] } },
        { id: 'subA', label: 'Sub: erp', sub: 'lock 1 min · 5 tries', icon: '📥', x: 90, y: 252, kind: 'queue', queue: true, cap: 20, qmax: 40, maxDelivery: 5, lock: 1.2,
          info: { what: 'The ERP\'s private copy of the stream. Behaves like a queue with peek-lock.', how: ['Lock duration 1 min', 'MaxDeliveryCount 5', 'Dead-letter on expiry: on'], breaks: ['MaxDeliveryCount 1 → one transient error and the message is dead-lettered', 'Lock shorter than ERP response time → duplicates'] } },
        { id: 'subB', label: 'Sub: analytics', sub: 'filter: all', icon: '📥', x: 270, y: 252, kind: 'queue', queue: true, cap: 20, qmax: 40,
          info: { what: 'A second copy for reporting. Its problems never slow down the ERP path.', how: ['Can use a SQL filter, e.g. <code>region = \'south\'</code>'] } },
        { id: 'worker', label: 'Worker', sub: 'Function · SB trigger', icon: '⚙️', x: 90, y: 326, conc: 3, cap: 3.2,
          info: { what: 'Takes one message at a time per slot, calls the ERP and completes the message only when the ERP confirms.', how: ['<code>maxConcurrentCalls</code> = 3 here', '<code>maxAutoLockRenewalDuration</code> 5 min', 'Timeout on the ERP call shorter than the lock'], breaks: ['Swallowing the ERP error and completing the message → silent loss', 'Synchronous wait on a slow ERP uses up all slots → backlog'], see: 'functions' } },
        { id: 'gw', label: 'Data gateway', sub: 'on-prem agent', icon: '🔌', x: 90, y: 402, kind: 'ext', conc: 6, cap: 20,
          info: { what: 'A Windows service inside the company network that relays calls from Azure to on-prem systems over an outbound connection.', how: ['Install on 2 machines as a cluster for high availability', 'Outbound 443 to Azure Relay / Service Bus'], breaks: ['Single gateway machine rebooted for patching → every ERP call fails'], see: 'integration-patterns' } },
        { id: 'sap', label: 'ERP', sub: 'SAP / on-prem', icon: '🏭', x: 90, y: 470, kind: 'ext', conc: 4, cap: 8,
          info: { what: 'The system of record. Usually the slowest and least elastic part of the chain.', breaks: ['Slow responses under month-end load', 'Maintenance windows'] } },
        { id: 'db', label: 'Tracking DB', sub: 'status per booking', icon: '🗄️', x: 90, y: 548, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Stores the result per booking ID so support can answer "where is my booking?".', how: ['Upsert by booking ID (idempotent)'] } },
        { id: 'ana', label: 'Analytics', sub: 'Function → lake', icon: '📊', x: 270, y: 326, conc: 4, cap: 6,
          info: { what: 'Writes bookings to a data lake for reporting.' } },
        { id: 'dlq', label: 'Dead-letter', sub: 'erp subscription', icon: '☠️', x: 270, y: 402, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Messages that failed 5 times land here with a reason. Nothing is lost, but nothing is processed either until someone resubmits.', how: ['Alert: DeadletteredMessages &gt; 0', 'Runbook to inspect, fix and resubmit'], breaks: ['Nobody watches it → customers notice before IT does'] } },
      ],
      links: [
        { from: 'src', to: 'api', label: 'HTTPS POST' },
        { from: 'api', to: 'topic', label: 'send' },
        { from: 'topic', to: 'subA' },
        { from: 'topic', to: 'subB' },
        { from: 'subA', to: 'worker', label: 'peek-lock' },
        { from: 'subB', to: 'ana' },
        { from: 'worker', to: 'gw', sync: true, label: 'RFC call', at: 0.3 },
        { from: 'gw', to: 'sap', sync: true },
        { from: 'sap', to: 'db', label: 'status' },
        { from: 'subA', to: 'dlq', fail: true, label: 'after 5 tries' },
      ],
      scenarios: [
        { id: 'spike', label: 'Traffic spike ×5', load: 5, desc: '<b>Month-end rush.</b> The API keeps up, but the worker can only do ~3 at a time, so the <b>erp subscription fills up</b>. Nothing is lost: the queue is doing its job (load levelling). Fix: more worker concurrency, if the ERP can take it.' },
        { id: 'slow', label: 'ERP slow', slow: { sap: 0.1 }, desc: '<b>The ERP answers 10× slower.</b> Each worker slot waits longer (synchronous call), throughput drops and the backlog grows even at normal traffic. If calls exceed the 1-minute lock, you also get duplicates.' },
        { id: 'gwdown', label: 'Gateway down', down: ['gw'], desc: '<b>The on-prem gateway is offline.</b> Every ERP call fails, the worker abandons the message, it is redelivered (amber), and after 5 tries it goes to the <b>dead-letter queue</b> (red). Analytics is unaffected. Watch the DLQ counter climb.' },
        { id: 'workerdown', label: 'Worker crashed', down: ['worker'], desc: '<b>The worker app is stopped.</b> Nobody pulls from the erp subscription, so messages simply wait. When the worker comes back it drains the backlog. This is why queues beat direct calls.' },
        { id: 'anadown', label: 'Analytics down', down: ['ana'], desc: '<b>Only analytics is broken.</b> Its subscription backs up, but the ERP path keeps flowing: subscriptions isolate consumers from each other.' },
      ],
    },
    {
      id: 'grid', title: 'Event Grid push with retries', vb: [360, 470],
      desc: 'A file lands in Blob Storage. Event Grid pushes a "BlobCreated" event to three handlers at once. When a handler is down, Event Grid retries with back-off and finally dead-letters to a blob container.',
      normal: 'Each upload fans out to all three handlers.',
      zones: [{ label: 'Azure', x: 8, y: 8, w: 344, h: 454, tone: 'net' }],
      nodes: [
        { id: 'blob', label: 'Blob Storage', sub: 'invoices/ upload', icon: '🪣', x: 180, y: 50, kind: 'source', rate: 0.7,
          info: { what: 'The event source. Every new blob raises <code>Microsoft.Storage.BlobCreated</code>.', see: 'storage' } },
        { id: 'eg', label: 'Event Grid', sub: 'system topic', icon: '⚡', x: 180, y: 140, fanout: true, conc: 20, cap: 40, retries: 3, retryDelay: 1.2,
          info: { what: 'Matches the event against subscriptions and pushes it to each endpoint.', how: ['Filter: subject begins with <code>/blobServices/default/containers/invoices/</code>', 'Retry: exponential back-off up to 24 h', 'Dead-letter destination: blob container'], cost: '≈ $0.60 per million operations; first 100,000 per month free.' } },
        { id: 'fn', label: 'Function', sub: 'extract text', icon: 'ƒ', x: 70, y: 250, conc: 4, cap: 6, info: { what: 'Reads the PDF and extracts fields.' } },
        { id: 'la', label: 'Logic App', sub: 'notify finance', icon: '🔗', x: 180, y: 250, conc: 4, cap: 6, info: { what: 'Sends a Teams message to finance.', see: 'logic-apps' } },
        { id: 'hook', label: 'Partner webhook', sub: 'https://…', icon: '🌐', x: 290, y: 250, kind: 'ext', conc: 3, cap: 5, info: { what: 'A partner\'s HTTPS endpoint. Must answer the validation handshake once.', breaks: ['Partner outage', 'Slow responses (Event Grid waits up to 30 s)'] } },
        { id: 'done', label: 'Processed', sub: 'results', icon: '✅', x: 180, y: 360, kind: 'store', conc: 20, cap: 60, info: { what: 'Downstream result store.' } },
        { id: 'dl', label: 'Dead-letter', sub: 'blob container', icon: '☠️', x: 290, y: 420, kind: 'dlq', queue: true, qmax: 20, info: { what: 'Events Event Grid could not deliver after all retries.' } },
      ],
      links: [
        { from: 'blob', to: 'eg', label: 'BlobCreated' },
        { from: 'eg', to: 'fn' }, { from: 'eg', to: 'la' }, { from: 'eg', to: 'hook' },
        { from: 'fn', to: 'done' }, { from: 'la', to: 'done' }, { from: 'hook', to: 'done' },
        { from: 'eg', to: 'dl', fail: true, label: 'retries exhausted', via: [[340, 140], [340, 380]] },
      ],
      scenarios: [
        { id: 'hookdown', label: 'Partner down', down: ['hook'], desc: 'The partner endpoint fails. Event Grid retries (amber) and then dead-letters (red). The Function and Logic App are unaffected.' },
        { id: 'burst', label: 'Upload burst ×6', load: 6, desc: 'Event Grid scales automatically. The slowest handler (webhook) becomes the bottleneck and starts to queue.' },
      ],
    },
    {
      id: 'hub', title: 'Event Hubs stream with consumer groups', vb: [360, 430],
      desc: 'Thousands of devices stream telemetry into partitions. Two independent readers (consumer groups) read the same stream: one for live alerts, one archiving to the lake.',
      normal: 'Both readers keep up with the stream.',
      zones: [{ label: 'Azure', x: 8, y: 92, w: 344, h: 330, tone: 'net' }],
      nodes: [
        { id: 'dev', label: 'Devices / apps', sub: 'telemetry', icon: '📡', x: 180, y: 44, kind: 'source', rate: 3,
          info: { what: 'Producers send small events at high rate, using a partition key such as device ID.' } },
        { id: 'eh', label: 'Event Hub', sub: '4 partitions · 1 TU', icon: '🌊', x: 180, y: 140, kind: 'queue', queue: true, fanout: true, cap: 80, qmax: 80,
          info: { what: 'An append-only log. Events stay for the retention period whether read or not.', how: ['Partitions: fixed at creation in Standard', 'Retention: 1–7 days (Standard)'], cost: 'Standard ≈ $0.03 per TU-hour (≈ $22/month) + ≈ $0.028 per million events.' } },
        { id: 'cg1', label: 'CG: alerts', sub: 'consumer group', icon: '👥', x: 90, y: 230, kind: 'queue', queue: true, cap: 40, qmax: 60, info: { what: 'Reader position (checkpoint) for the alerting app.' } },
        { id: 'cg2', label: 'CG: archive', sub: 'consumer group', icon: '👥', x: 270, y: 230, kind: 'queue', queue: true, cap: 40, qmax: 60, info: { what: 'Reader position for the archiver. Independent from alerts.' } },
        { id: 'asa', label: 'Stream job', sub: 'live alerts', icon: '⚙️', x: 90, y: 310, conc: 4, cap: 4.5, info: { what: 'Stream Analytics or a Function computing rolling averages and raising alerts.' } },
        { id: 'cap', label: 'Archiver', sub: 'Capture → lake', icon: '🗃️', x: 270, y: 310, conc: 6, cap: 8, info: { what: 'Event Hubs Capture or a Function writing Parquet files.' } },
        { id: 'out1', label: 'Alerts', sub: 'Teams / SMS', icon: '🚨', x: 90, y: 390, kind: 'store', conc: 10, cap: 30 },
        { id: 'out2', label: 'Data lake', sub: 'Parquet', icon: '🏞️', x: 270, y: 390, kind: 'store', conc: 10, cap: 30 },
      ],
      links: [
        { from: 'dev', to: 'eh', label: 'AMQP / Kafka' },
        { from: 'eh', to: 'cg1' }, { from: 'eh', to: 'cg2' },
        { from: 'cg1', to: 'asa' }, { from: 'cg2', to: 'cap' },
        { from: 'asa', to: 'out1' }, { from: 'cap', to: 'out2' },
      ],
      scenarios: [
        { id: 'slowreader', label: 'Alerts reader slow', slow: { asa: 0.3 }, desc: 'The alert job falls behind (its consumer group lag grows) while the archiver is unaffected. In Event Hubs, a slow reader never slows producers or other readers — but if lag exceeds retention, events are lost for that reader.' },
        { id: 'flood', label: 'Device flood ×4', load: 4, desc: 'Producers send 4× more. Watch which reader falls behind first. In real life, also check throughput units: beyond capacity, producers get <code>ServerBusy</code> errors.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'One booking, start to finish', diagram: 'booking',
      steps: [
        { t: 'The dealer app sends the booking', links: ['src>api'], d: '<p>An HTTPS POST with the booking JSON and an <b>idempotency key</b> (the booking ID). If the call times out, the client can safely retry with the same key.</p>' },
        { t: 'The API validates and publishes', links: ['api>topic'], d: '<p>The API checks the payload, sets <code>MessageId = bookingId</code> and sends it to the topic using its managed identity. It answers <code>202 Accepted</code> straight away — the caller does not wait for the ERP.</p>', tip: 'Return 202 only after the send succeeded. Never catch-and-ignore here.' },
        { t: 'The topic copies it to each subscription', links: ['topic>subA', 'topic>subB'], d: '<p>Every subscription whose filter matches gets its own copy. The ERP and analytics now progress independently.</p>' },
        { t: 'The worker receives with peek-lock', links: ['subA>worker'], d: '<p>The message is <b>locked</b> for the lock duration (1 min). Other workers cannot see it. <code>DeliveryCount</code> becomes 1.</p>', warn: 'If processing takes longer than the lock and the lock is not renewed, the message reappears and is processed twice.' },
        { t: 'The worker calls the ERP through the gateway', links: ['worker>gw', 'gw>sap'], d: '<p>The call goes from Azure to the on-prem gateway over its outbound relay connection, then to the ERP. Set a client timeout shorter than the lock (e.g. 45 s).</p>' },
        { t: 'Success: save status, complete the message', links: ['sap>db'], d: '<p>The worker upserts the result by booking ID, then <b>completes</b> the message, which deletes it from the subscription. Order matters: save first, complete second.</p>' },
        { t: 'Failure: abandon and retry', nodes: ['worker', 'subA'], links: ['subA>worker'], d: '<p>If the ERP or gateway fails, the worker throws (or abandons). The lock is released, <code>DeliveryCount</code> goes up and the message is delivered again.</p>', tip: 'For outages longer than a minute, schedule the retry (+5 min, +15 min) instead of burning all tries in seconds.' },
        { t: 'Retries used up: dead-letter', links: ['subA>dlq'], d: '<p>After <code>MaxDeliveryCount</code> (5 here) the message moves to the DLQ with reason <code>MaxDeliveryCountExceeded</code>. An alert fires; support inspects, fixes the cause and resubmits.</p>' },
      ],
    },
    {
      title: 'Event Grid delivery and retry', diagram: 'grid',
      steps: [
        { t: 'A blob is uploaded', links: ['blob>eg'], d: '<p>Storage publishes a <code>BlobCreated</code> event to its system topic. The event carries the URL, not the file.</p>' },
        { t: 'Event Grid filters and fans out', links: ['eg>fn', 'eg>la', 'eg>hook'], d: '<p>Each event subscription with a matching filter receives a push (HTTP POST). Handlers must answer 2xx within 30 seconds.</p>' },
        { t: 'Handlers do their work', links: ['fn>done', 'la>done', 'hook>done'], d: '<p>Each handler fetches the blob by URL (with its own identity) and processes it.</p>' },
        { t: 'A handler fails: back-off retry', nodes: ['hook', 'eg'], d: '<p>Event Grid retries with exponential back-off (10 s, 30 s, 1 min, 5 min … up to 24 h).</p>' },
        { t: 'Still failing: dead-letter to blob', links: ['eg>dl'], d: '<p>After the retry policy is exhausted, the event is written as JSON to the dead-letter container. Without a dead-letter destination it is simply dropped.</p>', warn: 'Always configure a dead-letter destination on important event subscriptions.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Five services, five jobs. Pick by the <b>shape of the work</b>, not by habit.',
    cols: ['', 'Service Bus queue', 'Service Bus topic', 'Storage queue', 'Event Grid', 'Event Hubs'],
    rows: [
      ['Model', 'Pull, one consumer per message', 'Pull, copy per subscription', 'Pull, one consumer', 'Push to handlers', 'Pull from a stream (log)'],
      ['Best for', 'Commands / business work', 'Same work to several systems', 'Cheap background jobs', 'Reacting to "something happened"', 'Telemetry, clickstream, logs'],
      ['Ordering', 'FIFO with sessions', 'FIFO with sessions', 'No guarantee', 'No guarantee', 'Per partition'],
      ['Max size', '256 KB (Premium 100 MB)', '256 KB (Premium 100 MB)', '64 KB', '1 MB', '1 MB'],
      ['Retention', 'Until consumed / TTL', 'Until consumed / TTL', 'Up to 7 days default (configurable)', 'Retries up to 24 h', '1–90 days, replayable'],
      ['Dead-letter', 'Built in', 'Built in, per subscription', 'Functions "-poison" queue', 'To blob container', 'No (consumer decides)'],
      ['Transactions / dedupe', 'Yes / yes', 'Yes / yes', 'No / no', 'No / no', 'No / no'],
      ['Private network', 'Premium', 'Premium', 'Yes (private endpoint)', 'Yes (Premium-like features vary)', 'Standard and up'],
      ['Pricing', 'Base + per op (Std) or per MU (Prem)', 'Same as queue', 'Per 10k operations + storage', 'Per million operations', 'Per TU/PU-hour + events'],
    ],
    best: [
      { name: 'Service Bus Standard (topic)', when: 'Business transactions such as bookings, orders, invoices that must not be lost and may feed several systems. The default choice for integration.' },
      { name: 'Service Bus Premium', when: 'You need private endpoints, large messages, predictable latency or thousands of messages per second.' },
      { name: 'Storage queue', when: 'Simple internal jobs at very low cost, no ordering, no fan-out, small messages.' },
      { name: 'Event Grid', when: 'React to Azure resource events (blob uploaded, VM created, secret near expiry) or broadcast lightweight notifications.' },
      { name: 'Event Hubs', when: 'High-volume streams read by several analytics consumers; Kafka compatibility; replay.' },
    ],
  },
  decide: {
    title: 'Which messaging service?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a high-volume stream (thousands of events per second, telemetry, logs) that several readers analyse?', a: [['Yes', 'rHub'], ['No', 'q2']] },
      q2: { q: 'Is it a notification that something happened (often from an Azure resource), where the publisher does not care who reacts?', a: [['Yes', 'rGrid'], ['No — it is work that must be done', 'q3']] },
      q3: { q: 'Does the work need any of: ordering, fan-out to several systems, transactions, duplicate detection or a built-in DLQ?', a: [['Yes', 'q4'], ['No, simple jobs, lowest cost', 'rStorage']] },
      q4: { q: 'Do you need private endpoints, messages over 256 KB or very high/predictable throughput?', a: [['Yes', 'rPrem'], ['No', 'q5']] },
      q5: { q: 'Will more than one system consume the same message?', a: [['Yes', 'rTopic'], ['No, exactly one consumer', 'rQueue']] },
      rHub: { r: 'Event Hubs (Standard)', why: 'Partitioned log with consumer groups and replay. Add Capture to archive to the lake.' },
      rGrid: { r: 'Event Grid', why: 'Push delivery, filtering and retries for up to 24 h. Configure a dead-letter container.' },
      rStorage: { r: 'Storage queue', why: 'Cheapest reliable queue. Functions handles poison messages automatically.' },
      rPrem: { r: 'Service Bus Premium', why: 'Dedicated capacity, VNet/private endpoints, up to 100 MB messages, zone redundancy.' },
      rTopic: { r: 'Service Bus Standard — topic with subscriptions', why: 'One subscription per consumer, each with its own DLQ and filters.' },
      rQueue: { r: 'Service Bus Standard — queue', why: 'Peek-lock, retries, DLQ, sessions if you need order.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Compare monthly cost for the same traffic on each option. Operations = sends + receives + completes; Service Bus bills each 64 KB of a message as one operation.',
    inputs: [
      { id: 'msgs', label: 'Messages per day', min: 1000, max: 20000000, val: 50000, log: true, unit: '/day' },
      { id: 'kb', label: 'Average message size', min: 1, max: 256, val: 4, unit: 'KB' },
      { id: 'subs', label: 'Consumers of each message', min: 1, max: 5, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Service Bus Standard', note: 'topic + subscriptions', items: [
        { label: 'Base charge (includes 13M operations)', unit: 'month', price: 9.81, qty: v => 1 },
        { label: 'Operations above 13M', note: 'tier price drops above 100M', unit: 'million ops', price: 0.80, qty: v => Math.max(0, v.msgs * 30 * (1 + 2 * v.subs) * Math.ceil(v.kb / 64) / 1e6 - 13) },
      ] },
      { name: 'Service Bus Premium', note: '1 messaging unit, private endpoints', items: [
        { label: 'Messaging units', note: 'add MUs for very high volume', unit: 'MU-month', price: 677, qty: v => Math.max(1, Math.ceil(v.msgs / 86400 / 1000)) },
      ] },
      { name: 'Storage queue', note: 'one queue per consumer (no fan-out)', items: [
        { label: 'Queue operations (put + get + delete)', unit: 'million ops', price: 0.40, qty: v => v.msgs * 30 * 3 * v.subs * Math.ceil(v.kb / 64) / 1e6 },
        { label: 'Storage (tiny, transient)', unit: 'GB-month', price: 0.045, qty: v => 1 },
      ] },
      { name: 'Event Grid', noBest: true, note: 'for comparison: events only, not a work queue', items: [
        { label: 'Operations above 100k free', note: 'publish + each delivery, per 64 KB', unit: 'million ops', price: 0.60, qty: v => Math.max(0, v.msgs * 30 * (1 + v.subs) * Math.ceil(v.kb / 64) / 1e6 - 0.1) },
      ] },
    ],
    tips: [
      'Standard is almost always cheapest for business integration up to tens of millions of messages per month. Move to Premium for network isolation or scale, not by default.',
      'Keep messages small: put large payloads in Blob and send a reference (claim check). A 300 KB message costs 5 operations on Standard and does not fit at all.',
      'Avoid aggressive polling clients. Each empty receive is an operation; use long polling / the Functions trigger.',
      'One namespace can hold many queues and topics — do not create a namespace per app on Premium.',
      'Do not pay for retries you do not need: fix poison messages instead of letting them loop 10 times.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build the booking pipeline: a Standard namespace, a topic with two subscriptions, identity-based access, a consumer function, and alerts on the dead-letter queue.',
    arch: 'API → topic <code>bookings</code> → subscriptions <code>erp</code> (5 tries, 1 min lock) and <code>analytics</code> → worker function → ERP. Alert when anything is dead-lettered.',
    steps: [
      { t: 'Create the namespace', d: 'Standard tier, local (key-based) auth disabled so only Entra ID identities can connect.',
        portal: '1. Portal → Create a resource → <b>Service Bus</b>.\n2. Pick the resource group, a globally unique namespace name, region, pricing tier <b>Standard</b>.\n3. After creation, open <b>Settings → Local Authentication</b> and set it to <b>Disabled</b>.',
        cli: 'az group create -n rg-booking-dev -l centralindia\naz servicebus namespace create -g rg-booking-dev -n sb-booking-dev-01 \\\n  -l centralindia --sku Standard\naz servicebus namespace update -g rg-booking-dev -n sb-booking-dev-01 \\\n  --disable-local-auth true',
        bicep: "param location string = resourceGroup().location\nparam nsName string = 'sb-booking-dev-01'\n\nresource sb 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {\n  name: nsName\n  location: location\n  sku: { name: 'Standard', tier: 'Standard' }\n  properties: {\n    disableLocalAuth: true\n    minimumTlsVersion: '1.2'\n  }\n}" },
      { t: 'Create the topic and subscriptions', d: 'Duplicate detection on the topic, 5 delivery attempts and dead-letter-on-expiry on the ERP subscription.',
        portal: '1. Namespace → <b>Topics → + Topic</b>: name <code>bookings</code>, enable duplicate detection (10 minutes).\n2. Open the topic → <b>Subscriptions → + Subscription</b>: name <code>erp</code>, max delivery count <b>5</b>, lock duration <b>1 minute</b>, tick <b>Enable dead lettering on message expiration</b>.\n3. Add a second subscription <code>analytics</code>.',
        cli: 'az servicebus topic create -g rg-booking-dev --namespace-name sb-booking-dev-01 \\\n  -n bookings --default-message-time-to-live P14D \\\n  --enable-duplicate-detection true --duplicate-detection-history-time-window PT10M\n\naz servicebus topic subscription create -g rg-booking-dev \\\n  --namespace-name sb-booking-dev-01 --topic-name bookings -n erp \\\n  --lock-duration PT1M --max-delivery-count 5 \\\n  --enable-dead-lettering-on-message-expiration true\n\naz servicebus topic subscription create -g rg-booking-dev \\\n  --namespace-name sb-booking-dev-01 --topic-name bookings -n analytics',
        bicep: "resource topic 'Microsoft.ServiceBus/namespaces/topics@2022-10-01-preview' = {\n  parent: sb\n  name: 'bookings'\n  properties: {\n    defaultMessageTimeToLive: 'P14D'\n    requiresDuplicateDetection: true\n    duplicateDetectionHistoryTimeWindow: 'PT10M'\n  }\n}\n\nresource subErp 'Microsoft.ServiceBus/namespaces/topics/subscriptions@2022-10-01-preview' = {\n  parent: topic\n  name: 'erp'\n  properties: {\n    lockDuration: 'PT1M'\n    maxDeliveryCount: 5\n    deadLetteringOnMessageExpiration: true\n  }\n}\n\nresource subAnalytics 'Microsoft.ServiceBus/namespaces/topics/subscriptions@2022-10-01-preview' = {\n  parent: topic\n  name: 'analytics'\n  properties: { maxDeliveryCount: 10 }\n}" },
      { t: 'Give apps access with managed identity (no connection strings)', d: 'The API gets <i>Data Sender</i> on the topic; the worker gets <i>Data Receiver</i> on its subscription only.',
        portal: '1. Turn on <b>Identity → System assigned</b> on both function apps.\n2. Topic <code>bookings</code> → <b>Access control (IAM) → Add role assignment</b> → <i>Azure Service Bus Data Sender</i> → the API app.\n3. Subscription <code>erp</code> → IAM → <i>Azure Service Bus Data Receiver</i> → the worker app.\n4. In each function app add the setting <code>ServiceBusConnection__fullyQualifiedNamespace</code> = <code>sb-booking-dev-01.servicebus.windows.net</code>.',
        cli: 'NS_ID=$(az servicebus namespace show -g rg-booking-dev -n sb-booking-dev-01 --query id -o tsv)\nAPI_PID=$(az functionapp identity assign -g rg-booking-dev -n func-booking-api --query principalId -o tsv)\nWRK_PID=$(az functionapp identity assign -g rg-booking-dev -n func-booking-worker --query principalId -o tsv)\n\naz role assignment create --assignee $API_PID --role "Azure Service Bus Data Sender" \\\n  --scope $NS_ID/topics/bookings\naz role assignment create --assignee $WRK_PID --role "Azure Service Bus Data Receiver" \\\n  --scope $NS_ID/topics/bookings/subscriptions/erp\n\naz functionapp config appsettings set -g rg-booking-dev -n func-booking-worker \\\n  --settings ServiceBusConnection__fullyQualifiedNamespace=sb-booking-dev-01.servicebus.windows.net' },
      { t: 'Write the worker', d: 'Let failures throw so Service Bus retries and dead-letters. Renew the lock automatically. Keep the ERP timeout below the lock.',
        code: "# function_app.py  (Python v2 programming model)\nimport json, logging, azure.functions as func\n\napp = func.FunctionApp()\n\n@app.service_bus_topic_trigger(arg_name='msg', topic_name='bookings',\n    subscription_name='erp', connection='ServiceBusConnection')\ndef erp_worker(msg: func.ServiceBusMessage):\n    booking = json.loads(msg.get_body())\n    logging.info('booking %s delivery %s', booking['id'], msg.delivery_count)\n    result = call_erp(booking, timeout=45)      # raise on failure, never swallow\n    save_status(booking['id'], result)          # upsert by booking id (idempotent)\n    # returning normally completes the message; an exception abandons it\n\n# host.json\n# {\n#   \"version\": \"2.0\",\n#   \"extensions\": { \"serviceBus\": {\n#       \"maxConcurrentCalls\": 3,\n#       \"autoCompleteMessages\": true,\n#       \"maxAutoLockRenewalDuration\": \"00:05:00\" } }\n# }" },
      { t: 'Alert on the dead-letter queue and backlog', d: 'One alert for any dead-lettered message, one for a growing backlog.',
        portal: '1. Namespace → <b>Alerts → Create alert rule</b>.\n2. Signal <b>Dead-lettered messages</b>, filter Entity name = <code>bookings</code>, aggregation Maximum, threshold &gt; 0, every 5 minutes.\n3. Second rule: <b>Active messages</b> &gt; 500 for 15 minutes.\n4. Attach an action group (email / Teams / SMS).',
        cli: 'az monitor metrics alert create -g rg-booking-dev -n sb-dlq-not-empty \\\n  --scopes $NS_ID \\\n  --condition "max DeadletteredMessages > 0" \\\n  --window-size 5m --evaluation-frequency 5m \\\n  --action /subscriptions/<sub>/resourceGroups/rg-ops/providers/microsoft.insights/actionGroups/ag-oncall\n\naz monitor metrics alert create -g rg-booking-dev -n sb-backlog \\\n  --scopes $NS_ID --condition "avg ActiveMessages > 500" \\\n  --window-size 15m --evaluation-frequency 5m --action <action-group-id>' },
      { t: 'Inspect and resubmit dead letters', d: 'Read the reason, fix the cause, then resend. The portal\'s <b>Service Bus Explorer</b> can also peek and resend.',
        code: "# pip install azure-servicebus azure-identity\nfrom azure.identity import DefaultAzureCredential\nfrom azure.servicebus import ServiceBusClient, ServiceBusMessage, ServiceBusSubQueue\n\nNS = 'sb-booking-dev-01.servicebus.windows.net'\nwith ServiceBusClient(NS, DefaultAzureCredential()) as client:\n    dlq = client.get_subscription_receiver('bookings', 'erp',\n            sub_queue=ServiceBusSubQueue.DEAD_LETTER, max_wait_time=5)\n    out = client.get_topic_sender('bookings')\n    with dlq, out:\n        for m in dlq:\n            print(m.message_id, m.dead_letter_reason, m.dead_letter_error_description)\n            # resend: every subscription will see it again, so consumers must be idempotent\n            out.send_messages(ServiceBusMessage(b''.join(m.body),\n                application_properties=m.application_properties, message_id=m.message_id + '-r1'))\n            dlq.complete_message(m)" },
    ],
    verify: [
      'Send a test message: both subscriptions show 1 active message, then 0 after the functions run.',
      'Stop the ERP stub: after 5 deliveries the message appears in <code>erp/$deadletterqueue</code> and the alert e-mail arrives.',
      'Try a connection string: it is rejected because local auth is disabled.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Lock lost → duplicates', symptom: '<code>MessageLockLostException</code>, the same booking processed twice.', cause: 'Processing (often a slow downstream call) takes longer than the 1-minute lock and the lock is not renewed.', fix: 'Set <code>maxAutoLockRenewalDuration</code>, keep downstream timeouts below the lock, and make the consumer idempotent.' },
    { t: 'MaxDeliveryCount = 1', symptom: 'Messages appear in the DLQ after a single short blip.', cause: 'No room for transient failures (a network hiccup, a deploy).', fix: 'Use 5–10, plus a delayed retry for longer outages.' },
    { t: 'Errors swallowed in code', symptom: 'Dashboards show success, but bookings are missing downstream.', cause: 'The handler catches the exception, logs it and returns normally, so the message is completed and gone.', fix: 'Let it throw (or dead-letter explicitly with a reason). Log the business ID on every failure.' },
    { t: 'Nobody watches the DLQ', symptom: 'Users report missing data days later; the DLQ holds thousands of messages.', cause: 'Dead-lettering works, but there is no alert or process.', fix: 'Metric alert on <code>DeadletteredMessages &gt; 0</code>, a daily report, and a documented resubmit runbook.' },
    { t: 'Backlog during spikes', symptom: '<code>ActiveMessages</code> climbs for hours at month end.', cause: 'Consumer concurrency is too low or the downstream system is the bottleneck.', fix: 'Raise <code>maxConcurrentCalls</code> / instances only as far as the downstream can take; otherwise accept the backlog and tell users the expected delay.' },
    { t: 'Synchronous wait on a slow on-prem system', symptom: 'Workers are busy but throughput is tiny; timeouts.', cause: 'Each slot sits waiting for the ERP or gateway.', fix: 'Shorter timeouts, a circuit breaker, a scheduled retry queue, and a highly available gateway cluster.' },
    { t: 'Root keys in app settings', symptom: 'Security scan flags <code>RootManageSharedAccessKey</code> in configuration.', cause: 'Connection strings copied from the portal.', fix: 'Managed identity with Data Sender/Receiver roles; set <code>disableLocalAuth</code>.' },
    { t: 'Resubmitting to a topic duplicates everywhere', symptom: 'Analytics counts doubled after a DLQ cleanup.', cause: 'A message resent to the topic reaches every subscription.', fix: 'Idempotent consumers, or resend with a property that only the intended subscription\'s filter accepts.' },
  ],

  checklist: [
    'Tier chosen on purpose (Standard by default, Premium for private endpoints / scale).',
    'Local auth disabled; apps use managed identity with least-privilege Data Sender / Receiver roles.',
    'Lock duration longer than normal processing, or automatic lock renewal on.',
    'MaxDeliveryCount 5–10 and dead-letter on expiry enabled.',
    'Consumers idempotent (business ID as key, upserts).',
    'Alerts on dead-lettered messages and on backlog (active messages).',
    'A written runbook for inspecting and resubmitting dead letters.',
    'Large payloads stored in Blob (claim check), messages kept small.',
    'Duplicate detection on topics/queues that receive client retries.',
  ],
  quiz: [
    { q: 'Five systems need the same booking. What do you use?', a: ['Five Storage queues written by the sender', 'A Service Bus topic with five subscriptions', 'Event Hubs with one consumer group', 'One Service Bus queue'], c: 1, why: 'Topics copy each message to every subscription; the sender stays unaware of consumers.' },
    { q: 'A message keeps being processed twice. Most likely cause?', a: ['Duplicate detection is on', 'Processing takes longer than the lock duration', 'The topic has two subscriptions', 'TTL is too long'], c: 1, why: 'When the lock expires the message reappears and is delivered again.' },
    { q: 'Which service pushes events to handlers and retries for up to 24 hours?', a: ['Event Hubs', 'Service Bus', 'Event Grid', 'Storage queue'], c: 2, why: 'Event Grid is push-based with exponential back-off retries and optional dead-lettering to blob.' },
    { q: 'Where does a message go after MaxDeliveryCount is reached?', a: ['It is deleted', 'Back to the end of the queue', 'The dead-letter sub-queue', 'An Event Grid topic'], c: 2, why: 'It moves to <code>$deadletterqueue</code> with reason MaxDeliveryCountExceeded.' },
    { q: 'You need private endpoints for Service Bus. Which tier?', a: ['Basic', 'Standard', 'Premium'], c: 2, why: 'VNet integration and private endpoints are Premium features.' },
    { q: 'Telemetry at 50,000 events/s read by three analytics apps. Best fit?', a: ['Service Bus Premium queue', 'Event Hubs', 'Event Grid', 'Storage queue'], c: 1, why: 'A partitioned stream with independent consumer groups and replay.' },
  ],
});
