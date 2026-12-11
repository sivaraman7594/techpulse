BOOK.add({
  id: 'monitor-insights', part: 10, order: 1, icon: '🔭', minutes: 35,
  title: 'Azure Monitor & Application Insights',
  tagline: 'Metrics, logs, traces and the Log Analytics bill: see what your apps do, without a surprise invoice.',
  summary: 'Azure Monitor is the one place where Azure collects <b>metrics</b> (numbers over time) and <b>logs</b> (events you can query). <b>Application Insights</b> adds application-level telemetry: requests, dependencies, exceptions and traces, tied together by an operation ID. Both store data in a <b>Log Analytics workspace</b>, and <b>you pay per GB ingested</b>, so what you send decides your bill.',
  analogy: 'Think of a hospital. <b>Metrics</b> are the bedside monitor (heart rate every minute, cheap, always on). <b>Logs</b> are the patient file (detailed notes you search later, costly to keep forever). <b>Application Insights</b> is the nurse who follows one patient from reception to the ward and writes down every step with the same case number. The <b>workspace</b> is the records room, and it charges by the page.',
  points: [
    '<b>Metrics</b> are cheap, near real-time numbers (CPU, requests, queue length) kept for 93 days. <b>Logs</b> are rich records you query with KQL and pay for per GB.',
    'A <b>Log Analytics workspace</b> is the log database. New Application Insights resources are <b>workspace-based</b>: their data lives in your workspace.',
    'Azure resources send nothing to logs by default. You must create a <b>diagnostic setting</b> per resource. No setting, no data.',
    'Use the <b>OpenTelemetry</b>-based Azure Monitor distro for new code. Every request gets an <code>operation_Id</code> that links requests, dependencies, exceptions and traces.',
    '<b>Sampling</b> keeps cost down but drops items. Always count with <code>sum(itemCount)</code>, never plain <code>count()</code>, on sampled data.',
    'Cost control: filter noisy logs, use Basic/Auxiliary tables for verbose data, pick a commitment tier at volume, set retention on purpose, and treat the daily cap as a last-resort fuse.',
  ],
  read: [
    { h: 'The building blocks', p: `
      <p>Azure Monitor is a family of features, not one product. Know these five:</p>
      <table><tr><th>Piece</th><th>What it is</th><th>Cost</th></tr>
      <tr><td><b>Platform metrics</b></td><td>Numbers every Azure resource emits automatically (App Service <code>Http5xx</code>, Service Bus <code>ActiveMessages</code>). 1-minute granularity, kept 93 days.</td><td>Free to collect and view</td></tr>
      <tr><td><b>Activity log</b></td><td>Control-plane audit: who created, changed or deleted a resource, service health events. Kept 90 days; send to a workspace to keep longer.</td><td>Free to view; free to send in most cases</td></tr>
      <tr><td><b>Resource logs</b></td><td>Data-plane logs (SQL audit, Key Vault reads, Front Door access, Function app logs). Only flow when you add a <b>diagnostic setting</b>.</td><td>Per GB to the workspace; cheap to a storage account</td></tr>
      <tr><td><b>Log Analytics workspace</b></td><td>The log store with the KQL query engine. Tables such as <code>AppRequests</code>, <code>AzureDiagnostics</code>, <code>AppTraces</code>.</td><td>Per GB ingested + retention beyond the free period</td></tr>
      <tr><td><b>Application Insights</b></td><td>APM: request, dependency, exception, trace, availability data from your code.</td><td>Same per-GB workspace price</td></tr></table>
      <p>Metrics answer "is it healthy right now?" quickly and cheaply. Logs answer "what exactly happened to request X?". Alert on metrics where you can; use logs when you need to look inside.</p>` },
    { h: 'Diagnostic settings: how platform data reaches the workspace', p: `
      <p>A <b>diagnostic setting</b> is a small rule on a resource: "send these log categories and metrics to this destination". Destinations: Log Analytics workspace, Storage account (cheap archive), Event Hubs (stream to another tool), partner solutions. One resource can have up to five settings.</p>
      <ul>
        <li>Choose the <b>category group</b> <code>allLogs</code> or <code>audit</code> to follow new categories automatically.</li>
        <li>Choose <b>resource-specific tables</b> (a "destination table" option) when offered, instead of the shared <code>AzureDiagnostics</code> table. They are easier to query and cheaper to manage.</li>
        <li>Enforce them at scale with <b>Azure Policy</b> (<code>DeployIfNotExists</code>). Hand-clicked settings are forgotten on new resources.</li>
      </ul>
      <p class="note"><b>Silent failure:</b> a new resource without a diagnostic setting looks perfectly healthy in dashboards because there is simply no data. "No data" is not "no problem". Alert on missing heartbeats too.</p>` },
    { h: 'Application Insights, the modern way', p: `
      <p>Create <b>workspace-based</b> Application Insights (classic resources were retired). Instrument with the <b>Azure Monitor OpenTelemetry distro</b> (Python <code>azure-monitor-opentelemetry</code>, .NET <code>Azure.Monitor.OpenTelemetry.AspNetCore</code>, Node.js <code>@azure/monitor-opentelemetry</code>, Java agent). App Service and Functions can also auto-instrument without code changes. You only need one value: the <b>connection string</b> (<code>APPLICATIONINSIGHTS_CONNECTION_STRING</code>), which identifies where to send data; it is not a secret that grants read access.</p>
      <table><tr><th>Table (workspace name)</th><th>Classic name</th><th>What a row is</th></tr>
      <tr><td><code>AppRequests</code></td><td>requests</td><td>An incoming call your app served</td></tr>
      <tr><td><code>AppDependencies</code></td><td>dependencies</td><td>An outgoing call: SQL, HTTP, Service Bus, Redis</td></tr>
      <tr><td><code>AppExceptions</code></td><td>exceptions</td><td>A handled or unhandled error with a stack</td></tr>
      <tr><td><code>AppTraces</code></td><td>traces</td><td>Your log lines (<code>logger.info</code>)</td></tr>
      <tr><td><code>AppAvailabilityResults</code></td><td>availabilityResults</td><td>One result of a synthetic test</td></tr></table>
      <p><b>Distributed tracing:</b> the first service creates an <code>operation_Id</code> (the W3C trace ID). It travels in the <code>traceparent</code> header to every downstream call, so one query on that ID shows the whole journey: web, API, queue, worker, database. Table columns in the workspace are named <code>OperationId</code>; in the Application Insights portal they are <code>operation_Id</code>. This book uses the workspace names in the KQL chapter.</p>
      <p><b>Other features:</b> <b>Live Metrics</b> (second-by-second stream, free, great during a deployment), <b>Availability tests</b> (a probe from Azure locations hits your URL every 5 minutes; use the Standard test, classic ping tests are being retired), <b>Application Map</b> (auto-drawn dependency graph), <b>Smart detection</b> (anomalies).</p>` },
    { h: 'Sampling and itemCount', p: `
      <p>At high traffic, sending every request is expensive. <b>Sampling</b> keeps a percentage (for example 10%) and records how many real items each kept row stands for in <code>itemCount</code> (a 10% sample gives <code>itemCount = 10</code>). Related items (a request and its dependencies) are kept or dropped together, so traces stay whole.</p>
      <ul>
        <li><b>Adaptive sampling</b> (default in some SDKs) changes the rate to hold a target volume. <b>Fixed-rate</b> is predictable. In OpenTelemetry use a <code>traces_per_second</code> or ratio sampler.</li>
        <li><b>Wrong:</b> <code>requests | count</code> after sampling gives 10% of the truth. <b>Right:</b> <code>summarize sum(itemCount)</code> (workspace tables: <code>ItemCount</code>).</li>
        <li><b>Risk:</b> a rare failure (1 in 5,000) can disappear completely at 5% sampling. Fix: keep 100% of failures and slow calls with a custom sampler/processor, and sample only the successful, fast, repetitive traffic.</li>
        <li>Metrics emitted by the SDK are pre-aggregated and <b>not</b> reduced by sampling, so dashboards from standard metrics stay accurate.</li>
      </ul>` },
    { h: 'What it costs: you pay per GB', p: `
      <p>The workspace bills mainly for <b>data ingested</b>. Rough list prices (USD, region dependent, check the calculator):</p>
      <table><tr><th>Item</th><th>About</th><th>Notes</th></tr>
      <tr><td>Analytics logs, pay-as-you-go</td><td>$2.3–2.8 per GB</td><td>Full KQL, alerts, 30 days retention included (90 for Application Insights tables)</td></tr>
      <tr><td>Commitment tiers</td><td>100 GB/day ≈ $2/GB, bigger tiers cheaper</td><td>Fixed daily fee for a volume; you pay it even if you send less; extra GB billed at the tier rate</td></tr>
      <tr><td>Basic logs</td><td>about $0.5–0.65 per GB</td><td>For high-volume debug logs. Limited KQL, no alerts, 30 days, a small per-GB query charge. Only some tables.</td></tr>
      <tr><td>Auxiliary logs</td><td>about $0.05–0.1 per GB</td><td>Cheapest tier for rarely-read data (compliance, raw network flows); slower queries, limited KQL. Check supported tables.</td></tr>
      <tr><td>Retention beyond the free period</td><td>about $0.10 per GB per month</td><td>Interactive retention up to 2 years; <b>total retention</b> (archive) up to 12 years, cheaper, query via search jobs/restore</td></tr></table>
      <p><b>Where the money usually goes:</b> verbose debug/trace logs left on in production, <code>AzureDiagnostics</code> from firewalls or Front Door at full detail, container stdout, and dependency calls to a chatty database (one request = 40 SQL dependency rows).</p>
      <p><b>The daily cap:</b> you can set a GB/day cap on a workspace. When it is reached, <b>ingestion stops until the next reset</b>, so you lose exactly the data you wanted during an incident. Use it for dev/test, and in production prefer a <b>budget alert</b> plus an alert on ingestion volume. Some data (security solutions, the Application Insights billing data) is exempt.</p>` },
    { h: 'A sane cost-control routine', p: `
      <ol>
        <li>In the workspace, run <code>Usage | where IsBillable | summarize GB = sum(Quantity)/1000 by DataType | sort by GB desc</code> every month.</li>
        <li>For the top table, find the chatty source and fix it at the source (log level, sampling, categories).</li>
        <li>Use <b>transformations</b> (data collection rules, workspace transform) to drop columns or rows before storage, e.g. health-check requests.</li>
        <li>Move verbose tables to Basic or Auxiliary. Archive old data instead of keeping everything interactive.</li>
        <li>Share one workspace per environment/region where it makes sense: volume discounts need volume, and cross-resource queries are simpler. Split only for data residency, security boundaries or very different retention.</li>
        <li>At roughly 100 GB/day or more, switch to a commitment tier. Re-check yearly.</li>
      </ol>
      <p>Data residency: pick a workspace in <code>centralindia</code> (or <code>southindia</code>) if data must stay in India.</p>` },
    { h: 'Access, retention and what to alert on first', p: `
      <p><b>Access:</b> use Azure RBAC roles <i>Log Analytics Reader</i> / <i>Monitoring Reader</i> for viewing, <i>Log Analytics Contributor</i> for admins. For team separation use <b>resource-context</b> access (users see only logs of resources they can read) or table-level RBAC.</p>
      <p><b>Retention:</b> compliance usually asks for 90 days to 1 year of audit logs. Keep operational app data 30–90 days interactive and archive the rest.</p>
      <p><b>First five alerts for any app:</b> availability test failing, HTTP 5xx rate, response time (p95), dependency failure rate, and "no data received" (heartbeat). The next chapter shows how to build them.</p>` },
  ],
  terms: [
    ['Metric', 'A numeric value sampled over time (for example CPU %). Cheap, fast, kept 93 days.'],
    ['Log', 'A timestamped record with fields, stored in a workspace table and queried with KQL.'],
    ['Log Analytics workspace', 'The log database in Azure Monitor. Billed per GB ingested and for long retention.'],
    ['Diagnostic setting', 'A per-resource rule that sends resource logs and metrics to a workspace, storage account or Event Hub.'],
    ['Activity log', 'Subscription-level audit of control-plane operations (create, update, delete) and service health.'],
    ['Application Insights', 'Application performance monitoring feature of Azure Monitor: requests, dependencies, exceptions, traces, availability.'],
    ['OpenTelemetry', 'Vendor-neutral standard and SDKs for traces, metrics and logs. Azure Monitor has a distro that exports to Application Insights.'],
    ['operation_Id', 'The trace ID shared by all telemetry that belongs to one end-to-end request.'],
    ['Sampling', 'Keeping only a percentage of telemetry to reduce cost. Each kept item records how many it represents in <code>itemCount</code>.'],
    ['itemCount', 'Number of original items one stored row represents. Use <code>sum(itemCount)</code> for true counts.'],
    ['Live Metrics', 'A free second-by-second view of requests, failures and servers, with almost no delay and no storage.'],
    ['Availability test', 'A synthetic probe that calls your URL on a schedule from several locations and records pass/fail.'],
    ['Commitment tier', 'A fixed daily ingestion volume (100 GB/day and up) at a discounted per-GB price.'],
    ['Basic / Auxiliary logs', 'Cheaper table plans for high-volume, rarely queried data, with reduced query features.'],
    ['Data collection rule (DCR)', 'Configuration that says what data to collect, how to transform it and where to send it.'],
  ],
  links: [
    ['Azure Monitor overview', 'https://learn.microsoft.com/azure/azure-monitor/overview'],
    ['Diagnostic settings', 'https://learn.microsoft.com/azure/azure-monitor/essentials/diagnostic-settings'],
    ['Application Insights with OpenTelemetry', 'https://learn.microsoft.com/azure/azure-monitor/app/opentelemetry-enable'],
    ['Sampling in Application Insights', 'https://learn.microsoft.com/azure/azure-monitor/app/sampling'],
    ['Log Analytics workspace pricing and cost', 'https://learn.microsoft.com/azure/azure-monitor/logs/cost-logs'],
    ['Table plans: Analytics, Basic, Auxiliary', 'https://learn.microsoft.com/azure/azure-monitor/logs/data-platform-logs'],
  ],

  arch: [
    {
      id: 'telemetry', title: 'From app to workspace', vb: [360, 560],
      desc: 'A web app handles user traffic. Its SDK sends application telemetry and a diagnostic setting sends platform logs. Both land in an ingestion pipeline, then the workspace, which feeds alerts and workbooks. Every item here has a cost per GB.',
      normal: 'Normal day: both telemetry streams are ingested without delay, alerts and workbooks see all data.',
      zones: [{ label: 'Azure Monitor', x: 8, y: 150, w: 344, h: 402, tone: 'net' }],
      nodes: [
        { id: 'users', label: 'Users', sub: 'web traffic', icon: '👥', x: 180, y: 36, kind: 'source', rate: 1.6,
          info: { what: 'Real users and probes calling your app.', how: ['Availability tests add a few synthetic calls every minute'] } },
        { id: 'app', label: 'Web app', sub: 'App Service', icon: '🌐', x: 180, y: 108, conc: 8, cap: 12, fanout: true,
          info: { what: 'Serves requests. Produces two kinds of telemetry for each one: application telemetry (SDK) and platform logs (HTTP logs, audit).', see: 'app-service' } },
        { id: 'sdk', label: 'OTel SDK', sub: 'app telemetry', icon: '📡', x: 90, y: 190, conc: 8, cap: 12,
          info: { what: 'The OpenTelemetry distro inside the app. Batches requests, dependencies, exceptions and traces and sends them to the connection string endpoint.', how: ['Sampling is decided here, before data leaves the app', 'Set a cloud role name so each service shows separately'], cost: 'The SDK is free; the ingested GB is not.', breaks: ['Sampling too low hides rare failures', 'Wrong connection string: data goes to another resource or nowhere'] } },
        { id: 'diag', label: 'Diag setting', sub: 'platform logs', icon: '🧾', x: 270, y: 190, conc: 8, cap: 12,
          info: { what: 'The per-resource rule that forwards resource logs (HTTP logs, console logs, audit) to the workspace.', how: ['Create with Policy so every new resource gets one', 'Pick the category groups you will really use'], breaks: ['Missing on a resource: no logs, no alerts, no evidence in an incident'] } },
        { id: 'ingest', label: 'Ingestion', sub: 'billed per GB', icon: '📥', x: 180, y: 268, kind: 'queue', queue: true, cap: 4, qmax: 30,
          info: { what: 'The service front door of the workspace. Data usually appears within 1–5 minutes; heavy bursts can add delay.', how: ['Billing happens here: GB in = money out', 'A daily cap stops it when reached'], cost: 'Pay-as-you-go about $2.3–2.8 per GB; commitment tiers from 100 GB/day.', breaks: ['Burst of verbose logs: ingestion latency grows and the bill with it'] } },
        { id: 'ws', label: 'Workspace', sub: 'Log Analytics', icon: '🗄️', x: 180, y: 346, conc: 8, cap: 8, fanout: true,
          info: { what: 'Stores logs in tables and runs KQL. Retention is set per workspace and per table.', how: ['30 days free interactive retention (90 for Application Insights tables)', 'Optional daily cap'], cost: 'Retention beyond the free period ≈ $0.10 per GB-month.', breaks: ['Daily cap reached: new data is dropped until reset'], see: 'kql-alerts' } },
        { id: 'alerts', label: 'Alert rules', sub: 'KQL + metrics', icon: '🚨', x: 90, y: 430, conc: 8, cap: 8,
          info: { what: 'Scheduled queries run on the stored data. If a rule matches, it fires an action group.', see: 'kql-alerts' } },
        { id: 'wb', label: 'Workbooks', sub: 'dashboards', icon: '📊', x: 270, y: 430, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Saved, shareable reports built on KQL and metrics.' } },
        { id: 'ag', label: 'Action group', sub: 'mail · SMS · Teams', icon: '📣', x: 90, y: 510, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Who gets told and how.', see: 'kql-alerts' } },
      ],
      links: [
        { from: 'users', to: 'app', label: 'HTTPS' },
        { from: 'app', to: 'sdk', label: 'spans, logs' },
        { from: 'app', to: 'diag', label: 'platform logs' },
        { from: 'sdk', to: 'ingest', label: 'OTel export' },
        { from: 'diag', to: 'ingest', label: 'diag setting' },
        { from: 'ingest', to: 'ws' },
        { from: 'ws', to: 'alerts' },
        { from: 'ws', to: 'wb' },
        { from: 'alerts', to: 'ag', label: 'fires' },
      ],
      scenarios: [
        { id: 'spike', label: 'Ingestion spike ×3', load: 3, desc: '<b>A debug flag is left on, or traffic triples.</b> Telemetry triples, the <b>ingestion queue fills</b> (data arrives late, alerts are delayed) and the monthly bill triples too. Fix at the source: log level, sampling, a transformation that drops noisy rows. Check the <code>Usage</code> table.' },
        { id: 'sampled', label: 'Sampled to 10%', load: 0.3, desc: '<b>Sampling is on.</b> Ingestion is nearly idle and cost falls sharply. But a failure that happens once in thousands of requests may not appear in the sample at all, and <code>count()</code> now under-reports. Keep 100% of failures and use <code>sum(itemCount)</code>.' },
        { id: 'nodiag', label: 'Diag setting missing', down: ['diag'], desc: '<b>The resource has no diagnostic setting.</b> Platform logs fail to reach the pipeline (red). The dashboards look quiet, but they are blind: no HTTP logs, no audit. Fix with an Azure Policy that deploys settings automatically.' },
        { id: 'cap', label: 'Daily cap reached', down: ['ws'], desc: '<b>The workspace stopped ingesting because of the daily cap.</b> Data piles up at the front door (in real life it is dropped), and alerts that depend on it go silent in the middle of an incident. Prefer a budget alert over a hard cap in production.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Follow one request through telemetry', diagram: 'telemetry',
      steps: [
        { t: 'A user calls the app', links: ['users>app'], d: '<p>The app gets an HTTP request. If no <code>traceparent</code> header arrives, the SDK creates a new trace ID: this is <code>operation_Id</code>.</p>' },
        { t: 'The SDK records spans and logs', links: ['app>sdk'], d: '<p>The request becomes a <b>request</b> row; each SQL or HTTP call becomes a <b>dependency</b> row; exceptions and your <code>logger</code> lines become <b>exception</b> and <b>trace</b> rows. All carry the same operation ID.</p>', tip: 'Log the business key (booking ID) as a custom dimension so support can search by it.' },
        { t: 'Sampling decides what to keep', nodes: ['sdk'], d: '<p>Kept items get <code>itemCount</code> = 1 divided by the sampling ratio. Failures should be kept at 100% with a custom rule.</p>', warn: 'Counting rows with <code>count()</code> on sampled data under-reports.' },
        { t: 'The platform logs follow a second path', links: ['app>diag'], d: '<p>The diagnostic setting forwards resource logs such as <code>AppServiceHTTPLogs</code> or audit logs. These are not sampled; every line is billed.</p>' },
        { t: 'Both streams are ingested', links: ['sdk>ingest', 'diag>ingest'], d: '<p>Data is batched, compressed and posted over HTTPS to the ingestion endpoint. Billing counts uncompressed GB. Typical delay is a few minutes.</p>' },
        { t: 'Stored in the workspace', links: ['ingest>ws'], d: '<p>Rows land in tables (<code>AppRequests</code>, <code>AppDependencies</code>, <code>AppServiceHTTPLogs</code>) and are queryable with KQL.</p>' },
        { t: 'Alerts and workbooks use the same data', links: ['ws>alerts', 'ws>wb', 'alerts>ag'], d: '<p>Scheduled queries run every 1–15 minutes. If a rule matches, its action group sends mail, SMS, Teams or opens an ITSM ticket. Workbooks render the same queries for people.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Where to send what. Mixing destinations is normal: hot data in the workspace, cold data in storage.',
    cols: ['', 'Workspace (Analytics)', 'Workspace (Basic / Auxiliary)', 'Storage account', 'Event Hubs', 'Metrics only'],
    rows: [
      ['Query', 'Full KQL, fast', 'Limited KQL, per-GB scan charge', 'None (read files, or ingest later)', 'Stream to another tool', 'Metrics Explorer'],
      ['Alerts', 'Yes (log alerts)', 'No', 'No', 'In the receiving tool', 'Yes (metric alerts, fast)'],
      ['Cost per GB', 'About $2.3–2.8', 'About $0.05–0.65', 'About $0.02 per GB-month', 'TU-hour based', 'Free'],
      ['Retention', '30–730 days + archive', 'Short, then archive', 'Any, with lifecycle rules', 'Hours to days', '93 days'],
      ['Best for', 'App telemetry, security, audit you query', 'Verbose debug, flow logs', 'Compliance archive', 'SIEM / third-party tools', 'Simple health and autoscale'],
    ],
    best: [
      { name: 'Workspace + Application Insights', when: 'Every production app. Start here, use sampling and a sensible retention.' },
      { name: 'Basic or Auxiliary tables', when: 'High-volume data you read only when investigating (container stdout, network flow logs).' },
      { name: 'Storage account archive', when: 'You must keep logs for years but almost never query them.' },
      { name: 'Event Hubs', when: 'A central SOC or another observability tool needs the stream.' },
      { name: 'Metrics alerts only', when: 'Small apps: CPU, 5xx and queue length cover most needs for free.' },
    ],
  },
  decide: {
    title: 'How should I collect and store this data?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a number you only want to chart or alert on (CPU, queue length, 5xx count)?', a: [['Yes', 'rMetric'], ['No, it is event data / text', 'q2']] },
      q2: { q: 'Do you need to query it often or alert on it?', a: [['Yes', 'q3'], ['Rarely, only in investigations or audits', 'q4']] },
      q3: { q: 'Is the volume above ~100 GB per day?', a: [['Yes', 'rCommit'], ['No', 'rStd']] },
      q4: { q: 'Must you keep it for more than 1–2 years for compliance?', a: [['Yes', 'rArchive'], ['No', 'rBasic']] },
      rMetric: { r: 'Platform metrics + metric alerts', why: 'Free, one-minute data, 93 days, fastest alerts. No diagnostic setting needed.' },
      rStd: { r: 'Workspace, Analytics plan (pay-as-you-go)', why: 'Full KQL and alerts. Add sampling and transformations to control GB.' },
      rCommit: { r: 'Workspace with a commitment tier', why: 'At 100 GB/day and above the tier price is lower per GB. Review yearly.' },
      rBasic: { r: 'Basic or Auxiliary table plan', why: 'Pennies per GB, queryable when needed. Move the rare hot subset to Analytics with a transformation.' },
      rArchive: { r: 'Workspace archive (total retention) or Storage account', why: 'Cheapest long-term. Use search jobs / restore, or read files directly.' },
    },
  },

  cost: {
    intro: 'Monthly ingestion cost for the same volume under three strategies. Prices are approximate list prices and editable. Pay-as-you-go uses about $2.50 per GB.',
    inputs: [
      { id: 'gb', label: 'Telemetry ingested per day', min: 1, max: 500, val: 20, log: true, unit: 'GB/day' },
      { id: 'verbose', label: 'Share that is verbose debug data', min: 0, max: 90, val: 60, unit: '%' },
      { id: 'ret', label: 'Months of retention kept beyond the free 1 month', min: 0, max: 24, val: 2, unit: 'months' },
    ],
    plans: [
      { name: 'Everything in Analytics (pay-as-you-go)', note: 'simple, no tuning', items: [
        { label: 'Ingestion', unit: 'GB', price: 2.50, qty: v => v.gb * 30 },
        { label: 'Extra retention (average stored)', note: 'about $0.10 per GB-month', unit: 'GB-month', price: 0.10, qty: v => v.gb * 30 * v.ret },
      ] },
      { name: 'Split: verbose to Basic', note: 'verbose share on the Basic plan, rest in Analytics', items: [
        { label: 'Analytics ingestion', unit: 'GB', price: 2.50, qty: v => v.gb * 30 * (1 - v.verbose / 100) },
        { label: 'Basic ingestion', note: 'about $0.55 per GB', unit: 'GB', price: 0.55, qty: v => v.gb * 30 * v.verbose / 100 },
        { label: 'Basic query scans (assume 10% scanned)', note: 'about $0.006 per GB scanned', unit: 'GB', price: 0.006, qty: v => v.gb * 30 * v.verbose / 100 * 0.1 },
        { label: 'Extra retention on Analytics part', unit: 'GB-month', price: 0.10, qty: v => v.gb * 30 * (1 - v.verbose / 100) * v.ret },
      ] },
      { name: 'Commitment tier (100 GB/day)', note: 'pays for 100 GB/day even if you send less', items: [
        { label: 'Tier fee, 100 GB/day at about $1.96 per GB', unit: 'GB', price: 1.96, qty: v => Math.max(100, v.gb) * 30 },
        { label: 'Extra retention', unit: 'GB-month', price: 0.10, qty: v => v.gb * 30 * v.ret },
      ] },
    ],
    tips: [
      'The cheapest GB is the one you never send. Fix log levels and sampling before you buy a tier.',
      'Commitment tiers pay off only when you really ingest near the tier size every day. Below ~70 GB/day, pay-as-you-go plus tuning usually wins.',
      'Basic and Auxiliary plans cannot drive alerts. Keep alert-relevant data in Analytics, or derive a small summary table.',
      'Dev and test workspaces: short retention and a daily cap are fine; the cap is dangerous only in production.',
      'Ingestion is billed on every workspace separately. Fewer, shared workspaces get the volume discount.',
    ],
  },

  build: {
    intro: 'Create a workspace-based Application Insights resource with sensible cost controls, send App Service logs through a diagnostic setting, and alert when ingestion looks abnormal.',
    arch: 'Workspace <code>log-shop-prod</code> (30 days, 5 GB/day cap in dev only) ← Application Insights <code>appi-shop-prod</code> ← web app <code>app-shop-prod</code> via the OpenTelemetry distro and a diagnostic setting.',
    steps: [
      { t: 'Create the Log Analytics workspace', d: 'Region in India, pay-as-you-go, 30-day retention. Add a daily cap only for non-production.',
        portal: '1. Portal → <b>Log Analytics workspaces → Create</b>.\n2. Resource group <code>rg-shop-prod</code>, name <code>log-shop-prod</code>, region <b>Central India</b>.\n3. After creation: <b>Usage and estimated costs → Data Retention</b> = 30 days; for dev set <b>Daily cap</b> = 5 GB.',
        cli: 'az group create -n rg-shop-prod -l centralindia\naz monitor log-analytics workspace create -g rg-shop-prod -n log-shop-prod \\\n  -l centralindia --sku PerGB2018 --retention-time 30\n# dev only: daily cap in GB\n# az monitor log-analytics workspace update -g rg-shop-dev -n log-shop-dev --quota 5',
        bicep: "param location string = resourceGroup().location\n\nresource law 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {\n  name: 'log-shop-prod'\n  location: location\n  properties: {\n    sku: { name: 'PerGB2018' }\n    retentionInDays: 30\n    // dev only: workspaceCapping: { dailyQuotaGb: 5 }\n  }\n}" },
      { t: 'Create workspace-based Application Insights', d: 'Point it at the workspace. Its data then shows up in <code>AppRequests</code> and friends.',
        portal: '1. <b>Application Insights → Create</b>, same resource group and region.\n2. Resource mode <b>Workspace-based</b>, pick <code>log-shop-prod</code>.\n3. Copy the <b>Connection String</b> from the Overview page.',
        cli: 'az extension add -n application-insights --only-show-errors\nWS_ID=$(az monitor log-analytics workspace show -g rg-shop-prod -n log-shop-prod --query id -o tsv)\naz monitor app-insights component create --app appi-shop-prod -g rg-shop-prod \\\n  -l centralindia --kind web --workspace $WS_ID\naz monitor app-insights component show --app appi-shop-prod -g rg-shop-prod \\\n  --query connectionString -o tsv',
        bicep: "resource appi 'Microsoft.Insights/components@2020-02-02' = {\n  name: 'appi-shop-prod'\n  location: location\n  kind: 'web'\n  properties: {\n    Application_Type: 'web'\n    WorkspaceResourceId: law.id\n    IngestionMode: 'LogAnalytics'\n  }\n}\n\noutput connectionString string = appi.properties.ConnectionString" },
      { t: 'Instrument the app with OpenTelemetry', d: 'One call at start-up. The connection string comes from an app setting, not from code. Keep 100% of failures with a sampler if you lower the rate.',
        cli: 'az webapp config appsettings set -g rg-shop-prod -n app-shop-prod --settings \\\n  APPLICATIONINSIGHTS_CONNECTION_STRING="<connection-string>" \\\n  OTEL_SERVICE_NAME=shop-web \\\n  OTEL_TRACES_SAMPLER=parentbased_traceidratio OTEL_TRACES_SAMPLER_ARG=0.2',
        code: "# pip install azure-monitor-opentelemetry\nfrom azure.monitor.opentelemetry import configure_azure_monitor\nimport logging\n\n# reads APPLICATIONINSIGHTS_CONNECTION_STRING and the OTEL_* settings\nconfigure_azure_monitor(logger_name='shop')\nlog = logging.getLogger('shop')\n\ndef place_order(order):\n    # business key as an attribute so you can search by it later\n    log.info('placing order', extra={'order_id': order.id})\n    ..." },
      { t: 'Send platform logs with a diagnostic setting', d: 'Use the category group, and resource-specific tables where offered.',
        portal: '1. Open the web app → <b>Monitoring → Diagnostic settings → Add diagnostic setting</b>.\n2. Tick <b>allLogs</b> (or just HTTP logs and console logs) and <b>AllMetrics</b>.\n3. Destination: <b>Send to Log Analytics workspace</b> → <code>log-shop-prod</code>.',
        cli: 'APP_ID=$(az webapp show -g rg-shop-prod -n app-shop-prod --query id -o tsv)\naz monitor diagnostic-settings create --name to-law --resource $APP_ID \\\n  --workspace $WS_ID \\\n  --logs \'[{"categoryGroup":"allLogs","enabled":true}]\' \\\n  --metrics \'[{"category":"AllMetrics","enabled":true}]\'',
        bicep: "resource web 'Microsoft.Web/sites@2023-12-01' existing = { name: 'app-shop-prod' }\n\nresource diag 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {\n  name: 'to-law'\n  scope: web\n  properties: {\n    workspaceId: law.id\n    logs: [ { categoryGroup: 'allLogs', enabled: true } ]\n    metrics: [ { category: 'AllMetrics', enabled: true } ]\n  }\n}" },
      { t: 'Move a verbose table to the Basic plan', d: 'Only for tables that support it (for example <code>ContainerLogV2</code>). Alerts cannot run on it.',
        cli: 'az monitor log-analytics workspace table update -g rg-shop-prod \\\n  --workspace-name log-shop-prod -n ContainerLogV2 --plan Basic\n# keep 1 year in cheap archive\naz monitor log-analytics workspace table update -g rg-shop-prod \\\n  --workspace-name log-shop-prod -n AppTraces --total-retention-time 365' },
      { t: 'Watch your own bill with a query', d: 'Run weekly, or turn it into an alert. Answers "what is eating the GB?".',
        code: "Usage\n| where TimeGenerated > ago(30d) and IsBillable == true\n| summarize GB = sum(Quantity) / 1000 by DataType, bin(TimeGenerated, 1d)\n| render columnchart\n\n// yesterday vs the 7-day average, by table\nUsage\n| where TimeGenerated > ago(8d) and IsBillable == true\n| summarize GB = sum(Quantity) / 1000 by DataType, Day = startofday(TimeGenerated)\n| summarize Yesterday = sumif(GB, Day == startofday(ago(1d))), Avg7 = avgif(GB, Day < startofday(ago(1d))) by DataType\n| where Yesterday > 1.5 * Avg7 and Yesterday > 1\n| order by Yesterday desc" },
    ],
    verify: [
      'In the app, open a page; within ~5 minutes <code>AppRequests | take 10</code> returns rows with your <code>cloud_RoleName</code>.',
      '<code>AppServiceHTTPLogs | take 10</code> returns rows, proving the diagnostic setting works.',
      'Open <b>Live Metrics</b> while you click around: requests appear within seconds.',
      'The <code>Usage</code> query above lists tables with GB per day; none is a surprise.',
    ],
  },

  pitfalls: [
    { t: 'No diagnostic setting', symptom: 'An incident happens and the workspace has no rows for that resource.', cause: 'Resource logs are off by default and nobody created a diagnostic setting.', fix: 'Deploy settings with Azure Policy (DeployIfNotExists) and in your Bicep modules. Alert on "no data" for key tables.' },
    { t: 'Debug logging left on in production', symptom: 'Ingestion jumps 5× after a release; the bill follows.', cause: 'Log level set to Debug or Trace, or an SDK logs every SQL command.', fix: 'Set levels per environment, add a Usage-based alert, and use a transformation to drop noise.' },
    { t: 'Counting sampled data with count()', symptom: 'Dashboard shows 1,000 requests, the load balancer says 10,000.', cause: 'Adaptive sampling keeps 10%; <code>count()</code> counts rows.', fix: 'Use <code>sum(itemCount)</code> (<code>ItemCount</code> in workspace tables) or SDK metrics.' },
    { t: 'Sampling hides the rare failure', symptom: 'Customers report errors; Application Insights shows none.', cause: 'Low fixed sampling dropped them.', fix: 'Keep all failed and slow requests, sample only successes; confirm with the platform 5xx metric.' },
    { t: 'Daily cap in production', symptom: 'Midway through an outage, logs stop at 14:20.', cause: 'The cap was reached by the very spike you wanted to investigate.', fix: 'Remove the production cap; alert on ingestion rate and budget instead.' },
    { t: 'One workspace per app', symptom: 'Fifty tiny workspaces, no volume discount, hard cross-app queries.', cause: 'Each team created its own.', fix: 'Central workspace per environment and region, with resource-context RBAC. Query across with <code>workspace()</code> when needed.' },
    { t: 'Classic or connection-less setups', symptom: 'Telemetry stops after a platform change.', cause: 'Old instrumentation-key-only or classic resources.', fix: 'Migrate to workspace-based resources and connection strings.' },
    { t: 'Everything is Analytics for years', symptom: 'Storage line grows every month.', cause: 'Retention set to 2 years interactive on all tables.', fix: 'Short interactive retention, archive tier for long-term, Basic/Auxiliary for bulky tables.' },
  ],

  checklist: [
    'One workspace per environment and region; workspace-based Application Insights.',
    'Diagnostic settings on every production resource, enforced by Azure Policy.',
    'OpenTelemetry distro on every app, with cloud role name and business keys logged.',
    'Sampling tuned so failures are never dropped; teams know to use <code>sum(itemCount)</code>.',
    'Retention and archive chosen per table from real requirements.',
    'Monthly review of the <code>Usage</code> table; alert when ingestion exceeds 1.5× normal.',
    'No daily cap in production; a cap or short retention in dev/test.',
    'Availability tests and a "no data" alert for each critical app.',
    'Access via RBAC (Log Analytics Reader, resource-context) instead of shared keys.',
  ],
  quiz: [
    { q: 'You enabled Application Insights sampling at 10%. How do you count real requests?', a: ['requests | count', 'requests | summarize sum(itemCount)', 'Multiply count by 2', 'You cannot'], c: 1, why: 'Each kept row records how many originals it represents in itemCount.' },
    { q: 'A new Key Vault shows nothing in your workspace. Most likely reason?', a: ['The workspace is full', 'No diagnostic setting on the vault', 'Logs take a week', 'Key Vault has no logs'], c: 1, why: 'Resource logs flow only after a diagnostic setting is created.' },
    { q: 'Which is the cheapest place for verbose logs you rarely query?', a: ['Analytics plan with 2 years retention', 'Basic or Auxiliary plan', 'Application Insights live metrics', 'Activity log'], c: 1, why: 'Basic and Auxiliary plans cost a fraction per GB but have limited query and no alerts.' },
    { q: 'What happens when a workspace reaches its daily cap?', a: ['Data is compressed', 'Ingestion stops until reset', 'Retention doubles', 'The bill is capped and nothing else changes'], c: 1, why: 'New data is dropped until the next daily reset, which can blind you during an incident.' },
    { q: 'Which ID lets you follow one request across web, API and worker?', a: ['session_Id', 'operation_Id', 'itemCount', 'cloud_RoleName'], c: 1, why: 'operation_Id (trace ID) is shared by all telemetry of one end-to-end operation.' },
    { q: 'For a simple CPU or 5xx alert on a web app, what is the cheapest and fastest signal?', a: ['A log query alert', 'A platform metric alert', 'An availability test only', 'Event Hubs'], c: 1, why: 'Platform metrics are free, one-minute data and metric alerts evaluate quickly.' },
  ],
});

BOOK.add({
  id: 'kql-alerts', part: 10, order: 2, icon: '🚨', minutes: 40,
  title: 'KQL, alerts & dashboards',
  tagline: 'Ask your logs real questions, alert on what matters, and avoid the 3 a.m. alert storm.',
  summary: '<b>KQL (Kusto Query Language)</b> is the query language of Log Analytics and Application Insights. It reads like a pipeline: start with a table, then filter, group and shape it. On top of KQL sit <b>alert rules</b> that call <b>action groups</b> (mail, SMS, Teams, ticket), and <b>workbooks</b> that turn the same queries into shared dashboards.',
  analogy: 'KQL is a conveyor belt in a sorting factory: the table is a pile of parcels on the belt, and each <code>|</code> is a station that removes, groups or labels parcels. An alert rule is a guard who looks at the belt every few minutes and rings a bell. The action group is the list of people the bell is connected to. Too many bells and nobody listens any more.',
  points: [
    'A KQL query is <b>table | step | step</b>. Always filter on time and on columns first; it is faster and cheaper to scan.',
    'Learn eight verbs: <code>where, summarize, bin, extend, project, join, make-series, render</code>. They cover 90% of real work.',
    '<code>has</code> matches whole terms and uses the index (fast). <code>contains</code> matches any substring and scans (slow). Prefer <code>has</code>.',
    '<b>Metric alerts</b> are fast and cheap; <b>log alerts</b> are flexible but delayed by ingestion and cost per rule per evaluation.',
    'An <b>action group</b> is reusable and decides who is told. A broken action group means <b>silent alerts</b>: test it.',
    'Good alerts are <b>actionable, rare and tied to user impact</b> (SLOs). Use alert processing rules to mute planned maintenance.',
  ],
  read: [
    { h: 'KQL in ten minutes', p: `
      <p>Run queries in the portal under <b>Logs</b> on a workspace or Application Insights resource. Pick the time range at the top or use <code>where TimeGenerated &gt; ago(1h)</code>.</p>
      <table><tr><th>Verb</th><th>Does</th><th>Example</th></tr>
      <tr><td><code>where</code></td><td>Keep rows that match</td><td><code>where Success == false</code></td></tr>
      <tr><td><code>summarize</code></td><td>Group and aggregate (count, sum, avg, percentile, dcount)</td><td><code>summarize count() by Name</code></td></tr>
      <tr><td><code>bin</code></td><td>Round a value to buckets, usually time</td><td><code>by bin(TimeGenerated, 5m)</code></td></tr>
      <tr><td><code>extend</code></td><td>Add a calculated column</td><td><code>extend ErrPct = 100.0 * Failed / Total</code></td></tr>
      <tr><td><code>project</code></td><td>Keep (or rename) only some columns</td><td><code>project TimeGenerated, Name, DurationMs</code></td></tr>
      <tr><td><code>join</code></td><td>Combine two tables on a key</td><td><code>join kind=inner (...) on OperationId</code></td></tr>
      <tr><td><code>make-series</code></td><td>Build a continuous time series with gaps filled</td><td><code>make-series c=count() on TimeGenerated step 5m</code></td></tr>
      <tr><td><code>render</code></td><td>Draw a chart</td><td><code>render timechart</code></td></tr>
      <tr><td><code>top / take</code></td><td>Biggest N / any N rows</td><td><code>top 10 by count_ desc</code></td></tr>
      <tr><td><code>let</code></td><td>Name a value or sub-query</td><td><code>let window = 1h;</code></td></tr></table>
      <p><b>Reading tip:</b> <code>summarize</code> output columns get automatic names such as <code>count_</code> and <code>avg_DurationMs</code>; give your own names with <code>Total = count()</code>.</p>` },
    { h: 'has vs contains, and other speed rules', p: `
      <ul>
        <li><b><code>has</code></b> looks for a whole term (words split on punctuation/spaces) using the term index. <code>Message has "timeout"</code> is fast. <b><code>contains</code></b> looks for any substring, so it scans every character: use only if you must match a partial word. Case-sensitive versions: <code>has_cs</code>, <code>contains_cs</code>. <code>==</code> is fastest for exact values.</li>
        <li>Filter time first, then the most selective column, then the heavy steps (<code>join</code>, <code>parse</code>, <code>regex</code>).</li>
        <li><code>project</code> only the columns you need before <code>join</code>; put the smaller table on the left.</li>
        <li><b>Reserved words:</b> if a column is named like a keyword (<code>type</code>, <code>by</code>, <code>count</code>), write it as <code>['type']</code> or <code>["by"]</code>. String literals use double or single quotes; verbatim with <code>@'C:\\path'</code>.</li>
        <li>Case matters for table and column names (<code>AppRequests</code> not <code>apprequests</code>) and for <code>==</code> on strings. Use <code>=~</code> for case-insensitive equality.</li>
        <li>Never run unbounded queries on huge tables from a dashboard that refreshes every minute; scanned GB is real work, and Basic tables charge for it.</li>
      </ul>` },
    { h: 'Ten queries every team needs', p: `
      <p>They are in the Build section as copy-paste code. Workspace-based table names are used (<code>AppRequests</code>, <code>AppDependencies</code>, <code>AppExceptions</code>, <code>AppTraces</code>). In the Application Insights <b>Logs</b> blade the classic names (<code>requests</code>, <code>dependencies</code>) and columns (<code>operation_Id</code>, <code>success</code>, <code>itemCount</code>) also work.</p>
      <ol>
        <li>Failed requests by operation</li><li>Slowest operations (p95)</li><li>Dependency failures by target</li><li>Top exceptions</li><li>End-to-end trace by operation ID</li><li>Error rate per 5 minutes (chart)</li><li>True counts with <code>sum(ItemCount)</code></li><li>Service Bus metrics: active and dead-lettered messages</li><li>Missing heartbeat: apps that stopped reporting</li><li>Ingestion by table (cost)</li>
      </ol>` },
    { h: 'Alert types and when to use each', p: `
      <table><tr><th>Type</th><th>Evaluates</th><th>Latency</th><th>Use for</th><th>Cost (about)</th></tr>
      <tr><td><b>Metric alert</b></td><td>Platform or custom metrics</td><td>1–5 minutes</td><td>CPU, 5xx, queue length, DTU, availability %</td><td>$0.10 per time series per month</td></tr>
      <tr><td><b>Log search alert</b></td><td>A KQL query on a schedule (1 min to 1 day)</td><td>Ingestion delay (2–5 min) + schedule</td><td>Business rules: "more than 5 failed payments in 10 minutes"</td><td>About $0.5–1.5 per rule per month, higher at 1-minute frequency</td></tr>
      <tr><td><b>Activity log alert</b></td><td>Control-plane events</td><td>Minutes</td><td>Resource deleted, role assigned, Service Health incident</td><td>Free</td></tr>
      <tr><td><b>Availability test alert</b></td><td>Synthetic test result</td><td>5 minutes</td><td>"Site unreachable from 2 of 5 locations"</td><td>Test cost + rule</td></tr>
      <tr><td><b>Prometheus / smart detection</b></td><td>Containers, anomalies</td><td>Varies</td><td>AKS, failure anomalies</td><td>Varies</td></tr></table>
      <p><b>Static vs dynamic thresholds:</b> a static threshold ("CPU &gt; 85% for 10 min") is simple and predictable. A <b>dynamic threshold</b> learns the normal pattern of a metric (daily and weekly seasonality) and alerts on deviation; use it for traffic that varies (requests, response time), not for hard limits (disk 95%).</p>
      <p><b>Severity:</b> 0 critical (outage) to 4 verbose. Sev 0–1 wake someone; sev 2–3 become tickets; sev 4 is a dashboard.</p>` },
    { h: 'Action groups, processing rules and avoiding alert fatigue', p: `
      <p>An <b>action group</b> is a list of receivers: email, SMS, voice, push (Azure mobile app), webhook, Azure Function, <b>Logic App</b> (best way to post to Teams or call any API), ITSM connector, Event Hub, Runbook. Use the <b>common alert schema</b> so every alert has the same JSON. One group per audience (<code>ag-oncall-platform</code>), reused by many rules. Limits to know: SMS and voice calls are rate limited per number, so send storms by Teams/ticket, not by SMS.</p>
      <p><b>Alert processing rules</b> sit between a fired alert and its action group. Use them to <b>suppress</b> notifications during planned maintenance, route by tag (<code>env=prod</code>), or add a group to everything in a subscription, without editing every rule.</p>
      <p><b>Alert fatigue checklist:</b></p>
      <ul>
        <li>Every alert needs an owner, a runbook link and a clear "so what?". If the answer is "nothing, ignore it", delete the alert.</li>
        <li>Alert on <b>symptoms</b> users feel (error rate, latency, failed bookings), not on every cause (CPU 71%).</li>
        <li>Use a window and a count: "failures &gt; 5% over 10 minutes", not "one failure".</li>
        <li>Turn on <b>auto-resolve</b> and <b>alert state</b> tracking; for log alerts, group by key (<code>Name</code>) and use "<i>number of violations</i>" so one bad operation does not make 200 alerts.</li>
        <li>Use <b>dynamic thresholds</b> for seasonal metrics; use <b>maintenance suppression</b> for deployments.</li>
        <li>Review monthly: top 5 noisiest rules, fix or delete.</li>
      </ul>` },
    { h: 'Workbooks, dashboards and SLOs', p: `
      <p><b>Workbooks</b> combine text, parameters (time range, subscription), KQL charts and metrics into an interactive page; they are shareable and stored as resources (Bicep-able). <b>Azure dashboards</b> pin tiles. <b>Azure Managed Grafana</b> suits teams already using Grafana or Prometheus. Start with the built-in <b>Insights</b> pages (Application Insights, Service Bus, SQL, Container insights), then build one workbook per service: health, traffic, errors, latency, dependencies.</p>
      <p><b>SLO thinking:</b> choose an <b>SLI</b> (the measurement, e.g. share of requests answered successfully under 1 second) and an <b>SLO</b> (the target, e.g. 99.9% over 30 days). The <b>error budget</b> is what is left: 99.9% of 30 days allows about 43 minutes of failure. Alert on the <b>burn rate</b>: if you are spending the budget 14× faster than allowed over 1 hour (and also over 5 minutes), page someone; if 2× over 6 hours, open a ticket. This replaces dozens of low-level alerts with a few that match real user pain.</p>
      <table><tr><th>SLO (30 days)</th><th>Allowed downtime</th></tr>
      <tr><td>99%</td><td>about 7 h 18 min</td></tr><tr><td>99.9%</td><td>about 43 min</td></tr><tr><td>99.95%</td><td>about 22 min</td></tr><tr><td>99.99%</td><td>about 4 min</td></tr></table>` },
  ],
  terms: [
    ['KQL', 'Kusto Query Language: the pipeline-style query language for Azure Monitor logs, Data Explorer and Resource Graph.'],
    ['summarize', 'KQL operator that groups rows and computes aggregates such as count, sum, avg, percentile.'],
    ['bin()', 'Rounds a value down to a bucket size; <code>bin(TimeGenerated, 5m)</code> makes 5-minute time buckets.'],
    ['has / contains', '<code>has</code> matches a whole term using an index (fast); <code>contains</code> matches any substring (slow scan).'],
    ['make-series', 'Creates a regular time series with empty buckets filled with zero, needed for gaps and anomaly functions.'],
    ['Log search alert', 'Alert rule that runs a KQL query on a schedule and fires when the result meets a condition.'],
    ['Metric alert', 'Alert on a platform or custom metric value over a time window; fast and cheap.'],
    ['Action group', 'Reusable list of notification and automation receivers (mail, SMS, webhook, Logic App, ITSM).'],
    ['Alert processing rule', 'A rule that modifies alerts after they fire: suppress notifications, add action groups, scope by tag or time.'],
    ['Dynamic threshold', 'A threshold learned from the metric\'s history, adapting to daily and weekly patterns.'],
    ['Common alert schema', 'One standard JSON format for all alert types, easier to parse in Logic Apps and webhooks.'],
    ['Workbook', 'Interactive, shareable report made of text, parameters and KQL or metric visuals.'],
    ['SLI / SLO', 'Service level indicator (what you measure) and objective (the target for it).'],
    ['Error budget', 'The amount of unreliability allowed by the SLO, for example 0.1% of requests per month.'],
    ['Burn rate', 'How fast the error budget is being consumed compared to the allowed pace.'],
  ],
  links: [
    ['KQL overview', 'https://learn.microsoft.com/azure/data-explorer/kusto/query/'],
    ['Log Analytics tutorial', 'https://learn.microsoft.com/azure/azure-monitor/logs/log-analytics-tutorial'],
    ['Alerts overview', 'https://learn.microsoft.com/azure/azure-monitor/alerts/alerts-overview'],
    ['Action groups', 'https://learn.microsoft.com/azure/azure-monitor/alerts/action-groups'],
    ['Alert processing rules', 'https://learn.microsoft.com/azure/azure-monitor/alerts/alerts-processing-rules'],
    ['Workbooks', 'https://learn.microsoft.com/azure/azure-monitor/visualize/workbooks-overview'],
  ],

  arch: [
    {
      id: 'alertpath', title: 'From telemetry to a human', vb: [360, 520],
      desc: 'Telemetry is stored in the workspace. A scheduled alert rule queries it. If the condition is true, an alert fires. A processing rule can mute it. The action group then notifies Teams, SMS and the ITSM tool. Break pieces and watch where alerts get stuck or lost.',
      normal: 'Normal day: a few alerts fire and reach all three channels quickly.',
      zones: [{ label: 'Azure Monitor', x: 8, y: 78, w: 344, h: 290, tone: 'net' }, { label: 'Humans and tools', x: 8, y: 372, w: 344, h: 140, tone: 'ext' }],
      nodes: [
        { id: 'tele', label: 'Telemetry', sub: 'failures, latency', icon: '📡', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Signals that cross a threshold: failed requests, slow calls, dead letters.' } },
        { id: 'ws', label: 'Workspace', sub: 'KQL query', icon: '🗄️', x: 180, y: 118, conc: 6, cap: 8,
          info: { what: 'The scheduled query runs here every N minutes over a time window.', how: ['Frequency 5 min, window 10 min is a common start', 'Query must finish in under 10 minutes'], cost: 'Log alert rule: about $0.5–1.5 a month at 5-minute frequency.', breaks: ['Ingestion delay: data arrives after the window closed, so the alert misses it. Use a longer window or lag.'], see: 'monitor-insights' } },
        { id: 'rule', label: 'Alert rule', sub: 'severity 2', icon: '🚨', x: 180, y: 196, conc: 4, cap: 4,
          info: { what: 'Compares the query result with the condition (for example failures &gt; 5). Fires an alert, auto-resolves when it clears.', how: ['Split by dimension (Name) to get one alert per bad operation', 'Fire only after 2 of 3 evaluations to reduce noise'], breaks: ['No dimension split: 200 failing endpoints mean 200 mails', 'Threshold too tight: flapping alerts'] } },
        { id: 'apr', label: 'Processing rule', sub: 'mute / route', icon: '🔇', x: 180, y: 274, conc: 6, cap: 10,
          info: { what: 'Applied after an alert fires: suppress during maintenance, add action groups by tag.', breaks: ['A forgotten permanent suppression rule hides real outages'] } },
        { id: 'ag', label: 'Action group', sub: 'ag-oncall', icon: '📣', x: 180, y: 346, kind: 'proc', conc: 6, cap: 10, fanout: true,
          info: { what: 'Calls every receiver in parallel. One broken receiver does not stop the others.', how: ['Use the common alert schema', 'Test action group sends a sample notification'], breaks: ['Wrong phone or mail address, expired webhook, disabled Logic App: the alert fires but nobody hears it'] } },
        { id: 'teams', label: 'Teams', sub: 'via Logic App', icon: '💬', x: 65, y: 440, kind: 'ext', w: 96, conc: 4, cap: 6,
          info: { what: 'A Logic App posts an adaptive card to the on-call channel.', see: 'logic-apps', breaks: ['Webhook or connector revoked'] } },
        { id: 'sms', label: 'SMS / voice', sub: 'on-call phone', icon: '📱', x: 180, y: 440, kind: 'ext', w: 96, conc: 3, cap: 3, maxWait: 2,
          info: { what: 'Text or voice call for severity 0–1.', how: ['Rate limited per number: about 1 SMS per minute per number'], breaks: ['Used for every alert: limit hits and the phone gets muted'] } },
        { id: 'itsm', label: 'ITSM ticket', sub: 'ServiceNow-type', icon: '🎫', x: 295, y: 440, kind: 'ext', w: 96, conc: 2, cap: 2, maxWait: 3,
          info: { what: 'Creates a ticket for follow-up and reporting. Slowest receiver; fine for non-urgent work.', breaks: ['Ticket tool slow or throttling: alerts pile up behind it'] } },
      ],
      links: [
        { from: 'tele', to: 'ws', label: 'ingested' },
        { from: 'ws', to: 'rule', label: 'query result' },
        { from: 'rule', to: 'apr', label: 'fired' },
        { from: 'apr', to: 'ag' },
        { from: 'ag', to: 'teams' }, { from: 'ag', to: 'sms' }, { from: 'ag', to: 'itsm' },
      ],
      scenarios: [
        { id: 'storm', label: 'Alert storm ×6', load: 6, desc: '<b>A bad deployment makes everything fail at once</b> and each failing operation fires its own alert. The slowest receivers (SMS, ITSM) are throttled and reject the excess (red markers). Fix with dimension splits, a single burn-rate alert, severity-based routing and a processing rule that groups by service.' },
        { id: 'agdown', label: 'Action group down', down: ['ag'], desc: '<b>The action group is misconfigured or disabled.</b> The rule fires correctly but nothing reaches Teams, SMS or the ticket tool: the alert is <b>silent</b> (lost items). Test the action group after any change and add a second independent route for sev 0.' },
        { id: 'teamsdown', label: 'Teams hook broken', down: ['teams'], desc: '<b>Only the Teams webhook is broken</b> (its red markers). SMS and ticket still arrive, so the incident is noticed, but the chat channel stays empty. Receivers in one action group are independent: use at least two kinds for important alerts.' },
        { id: 'itsmslow', label: 'ITSM slow', slow: { itsm: 0.25 }, load: 3, desc: '<b>The ticket tool is slow and traffic is up ×3.</b> The ticket tool rejects or delays what it cannot take (red markers), so incident records are missing or late even though people are paged. Slow receivers need to be asynchronous (queue in a Logic App).' },
      ],
    },
  ],

  flows: [
    {
      title: 'How one alert is born', diagram: 'alertpath',
      steps: [
        { t: 'Telemetry lands in the workspace', links: ['tele>ws'], d: '<p>Requests and failures are ingested. There is a delay of about 2–5 minutes before a row is queryable.</p>' },
        { t: 'The scheduled query runs', nodes: ['ws'], d: '<p>Every 5 minutes the rule runs a KQL query over the last 10 minutes, for example "failed requests per operation". The window should be longer than the ingestion delay.</p>', warn: 'A 1-minute window on log data often returns nothing because data has not arrived yet.' },
        { t: 'The condition is checked', links: ['ws>rule'], d: '<p>"Count &gt; 5 in 2 of the last 3 evaluations" fires the alert. Each dimension value (operation name) can make its own alert. The alert has a state: <b>New → Acknowledged → Closed</b>, and auto-resolves when the condition clears.</p>' },
        { t: 'Processing rules run', links: ['rule>apr'], d: '<p>A rule can suppress notification during Saturday maintenance or add an extra action group for tag <code>tier=critical</code>. The alert is still recorded in the alert list.</p>' },
        { t: 'The action group notifies', links: ['apr>ag', 'ag>teams', 'ag>sms', 'ag>itsm'], d: '<p>Every receiver is called in parallel with the common alert schema JSON. Logic Apps and webhooks should answer within seconds and be retried by the service on failure.</p>', tip: 'Put a runbook link and a "what to check first" line in the alert description.' },
        { t: 'A human acts and the alert closes', nodes: ['ag'], d: '<p>On-call acknowledges, investigates with the same KQL, fixes, and the next evaluation without a match auto-resolves it. Review noisy alerts weekly.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Pick the cheapest alert type that still catches the problem.',
    cols: ['', 'Metric alert', 'Log search alert', 'Activity log alert', 'Availability test', 'SLO burn-rate alert'],
    rows: [
      ['Source', 'Platform metric', 'KQL on logs', 'Control-plane events', 'Synthetic probe', 'KQL or metric ratio'],
      ['Latency to fire', '1–5 min', '5–15 min', 'Minutes', '5 min', '5 min to hours by design'],
      ['Flexibility', 'Low (dimensions only)', 'Very high', 'Fixed event filters', 'URL, status, content', 'High'],
      ['Cost', 'Very low', 'Low to medium', 'Free', 'Per test + rule', 'Low'],
      ['Good for', 'CPU, 5xx, queue depth', 'Business logic, joins, rare errors', 'Delete, role change, outage notices', 'Is the site up from outside?', 'Paging on real user impact'],
      ['Noise risk', 'Medium', 'High if not split', 'Low', 'Medium', 'Lowest'],
    ],
    best: [
      { name: 'Metric alert', when: 'Resource health numbers that exist as metrics. Default for infrastructure.' },
      { name: 'Log search alert', when: 'You need business or application logic: failure rate, specific exception, missing heartbeat.' },
      { name: 'Activity log alert', when: 'Someone deleted a resource, changed a lock, or Azure announced a service issue.' },
      { name: 'Availability test', when: 'You want an outside-in "can a user reach it" signal.' },
      { name: 'Burn-rate alert', when: 'Mature services with an SLO; replaces many symptom alerts with two or three.' },
    ],
  },
  decide: {
    title: 'Which alert should I create?', start: 'q1',
    nodes: {
      q1: { q: 'Is the thing you care about already a platform metric (CPU, 5xx, queue length, DTU)?', a: [['Yes', 'q2'], ['No, it needs log data or a calculation', 'q3']] },
      q2: { q: 'Does normal load change a lot by hour or weekday?', a: [['Yes', 'rDyn'], ['No, a fixed limit is fine', 'rStatic']] },
      q3: { q: 'Is it a control-plane event (resource deleted, role assigned, Azure incident)?', a: [['Yes', 'rAct'], ['No', 'q4']] },
      q4: { q: 'Does the service already have an SLO with an error budget?', a: [['Yes', 'rBurn'], ['No', 'rLog']] },
      rStatic: { r: 'Metric alert with a static threshold', why: 'Cheap and fast. Example: CPU &gt; 85% averaged over 10 minutes.' },
      rDyn: { r: 'Metric alert with a dynamic threshold', why: 'Learns the daily and weekly pattern. Good for request count and latency.' },
      rAct: { r: 'Activity log alert', why: 'Free and instant for deletes, role changes and Service Health.' },
      rBurn: { r: 'SLO burn-rate alert (log or metric)', why: 'Page on 14× burn over 1 h and 5 min; ticket on 2× over 6 h.' },
      rLog: { r: 'Log search alert, split by dimension', why: 'Flexible. Use a window longer than the ingestion delay and count violations, not single rows.' },
    },
  },

  cost: {
    intro: 'Alerting is cheap compared with logs, but costs add up with many rules at 1-minute frequency. Approximate monthly list prices; edit them.',
    inputs: [
      { id: 'metric', label: 'Metric alert time series (rules × resources)', min: 1, max: 1000, val: 60, log: true, unit: 'series' },
      { id: 'logrules', label: 'Log search alert rules', min: 0, max: 300, val: 20, unit: 'rules' },
      { id: 'sms', label: 'SMS / voice notifications per month', min: 0, max: 2000, val: 100, unit: 'messages' },
    ],
    plans: [
      { name: 'Mostly metric alerts', note: 'a few log rules only for business logic', items: [
        { label: 'Metric time series', note: 'about $0.10 each', unit: 'series', price: 0.10, qty: v => v.metric },
        { label: 'Log rules at 5-minute frequency', note: 'about $1.5 each', unit: 'rule', price: 1.5, qty: v => v.logrules },
        { label: 'SMS', note: 'about $0.04 each in India (varies)', unit: 'message', price: 0.04, qty: v => v.sms },
      ] },
      { name: 'Everything as log alerts at 1 minute', note: 'costly and noisy', items: [
        { label: 'Log rules, 1-minute frequency', note: 'about $3.5 each', unit: 'rule', price: 3.5, qty: v => v.logrules + v.metric / 5 },
        { label: 'SMS', unit: 'message', price: 0.04, qty: v => v.sms * 3 },
      ] },
      { name: 'Burn-rate model', note: 'few well-chosen rules', items: [
        { label: 'SLO rules (two per service)', note: 'about $1.5 each', unit: 'rule', price: 1.5, qty: v => Math.max(4, v.logrules / 4) },
        { label: 'Key metric alerts', note: 'about $0.10 each', unit: 'series', price: 0.10, qty: v => v.metric / 3 },
        { label: 'SMS', unit: 'message', price: 0.04, qty: v => v.sms / 3 },
      ] },
    ],
    tips: [
      'Alert cost is small; people cost is large. Fewer, better alerts save sleep before they save money.',
      'Make log rules 5 or 15 minutes unless you truly need 1 minute; the price rises with frequency.',
      'Pricing is per monitored time series for metrics: a rule with a dimension split on 50 instances is 50 series.',
      'Email and push to the Azure mobile app are free; reserve SMS and voice for severity 0–1.',
    ],
  },

  build: {
    intro: 'Create an action group, a metric alert, a log alert for failed requests, and a maintenance suppression rule. Then keep the ten queries handy.',
    arch: 'Action group <code>ag-oncall</code> (mail + SMS) used by: metric alert on 5xx, log alert on failure rate, and a processing rule that mutes alerts on Saturday 22:00–23:00.',
    steps: [
      { t: 'Create the action group', d: 'Start with mail and SMS; add a Logic App receiver for Teams afterwards. Always use the common alert schema for webhooks.',
        portal: '1. <b>Monitor → Alerts → Action groups → Create</b>.\n2. Name <code>ag-oncall</code>, short name <code>oncall</code>.\n3. Notifications: <b>Email/SMS/Push/Voice</b> → add mail and mobile (country code 91).\n4. Create, then click <b>Test action group</b>.',
        cli: 'az monitor action-group create -g rg-ops -n ag-oncall --short-name oncall \\\n  --action email oncall-mail oncall@contoso.com \\\n  --action sms oncall-sms 91 9000000000',
        bicep: "resource ag 'Microsoft.Insights/actionGroups@2023-01-01' = {\n  name: 'ag-oncall'\n  location: 'global'\n  properties: {\n    groupShortName: 'oncall'\n    enabled: true\n    emailReceivers: [ { name: 'oncall-mail', emailAddress: 'oncall@contoso.com', useCommonAlertSchema: true } ]\n    smsReceivers: [ { name: 'oncall-sms', countryCode: '91', phoneNumber: '9000000000' } ]\n  }\n}" },
      { t: 'Metric alert: server errors', d: 'Fast and cheap. Fires when more than 10 HTTP 5xx occur in 5 minutes.',
        cli: 'APP_ID=$(az webapp show -g rg-shop-prod -n app-shop-prod --query id -o tsv)\nAG_ID=$(az monitor action-group show -g rg-ops -n ag-oncall --query id -o tsv)\naz monitor metrics alert create -g rg-shop-prod -n app-5xx --scopes $APP_ID \\\n  --condition "total Http5xx > 10" --window-size 5m --evaluation-frequency 1m \\\n  --severity 2 --action $AG_ID --description "Runbook: wiki/runbooks/app-5xx"',
        bicep: "resource alert5xx 'Microsoft.Insights/metricAlerts@2018-03-01' = {\n  name: 'app-5xx'\n  location: 'global'\n  properties: {\n    severity: 2\n    enabled: true\n    scopes: [ web.id ]\n    evaluationFrequency: 'PT1M'\n    windowSize: 'PT5M'\n    criteria: {\n      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'\n      allOf: [ {\n        name: 'c1', metricName: 'Http5xx', metricNamespace: 'Microsoft.Web/sites'\n        operator: 'GreaterThan', threshold: 10, timeAggregation: 'Total', criterionType: 'StaticThresholdCriterion'\n      } ]\n    }\n    actions: [ { actionGroupId: ag.id } ]\n  }\n}" },
      { t: 'Log alert: error rate above 5%', d: 'Uses true counts via ItemCount and splits by operation so each bad endpoint alerts once.',
        cli: 'az extension add -n scheduled-query --only-show-errors\nWS_ID=$(az monitor log-analytics workspace show -g rg-shop-prod -n log-shop-prod --query id -o tsv)\naz monitor scheduled-query create -g rg-shop-prod -n err-rate-5pct --scopes $WS_ID \\\n  --condition "count \'Q1\' > 0" \\\n  --condition-query Q1="AppRequests | where TimeGenerated > ago(10m) | summarize Total=sum(ItemCount), Failed=sumif(ItemCount, Success==false) by OperationName | where Total >= 20 and 100.0*Failed/Total > 5" \\\n  --window-size 10m --evaluation-frequency 5m --severity 2 \\\n  --action-groups $AG_ID --description "Error rate above 5% for an operation"',
        bicep: "resource errRate 'Microsoft.Insights/scheduledQueryRules@2023-03-15-preview' = {\n  name: 'err-rate-5pct'\n  location: location\n  properties: {\n    displayName: 'Error rate above 5%'\n    severity: 2\n    enabled: true\n    scopes: [ law.id ]\n    evaluationFrequency: 'PT5M'\n    windowSize: 'PT10M'\n    criteria: {\n      allOf: [ {\n        query: 'AppRequests | summarize Total=sum(ItemCount), Failed=sumif(ItemCount, Success==false) by OperationName | where Total >= 20 and 100.0*Failed/Total > 5'\n        timeAggregation: 'Count', operator: 'GreaterThan', threshold: 0\n        failingPeriods: { numberOfEvaluationPeriods: 3, minFailingPeriodsToAlert: 2 }\n      } ]\n    }\n    actions: { actionGroups: [ ag.id ] }\n  }\n}" },
      { t: 'Mute planned maintenance', d: 'A processing rule suppresses notifications for the production resource group on Saturday night, without editing any alert.',
        portal: '1. <b>Monitor → Alerts → Alert processing rules → Create</b>.\n2. Scope: resource group <code>rg-shop-prod</code>. Rule type: <b>Suppress notifications</b>.\n3. Schedule: recurring, weekly, Saturday 22:00–23:00, time zone India Standard Time.',
        cli: 'az monitor alert-processing-rule create -g rg-ops -n mute-sat-maintenance \\\n  --scopes /subscriptions/<sub>/resourceGroups/rg-shop-prod \\\n  --rule-type RemoveAllActionGroups \\\n  --schedule-recurrence-type Weekly --schedule-recurrence Saturday \\\n  --schedule-recurrence-start-time 22:00:00 --schedule-recurrence-end-time 23:00:00 \\\n  --schedule-time-zone "India Standard Time"' },
      { t: 'The ten queries', d: 'Paste into the Logs blade. Table names are workspace-based. Adjust time windows to your needs.',
        code: "// 1 Failed requests by operation\nAppRequests | where TimeGenerated > ago(1h) and Success == false\n| summarize Failed = sum(ItemCount) by OperationName, ResultCode | top 10 by Failed desc\n\n// 2 Slowest operations (p95)\nAppRequests | where TimeGenerated > ago(1h)\n| summarize p95 = percentile(DurationMs, 95), Calls = sum(ItemCount) by OperationName | top 10 by p95 desc\n\n// 3 Dependency failures by target\nAppDependencies | where TimeGenerated > ago(1h) and Success == false\n| summarize Failed = sum(ItemCount) by Type, Target, ResultCode | top 10 by Failed desc\n\n// 4 Top exceptions\nAppExceptions | where TimeGenerated > ago(24h)\n| summarize Count = sum(ItemCount) by ExceptionType, OuterMessage | top 10 by Count desc\n\n// 5 End-to-end trace by operation id\nlet op = '00000000000000000000000000000000';\nunion AppRequests, AppDependencies, AppExceptions, AppTraces\n| where OperationId == op\n| project TimeGenerated, Type, AppRoleName, Name = coalesce(Name, Message, ExceptionType), DurationMs, Success\n| order by TimeGenerated asc\n\n// 6 Error rate per 5 minutes\nAppRequests | where TimeGenerated > ago(6h)\n| summarize Total = sum(ItemCount), Failed = sumif(ItemCount, Success == false) by bin(TimeGenerated, 5m)\n| extend ErrorPct = round(100.0 * Failed / Total, 2) | project TimeGenerated, ErrorPct | render timechart\n\n// 7 True request count on sampled data (never count())\nAppRequests | where TimeGenerated > ago(1h)\n| summarize Sampled = count(), TrueCount = sum(ItemCount)\n\n// 8 Service Bus: backlog and dead letters (resource-specific table AzureMetrics)\nAzureMetrics | where TimeGenerated > ago(1h) and ResourceProvider == 'MICROSOFT.SERVICEBUS'\n| where MetricName in ('ActiveMessages', 'DeadletteredMessages')\n| summarize Max = max(Maximum) by MetricName, bin(TimeGenerated, 5m) | render timechart\n\n// 9 Heartbeat: apps that stopped sending requests\nAppRequests | summarize Last = max(TimeGenerated) by AppRoleName\n| where Last < ago(30m)\n\n// 10 Billable ingestion by table\nUsage | where TimeGenerated > ago(7d) and IsBillable\n| summarize GB = sum(Quantity) / 1000 by DataType | top 10 by GB desc" },
    ],
    verify: [
      'Click <b>Test action group</b>: mail and SMS arrive within a minute.',
      'Generate errors (call a failing endpoint 15 times): the metric alert fires in ~5 minutes and the log alert in ~10.',
      'During the maintenance window the alert is recorded in the alert list but no notification is sent.',
      'Query 7 shows <code>TrueCount</code> bigger than <code>Sampled</code> when sampling is active.',
    ],
  },

  pitfalls: [
    { t: 'Alert storm', symptom: 'Hundreds of mails and SMS in five minutes after a bad release.', cause: 'One alert per instance, per operation and per failing dependency, all with the same action group.', fix: 'One alert per service and symptom, dimension splits with a minimum count, a burn-rate alert for paging, and a processing rule to group.' },
    { t: 'Broken action group', symptom: 'An incident is found by users, while the alert history shows alerts fired.', cause: 'Receiver address changed, webhook deleted, Logic App disabled, SMS number left the team.', fix: 'Use <b>Test action group</b> after every change, monitor the Logic App runs, have two receiver types for severity 0–1.' },
    { t: 'Window shorter than ingestion delay', symptom: 'Log alert never fires even though errors are visible later.', cause: 'The query looked at the last minute, before data was ingested.', fix: 'Window of 10–15 minutes with 5-minute frequency; or use metric alerts for urgent signals.' },
    { t: '<code>contains</code> everywhere', symptom: 'Queries take minutes and time out in dashboards.', cause: 'Substring search scans every row.', fix: 'Use <code>has</code> or exact equality; filter on time and a narrow column first.' },
    { t: 'Counting sampled rows', symptom: 'Alert threshold "more than 100 failures" never reached at 10% sampling.', cause: '<code>count()</code> sees only kept rows.', fix: '<code>sum(ItemCount)</code> and set thresholds in real counts.' },
    { t: 'Static thresholds on seasonal metrics', symptom: 'Alert fires every Monday morning and is ignored.', cause: 'Normal business peak exceeds the fixed value.', fix: 'Dynamic threshold, or a ratio (error percentage) instead of absolute counts.' },
    { t: 'Permanent suppression rule', symptom: 'No alerts for weeks; then a real outage goes unnoticed.', cause: 'A processing rule created for one deployment never expired.', fix: 'Give processing rules an end date and review them monthly.' },
    { t: 'No owner, no runbook', symptom: 'Everyone sees the alert, nobody acts.', cause: 'Alert goes to a shared mailbox with no description.', fix: 'Each alert description has the owner team, the first query to run and a runbook link.' },
  ],

  checklist: [
    'Action groups tested this month, with at least two receiver types for severity 0–1.',
    'Every alert has severity, an owner, a description with a runbook link.',
    'Metric alerts for infrastructure signals; log alerts for business logic, split by dimension.',
    'Log alert windows longer than the ingestion delay; minimum count to avoid single-error noise.',
    'Processing rules for maintenance with an end date.',
    'Workbook per service: traffic, errors, latency, dependencies, saturation.',
    'SLOs defined for critical services; burn-rate alerts replace many low-level ones.',
    'Monthly review of the noisiest alerts and the unanswered ones.',
    'Alerts, action groups and workbooks defined in Bicep, not only in the portal.',
  ],
  quiz: [
    { q: 'Which operator is faster for finding the word "timeout" in a log message?', a: ['Message contains "timeout"', 'Message has "timeout"', 'Message matches regex "timeout"', 'They are the same'], c: 1, why: '<code>has</code> uses the term index; <code>contains</code> scans substrings.' },
    { q: 'Your query returns 120 failed requests but sampling is 10%. What is the likely true number?', a: ['120', 'About 1,200 if itemCount is 10', 'About 12', 'Unknown, sampling is random'], c: 1, why: 'Sum of itemCount gives the true count; each kept row stands for about 10.' },
    { q: 'An alert fired in the portal but nobody was notified. First thing to check?', a: ['The workspace retention', 'The action group receivers and test it', 'KQL syntax', 'The dashboard'], c: 1, why: 'The rule worked; the notification path (action group) is the broken part.' },
    { q: 'Best fix for 200 alerts from one bad deployment?', a: ['Increase SMS limit', 'Split by one dimension with a minimum count and add a service-level burn-rate alert', 'Delete the alerts', 'Reduce the retention'], c: 1, why: 'Fewer, symptom-based alerts prevent storms and still catch real impact.' },
    { q: 'A 99.9% SLO over 30 days allows roughly how much failure time?', a: ['7 hours', '43 minutes', '4 minutes', '10 seconds'], c: 1, why: '0.1% of 30 days is about 43 minutes.' },
    { q: 'You want to stop notifications during a planned Saturday release without editing rules. Use:', a: ['Delete the alerts', 'An alert processing rule with a schedule', 'Reduce action group receivers', 'A dynamic threshold'], c: 1, why: 'Processing rules suppress or route alerts centrally and can be scheduled.' },
  ],
});


