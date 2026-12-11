BOOK.add({
  id: 'logic-apps', part: 6, order: 1, icon: '🔗', minutes: 40,
  title: 'Logic Apps fundamentals',
  tagline: 'Workflows, triggers, actions, expressions, connectors, run history and per-action pricing.',
  summary: 'Azure Logic Apps is a <b>workflow engine</b>: something happens (a trigger), then a chain of actions runs (call an API, write to SQL, send a message). You build it in a designer, but underneath it is a <b>JSON definition</b> you can keep in Git. Every run is recorded step by step, so you can see exactly what went wrong. This chapter covers the building blocks; the next two cover Standard in depth and reliable operations.',
  analogy: 'A Logic App is a <b>recipe card with a doorbell</b>. The doorbell (trigger) rings when a delivery arrives. The card lists the steps (actions): check the box, call the supplier, write in the ledger. A camera films every step (run history). You can change the card without rebuilding the kitchen, and you can hand the same card to a colleague as text (JSON).',
  points: [
    'A workflow = <b>exactly one trigger + actions</b>. A <b>run</b> is one execution and is stored with all inputs and outputs.',
    'The <b>designer</b> and <b>code view</b> edit the same JSON (workflow definition language). Keep it in Git.',
    'Triggers: <b>recurrence</b>, <b>polling</b>, <b>push / webhook</b>, <b>HTTP request</b>, <b>Service Bus</b>, <b>Event Grid</b>. Prefer push over polling.',
    '<b>Expressions</b> (<code>@triggerBody()</code>, <code>@coalesce()</code>, <code>@body(\'Action\')</code>) move data between steps. Learn ten functions and you can do most things.',
    '<b>Connectors</b> are ready-made wrappers around services. <b>Built-in</b> run inside the engine; <b>managed</b> are hosted by Microsoft and use an <b>API connection</b> resource; <b>custom</b> wrap your own API.',
    '<b>Consumption</b> bills every trigger and action execution (about $0.000025 for built-in actions, $0.000125 standard connectors, $0.001 enterprise connectors).',
    'Run history lets you <b>resubmit</b> a failed run and add <b>tracked properties</b> (business IDs) so support can search by order number.',
  ],
  read: [
    { h: 'What a workflow is', p: `
      <p>A Logic App workflow is a small program with a fixed shape: <b>one trigger</b>, then <b>actions</b> that run in order (or in parallel branches). Each action has a <b>run after</b> rule that says which outcome of the previous step lets it run (succeeded by default).</p>
      <p>In the portal you work in the <b>designer</b> (drag, drop, fill in boxes). Click <b>Code view</b> and you see the real thing: a JSON document written in <b>workflow definition language (WDL)</b> with three main parts: <code>triggers</code>, <code>actions</code> and <code>parameters</code>. Anything the designer does can be done in this JSON, and the JSON is what you check into Git and deploy with Bicep or a pipeline.</p>
      <p>Every execution is a <b>run</b>. Azure stores the inputs, outputs, status and timing of every action. You can open any run, see a green or red tick per step and read the exact HTTP response that failed. This <b>run history</b> (90 days by default) is the biggest operational advantage over hand-written code.</p>` },
    { h: 'Triggers', p: `
      <table><tr><th>Trigger</th><th>How it starts</th><th>Notes</th></tr>
      <tr><td><b>Recurrence</b></td><td>A schedule: every day 02:00 IST, every 15 min</td><td>Always set time zone and start time. Good for reconciliation and clean-up.</td></tr>
      <tr><td><b>Polling</b> (e.g. "When a row is created")</td><td>The engine asks the service on an interval and starts a run if there is something new</td><td>Each check is a billed trigger execution on Consumption, even when empty. A 1-minute poll = 43,200 checks a month.</td></tr>
      <tr><td><b>Push / webhook</b> (e.g. "When an event occurs")</td><td>The service calls Azure when something happens</td><td>No polling cost, near-instant. The engine registers a callback and removes it if you delete the workflow.</td></tr>
      <tr><td><b>HTTP request</b></td><td>The workflow exposes its own HTTPS URL (with a SAS signature)</td><td>Use it as a small API. Put APIM in front for real authentication and throttling.</td></tr>
      <tr><td><b>Service Bus</b></td><td>Receives a queue message or subscription message with peek-lock</td><td>Best for business transactions: the queue buffers, redelivers and dead-letters.</td></tr>
      <tr><td><b>Event Grid</b></td><td>Pushed event (blob created, resource changed)</td><td>Filtered by subject and type; use for "something happened".</td></tr></table>
      <p><b>splitOn (debatching).</b> If a trigger returns a list (a polling trigger returning 50 new rows, or an array in a request), set <code>splitOn</code> to the array expression and the engine starts <b>one run per item</b>. Each item gets its own run history and fails independently. Without it, the whole list arrives as one run and you need a for-each loop.</p>
      <p><b>Trigger conditions</b> (<code>conditions</code> on the trigger) skip a run before it starts, for example <code>@equals(triggerBody()?['status'], 'paid')</code>. Skipped triggers cost nothing for the run.</p>` },
    { h: 'Actions and control flow', p: `
      <ul>
        <li><b>Connector actions</b> – "Insert row (SQL)", "Send message (Service Bus)", "Create item (SharePoint)".</li>
        <li><b>HTTP</b> – call any REST API, with managed identity, basic, client certificate or OAuth authentication.</li>
        <li><b>Data operations</b> – <b>Compose</b> (hold or build a value), <b>Parse JSON</b>, <b>Select</b> (map an array), <b>Filter array</b>, <b>Join</b>, <b>Create table / CSV</b>.</li>
        <li><b>Condition</b> – if / else. <b>Switch</b> – many branches on one value.</li>
        <li><b>For each</b> – loop over an array. Default parallelism <b>20</b>, max <b>50</b>, 1 = sequential. Iterations that depend on order or share a variable must be sequential.</li>
        <li><b>Until</b> – repeat until a condition is true; always set a <b>count</b> and <b>timeout</b> limit so it cannot loop forever.</li>
        <li><b>Scope</b> – groups actions; the foundation of try / catch / finally (see the operations chapter).</li>
        <li><b>Terminate</b> – end the run now with status Succeeded, Failed or Cancelled and an optional error. Use Failed on purpose so the run is red.</li>
        <li><b>Delay / Delay until</b> – wait (stateful workflows only keep waiting cheaply; a run can last up to 90 days).</li>
      </ul>` },
    { h: 'Expressions and functions', p: `
      <p>Any field can hold an <b>expression</b>, written after <code>@</code>. Expressions read earlier outputs and transform them. The ones you will use every week:</p>
      <table><tr><th>Need</th><th>Expression</th></tr>
      <tr><td>The trigger payload</td><td><code>@triggerBody()</code>, <code>@triggerBody()?['orderId']</code> (the <code>?</code> returns null instead of failing if the property is missing)</td></tr>
      <tr><td>Output of an earlier action</td><td><code>@body('Get_customer')</code>, <code>@outputs('Get_customer')?['statusCode']</code></td></tr>
      <tr><td>Current item in a loop</td><td><code>@items('For_each')</code></td></tr>
      <tr><td>Default when empty</td><td><code>@coalesce(triggerBody()?['country'], 'IN')</code></td></tr>
      <tr><td>Strings</td><td><code>@concat('ORD-', triggerBody()?['id'])</code>, <code>@toUpper()</code>, <code>@replace()</code>, <code>@substring()</code>, <code>@split()</code>, <code>@trim()</code></td></tr>
      <tr><td>Arrays</td><td><code>@length(body('Select'))</code>, <code>@first()</code>, <code>@union()</code>, <code>@contains()</code>, <code>@join(array, ',')</code></td></tr>
      <tr><td>Logic</td><td><code>@if(greater(x, 100), 'big', 'small')</code>, <code>@and()</code>, <code>@or()</code>, <code>@not()</code>, <code>@empty()</code></td></tr>
      <tr><td>Dates</td><td><code>@utcNow()</code>, <code>@addDays(utcNow(), -1)</code>, <code>@formatDateTime(utcNow(), 'yyyy-MM-dd')</code>, <code>@convertTimeZone(utcNow(), 'UTC', 'India Standard Time')</code></td></tr>
      <tr><td>JSON / XML / binary</td><td><code>@json()</code>, <code>@xml()</code>, <code>@base64ToString()</code>, <code>@string()</code></td></tr>
      <tr><td>Identity of the run</td><td><code>@workflow().run.name</code> – put it in every log and failed row</td></tr></table>
      <p class="note"><b>Tip:</b> when a value must be a literal that starts with <code>@</code>, write <code>@@</code>. Test expressions with small <b>Compose</b> actions and read their output in run history.</p>` },
    { h: 'Variables, Compose and parameters', p: `
      <ul>
        <li><b>Compose</b> – a named, immutable value or expression result. Cheap, no side effects, safe in parallel loops. Prefer it.</li>
        <li><b>Variables</b> (Initialize, Set, Increment, Append) – mutable, <b>shared by the whole run</b>, initialised at the top level only. Convenient for counters and lists, dangerous inside a <b>parallel</b> for-each (race condition: concurrent increments overwrite each other). Use a sequential loop or compute after the loop.</li>
        <li><b>Parameters</b> – values you set at deploy time (URLs, queue names, environment). They keep the same workflow JSON identical across dev / test / prod. Mark secrets <code>securestring</code>. In Standard, read app settings with <code>@appsetting('NAME')</code>.</li>
      </ul>` },
    { h: 'Connectors: built-in, managed, custom', p: `
      <p>A <b>connector</b> wraps a service's API as ready-made triggers and actions with a login ("connection").</p>
      <ul>
        <li><b>Built-in connectors</b> – run inside the Logic Apps engine: HTTP, Request, Recurrence, Control, Data Operations, and (Standard) service-provider ones such as Service Bus, Blob, SQL, Event Hubs, Cosmos DB, SAP. Fast, no per-call connector charge in Standard.</li>
        <li><b>Managed connectors</b> – hosted by Microsoft in a shared service (Office 365, SharePoint, Salesforce, SAP managed, hundreds more). Each uses an <b>API connection</b>, a separate Azure resource (<code>Microsoft.Web/connections</code>) holding the credential or token. Classified <i>Standard</i> or <i>Enterprise</i> for price.</li>
        <li><b>Custom connectors</b> – you describe your own REST API with an OpenAPI file; Logic Apps gets friendly actions for it. Useful when many workflows call the same internal API.</li>
      </ul>
      <p><b>Connections</b> fail in a classic way: a connection authorised with a person's account stops working when the password changes or the person leaves ("expired / unauthenticated"). Prefer <b>managed identity</b> or a service principal / service account for production connections, and monitor them.</p>` },
    { h: 'Run history, resubmit and tracked properties', p: `
      <p>Open <b>Runs history</b> to list runs (status, start time, duration). Open one run and click any action to see <b>inputs</b>, <b>outputs</b>, headers, status code and retry attempts. Secure inputs/outputs hide data you do not want shown.</p>
      <ul>
        <li><b>Resubmit</b> re-runs a failed run using the same trigger payload (a new run, linked to the original). It is the standard repair tool when a downstream system was down, but only safe when the workflow is <b>idempotent</b>.</li>
        <li><b>Tracked properties</b> add your business key (order ID, invoice number) to the diagnostic log of an action, so you can search Log Analytics for "order 1042" instead of a run GUID. Add them in the action's <code>trackedProperties</code>.</li>
        <li><b>Client tracking ID</b>: the trigger can carry <code>x-ms-client-tracking-id</code> to correlate a run with a caller.</li>
        <li>Retention is 90 days by default (Consumption lets you pick 7 to 90); ship logs to Log Analytics for longer.</li>
      </ul>` },
    { h: 'What it costs on Consumption', p: `
      <p>Every <b>trigger execution</b> and every <b>action execution</b> is billed, including loop iterations, retries and failed actions. Approximate list prices:</p>
      <table><tr><th>Type</th><th>Price per execution</th><th>1 million costs</th></tr>
      <tr><td>Built-in (HTTP, Compose, Condition, Variables)</td><td>$0.000025</td><td>about $25</td></tr>
      <tr><td>Standard connector (SQL, Service Bus, Blob, Office 365)</td><td>$0.000125</td><td>about $125</td></tr>
      <tr><td>Enterprise connector (SAP, IBM MQ, X12)</td><td>$0.001</td><td>about $1,000</td></tr></table>
      <p>A loop of 100 items with 3 actions inside is 300 actions. Use <b>Select / Filter array</b> instead of loops to shrink the count. Polling triggers cost money when idle, so prefer push. Run history storage is included.</p>` },
  ],
  terms: [
    ['Workflow', 'One trigger and its actions, stored as a JSON definition.'],
    ['Workflow definition language (WDL)', 'The JSON schema describing triggers, actions, parameters and expressions.'],
    ['Run', 'One execution of a workflow, stored with all inputs and outputs.'],
    ['Trigger', 'The event that starts a run: recurrence, polling, push, HTTP request, Service Bus, Event Grid.'],
    ['Action', 'A step in a run: connector call, HTTP, data operation or control construct.'],
    ['Expression', 'A formula after <code>@</code> that reads data and computes values, e.g. <code>@body(\'Get_item\')?[\'id\']</code>.'],
    ['splitOn', 'Trigger setting that starts one run per element of an array.'],
    ['Compose', 'Action that stores a value or expression result; immutable and parallel-safe.'],
    ['Variable', 'Mutable run-wide value; unsafe inside parallel for-each loops.'],
    ['Connector', 'Prebuilt wrapper for a service with triggers and actions.'],
    ['API connection', 'The Azure resource (<code>Microsoft.Web/connections</code>) that stores a managed connector\'s credentials.'],
    ['Custom connector', 'A connector you define from an OpenAPI description of your own API.'],
    ['Run history', 'The recorded status, inputs and outputs of each run and action.'],
    ['Resubmit', 'Starting a new run from the trigger data of an earlier run.'],
    ['Tracked property', 'A custom key/value added to an action\'s log to search by business ID.'],
    ['Run after', 'The rule that decides whether an action runs after the previous one succeeded, failed, was skipped or timed out.'],
  ],
  links: [
    ['Logic Apps overview', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-overview'],
    ['Workflow definition language schema', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-workflow-definition-language'],
    ['Reference for expression functions', 'https://learn.microsoft.com/azure/logic-apps/workflow-definition-language-functions-reference'],
    ['Connectors overview', 'https://learn.microsoft.com/connectors/connector-reference/'],
    ['Monitor run history', 'https://learn.microsoft.com/azure/logic-apps/monitor-logic-apps'],
    ['Logic Apps pricing model', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-pricing'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'flowdef', title: 'Trigger, actions and connectors', vb: [360, 470],
      desc: 'A request starts the workflow (trigger). The workflow then calls three connectors in parallel: an HTTP API, SQL (stores the order) and a SaaS service with strict rate limits. If an action keeps failing after its retries, the run is marked failed and lands on the resubmit list.',
      normal: 'Normal day: every request starts a run; all three connector calls succeed and the order is stored.',
      zones: [{ label: 'Azure', x: 8, y: 64, w: 344, h: 398, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Caller', sub: 'POST /orders', icon: '📱', x: 180, y: 34, kind: 'source', rate: 1.3,
          info: { what: 'An app, a webhook or a schedule that causes the trigger to fire.' } },
        { id: 'trig', label: 'Trigger', sub: 'HTTP request', icon: '🔔', x: 180, y: 100, conc: 6, cap: 10,
          info: { what: 'Starts one run per request and answers the caller (200/202).', how: ['Own HTTPS URL with SAS signature', 'Add <code>conditions</code> to skip unwanted events', 'Use <code>splitOn</code> for arrays'], cost: 'One trigger execution per call on Consumption (about $0.000025).', breaks: ['URL leaked → anyone can start runs; front it with APIM'] } },
        { id: 'wf', label: 'Workflow run', sub: 'actions in parallel', icon: '🔗', x: 180, y: 176, conc: 4, cap: 4, retries: 2, retryDelay: 1, fanout: true,
          info: { what: 'The run executes Compose, Parse JSON and the three connector actions. Each action has its own retry policy and run-after rule.', how: ['Run history stores every input and output', 'Expressions pass data between steps'], cost: 'Each action execution is billed on Consumption.', breaks: ['Unhandled failure → run ends Failed, nothing else happens'], see: 'logic-apps-ops' } },
        { id: 'api', label: 'HTTP API', sub: 'built-in action', icon: '🌐', x: 65, y: 262, w: 90, conc: 4, cap: 6,
          info: { what: 'Calls your REST API with managed identity.' } },
        { id: 'sql', label: 'SQL', sub: 'managed connector', icon: '🗃️', x: 180, y: 262, w: 90, conc: 4, cap: 8,
          info: { what: 'Insert row through an API connection (Standard connector price) or the built-in SQL connector in Standard.', breaks: ['Expired connection credential → every run fails at this step'] } },
        { id: 'saas', label: 'SaaS API', sub: 'rate limited', icon: '☁️', x: 295, y: 262, w: 90, kind: 'ext', conc: 2, cap: 3, maxWait: 2,
          info: { what: 'A third-party service with a throttling limit. It answers HTTP 429 when you send too fast.', how: ['Logic Apps honours <code>Retry-After</code>', 'Lower for-each parallelism or trigger concurrency'], breaks: ['Burst traffic → 429s → retries → even more calls'] } },
        { id: 'db', label: 'Orders DB', sub: 'Azure SQL', icon: '💾', x: 180, y: 340, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Where the order ends up. Upsert by order ID so a resubmit is harmless.' } },
        { id: 'fail', label: 'Failed runs', sub: 'resubmit list', icon: '☠️', x: 180, y: 424, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Runs that ended Failed. Open each in run history, fix the cause, then <b>Resubmit</b>.', how: ['Alert on Runs Failed', 'A Catch scope can also save the payload'], see: 'logic-apps-ops' } },
      ],
      links: [
        { from: 'src', to: 'trig', label: 'HTTPS' },
        { from: 'trig', to: 'wf' },
        { from: 'wf', to: 'api', sync: true, label: 'HTTP', at: 0.45 },
        { from: 'wf', to: 'sql', sync: true, label: 'SQL', at: 0.45 },
        { from: 'wf', to: 'saas', sync: true, label: 'API', at: 0.45 },
        { from: 'sql', to: 'db' },
        { from: 'wf', to: 'fail', fail: true, label: 'run failed', via: [[352, 176], [352, 424]] },
      ],
      scenarios: [
        { id: 'saasslow', label: 'SaaS slow', slow: { saas: 0.15 }, desc: '<b>The SaaS API gets slow.</b> Each run holds its slot while waiting for it, so far fewer runs complete (compare the done count with Normal day). Note how one slow connector slows the whole run, since the three calls are in one run.' },
        { id: 'saasdown', label: 'SaaS down', down: ['saas'], desc: '<b>The SaaS API returns errors.</b> The action retries (amber), then the run fails and appears in the <b>failed runs</b> list. API and SQL actions of the same run still succeeded: Logic Apps does not roll back, so design compensation or idempotent resubmit.' },
        { id: 'sqldown', label: 'SQL creds expired', down: ['sql'], desc: '<b>The SQL API connection is unauthenticated</b> (password changed). Every run fails at the SQL step and goes to the failed list until someone re-authorises the connection. Alert on this.' },
        { id: 'burst', label: 'Burst ×5', load: 5, desc: '<b>Traffic jumps 5×.</b> Completed work rises much less than traffic because the 4 run slots and the SaaS rate limit saturate. Without a queue in front the surplus is turned away at the trigger; with a Service Bus queue it would simply wait.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'One run from trigger to history', diagram: 'flowdef',
      steps: [
        { t: 'The trigger fires', links: ['src>trig'], d: '<p>The request arrives at the workflow URL. The engine checks the SAS signature, evaluates trigger <code>conditions</code> and creates a <b>run</b> with a unique name (<code>@workflow().run.name</code>).</p>' },
        { t: 'The run starts and the payload is available', links: ['trig>wf'], d: '<p>The body is available as <code>@triggerBody()</code>. If <code>splitOn</code> is set, one run starts per array element.</p>' },
        { t: 'Actions execute and pass data', links: ['wf>api', 'wf>sql', 'wf>saas'], d: '<p>Actions with no dependency on each other run in parallel. Each reads earlier outputs with expressions such as <code>@body(\'Parse_JSON\')?[\'orderId\']</code>.</p>' },
        { t: 'Connectors call the services', links: ['sql>db'], d: '<p>Managed connectors use their <b>API connection</b> credentials; HTTP uses managed identity. Each call is logged with status code and body.</p>', tip: 'Use Compose actions as "breakpoints": their output shows up in run history.' },
        { t: 'A call fails: retry, then run-after', links: ['wf>fail'], d: '<p>The retry policy repeats transient failures (default exponential, 4 times). If it still fails, actions with run-after <b>failed</b> run; with none, the run ends <b>Failed</b>.</p>', warn: 'Earlier successful actions are not undone. Plan for partial success.' },
        { t: 'Read the history, resubmit', nodes: ['fail'], d: '<p>Open the run: red tick, input and output of the failed action. After fixing the cause click <b>Resubmit</b>. Search by tracked property (order ID) in Log Analytics.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Logic Apps is one way to run integration logic. Choose by who builds it and how it must run.',
    cols: ['', 'Logic Apps', 'Azure Functions', 'Power Automate', 'Data Factory', 'Event Grid + handler'],
    rows: [
      ['Style', 'Low-code designer + JSON', 'Code', 'Low-code, citizen developers', 'Pipelines for data movement', 'Event routing only'],
      ['Best for', 'Orchestrating calls, SaaS glue, approvals', 'Heavy logic, custom protocols', 'Microsoft 365 flows owned by business', 'Bulk copy / ETL', 'Reacting to Azure events'],
      ['Run history', 'Per action, built in', 'Logs / App Insights', 'Yes', 'Per activity', 'Delivery attempts only'],
      ['Connectors', '1,000+', 'SDKs and bindings', '1,000+', '100+ data stores', 'n/a'],
      ['Billing', 'Per action or per plan', 'Per execution / plan', 'Per user or flow licence', 'Per activity and DIU-hour', 'Per million events'],
      ['Version control', 'JSON in Git, Bicep', 'Normal code', 'Solutions', 'Git integration', 'Bicep'],
    ],
    best: [
      { name: 'Logic Apps', when: 'Orchestrating several services with retries and run history, with little custom code.' },
      { name: 'Azure Functions', when: 'The hard part is computation or transformation; call it from a workflow.' },
      { name: 'Power Automate', when: 'Office, Teams and SharePoint flows built by business users, not core integration.' },
      { name: 'Data Factory', when: 'Moving large data sets on a schedule.' },
      { name: 'Event Grid', when: 'Fan-out of lightweight events to handlers, including Logic Apps.' },
    ],
  },
  decide: {
    title: 'Which trigger type should I use?', start: 'q1',
    nodes: {
      q1: { q: 'Does the work need to run on a clock (nightly, every 15 minutes)?', a: [['Yes', 'rRec'], ['No, it reacts to something', 'q2']] },
      q2: { q: 'Is the source a business message you must not lose (order, invoice)?', a: [['Yes', 'rSb'], ['No', 'q3']] },
      q3: { q: 'Is it an Azure resource event (blob created, resource changed)?', a: [['Yes', 'rEg'], ['No', 'q4']] },
      q4: { q: 'Can the other system call you (webhook or HTTP)?', a: [['Yes', 'rHttp'], ['No, only a polling connector exists', 'rPoll']] },
      rRec: { r: 'Recurrence trigger', why: 'Set time zone and start time. Make the job idempotent.' },
      rSb: { r: 'Service Bus trigger', why: 'Peek-lock, redelivery and DLQ; pair with trigger concurrency.' },
      rEg: { r: 'Event Grid trigger', why: 'Push, filtered, near-instant.' },
      rHttp: { r: 'HTTP request trigger (behind APIM)', why: 'Own endpoint; protect with APIM and OAuth, not only the SAS URL.' },
      rPoll: { r: 'Polling trigger with a sensible interval', why: 'Every check is billed on Consumption, so poll every 5–15 minutes and use splitOn.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Consumption cost for the same workflow with different trigger styles. Each run executes the actions below; the trigger style decides the idle cost. Prices are approximate list prices; edit them.',
    inputs: [
      { id: 'runs', label: 'Runs per day', min: 10, max: 500000, val: 2000, log: true, unit: '/day' },
      { id: 'acts', label: 'Actions per run', min: 2, max: 60, val: 8, unit: '' },
      { id: 'mgd', label: 'Share that are standard-connector actions', min: 0, max: 100, val: 25, unit: '%' },
    ],
    plans: [
      { name: 'Push trigger (HTTP / Service Bus)', note: 'only pay when work arrives', items: [
        { label: 'Built-in actions + trigger', unit: 'thousand', price: 0.025, qty: v => v.runs * 30 * (1 + v.acts * (1 - v.mgd / 100)) / 1000 },
        { label: 'Standard-connector actions', unit: 'thousand', price: 0.125, qty: v => v.runs * 30 * v.acts * v.mgd / 100 / 1000 },
      ] },
      { name: 'Polling every 1 minute', note: '43,200 checks a month', items: [
        { label: 'Built-in actions', unit: 'thousand', price: 0.025, qty: v => v.runs * 30 * v.acts * (1 - v.mgd / 100) / 1000 },
        { label: 'Standard-connector actions', unit: 'thousand', price: 0.125, qty: v => v.runs * 30 * v.acts * v.mgd / 100 / 1000 },
        { label: 'Polling checks (standard connector trigger)', note: 'billed even if empty, about', unit: 'thousand', price: 0.125, qty: v => 43.2 },
      ] },
      { name: 'Polling every 15 minutes', note: '2,880 checks a month', items: [
        { label: 'Built-in actions', unit: 'thousand', price: 0.025, qty: v => v.runs * 30 * v.acts * (1 - v.mgd / 100) / 1000 },
        { label: 'Standard-connector actions', unit: 'thousand', price: 0.125, qty: v => v.runs * 30 * v.acts * v.mgd / 100 / 1000 },
        { label: 'Polling checks', unit: 'thousand', price: 0.125, qty: v => 2.88 },
      ] },
      { name: 'Standard WS1 plan', noBest: true, note: 'for comparison: flat plan, built-in actions free', items: [
        { label: 'Plan instance', unit: 'month', price: 175, qty: v => 1 },
        { label: 'Storage', unit: 'month', price: 10, qty: v => 1 },
        { label: 'Managed-connector actions', unit: 'thousand', price: 0.125, qty: v => v.runs * 30 * v.acts * v.mgd / 100 / 1000 },
      ] },
    ],
    tips: [
      'Poll rarely or not at all. Push triggers have no idle cost.',
      'Replace loops with Select / Filter array / one HTTP call that takes a batch: 100 loop iterations are 100+ billed actions.',
      'Retries and failed actions are billed too; fix a failing action instead of letting it retry all day.',
      'Check the connector tier before you design: enterprise connectors (SAP, X12) are 8× the standard price per call.',
      'Use trigger conditions to skip runs you do not need.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build a first useful Consumption workflow: an HTTP-triggered "create order" that parses the payload, stores it in SQL, keeps a business ID in the run log, and then check it in run history. (Production-grade error handling is in the operations chapter.)',
    arch: 'HTTP trigger → Parse JSON → Compose ID → HTTP action (API) + SQL insert → Response. Resource group <code>rg-integ-dev</code>.',
    steps: [
      { t: 'Create the Logic App (Consumption)', d: 'A Consumption Logic App with a system-assigned managed identity.',
        portal: '1. Portal → Create a resource → <b>Logic App</b> → plan type <b>Consumption</b>.\n2. Resource group <code>rg-integ-dev</code>, name <code>logic-orders-dev</code>, region Central India.\n3. Open it → <b>Identity → System assigned → On</b>.',
        cli: 'az group create -n rg-integ-dev -l centralindia\naz extension add --name logic\naz logic workflow create -g rg-integ-dev -n logic-orders-dev -l centralindia --definition workflow.json',
        bicep: "resource wf 'Microsoft.Logic/workflows@2019-05-01' = {\n  name: 'logic-orders-dev'\n  location: 'centralindia'\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    state: 'Enabled'\n    definition: loadJsonContent('workflow.json')\n    parameters: {}\n  }\n}" },
      { t: 'Define trigger, Parse JSON and Compose', d: 'Request trigger with a JSON schema, then a Compose that builds the business key.',
        code: "{\n  \"$schema\": \"https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#\",\n  \"contentVersion\": \"1.0.0.0\",\n  \"triggers\": {\n    \"manual\": {\n      \"type\": \"Request\", \"kind\": \"Http\",\n      \"inputs\": { \"schema\": { \"type\": \"object\", \"properties\": { \"orderId\": { \"type\": \"string\" }, \"amount\": { \"type\": \"number\" }, \"country\": { \"type\": \"string\" } }, \"required\": [ \"orderId\", \"amount\" ] } }\n    }\n  },\n  \"actions\": {\n    \"Business_key\": {\n      \"type\": \"Compose\",\n      \"inputs\": \"@concat('ORD-', triggerBody()?['orderId'])\",\n      \"trackedProperties\": { \"orderKey\": \"@concat('ORD-', triggerBody()?['orderId'])\" },\n      \"runAfter\": {}\n    },\n    \"Country_or_default\": {\n      \"type\": \"Compose\",\n      \"inputs\": \"@coalesce(triggerBody()?['country'], 'IN')\",\n      \"runAfter\": {}\n    }\n  },\n  \"outputs\": {}\n}" },
      { t: 'Add the API call with managed identity', d: 'HTTP action calling your API; no keys in the definition.',
        code: "\"Create_order\": {\n  \"type\": \"Http\",\n  \"runAfter\": { \"Business_key\": [ \"Succeeded\" ] },\n  \"inputs\": {\n    \"method\": \"POST\",\n    \"uri\": \"https://api.contoso.example/orders\",\n    \"headers\": { \"Idempotency-Key\": \"@outputs('Business_key')\" },\n    \"body\": { \"id\": \"@outputs('Business_key')\", \"amount\": \"@triggerBody()?['amount']\", \"country\": \"@outputs('Country_or_default')\" },\n    \"authentication\": { \"type\": \"ManagedServiceIdentity\", \"audience\": \"api://orders-api\" }\n  }\n}\n// add this inside \"actions\" in code view" },
      { t: 'Add a SQL connection and insert', d: 'In Consumption the SQL connector uses an API connection. Prefer Entra ID (managed identity) authentication.',
        portal: '1. Designer → <b>+ New step</b> → SQL Server → <b>Insert row (V2)</b>.\n2. Authentication type: <b>Logic Apps Managed Identity</b>, server <code>sql-orders-dev.database.windows.net</code>, database <code>orders</code>.\n3. In SQL run: <code>CREATE USER [logic-orders-dev] FROM EXTERNAL PROVIDER; ALTER ROLE db_datareader ADD MEMBER [logic-orders-dev]; ALTER ROLE db_datawriter ADD MEMBER [logic-orders-dev];</code>\n4. Map columns using expressions from the trigger.' },
      { t: 'Call it and read the run', d: 'Send a request and inspect the run, including the tracked property.',
        cli: 'URL=$(az rest --method post --url "/subscriptions/<sub>/resourceGroups/rg-integ-dev/providers/Microsoft.Logic/workflows/logic-orders-dev/triggers/manual/listCallbackUrl?api-version=2016-06-01" --query value -o tsv)\ncurl -s -X POST "$URL" -H "Content-Type: application/json" -d \'{"orderId":"1042","amount":2500}\'\naz logic workflow show -g rg-integ-dev -n logic-orders-dev --query state' },
    ],
    verify: [
      'Runs history shows one run, all actions green; open <b>Create_order</b> and read the request body.',
      'Send a payload missing <code>orderId</code>: the trigger rejects it with 400 (schema validation) and no run is billed for actions.',
      'Click <b>Resubmit</b> on a run: a new run appears with the same trigger data.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Using ["prop"] instead of ?["prop"]', symptom: 'Run fails with "property cannot be evaluated" when a field is missing.', cause: 'Direct property access on a null / missing value.', fix: 'Use <code>?[\'prop\']</code> and <code>coalesce()</code> for defaults.' },
    { t: 'Polling trigger every minute', symptom: 'Bill high for a workflow that rarely runs.', cause: 'Each empty check is billed.', fix: 'Use a push trigger or poll every 10–15 minutes.' },
    { t: 'Connection authorised by a person', symptom: 'Everything works until the employee changes password or leaves.', cause: 'API connection holds that user\'s token.', fix: 'Managed identity or a dedicated service account; alert on connection errors.' },
    { t: 'Variables in a parallel for-each', symptom: 'Counters and lists are wrong, differently on each run.', cause: 'Variables are shared by the whole run.', fix: 'Sequential loop, or Select / Compose and aggregate after.' },
    { t: 'Loop for everything', symptom: 'Slow runs and a surprisingly high bill.', cause: 'One billed action per item per step.', fix: 'Select, Filter array, batch calls, or <code>splitOn</code> for one run per item.' },
    { t: 'Until loop without limits', symptom: 'A run spins for days.', cause: 'Condition never becomes true.', fix: 'Set count and timeout (for example 20 times / PT1H).' },
    { t: 'No tracked properties', symptom: 'Support cannot find the run for order 1042.', cause: 'Only the run GUID is logged.', fix: 'Add business ID as tracked property and in every failed-row.' },
    { t: 'HTTP trigger URL treated as secret enough', symptom: 'Unexpected runs from unknown callers.', cause: 'SAS URL is copied into scripts, tickets and chat.', fix: 'Put APIM / Entra authentication in front, restrict caller IPs, rotate the key.' },
  ],

  checklist: [
    'Workflow JSON in Git; environment values are parameters.',
    'Push triggers preferred; polling intervals justified.',
    'Triggers have a JSON schema and conditions to drop unwanted events.',
    'Expressions use <code>?[]</code> and <code>coalesce</code>; no assumptions about missing fields.',
    'Connections use managed identity or a service account, never a personal login.',
    'Loops replaced by Select / Filter array where possible; Until loops have limits.',
    'Business ID added as tracked property and logged on failure.',
    'Run-history retention and secure inputs/outputs reviewed for sensitive data.',
    'Cost estimated per action type before go-live.',
  ],
  quiz: [
    { q: 'How many triggers can one workflow have?', a: ['Exactly one', 'Up to five', 'One per action', 'None'], c: 0, why: 'A workflow has exactly one trigger and any number of actions.' },
    { q: 'What does <code>?[\'country\']</code> do differently from <code>[\'country\']</code>?', a: ['Encrypts the value', 'Returns null instead of failing if the property is missing', 'Makes it optional in the schema', 'Nothing'], c: 1, why: 'The question mark makes property access null-safe.' },
    { q: 'Which is billed even when nothing happens (Consumption)?', a: ['A Service Bus trigger with messages', 'A polling trigger check', 'A skipped run condition', 'The designer'], c: 1, why: 'Polling checks are metered whether or not they find data.' },
    { q: 'Why are variables risky in a parallel for-each?', a: ['They are slow', 'They are shared run-wide so concurrent updates can overwrite each other', 'They cannot hold arrays', 'They cost extra'], c: 1, why: 'Use sequential loops or compute after the loop.' },
    { q: 'A managed connector stores its credential in...', a: ['The workflow JSON', 'An API connection resource', 'Key Vault automatically', 'The trigger'], c: 1, why: '<code>Microsoft.Web/connections</code> holds the token or credential.' },
    { q: 'What does Resubmit do?', a: ['Edits the old run', 'Starts a new run from the same trigger data', 'Rolls back actions', 'Deletes the run'], c: 1, why: 'It creates a new run with the original trigger payload; the workflow should be idempotent.' },
  ],
});

BOOK.add({
  id: 'logic-apps-standard', part: 6, order: 2, icon: '🏗️', minutes: 40,
  title: 'Consumption vs Standard in depth',
  tagline: 'Single-tenant Logic Apps: plans, stateful/stateless, built-in connectors, VNet, slots, VS Code, migration and break-even cost.',
  summary: '<b>Logic Apps Standard</b> runs the workflow engine on the Azure Functions runtime inside <b>your own hosting plan</b>. You get many workflows per app, built-in connectors that run in-process, VNet integration, private endpoints, deployment slots and local development. You pay for the plan instead of every action, which becomes cheaper above a break-even volume.',
  analogy: 'Consumption is a <b>taxi</b>: you pay per ride, nothing when idle, but you share the road and cannot park inside a private estate. Standard is a <b>leased car with a driver</b>: a fixed monthly fee, it can enter the private compound (VNet), carry many passengers (workflows) and you can tune it. Cheaper if you ride every day, wasteful if you ride twice a month.',
  points: [
    'Standard = <b>single-tenant</b>: one app holds <b>many workflows</b> and runs on a <b>WS1 / WS2 / WS3</b> plan (or App Service Environment). Billing is the plan, not the action.',
    '<b>Stateful</b> workflows persist every step to <b>Azure Storage</b> (durable, history, long waits). <b>Stateless</b> run in memory (fast, short, no resume).',
    '<b>Built-in service-provider connectors</b> (Service Bus, SQL, Blob, Event Hubs, Cosmos, Key Vault, SAP) run <b>in-process</b>, over your VNet, with managed identity.',
    '<b>VNet integration</b> (outbound) and <b>private endpoints</b> (inbound) put the app inside your private network.',
    'Develop locally in <b>VS Code</b>, deploy by <b>zip</b>, use <b>deployment slots</b>. Config lives in <code>connections.json</code>, <code>parameters.json</code> and app settings.',
    'The <b>storage account</b> is a hard dependency: if it is unreachable, stateful workflows stop.',
    'Break-even versus Consumption is typically <b>a few million built-in actions a month</b>; calculate with your mix.',
  ],
  read: [
    { h: 'Architecture: what runs where', p: `
      <p>A Standard Logic App is a <b>Function app with the workflows extension</b>. In one app (one resource) you have:</p>
      <ul>
        <li><b>Many workflows</b>, each in its own folder with a <code>workflow.json</code>.</li>
        <li><b>Shared files</b> at the root: <code>host.json</code> (runtime settings: retry, concurrency, timeouts), <code>connections.json</code> (connections and service-provider config), <code>parameters.json</code> (parameters per environment), local settings and optional Artifacts (maps, schemas).</li>
        <li><b>One hosting plan</b>: all workflows share CPU and memory, scale out together (elastic scale in WS plans) and share networking.</li>
        <li><b>A storage account</b> (AzureWebJobsStorage): holds workflow definitions' state, queues for scheduling and run history tables/blobs.</li>
      </ul>
      <p class="note">Consumption is multi-tenant and managed for you. In Standard you own sizing, networking, patching of settings and the storage account. That is the price of control.</p>` },
    { h: 'Hosting plans and pricing', p: `
      <table><tr><th>Plan</th><th>Size</th><th>Approx. price per instance</th><th>Use when</th></tr>
      <tr><td><b>WS1</b></td><td>1 vCPU, 3.5 GB</td><td>about $175 / month</td><td>Small to medium, a handful of workflows</td></tr>
      <tr><td><b>WS2</b></td><td>2 vCPU, 7 GB</td><td>about $350 / month</td><td>More parallel runs, bigger payloads, many workflows</td></tr>
      <tr><td><b>WS3</b></td><td>4 vCPU, 14 GB</td><td>about $700 / month</td><td>Heavy volumes, data mapping, large messages</td></tr>
      <tr><td><b>App Service Environment v3</b></td><td>Isolated, dedicated</td><td>high fixed fee</td><td>Strict isolation or compliance</td></tr></table>
      <p>WS plans scale out automatically (set minimum and maximum instance count; the minimum is <b>always billed</b>). Keep at least <b>2 instances</b> in production for availability and zone redundancy where offered. Storage and any managed-connector calls are extra.</p>` },
    { h: 'Stateful vs stateless', p: `
      <table><tr><th></th><th>Stateful</th><th>Stateless</th></tr>
      <tr><td>State</td><td>Saved to storage after each action</td><td>In memory only</td></tr>
      <tr><td>Run history</td><td>Always, every action input/output</td><td>Off by default (switch on for debugging, data is then kept in memory for a short time)</td></tr>
      <tr><td>Max run time</td><td>Up to 90 days (delays, approvals)</td><td>About 5 minutes</td></tr>
      <tr><td>Survives restart / scale-in</td><td>Yes, resumes</td><td>No, a run in flight is lost</td></tr>
      <tr><td>Latency / cost</td><td>More storage operations</td><td>Lowest latency, fewest storage operations</td></tr>
      <tr><td>Triggers</td><td>All, incl. polling and webhooks</td><td>Request, Service Bus and a few others; no polling triggers</td></tr>
      <tr><td>Use for</td><td>Business transactions, anything you must not lose or must audit</td><td>Fast stateless APIs, simple transformations, high-throughput chatty calls</td></tr></table>
      <p>You choose the <code>kind</code> per workflow (<code>Stateful</code> or <code>Stateless</code>), and can mix both in one app.</p>` },
    { h: 'Built-in service-provider connectors', p: `
      <p>In Standard, many popular connectors exist as <b>built-in</b> (service provider) connectors: Azure Service Bus, Event Hubs, Blob, Queue, Table, Cosmos DB, SQL Server, Key Vault, IBM MQ, SAP, SFTP-SSH, Azure OpenAI and more. They run <b>inside the app process</b>, not in Microsoft's shared connector service, so they:</p>
      <ul>
        <li>use your <b>VNet and private DNS</b> (a private SQL or Service Bus namespace just works);</li>
        <li>authenticate with <b>managed identity</b> (no stored secret) or connection string (stored in app settings);</li>
        <li>are not billed per call (you pay for the plan);</li>
        <li>are faster (no extra hop) and support higher throughput.</li>
      </ul>
      <p>Their config sits in <code>connections.json</code> under <code>serviceProviderConnections</code>, with values pulled from app settings, for example <code>@appsetting('serviceBus_fullyQualifiedNamespace')</code>. <b>Managed connectors</b> (Office 365, Salesforce, ...) are still available as API connections under <code>managedApiConnections</code> and are still billed per call.</p>
      <p>The built-in <b>SAP connector</b> in Standard uses the SAP NCo libraries you add to the app, talks to SAP over your VNet and VPN/ExpressRoute and needs no data gateway.</p>` },
    { h: 'Networking: VNet integration and private endpoints', p: `
      <ul>
        <li><b>Outbound: VNet integration.</b> Choose a dedicated subnet (delegated to <code>Microsoft.Web/serverFarms</code>, at least /26 recommended for scale). With <b>Route all</b> on, outbound traffic follows your UDRs and NAT. Then the app can call private SQL, private Service Bus (Premium), on-prem over VPN/ER and internal APIs by private IP.</li>
        <li><b>Inbound: private endpoint</b> (<code>sites</code> sub-resource) so the workflow's HTTPS endpoint is only reachable inside your network; combine with <b>access restrictions</b> and APIM (internal or with IP lock).</li>
        <li><b>Storage account:</b> if the storage account is firewalled, put it on the same VNet through private endpoints (blob, queue, table and file) and set <code>WEBSITE_CONTENTOVERVNET=1</code> where file shares are used. Wrong DNS or missing endpoints is the number one cause of "workflow runtime is unavailable".</li>
        <li><b>DNS:</b> link the private DNS zones (<code>privatelink.servicebus.windows.net</code>, <code>privatelink.database.windows.net</code>, <code>privatelink.blob.core.windows.net</code> ...) to the VNet.</li>
      </ul>` },
    { h: 'Developing, deploying, configuring', p: `
      <ul>
        <li><b>VS Code</b> with the <i>Azure Logic Apps (Standard)</i> extension: create a project, design workflows locally, run and debug with Azurite as local storage, and keep it all in Git.</li>
        <li><b>Deploy:</b> zip-deploy the project folder (<code>az logicapp deployment source config-zip</code>, GitHub Actions, Azure DevOps). Use <b>deployment slots</b> (available on WS plans) to stage, warm up and swap; mark environment-specific app settings as <i>slot settings</i>.</li>
        <li><b>Configuration:</b> <code>parameters.json</code> holds values per workflow parameter and refers to app settings; <code>connections.json</code> holds connection definitions; app settings carry the real values and secrets (as Key Vault references, <code>@Microsoft.KeyVault(SecretUri=...)</code>). The same package is then deployed to dev, test and prod with different settings.</li>
        <li><b>host.json</b> controls runtime behaviour: <code>Runtime.Backend.FlowRunTimeout</code>, retry and concurrency defaults, and max dispatcher counts. Change with care.</li>
        <li><b>Storage dependency:</b> run history and state live in the storage account (tables <code>flow...</code>, queues, blobs). Use <b>Standard_LRS or ZRS</b>, not shared with other busy apps, and use lifecycle rules to delete old history.</li>
      </ul>` },
    { h: 'Migrating Consumption to Standard', p: `
      <ol>
        <li><b>Inventory</b> workflows, connectors used, triggers and volume. Check which managed connectors have a built-in equivalent.</li>
        <li><b>Export:</b> in VS Code or the portal, <i>Export / Clone to Standard</i> (the migration tool generates a Standard project from Consumption definitions). It converts connections where it can; check <code>connections.json</code>.</li>
        <li><b>Rework:</b> replace managed connectors by built-in ones, move secrets to app settings / Key Vault references, replace on-prem gateway use by VNet + built-in SAP/SQL where possible.</li>
        <li><b>Test</b> in a Standard dev app with the same payloads. Compare run results and timings.</li>
        <li><b>Cut over:</b> disable the Consumption workflow, repoint callers (the trigger URL is new: use APIM so callers do not change), keep the old one for rollback for a week.</li>
      </ol>
      <p class="note">Request URLs and SAS keys change in the new app. Put APIM in front <i>before</i> migrating, so the move is invisible to callers.</p>` },
    { h: 'On-premises access from Logic Apps', p: `
      <table><tr><th>Option</th><th>Works in</th><th>Notes</th></tr>
      <tr><td>On-premises data gateway (cluster)</td><td>Managed connectors in Consumption and Standard</td><td>Install on 2+ nodes; same region as the app; managed connectors only</td></tr>
      <tr><td>VNet integration + VPN/ER</td><td>Standard: built-in connectors, HTTP</td><td>Direct private IP access; no gateway servers to patch</td></tr>
      <tr><td>SAP</td><td>Managed SAP connector via gateway, or built-in SAP in Standard over VNet</td><td>Enterprise-connector price on managed; built-in is in-plan</td></tr>
      <tr><td>Hybrid Connections</td><td>Not for Logic Apps workflow connectors</td><td>Use gateway or VNet instead</td></tr></table>
      <p>For high availability of a managed gateway, use a <b>gateway cluster</b>: with one node, every patch is an outage. See the integration patterns chapter for details.</p>` },
    { h: 'Break-even: Consumption or Standard?', p: `
      <p>Consumption cost = executed actions × price. Standard cost = plan + storage + managed-connector calls. With built-in actions at $0.000025:</p>
      <ul>
        <li>WS1 at $175 equals about <b>7 million built-in actions a month</b> (about 230,000 a day).</li>
        <li>If half the actions are standard managed connectors ($0.000125), Consumption reaches $175 at about <b>2.3 million actions</b>, but Standard still pays for those calls, so the gap is smaller.</li>
        <li>Enterprise-connector heavy (SAP): Standard with the built-in connector wins at very low volume (about <b>175,000 SAP calls</b> equal the plan).</li>
      </ul>
      <p>Non-cost reasons to pick Standard regardless: VNet, private endpoints, slots, local dev, many workflows, custom code. Reasons for Consumption: tiny or unpredictable volume, nothing to run when idle. Use the calculator tab with your numbers.</p>` },
  ],
  terms: [
    ['Single-tenant', 'Your workflows run in a plan you own, isolated from other customers\' workloads.'],
    ['Workflow Standard plan (WS1–WS3)', 'Hosting plan for Standard Logic Apps; price per vCPU and memory with elastic scale-out.'],
    ['Stateful workflow', 'Workflow that persists every step to storage; supports history and long runs.'],
    ['Stateless workflow', 'Workflow that runs in memory; fast, short, no resume.'],
    ['Service-provider (built-in) connector', 'Connector that runs inside the app process and uses your network and managed identity.'],
    ['VNet integration', 'Outbound connectivity from the app into a delegated subnet of your VNet.'],
    ['Private endpoint', 'A private IP in your VNet for inbound access to the app or to a dependency.'],
    ['connections.json', 'File with managed API connections and service-provider connections for the app.'],
    ['parameters.json', 'File that sets workflow parameter values, often from app settings.'],
    ['host.json', 'Runtime configuration file of the Functions host that runs the workflows.'],
    ['Deployment slot', 'A staging copy of the app that can be swapped into production.'],
    ['Azurite', 'Local storage emulator used when debugging Standard workflows on a laptop.'],
    ['Slot setting', 'App setting that stays with the slot instead of moving during a swap.'],
    ['ASE v3', 'App Service Environment: a fully isolated single-tenant hosting environment.'],
    ['Break-even', 'Volume at which the flat plan costs the same as per-action billing.'],
  ],
  links: [
    ['Single-tenant vs multi-tenant', 'https://learn.microsoft.com/azure/logic-apps/single-tenant-overview-compare'],
    ['Create a Standard workflow in the portal', 'https://learn.microsoft.com/azure/logic-apps/create-single-tenant-workflows-azure-portal'],
    ['Create Standard workflows in VS Code', 'https://learn.microsoft.com/azure/logic-apps/create-single-tenant-workflows-visual-studio-code'],
    ['Secure traffic with VNet and private endpoints', 'https://learn.microsoft.com/azure/logic-apps/secure-single-tenant-workflow-virtual-network-private-endpoint'],
    ['Edit host and app settings', 'https://learn.microsoft.com/azure/logic-apps/edit-app-settings-host-settings'],
    ['Logic Apps pricing', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-pricing'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'std', title: 'Standard app, VNet and private backend', vb: [360, 470],
      desc: 'Orders arrive on Service Bus. One Standard Logic App (several workflows on one WS plan) processes them. It calls a <b>private API and SQL</b> through VNet integration and keeps workflow state in a <b>storage account</b>. Failures go to a failed store.',
      normal: 'Normal day: the app drains the queue, calls the private API, stores state, no failures.',
      zones: [
        { label: 'Azure', x: 8, y: 64, w: 344, h: 400, tone: 'net' },
        { label: 'VNet (private)', x: 14, y: 228, w: 150, h: 152, tone: 'sec' },
      ],
      nodes: [
        { id: 'src', label: 'Order system', sub: 'sends orders', icon: '🛒', x: 180, y: 34, kind: 'source', rate: 1.2,
          info: { what: 'Producer of orders.' } },
        { id: 'sb', label: 'Service Bus', sub: 'built-in trigger', icon: '📨', x: 180, y: 102, kind: 'queue', queue: true, cap: 40, qmax: 40, maxDelivery: 5, lock: 1.5,
          info: { what: 'Buffer in front of the app. The built-in trigger uses managed identity and runs in the app process.', see: 'messaging' } },
        { id: 'app', label: 'Logic App Std', sub: 'WS1 · 3 workflows', icon: '🏗️', x: 180, y: 176, conc: 6, cap: 4.5, retries: 2, retryDelay: 1, fanout: true,
          info: { what: 'One app, one plan: <code>process-order</code>, <code>process-invoice</code> and <code>resubmit</code> workflows share the same CPU and memory.', how: ['Stateful workflows persist each step to storage', 'VNet integration (subnet snet-logic) gives private access', 'Min 2 instances in production'], cost: 'WS1 about $175 / month per instance; built-in actions not billed per call.', breaks: ['A noisy workflow can starve others: split into separate apps when needed', 'Plan too small → queue grows'], see: 'scaling' } },
        { id: 'api', label: 'Private API', sub: 'internal, no public IP', icon: '🔒', x: 70, y: 268, w: 100, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'Your backend reachable only through the VNet (private endpoint or internal load balancer).', breaks: ['Missing private DNS zone link → name does not resolve → calls fail'] } },
        { id: 'stor', label: 'Storage', sub: 'workflow state', icon: '🪣', x: 280, y: 268, w: 100, kind: 'store', conc: 8, cap: 12,
          info: { what: 'Holds run state and history for stateful workflows (blob, queue, table).', how: ['Private endpoints for blob, queue, table, file when firewalled', 'Lifecycle rule to expire old history'], breaks: ['Unreachable or key rotated → runtime fails; <b>all stateful workflows stop</b>'] } },
        { id: 'db', label: 'SQL (PE)', sub: 'private endpoint', icon: '🗄️', x: 70, y: 345, w: 100, kind: 'store', conc: 8, cap: 20,
          info: { what: 'Azure SQL reached by the built-in SQL connector over a private endpoint.' } },
        { id: 'fail', label: 'Failed store', sub: 'table / queue', icon: '☠️', x: 180, y: 430, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Catch scope target for items that cannot be processed.', see: 'logic-apps-ops' } },
      ],
      links: [
        { from: 'src', to: 'sb', label: 'send' },
        { from: 'sb', to: 'app', label: 'in-process' },
        { from: 'app', to: 'api', sync: true, label: 'via VNet', at: 0.45 },
        { from: 'app', to: 'stor', sync: true, label: 'state', at: 0.45 },
        { from: 'api', to: 'db' },
        { from: 'app', to: 'fail', fail: true, label: 'Catch', via: [[352, 176], [352, 430]] },
      ],
      scenarios: [
        { id: 'stordown', label: 'Storage unreachable', down: ['stor'], desc: '<b>The storage account is down, firewalled or its key rotated.</b> Stateful workflows cannot persist state, so runs fail (amber retries, then the failed store). This is the hidden dependency of Standard.' },
        { id: 'apidown', label: 'Private API down', down: ['api'], desc: '<b>The private backend is unavailable.</b> Calls retry then fail to the failed store while state writes still succeed.' },
        { id: 'burst', label: 'Burst ×4', load: 4, desc: '<b>Traffic ×4.</b> The queue buffers; the plan\'s capacity is the limit. Add instances (scale out) or move to WS2 if the backlog stays.' },
        { id: 'small', label: 'Plan too small', slow: { app: 0.15 }, desc: '<b>The plan is undersized or CPU-starved.</b> Throughput drops sharply and the queue grows even at normal load. Fix: more instances or a bigger SKU, not more retries.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'A stateful run in a Standard app', diagram: 'std',
      steps: [
        { t: 'Message arrives', links: ['src>sb'], d: '<p>The order lands on the queue. Nothing reaches the app yet.</p>' },
        { t: 'Built-in trigger receives it', links: ['sb>app'], d: '<p>The in-process Service Bus trigger locks the message using managed identity and creates a run. Concurrency limits live in the trigger settings and <code>host.json</code>.</p>' },
        { t: 'State is saved to storage', links: ['app>stor'], d: '<p>After each action the engine writes the inputs, outputs and status to the storage account. If the instance dies, another instance continues from the last saved step.</p>', warn: 'Storage latency and availability are part of your workflow latency and availability.' },
        { t: 'Calls go through the VNet', links: ['app>api', 'api>db'], d: '<p>Outbound traffic leaves through the integration subnet. The private API name resolves through the linked private DNS zone to a private IP.</p>' },
        { t: 'Failure goes to the Catch path', links: ['app>fail'], d: '<p>If retries are exhausted, the Catch scope saves the item. The run ends Failed so alerts fire.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Consumption, Standard WS plans and an ASE compared. Numbers are approximate.',
    cols: ['', 'Consumption', 'Standard WS1', 'Standard WS2/WS3', 'Standard on ASE v3'],
    rows: [
      ['Billing', 'Per action', 'About $175 / month / instance', 'About $350 / $700', 'Fixed ASE fee + instances'],
      ['Workflows per app', '1', 'Many', 'Many', 'Many'],
      ['VNet / private endpoints', 'Gateway only', 'Yes', 'Yes', 'Yes (inside the ASE)'],
      ['Built-in connectors', 'Basic set only', 'Full service-provider set', 'Full', 'Full'],
      ['Local dev, slots', 'No', 'Yes', 'Yes', 'Yes'],
      ['Scale to zero cost', 'Yes', 'No (min instance billed)', 'No', 'No'],
      ['Stateful run history', 'Yes', 'Yes (your storage)', 'Yes', 'Yes'],
      ['Best volume', 'Low / spiky', 'Medium', 'High', 'Isolated / regulated'],
    ],
    best: [
      { name: 'Consumption', when: 'Under about a million actions a month, spiky, no private networking.' },
      { name: 'Standard WS1', when: 'A team\'s production integrations, VNet needed, 2–10 workflows.' },
      { name: 'Standard WS2 / WS3', when: 'High volume or heavy mapping; large messages; many parallel runs.' },
      { name: 'ASE v3', when: 'Compliance demands a fully isolated environment.' },
    ],
  },
  decide: {
    title: 'Consumption or Standard?', start: 'q1',
    nodes: {
      q1: { q: 'Must workflows reach private systems (VNet, private endpoints) without a data gateway?', a: [['Yes', 'q3'], ['No', 'q2']] },
      q2: { q: 'More than about 5 million actions per month, or more than a handful of workflows?', a: [['Yes', 'rStd'], ['No', 'rCons']] },
      q3: { q: 'Is a fully isolated environment mandated by compliance?', a: [['Yes', 'rAse'], ['No', 'rStd']] },
      rCons: { r: 'Logic Apps Consumption', why: 'Pay per action, nothing idle to pay for.' },
      rStd: { r: 'Logic Apps Standard (WS1, then scale)', why: 'Private networking, built-in connectors, slots, flat plan cost.' },
      rAse: { r: 'Standard on App Service Environment v3', why: 'Isolation at a higher fixed cost.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Find the break-even. Same workload on Consumption versus Standard plans. Slide <b>actions per day</b> and watch the cheapest plan change. A production Standard app should have 2 instances; set that below.',
    inputs: [
      { id: 'acts', label: 'Total actions per day', min: 1000, max: 20000000, val: 300000, log: true, unit: '/day' },
      { id: 'mgd', label: 'Standard managed-connector share', min: 0, max: 100, val: 15, unit: '%' },
      { id: 'ent', label: 'Enterprise-connector share (e.g. SAP, managed)', min: 0, max: 50, val: 0, unit: '%' },
      { id: 'inst', label: 'Plan instances (min)', min: 1, max: 4, val: 1, unit: '' },
    ],
    plans: [
      { name: 'Consumption', note: 'per action', items: [
        { label: 'Built-in actions', note: '$0.000025', unit: 'thousand', price: 0.025, qty: v => v.acts * 30 * (1 - v.mgd / 100 - v.ent / 100) / 1000 },
        { label: 'Standard-connector actions', note: '$0.000125', unit: 'thousand', price: 0.125, qty: v => v.acts * 30 * v.mgd / 100 / 1000 },
        { label: 'Enterprise-connector actions', note: '$0.001', unit: 'thousand', price: 1.0, qty: v => v.acts * 30 * v.ent / 100 / 1000 },
      ] },
      { name: 'Standard WS1', note: 'built-in SAP / SQL / Service Bus in plan', items: [
        { label: 'Plan instances', note: 'extra instances when above ~3M actions/day each', unit: 'instance-month', price: 175, qty: v => Math.max(v.inst, Math.ceil(v.acts / 3e6)) },
        { label: 'Storage', note: 'grows with volume', unit: 'month', price: 10, qty: v => 1 + v.acts / 5e6 },
        { label: 'Managed-connector actions still metered', unit: 'thousand', price: 0.125, qty: v => v.acts * 30 * v.mgd / 100 / 1000 },
      ] },
      { name: 'Standard WS2', note: 'more headroom', items: [
        { label: 'Plan instances', unit: 'instance-month', price: 350, qty: v => Math.max(v.inst, Math.ceil(v.acts / 6e6)) },
        { label: 'Storage', unit: 'month', price: 15, qty: v => 1 + v.acts / 5e6 },
        { label: 'Managed-connector actions still metered', unit: 'thousand', price: 0.125, qty: v => v.acts * 30 * v.mgd / 100 / 1000 },
      ] },
    ],
    tips: [
      'Below about 200,000 built-in actions a day, Consumption is usually cheaper. Above about 250,000 a day (mostly built-in), WS1 wins.',
      'Enterprise connectors flip the answer early: if you use the SAP managed connector heavily, the built-in SAP connector in Standard saves money fast.',
      'The Standard minimum instance is billed all month. Reserved capacity or a savings plan can reduce it (check current options).',
      'One plan hosting many workflows spreads the fixed cost: consolidate small Logic Apps into one Standard app where isolation allows.',
      'Dev and test: use a Consumption app or stop/delete test plans; a WS1 left running costs $175 a month.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Create a Standard app on WS1 with VNet integration, a managed identity and a deployment slot, then deploy a package.',
    arch: 'Plan <code>asp-logic-prod</code> (WS1) → app <code>logic-orders-prod</code> → VNet subnet <code>snet-logic</code> → private SQL and Service Bus; storage via managed identity.',
    steps: [
      { t: 'Create the plan, storage and app', d: 'WS1 plan, storage with no public blob access, app with system identity.',
        cli: 'az group create -n rg-integ-prod -l centralindia\naz storage account create -g rg-integ-prod -n stlogicprod01 -l centralindia --sku Standard_ZRS --allow-blob-public-access false --min-tls-version TLS1_2\naz appservice plan create -g rg-integ-prod -n asp-logic-prod -l centralindia --sku WS1\naz logicapp create -g rg-integ-prod -n logic-orders-prod --plan asp-logic-prod --storage-account stlogicprod01\naz webapp identity assign -g rg-integ-prod -n logic-orders-prod',
        portal: '1. Create a resource → <b>Logic App</b> → <b>Workflow Service Plan</b>.\n2. Pick region Central India, plan <b>WS1</b>, zone redundancy on if offered for your plan.\n3. Storage: create new; Networking tab: enable <b>public access off</b> if you will use private endpoints.\n4. Identity → System assigned → On.',
        bicep: "resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {\n  name: 'asp-logic-prod'\n  location: 'centralindia'\n  sku: { name: 'WS1', tier: 'WorkflowStandard' }\n  properties: { elasticScaleEnabled: true, maximumElasticWorkerCount: 4 }\n}" },
      { t: 'Add VNet integration and a private endpoint', d: 'Delegated subnet for outbound, private endpoint for inbound.',
        cli: 'az network vnet subnet create -g rg-net -n snet-logic --vnet-name vnet-hub-prod --address-prefixes 10.10.8.0/26 --delegations Microsoft.Web/serverFarms\naz webapp vnet-integration add -g rg-integ-prod -n logic-orders-prod --vnet /subscriptions/<sub>/resourceGroups/rg-net/providers/Microsoft.Network/virtualNetworks/vnet-hub-prod --subnet snet-logic\naz network private-endpoint create -g rg-integ-prod -n pe-logic-prod --vnet-name vnet-hub-prod --subnet snet-pe --private-connection-resource-id $(az webapp show -g rg-integ-prod -n logic-orders-prod --query id -o tsv) --group-id sites --connection-name logic-sites\naz webapp config appsettings set -g rg-integ-prod -n logic-orders-prod --settings WEBSITE_VNET_ROUTE_ALL=1' },
      { t: 'Configure app settings and connections', d: 'Identity-based settings for the built-in Service Bus connector, secrets as Key Vault references.',
        code: "// connections.json (excerpt)\n{\n  \"serviceProviderConnections\": {\n    \"serviceBus\": {\n      \"parameterValues\": {\n        \"fullyQualifiedNamespace\": \"@appsetting('serviceBus_fullyQualifiedNamespace')\",\n        \"authProvider\": { \"Type\": \"ManagedServiceIdentity\" }\n      },\n      \"serviceProvider\": { \"id\": \"/serviceProviders/serviceBus\" },\n      \"displayName\": \"serviceBus\"\n    }\n  },\n  \"managedApiConnections\": {}\n}\n// app settings\n// serviceBus_fullyQualifiedNamespace = sb-orders-prod-01.servicebus.windows.net\n// ERP_PASSWORD = @Microsoft.KeyVault(SecretUri=https://kv-integ-prod.vault.azure.net/secrets/erp-password/)",
        cli: 'az webapp config appsettings set -g rg-integ-prod -n logic-orders-prod --settings serviceBus_fullyQualifiedNamespace=sb-orders-prod-01.servicebus.windows.net "ERP_PASSWORD=@Microsoft.KeyVault(SecretUri=https://kv-integ-prod.vault.azure.net/secrets/erp-password/)"' },
      { t: 'Create a slot and deploy', d: 'Zip-deploy to staging, test, then swap. Mark environment-specific settings as slot settings.',
        cli: 'az webapp deployment slot create -g rg-integ-prod -n logic-orders-prod --slot staging\ncd logic-project && zip -r ../logic.zip . && cd ..\naz logicapp deployment source config-zip -g rg-integ-prod -n logic-orders-prod --slot staging --src logic.zip\naz webapp deployment slot swap -g rg-integ-prod -n logic-orders-prod --slot staging --target-slot production' },
      { t: 'Scale settings and alerts', d: 'Minimum two instances; alert on failed runs and on the plan CPU.',
        cli: 'az resource update -g rg-integ-prod -n logic-orders-prod --resource-type Microsoft.Web/sites --set properties.siteConfig.minimumElasticInstanceCount=2\naz monitor metrics alert create -g rg-integ-prod -n alert-plan-cpu --scopes $(az appservice plan show -g rg-integ-prod -n asp-logic-prod --query id -o tsv) --condition "avg CpuPercentage > 80" --window-size 15m --evaluation-frequency 5m --action <action-group-id>' },
    ],
    verify: [
      'The workflow endpoint resolves to a private IP from inside the VNet and is refused from the internet.',
      'Block the storage account (deny firewall): stateful runs fail and the alert fires; restore access.',
      'Swap the slot: the production endpoint keeps serving, new workflow version active.',
      'From Kudu / console: <code>nslookup sb-orders-prod-01.servicebus.windows.net</code> returns a private IP.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Storage account firewalled without private endpoints', symptom: 'Workflows disappear or the runtime reports it is unavailable.', cause: 'The app cannot reach blob / queue / table / file endpoints.', fix: 'Private endpoints for all four services, DNS zones linked, <code>WEBSITE_CONTENTOVERVNET=1</code> where needed.' },
    { t: 'Storage key rotated', symptom: 'App fails after a routine key rotation.', cause: 'App settings still contain the old key.', fix: 'Use identity-based storage access (<code>AzureWebJobsStorage__accountName</code> with roles) or update settings during rotation.' },
    { t: 'Subnet too small', symptom: 'Scale-out stalls with no capacity errors.', cause: 'Integration subnet with too few addresses.', fix: 'Use /26 or larger; do not share it with other services.' },
    { t: 'Missing private DNS', symptom: 'Private SQL / Service Bus names resolve to public IPs or fail.', cause: 'Zone not linked to the VNet.', fix: 'Link <code>privatelink.*</code> zones; test with nslookup from the app console.' },
    { t: 'One plan, noisy workflows', symptom: 'A heavy mapping workflow slows unrelated ones.', cause: 'Shared CPU and memory.', fix: 'Split heavy workflows into their own app/plan; scale out.' },
    { t: 'Slot swap breaks settings', symptom: 'Production points at test resources after a swap.', cause: 'Settings not marked as slot settings.', fix: 'Mark environment-specific values as slot settings.' },
    { t: 'Plan left running for dev', symptom: 'Unexpected $175 per month for an unused app.', cause: 'WS plans bill the minimum instance continuously.', fix: 'Use Consumption for dev, or delete test plans; tag owners.' },
    { t: 'Stateful for everything', symptom: 'High storage cost and latency for simple lookups.', cause: 'Every action persisted.', fix: 'Use stateless for short request/response APIs.' },
  ],

  checklist: [
    'Standard vs Consumption decision recorded with a cost calculation.',
    'Plan sized for peak; minimum 2 instances in production.',
    'Storage account: ZRS/LRS, private endpoints, identity-based access or rotation process.',
    'VNet integration subnet /26 or larger; private DNS zones linked.',
    'Built-in connectors with managed identity wherever available.',
    'App settings and parameters per environment; secrets as Key Vault references.',
    'Deployment by pipeline to a slot, smoke test, then swap.',
    'Stateful vs stateless chosen per workflow.',
    'Callers use APIM so the endpoint URL can change.',
    'Alerts on failed runs, plan CPU / memory and storage errors.',
  ],
  quiz: [
    { q: 'What do you pay for in Logic Apps Standard?', a: ['Each action', 'The hosting plan (plus storage and managed-connector calls)', 'Run history only', 'Designer minutes'], c: 1, why: 'Built-in actions are covered by the plan; only managed connector calls are metered.' },
    { q: 'A workflow must wait 3 days for an approval. Which kind?', a: ['Stateless', 'Stateful', 'Either', 'Neither'], c: 1, why: 'Only stateful keeps state in storage for long waits.' },
    { q: 'Why does a private storage account matter for Standard?', a: ['Cosmetic', 'The runtime stores state there; if unreachable, stateful workflows stop', 'It stores connectors', 'It holds the plan'], c: 1, why: 'Storage is a hard dependency.' },
    { q: 'Which gives private network access to SQL without a data gateway?', a: ['Consumption + managed SQL connector', 'Standard + VNet integration + built-in SQL connector', 'Power Automate', 'Event Grid'], c: 1, why: 'Built-in connectors run in your VNet-integrated app.' },
    { q: 'Where do you keep environment-specific values for a Standard app?', a: ['Hard-coded in workflow.json', 'App settings referenced by parameters.json / connections.json', 'In the trigger URL', 'In the storage account'], c: 1, why: 'The package is identical across environments; settings differ.' },
    { q: 'You move from Consumption to Standard. What changes for callers?', a: ['Nothing', 'The trigger URL and key', 'The JSON schema', 'The HTTP verb'], c: 1, why: 'Use APIM in front so callers do not change.' },
  ],
});

BOOK.add({
  id: 'logic-apps-ops', part: 6, order: 3, icon: '🛡️', minutes: 45,
  title: 'Logic Apps: reliable & secure operations',
  tagline: 'Try/catch, retries, concurrency, secrets, monitoring with KQL, CI/CD, B2B and a failure runbook.',
  summary: 'A workflow that works on a good day is easy. This chapter is about the bad days: <b>retries, run-after, try/catch scopes, concurrency limits, secrets, monitoring, alerts, deployment and a runbook</b> for the failures you will meet in production (429 throttling, gateway offline, expired connections, size limits).',
  analogy: 'Think of an airline operations room. Every flight (run) has a plan B: a diversion airport (Catch scope), a limit on how many planes land per hour (concurrency), locked cockpit doors (secure inputs, Key Vault, identity), radar screens (diagnostics, KQL, alerts) and a checklist for engine trouble (the runbook). Nobody relies on "it will be fine".',
  points: [
    '<b>Run after</b> controls what follows an action: succeeded, <b>failed</b>, <b>skipped</b>, <b>timed out</b>. Scopes turn this into <b>try / catch / finally</b>.',
    '<b>Retry policy</b>: default exponential, <b>4 retries</b> on 408 / 429 / 5xx. Choose <i>fixed</i>, <i>exponential</i> or <i>none</i> per action; set a <b>timeout</b>.',
    'Handled errors must still end the run <b>Failed</b> (Terminate) or the run looks green while data is missing. <b>Compensate</b> earlier steps explicitly: Logic Apps does not roll back.',
    '<b>Concurrency</b>: limit trigger runs and for-each parallelism. Variables in parallel loops are a <b>race condition</b>.',
    '<b>No secrets in the definition</b>: managed identity, Key Vault, <b>secure inputs/outputs</b>, protected request triggers.',
    '<b>Monitor</b>: diagnostics to Log Analytics, KQL on failed runs, alerts on failed runs and latency, tracked properties for business IDs.',
    'Deploy with <b>Bicep / pipeline</b>, parameterise connections, never edit production by hand.',
  ],
  read: [
    { h: 'Error handling: run-after and scopes', p: `
      <p>Each action has <b>run after</b> settings for the previous action: <b>is successful</b> (default), <b>has failed</b>, <b>is skipped</b>, <b>has timed out</b>. Combine them to build error paths.</p>
      <p><b>Try / catch / finally with scopes:</b></p>
      <ol>
        <li>Put the real work in a <b>Scope</b> named <code>Try</code>. A scope's status is the worst of its children.</li>
        <li><b>Catch</b> scope: run after Try with <b>has failed</b> and <b>has timed out</b> only. Read <code>result('Try')</code> to filter the failed actions and their error messages.</li>
        <li>In Catch: save the payload and error (table, queue or SQL), notify, then <b>Terminate</b> with status <b>Failed</b> so run history shows red and alerts fire.</li>
        <li><b>Finally</b> scope: run after Try and Catch with all four statuses ticked, for cleanup (release a lock, delete a temp blob).</li>
      </ol>
      <p><b>The Service Bus trigger rule:</b> if the run <i>fails</i>, the message is abandoned and redelivered (then dead-lettered at max delivery count). If Catch handled it and the run ends <i>Succeeded</i>, the message is completed and gone, so Catch must store the data durably first. Choose one path: "let the queue redeliver" or "park it and alert".</p>
      <p><b>Compensation.</b> Logic Apps has no transaction across steps. If step 1 created a record and step 2 failed, <b>you</b> undo step 1 in Catch (cancel, delete, mark void) or design step 1 as idempotent so a resubmit simply repeats it. Write down the compensation for every step that changes something.</p>` },
    { h: 'Retry policies and timeouts', p: `
      <table><tr><th>Policy</th><th>Behaviour</th><th>Use for</th></tr>
      <tr><td><b>Default</b></td><td>Exponential, 4 retries, first wait about 7 s (range 5 s to 1 h)</td><td>Most HTTP and connector calls</td></tr>
      <tr><td><b>Exponential</b></td><td>Interval doubles with random jitter; set count (up to 90), interval, min and max</td><td>Shared back ends under load</td></tr>
      <tr><td><b>Fixed</b></td><td>Same wait every time</td><td>Predictable systems, polling a status</td></tr>
      <tr><td><b>None</b></td><td>Fail on first error</td><td>Non-idempotent calls without a key; you handle retry yourself</td></tr></table>
      <p>Retries happen on HTTP <b>408, 429, 5xx</b> and network errors; <b>Retry-After</b> headers are honoured. A 400, 401, 403 or 404 is <b>not</b> retried. Each retry is a billed action on Consumption and extra load on a struggling back end.</p>
      <p><b>Timeouts:</b> an HTTP action waits up to about 2 minutes (the synchronous limit) unless you set <code>operationOptions: "DisableAsyncPattern"</code>/use the async pattern; set the action <b>timeout</b> (ISO 8601, e.g. <code>PT30S</code>) to your SLA. Total retry time must be shorter than the Service Bus lock or you will get duplicate runs.</p>
      <p><b>When retries are not enough:</b> outage of hours → add a <b>retry queue with scheduled delivery</b> (see the patterns chapter) rather than increasing the retry count.</p>` },
    { h: 'Concurrency, debatching and singletons', p: `
      <ul>
        <li><b>Trigger concurrency:</b> <code>runtimeConfiguration.concurrency.runs</code> (1–50) limits parallel runs; the rest wait in the queue or in <code>maximumWaitingRuns</code>. Unlimited by default. Set it to what the slowest dependency tolerates.</li>
        <li><b>For-each:</b> <code>runtimeConfiguration.concurrency.repetitions</code> (1–50, default 20). Use 1 for ordered or non-thread-safe work.</li>
        <li><b>Race condition:</b> parallel iterations that use <b>Increment variable</b> or <b>Append to array variable</b> overwrite each other. Fix: sequential loop, or make each iteration <i>return</i> a value (Compose / Select) and aggregate after the loop (<code>length()</code>, <code>union()</code>, <code>join()</code>).</li>
        <li><b>Debatching:</b> <code>splitOn</code> gives one run per item with its own history, concurrency and failure. Prefer it to a giant for-each for independent items.</li>
        <li><b>Singleton:</b> "only one run at a time" = trigger concurrency 1 with <code>maximumWaitingRuns</code>. For recurrence jobs that must not overlap, also guard with a lock: write a lease blob or row at start and skip if present.</li>
        <li>Concurrency control on a trigger, once enabled in Consumption, cannot be switched off in the designer, only changed. Choose a value, do not experiment on production.</li>
      </ul>` },
    { h: 'Security', p: `
      <ul>
        <li><b>Secure inputs and outputs</b> on every action that touches tokens or personal data (<code>runtimeConfiguration.secureData.properties = ["inputs","outputs"]</code>). Otherwise bodies and headers sit in plain text in run history for anyone with Reader access.</li>
        <li><b>Key Vault + managed identity.</b> Never type a password in a definition. Use managed identity for HTTP, Service Bus, SQL and Storage. If a secret is unavoidable, read it from Key Vault with the connector or a Key Vault reference in a Standard app setting, and mark the action's outputs secure.</li>
        <li><b>Request trigger protection.</b> The default URL carries a SAS signature (<code>sig=...</code>). Treat it as a password; rotate it with <b>Regenerate access keys</b>. Add <b>IP restrictions</b> (allowed caller IPs), and for real authentication enable <b>Entra ID OAuth</b> on the trigger (policy checks the <code>Authorization</code> header; you can require OAuth only) or, better, put <b>APIM</b> in front and restrict the Logic App to APIM\'s IP / private endpoint.</li>
        <li><b>Standard:</b> Easy Auth (built-in authentication) can protect the workflow endpoints, and private endpoints remove public exposure.</li>
        <li><b>RBAC:</b> separate who can <i>edit</i> (Logic App Contributor), <i>operate</i> (Logic App Operator: enable, disable, resubmit) and <i>read run data</i> (Reader sees run history and payloads!).</li>
        <li><b>Run history retention</b> counts as data retention: shorten it for sensitive payloads.</li>
      </ul>` },
    { h: 'Monitoring: diagnostics, KQL, alerts', p: `
      <p>Run history in the portal is for one run. For fleets, turn on <b>diagnostic settings</b> to a <b>Log Analytics</b> workspace: category <code>WorkflowRuntime</code> (Consumption; table <code>AzureDiagnostics</code>, <code>ResourceProvider == "MICROSOFT.LOGIC"</code>) or <code>WorkflowRuntime</code> for Standard (same tables via resource-specific mode: <code>LogicAppWorkflowRuntime</code> when enabled), plus metrics. The older <b>Logic Apps Management</b> solution gives ready-made views, but plain KQL and workbooks are the modern route.</p>
      <p>Example KQL (Consumption diagnostics):</p>
      <p><code>AzureDiagnostics | where ResourceProvider == "MICROSOFT.LOGIC" and Category == "WorkflowRuntime" and status_s == "Failed" and OperationName endswith "workflows runs" | summarize failures = count() by resource_workflowName_s, bin(TimeGenerated, 1h) | order by TimeGenerated desc</code></p>
      <p>Find one order: add <b>tracked properties</b> and query <code>trackedProperties_orderKey_s == "ORD-1042"</code>. Pass a <b>correlation ID</b> (a header on every HTTP call, logged as a tracked property) so one business transaction can be followed across workflows, queues and APIs.</p>
      <p><b>Alerts to create on day one:</b></p>
      <ul>
        <li><b>Runs Failed</b> (metric) &gt; 0 in 5 minutes, or failure rate above a threshold.</li>
        <li><b>Run latency / duration</b> above your SLA, and <b>Trigger Fire Latency</b> (queue pickup delay).</li>
        <li><b>Action throttled events</b> (429s) rising; <b>Trigger throttled events</b>.</li>
        <li>Service Bus <b>dead-letter count</b> &gt; 0 and <b>active messages</b> backlog.</li>
        <li>KQL log alert for failed runs with a specific error text (for example <code>Unauthorized</code>: connection expired).</li>
        <li>Failed-store row count &gt; 0 (your Catch scope target).</li>
      </ul>` },
    { h: 'Deployment: Bicep and CI/CD', p: `
      <ul>
        <li><b>Consumption:</b> deploy <code>Microsoft.Logic/workflows</code> with Bicep or ARM; keep the definition in a JSON file and load it with <code>loadJsonContent()</code>. Connections are separate resources (<code>Microsoft.Web/connections</code>) referenced in the <code>$connections</code> parameter; parameterise them so the same template works in dev and prod. Managed-identity connections avoid secrets in templates.</li>
        <li><b>Standard:</b> build a zip of the project and deploy with <code>az logicapp deployment source config-zip</code> or a pipeline task; infrastructure (plan, storage, app, VNet) in Bicep. Use slots and swaps for zero-downtime releases.</li>
        <li>Pipeline stages: lint JSON, deploy infra, deploy workflows to test, run <b>contract tests</b> (send sample messages, assert results), approve, deploy to prod. Production should not be edited in the designer.</li>
        <li><b>Rollback:</b> keep the previous zip / template version; redeploy it. Logic Apps keeps version history per workflow, but Git is your real history.</li>
      </ul>` },
    { h: 'B2B and EDI with an Integration Account (brief)', p: `
      <p>For trading partners using <b>AS2, X12 or EDIFACT</b>, Logic Apps provides B2B actions backed by an <b>Integration Account</b>: partners, agreements, schemas, maps and certificates. Typical flow: receive AS2 → decode X12 → validate against the schema → transform to JSON → publish to Service Bus → send an acknowledgement (997 / MDN). Tiers: Free (development), <b>Basic</b> (about $300 a month) and <b>Standard</b> (about $1,000 a month). Enterprise connectors (X12, AS2) are billed at the enterprise rate on Consumption. Only use it if you really have EDI partners; JSON/REST partners do not need it.</p>` },
    { h: 'Runbook: common failures', p: `
      <table><tr><th>Symptom</th><th>Likely cause</th><th>What to do</th></tr>
      <tr><td><b>429 Too Many Requests</b> from a connector or API</td><td>You exceed the service or connector throttle (for example SharePoint, Office 365, SQL)</td><td>Lower trigger / for-each concurrency, add exponential retry with Retry-After, batch calls, spread schedules; check per-connection limits in the connector docs</td></tr>
      <tr><td>Actions fail with <b>Unauthorized / 401 / connection not authenticated</b></td><td>Expired or revoked connection token, changed password, MFA policy</td><td>Re-authorise the API connection, move to managed identity or a service principal, alert on this error</td></tr>
      <tr><td><b>On-prem actions fail</b> ("gateway offline", 502)</td><td>Gateway service stopped, server rebooted, wrong region, SAP libraries missing</td><td>Check gateway status in the portal, restart the service, check outbound connectivity (443 plus relay ports), add a second node</td></tr>
      <tr><td><b>Request / message too large</b> (413, content size)</td><td>Payload above limit (messages around 100 MB for the connector chunking, HTTP about 100 MB, Service Bus Standard 256 KB)</td><td>Claim check (store in Blob, pass a reference), enable chunking where supported, compress</td></tr>
      <tr><td><b>Action limits</b>: for-each over 100,000 items, run duration 90 days, 100,000 actions per run (varies by tier)</td><td>Giant loops or very long waits</td><td>Use splitOn or child workflows, process in pages, replace waits by timer-triggered jobs</td></tr>
      <tr><td>Duplicate runs / duplicate records</td><td>Retry outlasted a queue lock, trigger fired twice, resubmit of non-idempotent flow</td><td>Idempotency key, business-key check, lock renewal, shorter retry window</td></tr>
      <tr><td>Runs queue up ("Waiting")</td><td>Concurrency limit reached or slow dependency</td><td>Check dependency latency; raise limit only if the back end allows; scale out (Standard)</td></tr></table>
      <p><b>Resubmit strategies:</b> (1) portal <b>Resubmit</b> for a single failed run (safe only if idempotent); (2) <b>bulk resubmit</b> with the <code>az rest</code> / Resubmit API or a PowerShell loop over failed runs for a time window; (3) a <b>failed store + resubmit workflow</b> that reads parked items and re-sends them to the queue after the fix; (4) for Service Bus triggers, just let the queue redeliver or resubmit from the DLQ. Always fix the cause first, then replay at low concurrency.</p>` },
  ],
  terms: [
    ['Run after', 'Per-action setting listing which statuses of the previous action allow it to run: Succeeded, Failed, Skipped, TimedOut.'],
    ['Scope', 'A container of actions; its status reflects its children. Basis for try / catch / finally.'],
    ['result()', 'Expression returning the status and outputs of every action inside a scope.'],
    ['Terminate', 'Action that ends the run now with status Succeeded, Failed or Cancelled.'],
    ['Retry policy', 'Rules for repeating a failed action: none, fixed, exponential (default 4 retries).'],
    ['Compensation', 'Explicit steps that undo or neutralise earlier completed steps after a later failure.'],
    ['Trigger concurrency', 'Limit on how many runs of a workflow execute in parallel.'],
    ['Race condition', 'A bug where parallel steps change shared data (a variable) and overwrite each other.'],
    ['Secure inputs/outputs', 'Setting that hides an action\'s data in run history and logs.'],
    ['Easy Auth', 'Built-in authentication layer of App Service / Standard that can protect endpoints with Entra ID.'],
    ['Diagnostic settings', 'Configuration that sends logs and metrics to Log Analytics, Storage or Event Hubs.'],
    ['Tracked property', 'A custom key logged with an action for searching by business ID.'],
    ['Correlation ID', 'An ID carried through all hops to link related log entries.'],
    ['Integration Account', 'Store for B2B artifacts: partners, agreements, schemas, maps, certificates.'],
    ['Resubmit', 'Starting a new run from the same trigger input as a previous run.'],
    ['Throttling (429)', 'A service telling you to slow down, often with a Retry-After header.'],
  ],
  links: [
    ['Handle errors and exceptions', 'https://learn.microsoft.com/azure/logic-apps/error-exception-handling'],
    ['Secure access and data', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-securing-a-logic-app'],
    ['Monitor with Azure Monitor logs', 'https://learn.microsoft.com/azure/logic-apps/monitor-workflows-collect-diagnostic-data'],
    ['Limits and configuration', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-limits-and-config'],
    ['Authenticate with managed identity', 'https://learn.microsoft.com/azure/logic-apps/authenticate-with-managed-identity'],
    ['Enterprise integration overview', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-enterprise-integration-overview'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'ops', title: 'Order workflow with failure path', vb: [360, 500],
      desc: 'Orders arrive on a Service Bus queue. A workflow (trigger concurrency 4) calls an HTTP backend and posts to SAP through the on-premises data gateway. When a call keeps failing after the retry policy, the <b>Catch scope</b> writes the order to a <b>failed table</b> and an alert fires.',
      normal: 'Normal day: every order reaches the Orders DB and SAP; the failed table stays empty.',
      zones: [
        { label: 'Azure', x: 8, y: 64, w: 344, h: 424, tone: 'net' },
        { label: 'On-prem', x: 206, y: 222, w: 142, h: 138, tone: 'onprem' },
      ],
      nodes: [
        { id: 'src', label: 'Order system', sub: 'sends orders', icon: '🛒', x: 180, y: 34, kind: 'source', rate: 1.2,
          info: { what: 'Any producer that publishes orders to the queue.', how: ['Sets <code>MessageId</code> = order ID so duplicate detection works'] } },
        { id: 'sb', label: 'Service Bus', sub: 'queue: orders', icon: '📨', x: 180, y: 102, kind: 'queue', queue: true, cap: 40, qmax: 40, maxDelivery: 5, lock: 1.5,
          info: { what: 'The buffer in front of the workflow. Burst traffic waits here, not inside the Logic App.', how: ['Peek-lock; completed when the run succeeds', 'MaxDeliveryCount 5'], breaks: ['Lock shorter than the longest run → duplicate runs'], see: 'messaging' } },
        { id: 'la', label: 'Logic App', sub: 'workflow', icon: '🔗', x: 180, y: 176, conc: 4, cap: 3.5, retries: 3, retryDelay: 1.5, fanout: true,
          info: { what: 'Runs once per message. Trigger concurrency is capped at 4 runs, so the back ends never see more than 4 orders at once.', how: ['<code>concurrency.runs = 4</code>', 'HTTP and SAP actions with exponential retry', '<i>Try</i> scope plus <i>Catch</i> scope writing to the failed table, then Terminate Failed'], cost: 'Standard WS1 about $175 a month, or per action on Consumption.', breaks: ['No Catch scope → error ends the run silently', 'Unlimited concurrency → back end swamped'], see: 'logic-apps' } },
        { id: 'api', label: 'Backend API', sub: 'HTTP · App Service', icon: '🌐', x: 90, y: 262, conc: 4, cap: 6,
          info: { what: 'Your REST API that creates the order record.', how: ['Called with a managed identity token', 'Must be idempotent: a retry can arrive twice'], breaks: ['Down or 5xx → retries, then failure path'] } },
        { id: 'gw', label: 'Data gateway', sub: 'cluster of 2', icon: '🔌', x: 277, y: 262, kind: 'ext', conc: 6, cap: 20,
          info: { what: 'Windows service on-prem; relays the SAP call over an outbound connection.', how: ['Install on at least 2 servers', 'Outbound 443 only'], breaks: ['Single node patched or rebooted → all SAP calls fail'], see: 'integration-patterns' } },
        { id: 'db', label: 'Orders DB', sub: 'Azure SQL', icon: '🗄️', x: 90, y: 340, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Stores the order. Upsert by order ID so retries do no harm.' } },
        { id: 'sap', label: 'SAP', sub: 'RFC / BAPI', icon: '🏭', x: 277, y: 340, kind: 'ext', conc: 4, cap: 8,
          info: { what: 'The ERP, usually the slowest and least elastic part.', breaks: ['Month-end slowness', 'Object locks'] } },
        { id: 'fail', label: 'Failed table', sub: 'Table / parking queue', icon: '☠️', x: 180, y: 440, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Where the Catch scope stores orders that could not be processed, with error text and run ID.', how: ['Alert when row count &gt; 0', 'A resubmit workflow replays rows after the fix'], breaks: ['Nobody watches it → silent loss in slow motion'] } },
      ],
      links: [
        { from: 'src', to: 'sb', label: 'send' },
        { from: 'sb', to: 'la', label: 'peek-lock' },
        { from: 'la', to: 'api', sync: true, label: 'HTTP', at: 0.45 },
        { from: 'la', to: 'gw', sync: true, label: 'SAP', at: 0.45 },
        { from: 'api', to: 'db' },
        { from: 'gw', to: 'sap', sync: true },
        { from: 'la', to: 'fail', fail: true, label: 'Catch scope', at: 0.7 },
      ],
      scenarios: [
        { id: 'apidown', label: 'Backend down', down: ['api'], desc: '<b>The HTTP backend returns errors.</b> The action retries (amber), then the <b>Catch branch</b> writes the order to the failed table (red). The queue does not back up and no order is lost. Watch the failed counter rise.' },
        { id: 'gwdown', label: 'Gateway down', down: ['gw'], desc: '<b>The only gateway node is offline.</b> Every SAP call fails, retries, and the orders land in the failed table. With a 2-node cluster the other node would take over.' },
        { id: 'burst', label: 'Burst ×5', load: 5, desc: '<b>A sale floods the queue.</b> Trigger concurrency (4 runs) keeps the back ends calm, so the <b>Service Bus queue fills</b> instead. Nothing fails; orders are processed at the safe rate.' },
        { id: 'sapslow', label: 'SAP slow', slow: { sap: 0.1 }, desc: '<b>SAP answers 10× slower.</b> Each run holds its slot longer, so throughput falls and the queue grows even at normal traffic. The queue is your safety net.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'One order through the workflow', diagram: 'ops',
      steps: [
        { t: 'The order is queued', links: ['src>sb'], d: '<p>The producer sends the order and gets an immediate acknowledgement. From here on, the queue owns the message.</p>' },
        { t: 'The trigger locks the message', links: ['sb>la'], d: '<p>The Service Bus trigger receives with <b>peek-lock</b>. It starts a new run only if fewer than 4 runs are active; otherwise the message waits in the queue.</p>', tip: 'Concurrency is the cheapest back-pressure you can add.' },
        { t: 'Try scope: call the backend', links: ['la>api', 'api>db'], d: '<p>The HTTP action calls the API with a managed identity token. The API upserts by order ID and answers 200 or 201.</p>' },
        { t: 'Try scope: post to SAP via the gateway', links: ['la>gw', 'gw>sap'], d: '<p>The SAP action travels through Azure to the gateway over its outbound connection, then to SAP. The call is synchronous: this run waits for the answer.</p>' },
        { t: 'Transient error: retry policy', nodes: ['la'], d: '<p>A 503 or timeout triggers the retry policy: about 7 s, 14 s, 28 s … up to 4 attempts. A 400 is <b>not</b> retried.</p>', warn: 'Every retry is a billed action on Consumption and extra load on a system that is already struggling.' },
        { t: 'Retries exhausted: Catch scope', links: ['la>fail'], d: '<p>Try fails, so <b>Catch</b> runs (run after: failed, timed out). It reads <code>result(\'Try\')</code>, inserts a row with order, error and run ID into the failed table, then Terminate (Failed).</p>' },
        { t: 'Success: the message is completed', nodes: ['sb'], d: '<p>When the run succeeds, the trigger completes the message. If the run failed and Catch did not save the data, the message returns to the queue instead.</p>', tip: 'Decide: "redeliver" (let the queue retry) or "park and alert" (Catch saves it). Mixing both causes duplicates.' },
      ],
    },
    {
      title: 'Backend outage and recovery', diagram: 'ops',
      steps: [
        { t: 'Backend starts failing', links: ['la>api'], d: '<p>The API returns 503 for every call.</p>' },
        { t: 'Retries absorb short blips', nodes: ['la'], d: '<p>For a 20-second blip the retry policy is enough. Run history shows the retries.</p>' },
        { t: 'Long outage: orders go to the failed table', links: ['la>fail'], d: '<p>Runs that exhaust retries write the order to the failed table. The workflow itself is healthy.</p>' },
        { t: 'Alert fires', nodes: ['fail'], d: '<p>A metric alert on <b>Runs Failed</b> or a query on the table notifies on-call.</p>' },
        { t: 'Backend recovers: resubmit', links: ['sb>la'], d: '<p>A resubmit workflow reads the failed rows and re-queues them at low concurrency. Because the API upserts by order ID, a duplicate does no harm.</p>', tip: 'Test the resubmit path regularly. An untested recovery is a hope, not a plan.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Ways to handle a failed step. Combine them: quick retry for blips, scheduled retry for outages, parking for the rest.',
    cols: ['', 'Retry policy', 'Let queue redeliver', 'Catch + failed store', 'Scheduled retry queue', 'Resubmit run'],
    rows: [
      ['Handles', 'Blips of seconds', 'Failures of a few minutes', 'Anything you want to park', 'Outages of hours', 'Repair after a fix'],
      ['Where', 'On the action', 'Service Bus trigger + DLQ', 'Catch scope', 'Second queue + worker', 'Run history / API'],
      ['Needs idempotency', 'Yes', 'Yes', 'Yes (on replay)', 'Yes', 'Yes'],
      ['Visible to ops', 'Retry count in history', 'DLQ count', 'Failed rows + alert', 'Queue depth', 'Failed runs list'],
      ['Cost', 'Extra billed actions', 'Extra runs', 'Few actions', 'Extra messages', 'Extra runs'],
      ['Effort', 'None (default)', 'Low', 'Medium', 'Medium', 'Low (manual)'],
    ],
    best: [
      { name: 'Retry policy', when: 'Always on for network calls; tune count and interval to the dependency.' },
      { name: 'Queue redelivery', when: 'Service Bus trigger and you want the broker to own retries and DLQ.' },
      { name: 'Catch + failed store', when: 'You need to see, search and replay failures; best for business transactions.' },
      { name: 'Scheduled retry queue', when: 'Target systems with maintenance windows or long outages.' },
      { name: 'Resubmit', when: 'One-off repair after a bug fix; not a design.' },
    ],
  },
  decide: {
    title: 'How should this workflow handle failure?', start: 'q1',
    nodes: {
      q1: { q: 'Is the call idempotent (safe to repeat)?', a: [['Yes', 'q2'], ['No', 'rKey']] },
      q2: { q: 'Is the trigger a Service Bus queue message?', a: [['Yes', 'q3'], ['No', 'rCatch']] },
      q3: { q: 'Can the target be down for longer than a few minutes?', a: [['Yes', 'rSched'], ['No', 'rQueue']] },
      rKey: { r: 'Add an idempotency key first, then retry', why: 'Without it, retries create duplicates. Until then use retry policy none and Catch + failed store.' },
      rCatch: { r: 'Retry policy + Catch scope + failed store + alert', why: 'No broker to redeliver, so you must park the data yourself.' },
      rSched: { r: 'Short retry policy + scheduled retry queue + parking', why: 'Back-off in minutes to hours outlasts the outage.' },
      rQueue: { r: 'Retry policy + let the queue redeliver (max delivery 5–10) + DLQ alert', why: 'The simplest robust setup.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monitoring is part of the bill. Estimate the Log Analytics cost of workflow diagnostics for different logging choices. Prices are approximate pay-as-you-go list prices for the workspace.',
    inputs: [
      { id: 'runs', label: 'Runs per day', min: 100, max: 1000000, val: 20000, log: true, unit: '/day' },
      { id: 'kb', label: 'Diagnostic data per run (all actions)', min: 2, max: 200, val: 20, unit: 'KB' },
      { id: 'ret', label: 'Extra retention beyond 31 days', min: 0, max: 12, val: 2, unit: 'months' },
    ],
    plans: [
      { name: 'Log everything (Analytics)', note: 'all runs and actions', items: [
        { label: 'Ingestion', note: 'about $2.5 per GB, first 5 GB per workspace per month free', unit: 'GB', price: 2.5, qty: v => Math.max(0, v.runs * 30 * v.kb / 1e6 - 5) },
        { label: 'Extra retention', note: 'about $0.10 per GB-month', unit: 'GB-month', price: 0.1, qty: v => v.runs * 30 * v.kb / 1e6 * v.ret },
      ] },
      { name: 'Basic logs table', note: 'cheaper, limited query', items: [
        { label: 'Ingestion (Basic)', note: 'about $0.65 per GB', unit: 'GB', price: 0.65, qty: v => v.runs * 30 * v.kb / 1e6 },
        { label: 'Query scan', note: 'about $0.0065 per GB scanned, assume 3× monthly volume', unit: 'GB', price: 0.0065, qty: v => 3 * v.runs * 30 * v.kb / 1e6 },
      ] },
      { name: 'Failures only', note: 'filter by DCR/transform to Failed runs (about 3%)', items: [
        { label: 'Ingestion', unit: 'GB', price: 2.5, qty: v => Math.max(0, 0.03 * v.runs * 30 * v.kb / 1e6 - 5) },
        { label: 'Metrics alerts', note: 'about $0.10 per rule', unit: 'rule', price: 0.1, qty: v => 4 },
      ] },
      { name: 'Metrics only', noBest: true, note: 'free platform metrics, no per-run data', items: [
        { label: 'Alert rules', unit: 'rule', price: 0.1, qty: v => 4 },
      ] },
    ],
    tips: [
      'Run-history storage in the service is included; Log Analytics ingestion is the real monitoring cost.',
      'Turn on secure inputs/outputs and avoid logging big bodies: the log size follows the payload size.',
      'Use a Data Collection Rule transform or a separate workspace with short retention for noisy workflows.',
      'Alert rules on platform metrics (Runs Failed, Run Latency) cost almost nothing; start there.',
      'Archive old logs to cheap storage instead of long Analytics retention.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Add production safeguards to a Standard order workflow: concurrency, retry policy, a Try / Catch scope with a failed store, secure data, managed identity, a failed-runs alert and a KQL query.',
    arch: 'Service Bus <code>orders</code> → workflow <code>process-order</code> (concurrency 4) → HTTP backend with managed identity → Catch writes to the failed table. Diagnostics to Log Analytics; alert on failed runs.',
    steps: [
      { t: 'Set up the app and identity', d: 'Standard app on WS1 with a system-assigned identity and Receiver role on the queue (see the Standard chapter for networking).',
        cli: 'az group create -n rg-integ-prod -l centralindia\naz storage account create -g rg-integ-prod -n stlogicordersprod01 -l centralindia --sku Standard_LRS --min-tls-version TLS1_2 --allow-blob-public-access false\naz appservice plan create -g rg-integ-prod -n asp-logic-prod -l centralindia --sku WS1\naz logicapp create -g rg-integ-prod -n logic-orders-prod --plan asp-logic-prod --storage-account stlogicordersprod01\nPID=$(az webapp identity assign -g rg-integ-prod -n logic-orders-prod --query principalId -o tsv)\nSB=$(az servicebus namespace show -g rg-integ-prod -n sb-orders-prod-01 --query id -o tsv)\naz role assignment create --assignee $PID --role "Azure Service Bus Data Receiver" --scope $SB/queues/orders',
        bicep: "resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {\n  name: 'asp-logic-prod'\n  location: 'centralindia'\n  sku: { name: 'WS1', tier: 'WorkflowStandard' }\n}\n\nresource app 'Microsoft.Web/sites@2023-12-01' = {\n  name: 'logic-orders-prod'\n  location: 'centralindia'\n  kind: 'functionapp,workflowapp'\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    serverFarmId: plan.id\n    httpsOnly: true\n    siteConfig: {\n      appSettings: [\n        { name: 'FUNCTIONS_EXTENSION_VERSION', value: '~4' }\n        { name: 'FUNCTIONS_WORKER_RUNTIME', value: 'dotnet' }\n        { name: 'AzureWebJobsStorage__accountName', value: 'stlogicordersprod01' }\n        { name: 'AzureFunctionsJobHost__extensionBundle__id', value: 'Microsoft.Azure.Functions.ExtensionBundle.Workflows' }\n        { name: 'AzureFunctionsJobHost__extensionBundle__version', value: '[1.*, 2.0.0)' }\n      ]\n    }\n  }\n}" },
      { t: 'Workflow: trigger concurrency, Try, Catch', d: 'Trigger concurrency 4. The HTTP action uses managed identity, an exponential retry policy and secure data. Catch saves the failure and terminates as Failed.',
        code: "// process-order/workflow.json (simplified)\n{\n  \"definition\": {\n    \"$schema\": \"https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#\",\n    \"contentVersion\": \"1.0.0.0\",\n    \"triggers\": {\n      \"When_a_message_is_received\": {\n        \"type\": \"ServiceProvider\",\n        \"inputs\": { \"parameters\": { \"queueName\": \"orders\" },\n          \"serviceProviderConfiguration\": { \"connectionName\": \"serviceBus\", \"operationId\": \"receiveQueueMessages\", \"serviceProviderId\": \"/serviceProviders/serviceBus\" } },\n        \"runtimeConfiguration\": { \"concurrency\": { \"runs\": 4 } }\n      }\n    },\n    \"actions\": {\n      \"Try\": {\n        \"type\": \"Scope\",\n        \"actions\": {\n          \"Create_order\": {\n            \"type\": \"Http\",\n            \"inputs\": { \"method\": \"POST\", \"uri\": \"https://api.contoso.example/orders\",\n              \"body\": \"@base64ToString(triggerBody()?['contentData'])\",\n              \"authentication\": { \"type\": \"ManagedServiceIdentity\", \"audience\": \"api://orders-api\" },\n              \"retryPolicy\": { \"type\": \"exponential\", \"count\": 4, \"interval\": \"PT10S\", \"minimumInterval\": \"PT5S\", \"maximumInterval\": \"PT1H\" } },\n            \"limit\": { \"timeout\": \"PT30S\" },\n            \"runtimeConfiguration\": { \"secureData\": { \"properties\": [ \"inputs\", \"outputs\" ] } }\n          }\n        }\n      },\n      \"Catch\": {\n        \"type\": \"Scope\", \"runAfter\": { \"Try\": [ \"FAILED\", \"TIMEDOUT\" ] },\n        \"actions\": {\n          \"Save_failed_order\": { \"type\": \"Compose\", \"inputs\": { \"orderId\": \"@triggerBody()?['messageId']\", \"run\": \"@workflow().run.name\", \"error\": \"@result('Try')\" } },\n          \"Fail_the_run\": { \"type\": \"Terminate\", \"runAfter\": { \"Save_failed_order\": [ \"SUCCEEDED\" ] }, \"inputs\": { \"runStatus\": \"Failed\" } }\n        }\n      }\n    }\n  },\n  \"kind\": \"Stateful\"\n}\n// Replace Save_failed_order with a Table Storage / SQL insert action in a real build." },
      { t: 'Deploy the workflow', d: 'Zip-deploy the project (use slots in production).',
        cli: 'cd logic-orders-prod && zip -r ../logic.zip . && cd ..\naz logicapp deployment source config-zip -g rg-integ-prod -n logic-orders-prod --src logic.zip' },
      { t: 'Diagnostics and alerts', d: 'Send runtime logs to Log Analytics and page on failed runs.',
        cli: 'APP=$(az webapp show -g rg-integ-prod -n logic-orders-prod --query id -o tsv)\nWS=$(az monitor log-analytics workspace show -g rg-ops -n log-ops-prod --query id -o tsv)\naz monitor diagnostic-settings create -n to-law --resource $APP --workspace $WS --logs \'[{"category":"WorkflowRuntime","enabled":true}]\' --metrics \'[{"category":"AllMetrics","enabled":true}]\'\naz monitor metrics alert create -g rg-integ-prod -n alert-logic-failed-runs --scopes $APP --condition "total WorkflowRunsCompleted > 0 where Status includes Failed" --window-size 5m --evaluation-frequency 5m --action <action-group-id>',
        portal: '1. Logic App → <b>Monitoring → Diagnostic settings → Add</b>: category <b>Workflow runtime logs</b> + <b>AllMetrics</b> → Log Analytics workspace.\n2. <b>Alerts → Create alert rule</b>: signal <b>Workflow Runs Completed Count</b>, dimension Status = Failed, threshold &gt; 0, 5 minutes.\n3. Second rule on <b>Workflow Run Latency</b> above your SLA.' },
      { t: 'KQL for failed runs and a business ID', d: 'Save these as workbook tiles or log alerts.',
        code: "// failed runs per workflow per hour (resource-specific table)\nAzureDiagnostics\n| where ResourceProvider == 'MICROSOFT.LOGIC' and Category == 'WorkflowRuntime'\n| where OperationName endswith 'workflows runs' and status_s == 'Failed'\n| summarize failures = count() by resource_workflowName_s, bin(TimeGenerated, 1h)\n| order by TimeGenerated desc\n\n// follow one order using tracked properties\nAzureDiagnostics\n| where ResourceProvider == 'MICROSOFT.LOGIC'\n| where trackedProperties_orderKey_s == 'ORD-1042'\n| project TimeGenerated, resource_workflowName_s, resource_runId_s, OperationName, status_s, code_s" },
    ],
    verify: [
      'Stop the backend: the run shows retries, then Catch runs, the run ends <b>Failed</b> and the alert arrives.',
      'Send 100 messages at once: run history never shows more than 4 parallel runs.',
      'Open an HTTP action in run history: with secure data on, inputs and outputs are hidden.',
      'Run the KQL query: the failed run appears with its workflow name and run ID.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Handled errors look like success', symptom: 'Runs are green but data is missing downstream.', cause: 'Catch handled the error and the run ended Succeeded; the Service Bus message was completed.', fix: 'Save the payload durably in Catch, then Terminate (Failed); alert on failed runs.' },
    { t: 'Unlimited trigger concurrency', symptom: 'Back end returns 429/503 during bursts; SAP locks up.', cause: 'Every queued message starts its own run immediately.', fix: 'Set trigger <code>concurrency.runs</code> to the slowest system\'s limit; let the queue hold the rest.' },
    { t: 'Race condition in a parallel for-each', symptom: 'Totals or arrays are wrong and differ on each run.', cause: 'Parallel iterations modify one shared variable.', fix: 'Run sequentially, or return values per iteration and aggregate after the loop.' },
    { t: 'Secrets visible in run history', symptom: 'A Reader sees bearer tokens or card numbers in action inputs.', cause: 'Secure inputs/outputs off; keys pasted in headers.', fix: 'Managed identity, secure data on sensitive actions, Key Vault references, shorter retention.' },
    { t: 'Request-trigger URL shared widely', symptom: 'Unknown callers start runs.', cause: 'SAS URL treated as harmless.', fix: 'Front with APIM, IP restrictions, Entra OAuth, rotate keys.' },
    { t: 'Retries that outlast the lock', symptom: 'Duplicate runs for the same message.', cause: 'Retry window longer than the queue lock.', fix: 'Lock renewal or shorter retries; idempotent back end.' },
    { t: 'Alerting only on the portal', symptom: 'Failures are discovered by users.', cause: 'No diagnostics, no alerts.', fix: 'Diagnostics to Log Analytics, alerts on Runs Failed, latency and failed store.' },
    { t: 'Expired connection nobody noticed', symptom: 'All runs fail at one step with 401.', cause: 'Token of a personal account expired.', fix: 'Managed identity / service principal; alert on repeated 401; runbook step to re-authorise.' },
  ],

  checklist: [
    'Trigger concurrency set to the downstream system\'s safe limit.',
    'Retry policies reviewed per action; non-idempotent calls have an idempotency key or retry none.',
    'Every workflow has Try / Catch and ends Failed when it could not finish the job.',
    'Failed items go to a durable store with run ID and error, plus an alert and a resubmit path.',
    'Managed identity used; secure inputs/outputs on sensitive actions; no secrets in the definition.',
    'Request triggers protected: APIM / Entra / IP restrictions; SAS keys rotated.',
    'Diagnostics to Log Analytics; alerts on failed runs, latency, throttling.',
    'Business IDs as tracked properties; correlation ID across hops.',
    'Workflows in Git, deployed by pipeline; no hand edits in production.',
    'Runbook covers 429, expired connection, gateway offline and size limits.',
  ],
  quiz: [
    { q: 'What is the default retry policy for an HTTP action?', a: ['No retries', 'Fixed, 10 retries', 'Exponential, 4 retries', 'Exponential, unlimited'], c: 2, why: 'Default is exponential back-off with 4 retries on 408, 429 and 5xx.' },
    { q: 'A Catch scope handled the error and the run ended Succeeded. The Service Bus message was...', a: ['Redelivered', 'Completed and removed', 'Dead-lettered', 'Kept locked forever'], c: 1, why: 'A succeeded run completes the message, so Catch must save the data and Terminate as Failed if it should be retried.' },
    { q: 'Two parallel for-each iterations both increment one variable. What happens?', a: ['Always correct', 'Updates can be lost (race condition)', 'The run fails', 'Azure serialises them'], c: 1, why: 'Variables are shared. Use sequential loops or aggregate after the loop.' },
    { q: 'How do you stop 5,000 queued messages hitting a fragile API at once?', a: ['Increase retries', 'Set trigger concurrency', 'Switch to stateless', 'Use splitOn'], c: 1, why: 'Concurrency control limits parallel runs; the rest wait safely in the queue.' },
    { q: 'A 401 appears on every run after a password change. First suspect?', a: ['Gateway cluster', 'Connection authorised with a personal account', 'Retry policy', 'Plan size'], c: 1, why: 'API connections hold the signed-in user\'s token. Use managed identity or a service account.' },
    { q: 'Which role lets someone read payloads in run history?', a: ['None', 'Reader (and above)', 'Only Owner', 'Operator only'], c: 1, why: 'Run data is readable with Reader; use secure inputs/outputs and short retention for sensitive data.' },
    { q: 'You need a 6-hour back-off for a target that is down for maintenance. Best tool?', a: ['Retry count 90', 'Scheduled retry queue', 'Concurrency 1', 'Stateless workflow'], c: 1, why: 'Scheduled delivery outlasts an outage without burning retries.' },
  ],
});


BOOK.add({
  id: 'integration-patterns', part: 6, order: 4, icon: '🧩', minutes: 40,
  title: 'Integration patterns & on-prem',
  tagline: 'Reach on-prem systems and ERP safely: sync vs async, retries, idempotency, reconciliation.',
  summary: 'Most real integrations end at an <b>on-premises ERP</b> that is slow, fragile and behind a firewall. This chapter shows how to reach it (gateway, Hybrid Connections, VPN/ExpressRoute), how to talk to SAP, and the patterns that keep data correct when things fail: <b>async by default, idempotent consumers, retry queues and reconciliation</b>.',
  analogy: 'Sending goods to a warehouse with a narrow gate. A <b>courier hub</b> (the platform) takes your parcel and gives you a tracking number straight away (async, 202). It delivers when the gate is open, retries tomorrow if the warehouse is closed, and every parcel has a unique number so the warehouse never books the same parcel twice (idempotency). At night someone counts shelves against the paperwork (reconciliation).',
  points: [
    'Prefer <b>asynchronous</b> integration (queue in the middle). Use synchronous calls only when the user must see the answer now, and then add timeouts and a circuit breaker.',
    'On-prem access options: <b>data gateway</b> (outbound-only, easiest), <b>Hybrid Connections</b> (TCP over outbound 443), <b>VNet + VPN / ExpressRoute</b> (real network), <b>self-hosted integration runtime</b> (data pipelines).',
    'A single gateway machine is a <b>single point of failure</b>. Install a <b>cluster of two or more</b> nodes.',
    'Delivery is at least once, so every consumer must be <b>idempotent</b>: same message twice = same result once.',
    'For a system that is down for hours, use a <b>retry queue with scheduled delivery</b> (back-off in minutes), then park what still fails.',
    'Run a <b>reconciliation job</b>: compare source and target and fix differences. It is the net under all other patterns.',
    'iPaaS on Azure = <b>APIM + Logic Apps + Service Bus + Functions + Event Grid</b>, each with one clear job.',
  ],
  read: [
    { h: 'Synchronous or asynchronous?', p: `
      <table><tr><th></th><th>Synchronous (request / response)</th><th>Asynchronous (queue / event)</th></tr>
      <tr><td>Caller</td><td>Waits for the answer</td><td>Gets "accepted" (HTTP 202) and moves on</td></tr>
      <tr><td>If target is slow or down</td><td>Caller is slow or fails; slots pile up</td><td>Work waits in the queue and drains later</td></tr>
      <tr><td>Coupling</td><td>Tight: both must be up together</td><td>Loose</td></tr>
      <tr><td>Error handling</td><td>Immediate, caller decides</td><td>Retries, DLQ, alerts, status lookup</td></tr>
      <tr><td>Use for</td><td>Price lookup, stock check, login, anything the user is staring at</td><td>Create order, post invoice, sync master data, anything that can take minutes</td></tr></table>
      <p><b>Request-reply over queues</b> gives you async safety with a reply: the caller sends to <code>requests</code> with <code>ReplyTo</code> and <code>CorrelationId</code>, the worker answers on a <code>replies</code> queue (or a session keyed by the correlation ID) and the caller matches the reply. More often the simpler form works: return <code>202 Accepted</code> with a <code>Location</code> header pointing at <code>/orders/{id}/status</code> and let the client poll or receive a webhook.</p>
      <p class="note"><b>Rule of thumb:</b> if the user can live with "we got your request, you will be told", use async. If you must call synchronously, put a <b>timeout shorter than the caller's</b>, a <b>retry with back-off</b> and a <b>circuit breaker</b> (stop calling a target that keeps failing, for 30–60 seconds) in front of it.</p>` },
    { h: 'Reaching on-prem systems', p: `
      <table><tr><th>Option</th><th>How it works</th><th>Good for</th><th>Watch out</th></tr>
      <tr><td><b>On-premises data gateway</b></td><td>Windows service in your network; opens an <b>outbound</b> connection to Azure; Logic Apps, Power Platform connectors send calls through it</td><td>SAP, SQL Server, file shares, Oracle from Logic Apps (Consumption) and Power Automate</td><td>One node = single point of failure. Gateway region must match the Logic App region. Needs a recovery key. Throughput is limited by the machine</td></tr>
      <tr><td><b>Hybrid Connections</b></td><td>Relay (Azure Relay) maps <code>host:port</code> from your network to App Service / Functions via an agent making outbound 443 connections</td><td>Quick TCP access (SQL, HTTP, SSH) from web apps and functions, no VPN</td><td>TCP only, per-connection limits and cost; not for UDP or big transfers</td></tr>
      <tr><td><b>VNet + VPN / ExpressRoute</b></td><td>A private network link. Azure resources use private IPs; with VNet integration Standard Logic Apps and Functions call on-prem directly</td><td>Many systems, high volume, built-in connectors, enterprise standard</td><td>Needs networking people, address plans without overlap; VPN is over the internet (about 1 Gbps max per tunnel set), ER is a private circuit with provider cost</td></tr>
      <tr><td><b>Self-hosted integration runtime</b></td><td>Agent for Data Factory / Synapse that copies data from on-prem sources</td><td>Bulk data movement, ETL</td><td>Run 2+ nodes for HA; keep version updated</td></tr>
      <tr><td><b>APIM self-hosted gateway</b></td><td>A container of the APIM gateway you run next to the on-prem API</td><td>Expose or govern on-prem APIs with the same policies as cloud ones</td><td>Needs a Kubernetes or Docker host</td></tr></table>
      <p><b>Data gateway done right:</b> install on <b>at least two servers</b> in a cluster (the second install joins the first by choosing "add to an existing gateway cluster" with the recovery key). Calls are spread across members and continue if one is down. Keep the servers close to the target (same site), patch them one at a time, monitor CPU and memory, and put them behind change control: a gateway reboot is an integration outage. Service accounts and SAP libraries (for SAP, the 64-bit <b>SAP NCo</b> client libraries) must be installed on every node.</p>` },
    { h: 'ERP and SAP integration options', p: `
      <table><tr><th>Need</th><th>Option</th><th>Notes</th></tr>
      <tr><td>Create / change business objects (sales order, goods movement)</td><td><b>SAP connector</b> in Logic Apps calling <b>BAPI / RFC</b></td><td>Managed connector via data gateway (Consumption) or <b>built-in SAP connector</b> in Standard over VNet. Enterprise connector pricing on Consumption</td></tr>
      <tr><td>Send or receive documents asynchronously</td><td><b>IDoc</b> (send with the connector, or receive with the SAP trigger)</td><td>Needs an RFC destination configured in SAP and the gateway/runtime registered as an RFC server</td></tr>
      <tr><td>Expose clean REST for apps and partners</td><td><b>OData / REST service</b> from SAP Gateway, published through <b>APIM</b></td><td>APIM adds OAuth, throttling, caching and hides SAP URLs. Needs private network path (VPN/ER) or a gateway</td></tr>
      <tr><td>Bulk extraction to the lake</td><td><b>Data Factory SAP connectors</b> (Table, CDC, BW, HANA)</td><td>Self-hosted integration runtime with SAP libraries; avoid hammering the production system at peak</td></tr>
      <tr><td>Event-driven from SAP</td><td>SAP Business Events / Integration Suite to Event Grid or Service Bus</td><td>Depends on your SAP version and licences; check with SAP Basis</td></tr></table>
      <p><b>Practical points:</b> the ERP is the bottleneck, so cap concurrency to what it can take (often 2–10 parallel calls), batch where the BAPI supports it, call outside peak batch windows, and always commit explicitly (<code>BAPI_TRANSACTION_COMMIT</code>) after a BAPI that changes data. Expect locks ("object is locked by user X") and treat them as <b>transient</b> errors to retry later.</p>` },
    { h: 'Idempotency, the pattern that saves you', p: `
      <p>Queues, Logic App retries and users all deliver the same request twice sometimes. <b>Idempotent</b> means "doing it twice has the same result as once".</p>
      <ul>
        <li><b>Natural key:</b> use a business ID (order number, invoice number) as the key of an upsert. <code>MERGE</code> / <code>INSERT ... ON CONFLICT</code>, never blind <code>INSERT</code>.</li>
        <li><b>Idempotency key:</b> the client sends <code>Idempotency-Key: &lt;guid&gt;</code>. The server stores key + result in a table; a repeat returns the stored result.</li>
        <li><b>Processed-ID table:</b> before processing, insert the message ID with a unique constraint. If it already exists, skip and complete the message.</li>
        <li><b>Duplicate detection</b> in Service Bus (by <code>MessageId</code>, within a window up to 7 days) catches client retries at the door, but it does not protect against redelivery after a lock loss. You still need the table.</li>
        <li><b>ERP side:</b> pass your ID in a reference field (for example the SAP purchase-order number field) and check it before creating a new document.</li>
      </ul>` },
    { h: 'Retry queues and scheduled delivery', p: `
      <p>Immediate retries help for blips of a few seconds. When the ERP is down for an hour, 10 immediate retries burn out in under a minute and every message hits the DLQ. Use a <b>retry ladder</b>:</p>
      <ol>
        <li>Quick in-process retries (policy: 3 tries over about 1 minute).</li>
        <li>On failure, send a copy to a <b>retry queue</b> using <code>ScheduledEnqueueTime</code> = now + 5 min, with a property <code>retryCount = 1</code>. It reappears after 5 minutes.</li>
        <li>Again failing: +15 min, +1 h, +4 h (back-off ladder; count in a message property).</li>
        <li>After the last step, move it to a <b>parking queue / failed table</b> and alert a human. Nothing is lost, nothing loops forever.</li>
      </ol>
      <p>While the target is down, only the <b>retry queue</b> grows and slowly drains once it is up. Throttle the drain (consumer concurrency 1–2) so recovery does not become a second outage; watch for the "thundering herd" when thousands of scheduled messages become due at the same instant.</p>` },
    { h: 'Reconciliation: trust but verify', p: `
      <p>Even with queues and retries, things drift: a message dead-lettered and forgotten, a manual change in the ERP, a bug that skipped one record. A <b>reconciliation job</b> compares the two sides on a schedule (nightly, or hourly for money) and repairs differences:</p>
      <ul>
        <li>List IDs created in the source in the last N hours and check each exists in the target (<code>count</code> plus <code>checksum/sum of amounts</code> per day is a cheap first test).</li>
        <li>Missing in target → re-queue the message (idempotent, so safe). Missing in source → raise to a human.</li>
        <li>Publish a report: totals, mismatches, repaired. Alert on any unresolved difference.</li>
        <li>Implement as a Logic App Recurrence workflow or a Function on a timer; read-only access to the ERP; run outside business peak.</li>
      </ul>` },
    { h: 'The iPaaS reference architecture on Azure', p: `
      <table><tr><th>Component</th><th>One job</th></tr>
      <tr><td><b>API Management</b></td><td>Front door for APIs: authentication, throttling, versioning, policies, developer portal</td></tr>
      <tr><td><b>Service Bus</b></td><td>Durable buffer, fan-out (topics), retries, DLQ, ordering by session</td></tr>
      <tr><td><b>Logic Apps</b></td><td>Orchestration and connectors: routing, calling SAP / SaaS, human approvals, failure branches</td></tr>
      <tr><td><b>Functions</b></td><td>Custom code: complex mapping, validation, calling odd protocols</td></tr>
      <tr><td><b>Event Grid</b></td><td>"Something happened" events: file arrived, secret expiring, resource changed</td></tr>
      <tr><td><b>Storage / SQL</b></td><td>Claim-check payloads, state, idempotency and failed tables</td></tr>
      <tr><td><b>Monitor + Log Analytics</b></td><td>Run history, correlation ID tracing, alerts, dashboards</td></tr></table>
      <p><b>Flow:</b> client → APIM (auth, 202) → Service Bus queue → Logic App (orchestrate, transform) → gateway or VNet → ERP; failures → retry queue → parked table; Event Grid and Functions handle events and custom logic on the side. Pass one <b>correlation ID</b> through every hop and log it, so support can follow one order end to end.</p>
      <p class="note">Keep the architecture boring: one queue per business flow, one workflow per event, idempotent steps, alert on every dead end. Add components only when a requirement needs them.</p>` },
    { h: 'B2B and EDI with an Integration Account (brief)', p: `
      <p>For trading partners that exchange <b>X12, EDIFACT or AS2</b> messages, Logic Apps offers B2B actions backed by an <b>Integration Account</b>: a store for partners, agreements, schemas (XSD), maps (XSLT or Liquid) and certificates. Typical flow: receive AS2 message → decode X12 → validate against schema → transform to your JSON → send to Service Bus → send an acknowledgement (997/MDN).</p>
      <p>Tiers are Free (development only), <b>Basic</b> (about $300 a month) and <b>Standard</b> (about $1,000 a month, more artifacts and partners). Use it only if you really have EDI partners; plain JSON/REST partners do not need one. Modern alternatives for XML/JSON mapping alone are Liquid templates, Data Mapper in Standard, or a Function.</p>` },
  ],
  terms: [
    ['On-premises data gateway', 'Agent that relays cloud connector calls to systems inside your network using outbound connections. Install as a cluster.'],
    ['Gateway cluster', 'Two or more gateway installations registered as one; calls fail over between members.'],
    ['Hybrid Connections', 'Azure Relay feature that lets App Service / Functions reach one TCP host:port on-prem via an outbound-only agent.'],
    ['VPN Gateway', 'Encrypted tunnel over the internet between a VNet and your network.'],
    ['ExpressRoute', 'Private dedicated circuit from a provider into Azure, not over the public internet.'],
    ['Self-hosted integration runtime', 'Data Factory agent that runs pipelines\' copy activity against private data stores.'],
    ['BAPI / RFC / IDoc', 'SAP interfaces: BAPI = business function module, RFC = remote function call protocol, IDoc = asynchronous document format.'],
    ['Idempotent', 'Safe to repeat: the second run changes nothing.'],
    ['Idempotency key', 'A unique ID sent with a request so the server can recognise a repeat.'],
    ['Request-reply', 'Async pattern where the response comes back on another queue matched by a correlation ID.'],
    ['Correlation ID', 'An ID passed through every hop so one transaction can be traced across systems.'],
    ['Scheduled delivery', 'Service Bus feature: a message becomes visible only at a chosen time. Used for back-off retries.'],
    ['Circuit breaker', 'Stops calling a failing target for a cool-down time, then probes it.'],
    ['Reconciliation', 'A scheduled comparison between source and target that finds and repairs differences.'],
    ['Claim check', 'Store the big payload in Blob/SQL; pass only a reference in the message.'],
    ['Integration Account', 'Logic Apps store for B2B artifacts: partners, agreements, schemas, maps, certificates.'],
  ],
  links: [
    ['On-premises data gateway for Logic Apps', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-gateway-connection'],
    ['Install an on-premises data gateway cluster', 'https://learn.microsoft.com/data-integration/gateway/service-gateway-install'],
    ['Hybrid Connections overview', 'https://learn.microsoft.com/azure/app-service/app-service-hybrid-connections'],
    ['Connect to SAP from Logic Apps', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-using-sap-connector'],
    ['Asynchronous request-reply pattern', 'https://learn.microsoft.com/azure/architecture/patterns/async-request-reply'],
    ['Retry pattern', 'https://learn.microsoft.com/azure/architecture/patterns/retry'],
    ['B2B enterprise integration with Logic Apps', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-enterprise-integration-overview'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'ipaas', title: 'Modern integration platform end to end', vb: [360, 480],
      desc: 'A client calls APIM and gets <b>202</b>. The order waits in a Service Bus queue. A Logic App picks it up and reaches the ERP through a <b>two-node data gateway cluster</b>. If the ERP keeps failing, the order goes to a <b>retry queue</b> that re-delivers it later, and finally to a parking table.',
      normal: 'Normal day: orders flow to the ERP through either gateway node; retry queue and parking stay empty.',
      zones: [
        { label: 'Azure', x: 8, y: 64, w: 344, h: 400, tone: 'net' },
        { label: 'On-prem', x: 96, y: 292, w: 256, h: 164, tone: 'onprem' },
      ],
      nodes: [
        { id: 'cli', label: 'App / partner', sub: 'creates orders', icon: '📱', x: 180, y: 34, kind: 'source', rate: 1.3,
          info: { what: 'Any client. Sends an order with an <code>Idempotency-Key</code> header and receives 202 with a status URL.' } },
        { id: 'apim', label: 'API Mgmt', sub: 'auth · throttle', icon: '🚪', x: 180, y: 98, conc: 10, cap: 20,
          info: { what: 'Validates the token, applies rate limits and forwards to the queue (or a small Function) as one policy.', how: ['<code>validate-jwt</code>, <code>rate-limit-by-key</code>', 'Returns 202 and a <code>Location</code> header'], cost: 'Standard v2 about $0.30 per hour per unit; Consumption tier is pay per call.', see: 'apim' } },
        { id: 'sb', label: 'Service Bus', sub: 'queue: orders', icon: '📨', x: 180, y: 168, kind: 'queue', queue: true, cap: 40, qmax: 40, maxDelivery: 5, lock: 1.5,
          info: { what: 'Durable buffer. Absorbs bursts and outages of the ERP.', how: ['Duplicate detection on <code>MessageId</code>', 'Lock 1–2 min'], see: 'messaging' } },
        { id: 'la', label: 'Logic App', sub: 'orchestrator', icon: '🔗', x: 205, y: 242, conc: 4, cap: 3.5, retries: 2, retryDelay: 1,
          info: { what: 'Maps the order, checks the processed-ID table and calls the ERP. Two quick retries, then hands the message to the retry queue.', how: ['Trigger concurrency 4', 'Catch scope sends to the retry queue with a scheduled time'], see: 'logic-apps' } },
        { id: 'retry', label: 'Retry queue', sub: 'scheduled +5/15 min', icon: '⏳', x: 58, y: 242, w: 96, kind: 'queue', queue: true, cap: 1.2, qmax: 30, maxDelivery: 4, lock: 1.5,
          info: { what: 'Holds failed orders and re-delivers them later using scheduled enqueue time (back-off ladder).', how: ['Message property <code>retryCount</code> chooses the delay', 'Drain with concurrency 1–2 so the ERP recovers gently'], breaks: ['Same delay for everything → thundering herd when the ERP returns'] } },
        { id: 'gwa', label: 'Gateway A', sub: 'cluster node', icon: '🔌', x: 160, y: 326, w: 92, kind: 'ext', conc: 4, cap: 12,
          info: { what: 'First member of the gateway cluster.', how: ['Same recovery key and version as node B', 'Patch one node at a time'], breaks: ['Single node only → patch night = outage'] } },
        { id: 'gwb', label: 'Gateway B', sub: 'cluster node', icon: '🔌', x: 290, y: 326, w: 92, kind: 'ext', conc: 4, cap: 12,
          info: { what: 'Second member. Requests are spread across A and B and continue if one is down.' } },
        { id: 'erp', label: 'ERP / SAP', sub: 'RFC · BAPI', icon: '🏭', x: 225, y: 410, w: 110, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'The system of record, and the slowest link.', how: ['Create by business key; check duplicates by your reference field'], breaks: ['Month-end load', 'Locks and maintenance windows'] } },
        { id: 'park', label: 'Parked', sub: 'failed table', icon: '☠️', x: 58, y: 410, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Orders that used the whole retry ladder. A human or a resubmit job decides.', how: ['Alert on first row', 'Reconciliation also finds anything missing'] } },
      ],
      links: [
        { from: 'cli', to: 'apim', label: 'POST /orders' },
        { from: 'apim', to: 'sb', label: '202' },
        { from: 'sb', to: 'la', label: 'peek-lock', via: [[180, 205], [205, 205]] },
        { from: 'la', to: 'gwa', sync: true, w: 1, at: 0.4 },
        { from: 'la', to: 'gwb', sync: true, w: 1, at: 0.4 },
        { from: 'gwa', to: 'erp', sync: true },
        { from: 'gwb', to: 'erp', sync: true },
        { from: 'la', to: 'retry', fail: true, label: 'scheduled', bend: 22 },
        { from: 'retry', to: 'la', label: 'due', bend: 22 },
        { from: 'retry', to: 'park', fail: true, label: 'ladder done' },
      ],
      scenarios: [
        { id: 'nodea', label: 'Gateway node A down', down: ['gwa'], desc: '<b>One node of the cluster is down.</b> Calls that pick A fail and are retried; the retry usually reaches node B and succeeds. Throughput drops and the queue grows a little, but orders still complete. This is why you install two nodes.' },
        { id: 'both', label: 'Whole gateway down', down: ['gwa', 'gwb'], desc: '<b>Both nodes are down (or the single node of a non-clustered setup).</b> Every ERP call fails and the quick retries (amber) are used up. Orders pile up in the <b>Service Bus queue</b> and the <b>retry queue</b>; with the full ladder they would end in <b>Parked</b>. Nothing is lost but nothing is posted.' },
        { id: 'erpslow', label: 'ERP slow', slow: { erp: 0.12 }, desc: '<b>The ERP answers about 8× slower.</b> The orchestrator\'s slots stay busy, the <b>Service Bus queue grows</b> and some calls time out into the retry queue. Throughput is limited by the ERP, not Azure.' },
        { id: 'erpdown', label: 'ERP down', down: ['erp'], desc: '<b>The ERP is in a maintenance window.</b> Calls fail and retry (amber); orders wait in the queues instead of being lost. Watch the <b>backlog and retry counter rise</b>; with a longer ladder (hours) they survive the whole window and only then reach Parked.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'Async order with retry ladder', diagram: 'ipaas',
      steps: [
        { t: 'Client sends the order', links: ['cli>apim'], d: '<p>HTTPS POST with a bearer token and an <code>Idempotency-Key</code> header. APIM validates the token and applies the rate limit per client.</p>' },
        { t: 'Accepted, not done', links: ['apim>sb'], d: '<p>APIM puts the message on the queue (using its managed identity) and answers <code>202 Accepted</code> with a status URL. The client is free in milliseconds even if the ERP is down.</p>', tip: 'Return 202 only after the queue accepted the message.' },
        { t: 'Orchestrator receives with a lock', links: ['sb>la'], d: '<p>The Logic App trigger locks the message. It checks the processed-ID table: if the order ID is already there it completes the message and stops (idempotency).</p>' },
        { t: 'Call the ERP through the gateway cluster', links: ['la>gwa', 'la>gwb', 'gwa>erp', 'gwb>erp'], d: '<p>The connector sends the BAPI call to the gateway cluster in Azure Relay. One member receives it, opens the RFC connection to SAP and returns the result.</p>' },
        { t: 'Success: record and complete', nodes: ['la'], d: '<p>Write the order to the processed table, update the status URL to "posted" and complete the queue message.</p>' },
        { t: 'Failure: back-off ladder', links: ['la>retry'], d: '<p>After two quick retries the Catch scope sends the order to the retry queue with <code>retryCount + 1</code> and a scheduled time (+5 min, +15 min, +1 h).</p>', warn: 'If you both abandon the original message <i>and</i> send a retry copy, you create duplicates. Choose one path, and keep the consumer idempotent anyway.' },
        { t: 'Due again: the retry queue re-delivers', links: ['retry>la'], d: '<p>At the scheduled time the message reappears and the orchestrator tries again, at a gentle concurrency.</p>' },
        { t: 'Ladder finished: park and alert', links: ['retry>park'], d: '<p>After the last step the order is written to the parked table and an alert fires. The nightly reconciliation job will also list it until it is fixed.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Ways to reach a system inside your own network from Azure. Start with the simplest one that meets your volume and security rules.',
    cols: ['', 'Data gateway', 'Hybrid Connections', 'Site-to-site VPN', 'ExpressRoute', 'Self-hosted IR'],
    rows: [
      ['Used by', 'Logic Apps, Power Platform', 'App Service, Functions', 'Everything in a VNet', 'Everything in a VNet', 'Data Factory, Synapse'],
      ['Inbound firewall change', 'None (outbound only)', 'None (outbound 443)', 'VPN device + routes', 'Provider circuit + routes', 'None (outbound)'],
      ['Setup time', 'Hours', 'Hours', 'Days', 'Weeks to months', 'Hours'],
      ['Protocols', 'Connector protocols (RFC, SQL, files)', 'TCP host:port', 'Any IP traffic', 'Any IP traffic', 'Copy to/from data stores'],
      ['Throughput', 'Machine-limited', 'Limited per connection', 'Up to about 1 Gbps class gateways', 'Up to 10 Gbps +', 'Machine-limited, scale out nodes'],
      ['High availability', 'Cluster 2+ nodes', 'Run 2 listeners', 'Active-active gateways', 'Redundant circuits', '2+ nodes'],
      ['Approx. cost', 'Free software + server', 'Small per listener + data', 'About $140+ per month (VpnGw1) + egress', 'Circuit + gateway + provider fees', 'Free software + server'],
    ],
    best: [
      { name: 'Data gateway cluster', when: 'Logic Apps or Power Platform to SAP / SQL / files and you cannot open inbound ports. Fastest start.' },
      { name: 'Hybrid Connections', when: 'A web app or function needs one or two TCP endpoints on-prem and you have no VPN.' },
      { name: 'VPN gateway', when: 'Several systems, private IP access, Standard Logic Apps with built-in connectors, moderate volume.' },
      { name: 'ExpressRoute', when: 'Large steady volume, strict latency or compliance rules, or the whole estate is moving to Azure (often with a VPN as backup).' },
      { name: 'Self-hosted integration runtime', when: 'Bulk copy from on-prem databases or files into the lake or warehouse.' },
    ],
  },
  decide: {
    title: 'How should Azure reach my on-prem system?', start: 'q1',
    nodes: {
      q1: { q: 'Is it bulk data copy to the lake or warehouse (not event-by-event calls)?', a: [['Yes', 'rIR'], ['No', 'q2']] },
      q2: { q: 'Is a private network link (VPN / ExpressRoute) already available or planned?', a: [['Yes', 'q3'], ['No', 'q4']] },
      q3: { q: 'Does it need very high volume, low latency or compliance-grade private connectivity?', a: [['Yes', 'rER'], ['No', 'rVPN']] },
      q4: { q: 'Is the caller a Logic App or Power Platform flow?', a: [['Yes', 'rGW'], ['No, a web app or function needs a TCP endpoint', 'rHC']] },
      rIR: { r: 'Self-hosted integration runtime (2+ nodes)', why: 'Built for copy activities against on-prem sources, outbound only.' },
      rER: { r: 'ExpressRoute (with VPN as backup)', why: 'Private, predictable, high throughput. Plan lead time and provider costs.' },
      rVPN: { r: 'Site-to-site VPN + VNet integration', why: 'Direct private access for Standard Logic Apps, Functions and APIM, moderate cost.' },
      rGW: { r: 'On-premises data gateway cluster', why: 'Outbound-only, quick to deploy. Always 2+ nodes.' },
      rHC: { r: 'Hybrid Connections', why: 'Simple, outbound-only TCP access from App Service and Functions.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monthly cost of the <b>connection</b> itself (not the Logic Apps). Prices are approximate; the gateway and runtime software are free but need servers. ExpressRoute excludes the provider/port fee, so it is only shown for comparison.',
    inputs: [
      { id: 'gb', label: 'Data through the link per month', min: 1, max: 10000, val: 200, log: true, unit: 'GB' },
      { id: 'ep', label: 'On-prem endpoints (hosts)', min: 1, max: 40, val: 3, unit: '' },
      { id: 'nodes', label: 'Gateway / runtime nodes', min: 1, max: 4, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Data gateway cluster', note: 'servers are yours; software is free', items: [
        { label: 'Gateway servers (small VM or on-prem host)', note: 'about $70 for a 2 vCPU VM in Azure', unit: 'node-month', price: 70, qty: v => v.nodes },
      ] },
      { name: 'Hybrid Connections', note: 'one connection per host:port', items: [
        { label: 'Listeners', note: 'about $0.01 per hour each', unit: 'listener-month', price: 7.3, qty: v => v.ep },
        { label: 'Data above 5 GB', note: 'about $1 per GB', unit: 'GB', price: 1, qty: v => Math.max(0, v.gb - 5) },
        { label: 'Agent servers', unit: 'node-month', price: 70, qty: v => v.nodes },
      ] },
      { name: 'Site-to-site VPN', note: 'VpnGw1, one tunnel pair', items: [
        { label: 'VPN gateway VpnGw1', note: 'about $0.19 per hour', unit: 'month', price: 140, qty: v => 1 },
        { label: 'Outbound data to on-prem', note: 'about $0.087/GB after 100 GB, half of traffic assumed outbound', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.gb / 2 - 100) },
        { label: 'On-prem VPN device', note: 'assume existing firewall', unit: 'month', price: 0, qty: v => 1 },
      ] },
      { name: 'ExpressRoute', noBest: true, note: 'for comparison, excludes provider port fee', items: [
        { label: 'Circuit 50 Mbps metered', note: 'about', unit: 'month', price: 55, qty: v => 1 },
        { label: 'ExpressRoute gateway', note: 'about, depends on SKU', unit: 'month', price: 200, qty: v => 1 },
        { label: 'Outbound data', note: 'metered', unit: 'GB', price: 0.025, qty: v => v.gb / 2 },
      ] },
    ],
    tips: [
      'The gateway is free software: the real cost is two servers and the people who patch them. Count that, not just the licence.',
      'One VPN gateway can serve every workload in the VNet, so its cost is shared. Per-integration it is usually cheaper than many Hybrid Connections.',
      'Egress to on-prem is billed, ingress is free. Pulling large extracts from Azure into on-prem is the expensive direction.',
      'A Premium-tier retry queue is not needed; Standard Service Bus (about $10 a month) supports scheduled messages.',
      'ExpressRoute only pays off with high steady volume or compliance needs; start with VPN and move when numbers justify it.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build the reliability pieces: an orders queue plus retry queue, a retry worker using scheduled delivery, an idempotency table, a reconciliation query, and alerts. (Gateway cluster setup is portal-only on the on-prem machines.)',
    arch: 'APIM → <code>orders</code> queue → Logic App/Function → ERP via gateway cluster. Failures → <code>orders-retry</code> (scheduled) → <code>orders-parked</code>. A nightly job reconciles source and ERP.',
    steps: [
      { t: 'Install the gateway as a cluster', d: 'Do this on two servers in the same site. Register both to the same Azure gateway resource.',
        portal: '1. On server 1: download <b>On-premises data gateway</b> (standard mode), sign in with the service account, choose <b>Register a new gateway</b>, name <code>gw-erp-prod</code>, set a <b>recovery key</b> and store it in a vault.\n2. Install SAP NCo 64-bit libraries (for SAP) on this server.\n3. On server 2: install the same version, sign in, choose <b>Add to an existing gateway cluster</b> and enter the recovery key.\n4. Portal → Create a resource → <b>On-premises data gateway</b> (same region as the Logic App) → select the installation.\n5. In the Logic App connection, pick this gateway resource.' },
      { t: 'Create the queues', d: 'Main queue with duplicate detection and 5 attempts, retry queue with a long TTL, parked queue as the end of the line.',
        cli: 'az servicebus queue create -g rg-integ-prod --namespace-name sb-orders-prod-01 -n orders --enable-duplicate-detection true --duplicate-detection-history-time-window PT1H --max-delivery-count 5 --lock-duration PT2M\naz servicebus queue create -g rg-integ-prod --namespace-name sb-orders-prod-01 -n orders-retry --max-delivery-count 10 --default-message-time-to-live P2D --lock-duration PT2M\naz servicebus queue create -g rg-integ-prod --namespace-name sb-orders-prod-01 -n orders-parked --default-message-time-to-live P14D',
        bicep: "resource sb 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' existing = {\n  name: 'sb-orders-prod-01'\n}\n\nresource orders 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {\n  parent: sb\n  name: 'orders'\n  properties: {\n    requiresDuplicateDetection: true\n    duplicateDetectionHistoryTimeWindow: 'PT1H'\n    maxDeliveryCount: 5\n    lockDuration: 'PT2M'\n    deadLetteringOnMessageExpiration: true\n  }\n}\n\nresource retry 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {\n  parent: sb\n  name: 'orders-retry'\n  properties: { maxDeliveryCount: 10, defaultMessageTimeToLive: 'P2D', lockDuration: 'PT2M' }\n}\n\nresource parked 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {\n  parent: sb\n  name: 'orders-parked'\n  properties: { defaultMessageTimeToLive: 'P14D' }\n}" },
      { t: 'Retry worker with a back-off ladder', d: 'On failure, schedule the message into the retry queue with a growing delay; after the last step, park it.',
        code: "# pip install azure-servicebus azure-identity\nfrom datetime import datetime, timedelta, timezone\nfrom azure.servicebus import ServiceBusMessage\n\nLADDER = [5, 15, 60, 240]   # minutes\n\ndef on_failure(sender_retry, sender_parked, body, props, error):\n    n = int(props.get('retryCount', 0))\n    props = dict(props, retryCount=n + 1, lastError=str(error)[:500])\n    msg = ServiceBusMessage(body, application_properties=props,\n                            message_id=props['orderId'] + '-r' + str(n + 1))\n    if n < len(LADDER):\n        due = datetime.now(timezone.utc) + timedelta(minutes=LADDER[n])\n        sender_retry.schedule_messages(msg, due)      # visible again at 'due'\n    else:\n        sender_parked.send_messages(msg)              # human attention needed\n# Complete the original message ONLY after the copy was accepted." },
      { t: 'Make the consumer idempotent', d: 'A unique key on the order ID turns a duplicate into a harmless no-op.',
        code: "-- Azure SQL\nCREATE TABLE dbo.ProcessedOrder (\n  OrderId     nvarchar(64) NOT NULL PRIMARY KEY,\n  ErpDocument nvarchar(32) NULL,\n  ProcessedAt datetime2    NOT NULL DEFAULT sysutcdatetime()\n);\n\n-- 1) claim the order; 0 rows = already claimed\nINSERT INTO dbo.ProcessedOrder (OrderId)\nSELECT @OrderId WHERE NOT EXISTS (SELECT 1 FROM dbo.ProcessedOrder WHERE OrderId = @OrderId);\n\n-- 2) after the ERP call succeeds\nUPDATE dbo.ProcessedOrder SET ErpDocument = @DocNo WHERE OrderId = @OrderId;\n-- (if the ERP call fails, DELETE the claim row so a retry can run)" },
      { t: 'Nightly reconciliation', d: 'Compare what the source sent with what the ERP confirmed, and re-queue the gaps.',
        code: "-- run by a Recurrence workflow / timer Function at 02:00 IST\nSELECT o.OrderId, o.Amount\nFROM dbo.OrdersSent o\nLEFT JOIN dbo.ProcessedOrder p ON p.OrderId = o.OrderId AND p.ErpDocument IS NOT NULL\nWHERE o.CreatedAt BETWEEN dateadd(hour, -26, sysutcdatetime()) AND dateadd(hour, -1, sysutcdatetime())\n  AND p.OrderId IS NULL;\n-- For each row: send to the 'orders' queue again (safe because the consumer is idempotent),\n-- then email the totals: sent / confirmed / re-queued." },
      { t: 'Alerts', d: 'Page when anything is parked, when the retry queue is deep or the gateway node count drops.',
        cli: 'NS=$(az servicebus namespace show -g rg-integ-prod -n sb-orders-prod-01 --query id -o tsv)\naz monitor metrics alert create -g rg-integ-prod -n sb-parked-not-empty --scopes $NS --condition "max ActiveMessages > 0 where EntityName includes orders-parked" --window-size 5m --evaluation-frequency 5m --action <action-group-id>',
        portal: '1. Service Bus namespace → Alerts → Create rule → <b>Active messages</b>, split by EntityName = <code>orders-parked</code>, threshold &gt; 0.\n2. Second rule: EntityName = <code>orders-retry</code>, active messages &gt; 200 for 30 minutes.\n3. Power Platform admin center → Data gateways: check the cluster status; add an alert on node offline if your tenant supports it, or monitor the gateway service with your server monitoring.' },
    ],
    verify: [
      'Stop one gateway node: orders still reach the ERP. Stop both: orders appear in <code>orders-retry</code> with a scheduled time.',
      'Start the ERP stub again: the retry queue drains and nothing is posted twice (check the ProcessedOrder table).',
      'Send the same <code>MessageId</code> twice within an hour: only one is accepted (duplicate detection).',
      'Remove a row from the ERP side and run the reconciliation: it is re-queued and posted.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'One gateway machine', symptom: 'All SAP/on-prem calls fail during Windows patching or a reboot.', cause: 'A single node is a single point of failure.', fix: 'Cluster of at least two nodes, patch one at a time, monitor both.' },
    { t: 'Gateway in a different region', symptom: 'Connection setup fails or latency is high.', cause: 'Gateway resource, Logic App and connection are tied to a region.', fix: 'Create the gateway Azure resource in the same region as the Logic App.' },
    { t: 'Synchronous chain to a slow ERP', symptom: 'Timeouts under month-end load; the web front end hangs.', cause: 'User requests wait for the ERP.', fix: 'Accept with 202 and queue the work; show status. Add timeouts and a circuit breaker where sync is unavoidable.' },
    { t: 'Retries without idempotency', symptom: 'Duplicate sales orders in the ERP after an outage.', cause: 'A timeout hid a successful call and the retry created a second document.', fix: 'Business-key check or idempotency key; pass your reference to the ERP and query it first.' },
    { t: 'Immediate retries only', symptom: 'Hundreds of messages dead-lettered during a 30-minute ERP maintenance.', cause: 'All delivery attempts happened within a minute.', fix: 'Scheduled retry ladder (+5, +15, +60 min) and a parking queue.' },
    { t: 'Thundering herd after recovery', symptom: 'ERP falls over again right after it comes back.', cause: 'Everything queued is delivered at full concurrency.', fix: 'Low concurrency on the drain, jitter on scheduled times, circuit breaker with gradual reopening.' },
    { t: 'No reconciliation', symptom: 'Finance finds 40 missing invoices at quarter end.', cause: 'Some messages were lost to bugs or manual DLQ purges, nobody compared totals.', fix: 'Nightly count/sum compare with automatic re-queue and a report.' },
    { t: 'Gateway or SAP credentials in plain workflow text', symptom: 'A password in run history or in the Git repo.', cause: 'Connection details pasted into actions.', fix: 'Use connections (stored securely), Key Vault references and secure inputs/outputs.' },
  ],

  checklist: [
    'Each integration is classified sync or async on purpose; async is the default for business transactions.',
    'On-prem access method decided (gateway / VPN / ER / IR) and documented with the owner.',
    'Gateway or runtime runs on at least two nodes with a stored recovery key and a patch process.',
    'Concurrency to the ERP capped to its tested limit.',
    'Every consumer is idempotent (business key, idempotency key or processed table).',
    'Retry ladder with scheduled delivery and a parking queue; alert on parked items.',
    'Correlation ID passed and logged through APIM, queue, workflow and ERP calls.',
    'Reconciliation job runs on schedule with a report and automatic re-queue.',
    'Large payloads use the claim-check pattern; messages stay small.',
    'DR plan states what happens to the queue and gateway if the region or site is lost.',
  ],
  quiz: [
    { q: 'Why install the data gateway on two servers?', a: ['It doubles the speed of every call', 'To form a cluster so one node can fail or be patched', 'Microsoft requires it for licensing', 'To increase the message size'], c: 1, why: 'A cluster fails over between members; one node is a single point of failure.' },
    { q: 'The ERP will be down for 3 hours. Which design survives it with no manual work?', a: ['10 immediate retries', 'A retry queue with scheduled delivery (+5, +15, +60 min) and parking', 'A bigger Logic App plan', 'Disabling the trigger'], c: 1, why: 'Scheduled back-off outlasts the outage; parking and alerts catch what still fails.' },
    { q: 'What makes a retry safe?', a: ['A higher retry count', 'An idempotent consumer', 'A faster gateway', 'A larger lock'], c: 1, why: 'If processing twice equals once, retries and redelivery do no harm.' },
    { q: 'Which option needs no inbound firewall rules and works for Logic Apps to SAP?', a: ['ExpressRoute only', 'On-premises data gateway', 'Public IP on SAP', 'Event Grid'], c: 1, why: 'The gateway opens outbound connections only.' },
    { q: 'What does a reconciliation job protect you from?', a: ['Slow queries', 'Silent drift between source and target that other patterns missed', 'Expired certificates', 'Large messages'], c: 1, why: 'It compares both sides on a schedule and repairs differences.' },
    { q: 'For a user clicking "Place order", which response is best when the ERP posting may take minutes?', a: ['Wait up to 5 minutes for 200', '202 Accepted with a status URL', '500 and ask them to retry', 'Close the connection'], c: 1, why: 'Async accept with a status endpoint keeps the UI responsive and the work durable.' },
  ],
});
