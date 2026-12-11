// Part 18 - Reference: Functions bindings/settings and API Management policies
(function () {
  var ALL = 'Consumption, Flex Consumption, Premium, Dedicated (App Service plan)';
  var NOCONS = 'Premium and Dedicated for sure; Flex Consumption and Consumption: check the current docs (hedged)';
  var L = function (s) { return 'https://learn.microsoft.com/azure/azure-functions/' + s; };

  function B(o) { return o; }

  var items = [

    // ------------------------------------------------------------------ HTTP / Timer / Warmup
    B({ name: 'HTTP trigger', short: 'Runs your function when an HTTP request arrives; the response is the return value.', cat: 'Trigger', service: 'HTTP / Webhooks',
      purpose: 'Exposes a function as an HTTPS endpoint (REST API, webhook receiver). Needs no extension; it is built into the host. Auth level: <code>anonymous</code>, <code>function</code> (key in <code>x-functions-key</code> header or <code>?code=</code>), <code>admin</code> (master key). For real user auth use App Service Authentication (Easy Auth) or put APIM / Front Door in front.',
      plans: ALL + '. Always available.',
      scaling: 'Scaled by the HTTP request rate and concurrency. Consumption/Premium add instances when requests queue up; Flex Consumption has per-instance HTTP concurrency (default about 16, tunable). Always-ready instances remove cold start (Premium: always ready + pre-warmed; Flex: always-ready instances).',
      settings: ['<code>extensions.http.routePrefix</code> (default <code>api</code>; set <code>""</code> to remove)', '<code>extensions.http.maxConcurrentRequests</code>, <code>maxOutstandingRequests</code>, <code>dynamicThrottlesEnabled</code>', '<code>authLevel</code>, <code>methods</code>, <code>route</code> (e.g. <code>orders/{id:int}</code>) in the attribute', '<code>functionTimeout</code>: HTTP responses must start within about 230 seconds regardless (load balancer idle limit)'],
      identity: 'Not applicable (inbound). For outbound calls use <code>DefaultAzureCredential</code> with the app managed identity.',
      retries: 'None. The caller retries. Return 429/503 with <code>Retry-After</code> if you want polite clients.',
      tips: '<ul><li>The 230-second limit is a platform limit; for longer work return <code>202 Accepted</code> and use Durable Functions (async HTTP API pattern) or a queue.</li><li>Do not put secrets in the query string; <code>?code=</code> keys show up in logs and proxies.</li><li>Function keys are shared secrets, not user identity.</li></ul>',
      code: `// C# isolated worker
[Function("GetOrder")]
public async Task<HttpResponseData> Run(
    [HttpTrigger(AuthorizationLevel.Function, "get", Route = "orders/{id}")] HttpRequestData req,
    string id)
{
    var res = req.CreateResponse(HttpStatusCode.OK);
    await res.WriteAsJsonAsync(new { id, status = "Shipped" });
    return res;
}`, link: L('functions-bindings-http-webhook-trigger') }),

    B({ name: 'HTTP output (response)', short: 'The HTTP response returned to the caller of an HTTP trigger.', cat: 'Output', service: 'HTTP / Webhooks',
      purpose: 'In the isolated worker model you simply return <code>HttpResponseData</code> (or an <code>IActionResult</code> with ASP.NET Core integration). In Python v2 you return <code>func.HttpResponse</code>. In the older in-process model it was the <code>$return</code> binding.',
      plans: ALL, scaling: 'Same as the HTTP trigger; it is the other half of the same request.',
      settings: ['Status code, headers, body', 'With ASP.NET Core integration (<code>ConfigureFunctionsWebApplication</code>) you can return <code>IActionResult</code>, <code>ObjectResult</code>, etc.'],
      identity: 'Not applicable.', retries: 'None.',
      tips: 'Streaming responses and large bodies are limited by the 230-second window and by memory. Set <code>Content-Type</code> explicitly for JSON.',
      code: `# Python v2
@app.route(route="hello", auth_level=func.AuthLevel.FUNCTION)
def hello(req: func.HttpRequest) -> func.HttpResponse:
    return func.HttpResponse("ok", status_code=200)`, link: L('functions-bindings-http-webhook-output') }),

    B({ name: 'Timer trigger', short: 'Runs a function on a schedule (NCRONTAB, 6 fields including seconds).', cat: 'Trigger', service: 'Timer',
      purpose: 'Scheduled jobs: nightly cleanup, polling an API, report generation. Uses a six-field <b>NCRONTAB</b> expression <code>{second} {minute} {hour} {day} {month} {day-of-week}</code>, e.g. <code>0 */5 * * * *</code> = every 5 minutes. Time zone is UTC unless <code>WEBSITE_TIME_ZONE</code> is set (Windows names on Windows plans, IANA names like <code>Asia/Kolkata</code> on Linux).',
      plans: ALL + '. On Consumption/Flex the app must be awake; the platform wakes it at the scheduled time.',
      scaling: 'Never scales out: a <b>singleton</b> lock (blob lease in the storage account) guarantees one runner across all instances. Multiple instances do not run it twice.',
      settings: ['<code>schedule</code> (NCRONTAB or <code>%APP_SETTING_NAME%</code> to read it from app settings)', '<code>runOnStartup</code> (avoid in production: runs on every cold start/restart)', '<code>useMonitor</code> (default true: tracks last run in storage so missed runs are caught up)', '<code>extensions.durableTask</code> not related. Timeout via <code>functionTimeout</code>'],
      identity: 'Uses <code>AzureWebJobsStorage</code> for the singleton lock and schedule status (can be identity-based: <code>AzureWebJobsStorage__accountName</code>).',
      retries: 'Supports host-level <code>retry</code> (fixedDelay / exponentialBackoff) via <code>[FixedDelayRetry]</code> / <code>[ExponentialBackoffRetry]</code> or host.json. Retries of a timer run do not stack with the next schedule: if the previous run is still going, <code>IsPastDue</code> is set.',
      tips: '<ul><li>If a run takes longer than the interval, runs do not overlap (singleton). Check <code>TimerInfo.IsPastDue</code>.</li><li>Put the cron in an app setting (<code>%CRON_NIGHTLY%</code>) so test and prod differ without redeploying.</li><li>Heavy periodic work: have the timer only enqueue a message and let a queue-triggered function do the work.</li></ul>',
      code: `[Function("Nightly")]
public void Run([TimerTrigger("0 30 2 * * *")] TimerInfo timer, FunctionContext ctx)
{
    ctx.GetLogger("Nightly").LogInformation("Past due: {p}", timer.IsPastDue);
}`, link: L('functions-bindings-timer') }),

    B({ name: 'Warmup trigger', short: 'Runs once when a new instance is pre-warmed (Premium).', cat: 'Trigger', service: 'Warmup',
      purpose: 'Lets you pre-load caches or open connections on a new instance before it receives traffic. Only for Premium plan (and Dedicated hosts where applicable) pre-warmed instances. Not supported on Consumption.',
      plans: 'Premium (primary use). Not on Consumption. Flex Consumption: check docs (hedged).',
      scaling: 'Fires once per new instance during scale-out, before the instance takes live requests.',
      settings: ['No settings. Just the attribute/decorator.'], identity: 'Not applicable.', retries: 'None.',
      tips: 'Keep it short; it is not a replacement for a readiness probe. Use it together with always-ready or pre-warmed instances.',
      code: `[Function("Warmup")]
public void Run([WarmupTrigger] object warmupContext, FunctionContext ctx)
{
    // touch DB / load config so the first user request is fast
}`, link: L('functions-bindings-warmup') }),

    // ------------------------------------------------------------------ Blob
    B({ name: 'Blob Storage trigger', short: 'Runs when a blob is created or updated in a container.', cat: 'Trigger', service: 'Blob Storage',
      purpose: 'Reacts to new or changed blobs (file drops, uploads). Two sources: <b>polling</b> (container scan, slow, can take minutes; default on older apps) and <b>Event Grid</b> (<code>source: EventGrid</code>, near real time, recommended). Each blob is processed once using blob receipts; poison blobs are tracked after failures.',
      plans: ALL + '. Flex Consumption supports only the Event Grid source (polling is not supported there). Event Grid source needs an Event Grid subscription to the function.',
      scaling: 'Polling: scale controller cannot see blob arrival and scales conservatively; large containers are slow. Event Grid source: scales like an event-driven trigger and is much faster. Premium/Dedicated: use Event Grid for reliability.',
      settings: ['<code>path</code> (container/pattern, e.g. <code>incoming/{name}.csv</code>)', '<code>source</code> = <code>EventGrid</code> or <code>LogsAndContainerScan</code> (default)', '<code>connection</code>', '<code>extensions.blobs.maxDegreeOfParallelism</code> (default 8 x cores)', '<code>extensions.blobs.poisonBlobThreshold</code> (default 5)'],
      identity: '<code>&lt;conn&gt;__blobServiceUri</code> (also <code>__queueServiceUri</code> because the trigger uses queues for receipts/poison). Roles: Storage Blob Data Owner for the trigger (it writes receipts), plus Storage Queue Data Contributor.',
      retries: 'After <code>poisonBlobThreshold</code> (default 5) failed attempts a message goes to the <code>webjobs-blobtrigger-poison</code> queue. Host retry policy does not apply.',
      tips: '<ul><li>Avoid polling on containers with millions of blobs; switch to the Event Grid source.</li><li>Use the dedicated <b>Event Grid trigger</b> when you only need the event, not the content.</li><li>Writing results to the same container can re-trigger the function: use a different container.</li></ul>',
      code: `[Function("OnCsv")]
public void Run(
    [BlobTrigger("incoming/{name}", Source = BlobTriggerSource.EventGrid, Connection = "StorageConn")] string content,
    string name, FunctionContext ctx)
{
    ctx.GetLogger("OnCsv").LogInformation("Got {n}, {l} chars", name, content.Length);
}`, link: L('functions-bindings-storage-blob-trigger') }),

    B({ name: 'Blob input', short: 'Reads a blob into your function by path.', cat: 'Input', service: 'Blob Storage',
      purpose: 'Loads a blob (or a <code>BlobClient</code>/<code>BlockBlobClient</code> / <code>Stream</code> / <code>byte[]</code> / <code>string</code>) based on a path that can use values from the trigger, e.g. <code>config/{queueTrigger}.json</code>.',
      plans: ALL, scaling: 'No effect on scaling (it is just a read).',
      settings: ['<code>blobPath</code>', '<code>connection</code>', 'Type binding: <code>BlobClient</code> gives metadata + streaming'],
      identity: '<code>&lt;conn&gt;__blobServiceUri</code>. Role: Storage Blob Data Reader (or Contributor if you write).',
      retries: 'Governed by the trigger that invoked the function.',
      tips: 'For large blobs bind to <code>BlobClient</code> and stream; binding to <code>string</code> loads everything into memory.',
      code: `[Function("Enrich")]
public void Run([QueueTrigger("jobs")] string jobId,
    [BlobInput("config/{queueTrigger}.json", Connection = "StorageConn")] string cfg) { }`, link: L('functions-bindings-storage-blob-input') }),

    B({ name: 'Blob output', short: 'Writes a blob from your function result or a stream.', cat: 'Output', service: 'Blob Storage',
      purpose: 'Creates or overwrites a blob. In isolated worker you usually return a POCO from a method that carries <code>[BlobOutput("out/{name}")]</code> on the return property, or use <code>BlobClient</code> directly for control (metadata, access tier).',
      plans: ALL, scaling: 'No effect.',
      settings: ['<code>blobPath</code>', '<code>connection</code>'],
      identity: '<code>&lt;conn&gt;__blobServiceUri</code>. Role: Storage Blob Data Contributor.',
      retries: 'Governed by the trigger.',
      tips: 'Writes overwrite silently. For idempotency derive the blob name from the business ID, not a timestamp.',
      code: `[Function("Copy")]
[BlobOutput("archive/{name}", Connection = "StorageConn")]
public string Run([BlobTrigger("incoming/{name}", Connection = "StorageConn")] string content) => content;`, link: L('functions-bindings-storage-blob-output') }),

    // ------------------------------------------------------------------ Queue storage
    B({ name: 'Queue Storage trigger', short: 'Runs per message from an Azure Storage queue.', cat: 'Trigger', service: 'Queue Storage',
      purpose: 'Simple, cheap background work. Messages up to 64 KB, at-least-once, no topics or sessions.',
      plans: ALL,
      scaling: 'Scale controller watches queue length and message age and adds instances (up to 100 on Consumption on Windows, 200 on Linux Consumption; Flex up to 1000; Premium default max depends on settings). Each instance processes <code>batchSize</code> messages in parallel and fetches a new batch when fewer than <code>newBatchThreshold</code> are running. Polling backs off up to <code>maxPollingInterval</code> when the queue is empty.',
      settings: ['<code>extensions.queues.batchSize</code> (default 16)', '<code>newBatchThreshold</code> (default batchSize / 2)', '<code>maxDequeueCount</code> (default 5)', '<code>visibilityTimeout</code> (default 0 = immediate retry; set e.g. <code>00:00:30</code> for delay)', '<code>maxPollingInterval</code> (default 1 min)', '<code>messageEncoding</code> (default <code>base64</code>; set <code>none</code> if producers send raw text)'],
      identity: '<code>&lt;conn&gt;__queueServiceUri</code>. Role: Storage Queue Data Message Processor (receive/delete) and Data Contributor if you also create queues.',
      retries: 'Built in: after <code>maxDequeueCount</code> failures the message moves to <code>&lt;queue&gt;-poison</code>. Not subject to the host.json retry policy.',
      tips: '<ul><li>Parallel work per instance = batchSize + newBatchThreshold (up to 24 by default). Set <code>batchSize: 1</code> + <code>newBatchThreshold: 0</code> for strict one-at-a-time per instance.</li><li>Base64 mismatch is the #1 reason for "message is not valid base64" errors.</li><li>Watch the poison queue with an alert.</li></ul>',
      code: `[Function("Worker")]
public void Run([QueueTrigger("jobs", Connection = "StorageConn")] string msg, FunctionContext ctx)
{
    ctx.GetLogger("Worker").LogInformation("Job {m}", msg);
}`, link: L('functions-bindings-storage-queue-trigger') }),

    B({ name: 'Queue Storage output', short: 'Adds messages to a Storage queue.', cat: 'Output', service: 'Queue Storage',
      purpose: 'Enqueue follow-up work. Return a string/POCO or a collection (one message each) from the function.',
      plans: ALL, scaling: 'No effect on the sender; feeds the next queue trigger.',
      settings: ['<code>queueName</code>', '<code>connection</code>', '<code>extensions.queues.messageEncoding</code>'],
      identity: '<code>&lt;conn&gt;__queueServiceUri</code>. Role: Storage Queue Data Message Sender.',
      retries: 'Governed by the trigger. A failed send fails the invocation.', tips: 'Max message size 64 KB. For bigger payloads store in blob and send a reference (claim check).',
      code: `[Function("Fanout")]
[QueueOutput("jobs", Connection = "StorageConn")]
public string[] Run([HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequestData req)
    => new[] { "job-1", "job-2" };`, link: L('functions-bindings-storage-queue-output') }),

    // ------------------------------------------------------------------ Table
    B({ name: 'Table Storage input', short: 'Reads one entity or a filtered set from Table Storage (or Cosmos Table API).', cat: 'Input', service: 'Table Storage',
      purpose: 'Looks up entities by <code>PartitionKey</code>/<code>RowKey</code> or with an OData filter. Bind to a POCO, <code>TableEntity</code> or <code>TableClient</code>.',
      plans: ALL, scaling: 'No trigger exists for Table Storage, so no effect on scaling.',
      settings: ['<code>tableName</code>', '<code>partitionKey</code>, <code>rowKey</code>', '<code>filter</code>, <code>take</code>', '<code>connection</code>'],
      identity: '<code>&lt;conn&gt;__tableServiceUri</code>. Role: Storage Table Data Reader.',
      retries: 'Governed by the trigger.', tips: 'A filter without PartitionKey scans the whole table. Keep <code>take</code> small.',
      code: `[Function("GetCust")]
public string Run([HttpTrigger(AuthorizationLevel.Function, "get", Route = "c/{pk}/{rk}")] HttpRequestData r,
    [TableInput("Customers", "{pk}", "{rk}", Connection = "StorageConn")] CustomerEntity c) => c.Name;`, link: L('functions-bindings-storage-table-input') }),

    B({ name: 'Table Storage output', short: 'Inserts or upserts entities into Table Storage.', cat: 'Output', service: 'Table Storage',
      purpose: 'Write one entity or a collection. The binding inserts; for upsert use <code>TableClient.UpsertEntityAsync</code>.',
      plans: ALL, scaling: 'No effect.', settings: ['<code>tableName</code>', '<code>connection</code>'],
      identity: '<code>&lt;conn&gt;__tableServiceUri</code>. Role: Storage Table Data Contributor.', retries: 'Governed by the trigger.',
      tips: 'Insert fails with 409 if the entity already exists; make writes idempotent with upsert via the SDK client.',
      code: `[Function("Log")]
[TableOutput("Audit", Connection = "StorageConn")]
public AuditRow Run([QueueTrigger("audit")] string m) => new AuditRow { PartitionKey = "a", RowKey = Guid.NewGuid().ToString(), Text = m };`, link: L('functions-bindings-storage-table-output') }),

    // ------------------------------------------------------------------ Service Bus
    B({ name: 'Service Bus trigger', short: 'Runs per message (or batch) from a Service Bus queue or topic subscription.', cat: 'Trigger', service: 'Service Bus',
      purpose: 'Enterprise messaging with peek-lock, sessions, DLQ, duplicate detection. The runtime completes the message when your function returns successfully, abandons it when it throws.',
      plans: ALL,
      scaling: 'Scale controller uses queue/subscription length and message age (target-based scaling in extension 5.x: instances = messages / <code>maxConcurrentCalls</code>-based target). Scales out quickly; scale-in waits for in-flight work. Sessions: concurrency is limited by the number of active sessions.',
      settings: ['<code>extensions.serviceBus.maxConcurrentCalls</code> (default 16 per instance)', '<code>maxConcurrentSessions</code> (default 8), <code>maxConcurrentCallsPerSession</code>', '<code>maxAutoLockRenewalDuration</code> (default 5 min; match to longest run)', '<code>prefetchCount</code>', '<code>autoCompleteMessages</code> (default true)', '<code>maxMessageBatchSize</code>, <code>isSessionsEnabled</code>, <code>sessionIdleTimeout</code>', '<code>serviceBusOptions.transportType</code> (AmqpWebSockets for 443-only networks)'],
      identity: '<code>&lt;conn&gt;__fullyQualifiedNamespace</code> = <code>sb-orders-prod-01.servicebus.windows.net</code>. Role: Azure Service Bus Data Receiver. Optional <code>__credential</code>, <code>__clientId</code>.',
      retries: 'Broker-side: <code>MaxDeliveryCount</code> then DLQ. Host-level retry policy is not used for Service Bus; set delivery count on the entity.',
      tips: '<ul><li>Lock duration must exceed processing time or enable lock renewal.</li><li>Handle duplicates: make the function idempotent.</li><li>Set <code>maxConcurrentCalls</code> lower to protect a slow downstream system.</li><li>Receive batches with <code>string[]</code> or <code>ServiceBusReceivedMessage[]</code> + <code>IsBatched</code>.</li></ul>',
      code: `[Function("OnOrder")]
public async Task Run(
    [ServiceBusTrigger("orders", Connection = "SbConn")] ServiceBusReceivedMessage msg,
    ServiceBusMessageActions actions)
{
    // ... process ...
    await actions.CompleteMessageAsync(msg);
}`, link: L('functions-bindings-service-bus-trigger') }),

    B({ name: 'Service Bus output', short: 'Sends messages to a queue or topic.', cat: 'Output', service: 'Service Bus',
      purpose: 'Publish one or many messages; set <code>MessageId</code>, <code>SessionId</code>, <code>ScheduledEnqueueTime</code> with <code>ServiceBusMessage</code>.',
      plans: ALL, scaling: 'No effect on the sender.', settings: ['<code>queueName</code> or <code>topicName</code>', '<code>connection</code>', '<code>serviceBusOptions.transportType</code>'],
      identity: '<code>&lt;conn&gt;__fullyQualifiedNamespace</code>. Role: Azure Service Bus Data Sender.', retries: 'The SDK retries transient failures; the invocation fails if the send fails.',
      tips: 'Set <code>MessageId</code> to a business key so duplicate detection can work. For several output types (e.g. HTTP response and message) use a POCO with two properties.',
      code: `[Function("Ingest")]
[ServiceBusOutput("orders", Connection = "SbConn")]
public ServiceBusMessage Run([HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequestData req)
    => new ServiceBusMessage("{}") { MessageId = Guid.NewGuid().ToString() };`, link: L('functions-bindings-service-bus-output') }),

    // ------------------------------------------------------------------ Event Hubs
    B({ name: 'Event Hubs trigger', short: 'Runs for events (single or batch) from an Event Hub partition stream.', cat: 'Trigger', service: 'Event Hubs',
      purpose: 'Stream processing of telemetry and logs. Uses checkpointing in the storage account (<code>AzureWebJobsStorage</code>) per partition and consumer group. Batch mode (<code>cardinality: many</code>) is strongly recommended for throughput.',
      plans: ALL,
      scaling: 'Scale controller adds instances based on unprocessed events per partition; maximum useful instances = number of partitions (one instance owns a partition at a time). Target-based scaling is supported in extension 5.x.',
      settings: ['<code>extensions.eventHubs.maxEventBatchSize</code> (default 100)', '<code>batchCheckpointFrequency</code> (default 1)', '<code>prefetchCount</code> (default 300)', '<code>initialOffsetOptions.type</code> (<code>fromStart</code> / <code>fromEnd</code> / <code>fromEnqueuedTime</code>)', '<code>clientRetryOptions</code>', '<code>transportType</code>'],
      identity: '<code>&lt;conn&gt;__fullyQualifiedNamespace</code>. Role: Azure Event Hubs Data Receiver; storage for checkpoints needs blob data access via <code>AzureWebJobsStorage__*</code>.',
      retries: 'Supports host retry policy (fixed delay / exponential back-off). Without a retry policy, an exception means the batch is skipped past the checkpoint: errors can lose events if you swallow or ignore them. With a retry policy the same batch is retried.',
      tips: '<ul><li>One bad event in a batch fails the whole batch: catch per event and send bad ones to a dead-letter store.</li><li>Use a separate consumer group per application.</li><li>Partition count cannot exceed your scale-out target; plan partitions first.</li></ul>',
      code: `[Function("Telemetry")]
public void Run([EventHubTrigger("telemetry", Connection = "EhConn", ConsumerGroup = "func")] string[] events)
{
    foreach (var e in events) { /* handle */ }
}`, link: L('functions-bindings-event-hubs-trigger') }),

    B({ name: 'Event Hubs output', short: 'Sends events to an Event Hub.', cat: 'Output', service: 'Event Hubs',
      purpose: 'Publish a single event or a collection. Return a string/POCO/array.',
      plans: ALL, scaling: 'No effect on the sender.', settings: ['<code>eventHubName</code>', '<code>connection</code>', '<code>extensions.eventHubs.clientRetryOptions</code>'],
      identity: '<code>&lt;conn&gt;__fullyQualifiedNamespace</code>. Role: Azure Event Hubs Data Sender.', retries: 'SDK-level retries; invocation fails if send fails.',
      tips: 'The binding does not choose a partition key; for ordering per key use the <code>EventHubProducerClient</code> directly.',
      code: `[Function("Emit")]
[EventHubOutput("telemetry", Connection = "EhConn")]
public string Run([TimerTrigger("0 * * * * *")] TimerInfo t) => "{\\"ping\\":1}";`, link: L('functions-bindings-event-hubs-output') }),

    B({ name: 'IoT Hub trigger (Event Hubs-compatible)', short: 'Reads device telemetry from the IoT Hub built-in endpoint using the Event Hubs trigger.', cat: 'Trigger', service: 'IoT Hub',
      purpose: 'There is no separate IoT Hub extension: you use the <b>Event Hubs trigger</b> against the IoT Hub built-in "Events" endpoint. The connection string is the Event Hubs-compatible endpoint, the hub name is the Event Hubs-compatible name.',
      plans: ALL, scaling: 'Same as Event Hubs: bounded by the partition count of the IoT Hub (default 4).',
      settings: ['Same as Event Hubs trigger', '<code>eventHubName</code> = Event Hubs-compatible name', 'Use a dedicated consumer group'],
      identity: 'Identity-based access to the built-in endpoint is limited; most setups use the shared access policy connection string stored in Key Vault (verify current support).',
      retries: 'Same as Event Hubs.', tips: 'Do not use the <code>$Default</code> consumer group if another service (Stream Analytics, TSI) also reads.',
      code: `[Function("Device")]
public void Run([EventHubTrigger("iothub-ehub-name", Connection = "IotHubEhConn", ConsumerGroup = "func")] string[] msgs) { }`, link: L('functions-bindings-event-iot') }),

    // ------------------------------------------------------------------ Event Grid
    B({ name: 'Event Grid trigger', short: 'Runs per event pushed by Event Grid (system events or custom topics).', cat: 'Trigger', service: 'Event Grid',
      purpose: 'Reacts to Azure events (blob created, resource changes, Key Vault secret near expiry) or your own events. Event Grid pushes via webhook to the function; the runtime handles the validation handshake. Supports <code>EventGridEvent</code> and <code>CloudEvent</code> schemas.',
      plans: ALL + '. Needs the function endpoint reachable from Event Grid (public, or use delivery over private link/managed identity where supported).',
      scaling: 'Push model: scaling follows HTTP-like request concurrency, not a queue.',
      settings: ['No host.json options of note', 'Create the event subscription after deploy (endpoint <code>/runtime/webhooks/eventgrid?functionName=NAME</code>)', 'Filters (subject, event types) live in the subscription'],
      identity: 'Inbound; endpoint secured with a system key (<code>eventgrid_extension</code>). Event Grid can also deliver to Service Bus/Storage queue using managed identity if you want pull semantics.',
      retries: 'Event Grid retries failures with exponential back-off for up to 24 hours (default 30 attempts), then dead-letters to a blob container if configured. Function host retry policy can also apply (hedged).',
      tips: 'Return quickly; heavy work should be queued. Make handlers idempotent: duplicate events are possible.',
      code: `[Function("OnBlobCreated")]
public void Run([EventGridTrigger] CloudEvent ev, FunctionContext ctx)
{
    ctx.GetLogger("OnBlobCreated").LogInformation("{t} {s}", ev.Type, ev.Subject);
}`, link: L('functions-bindings-event-grid-trigger') }),

    B({ name: 'Event Grid output', short: 'Publishes events to an Event Grid topic or domain.', cat: 'Output', service: 'Event Grid',
      purpose: 'Send <code>EventGridEvent</code> or <code>CloudEvent</code> objects to a custom topic or domain.',
      plans: ALL, scaling: 'No effect.', settings: ['<code>topicEndpointUri</code> (app setting name)', '<code>topicKeySetting</code> (key-based)'],
      identity: '<code>&lt;conn&gt;__topicEndpointUri</code> = topic endpoint URL. Role: EventGrid Data Sender.', retries: 'SDK retries; invocation fails on error.',
      tips: 'Match the topic input schema (EventGrid vs CloudEvents) to the object type.',
      code: `[Function("Publish")]
[EventGridOutput(TopicEndpointUri = "EgEndpoint", TopicKeySetting = "EgKey")]
public CloudEvent Run([QueueTrigger("done")] string m) => new CloudEvent("/orders", "Order.Done", m);`, link: L('functions-bindings-event-grid-output') }),

    // ------------------------------------------------------------------ Cosmos DB
    B({ name: 'Azure Cosmos DB trigger', short: 'Runs when documents are inserted or updated (change feed).', cat: 'Trigger', service: 'Azure Cosmos DB (NoSQL)',
      purpose: 'Listens to the container change feed (inserts and updates, not deletes) and delivers batches. Needs a <b>leases container</b> to store progress (can be auto-created).',
      plans: ALL,
      scaling: 'Scales by the number of physical partitions / leases and the change feed estimator; instances share leases. More instances than leases add nothing.',
      settings: ['<code>Connection</code>', '<code>DatabaseName</code>, <code>ContainerName</code>', '<code>LeaseContainerName</code>, <code>LeaseContainerPrefix</code> (share one lease container between functions)', '<code>CreateLeaseContainerIfNotExists</code>', '<code>MaxItemsPerInvocation</code>', '<code>FeedPollDelay</code> (default 5000 ms)', '<code>StartFromBeginning</code>, <code>StartFromTime</code>'],
      identity: '<code>&lt;conn&gt;__accountEndpoint</code> (extension v4). Needs Cosmos DB data-plane RBAC (Built-in Data Contributor) for the leases container, because it writes.',
      retries: 'Supports host retry policy (fixed/exponential). Without it, a failed batch is not retried automatically unless the host restarts the lease; errors can result in skipped changes, so catch errors per document.',
      tips: '<ul><li>No delete notifications: use soft-delete flags + TTL.</li><li>Changes include your own updates: avoid write loops.</li><li>Delivery is at least once.</li></ul>',
      code: `[Function("OnChange")]
public void Run([CosmosDBTrigger("shop", "orders", Connection = "CosmosConn", LeaseContainerName = "leases", CreateLeaseContainerIfNotExists = true)] IReadOnlyList<Order> docs) { }`, link: L('functions-bindings-cosmosdb-v2-trigger') }),

    B({ name: 'Azure Cosmos DB input', short: 'Reads a document or runs a SQL query against a container.', cat: 'Input', service: 'Azure Cosmos DB (NoSQL)',
      purpose: 'Point read by <code>Id</code> + <code>PartitionKey</code>, or <code>SqlQuery</code> with parameters. Bind to POCO, list, or <code>CosmosClient</code>/<code>Container</code> (extension 4.x).',
      plans: ALL, scaling: 'No effect.', settings: ['<code>Id</code>, <code>PartitionKey</code>', '<code>SqlQuery</code>, <code>SqlQueryParameters</code>', '<code>PreferredLocations</code>', '<code>Connection</code>'],
      identity: '<code>&lt;conn&gt;__accountEndpoint</code>; Cosmos data-plane role.', retries: 'Governed by the trigger.',
      tips: 'Always supply the partition key for point reads; cross-partition queries cost many more RUs.',
      code: `[Function("GetOrder")]
public Order Run([HttpTrigger(AuthorizationLevel.Function, "get", Route = "o/{id}")] HttpRequestData r,
    [CosmosDBInput("shop", "orders", Connection = "CosmosConn", Id = "{id}", PartitionKey = "{id}")] Order o) => o;`, link: L('functions-bindings-cosmosdb-v2-input') }),

    B({ name: 'Azure Cosmos DB output', short: 'Inserts or upserts documents.', cat: 'Output', service: 'Azure Cosmos DB (NoSQL)',
      purpose: 'Writes documents using upsert semantics through the binding.', plans: ALL, scaling: 'No effect.',
      settings: ['<code>DatabaseName</code>, <code>ContainerName</code>', '<code>CreateIfNotExists</code>', '<code>PartitionKey</code>', '<code>Connection</code>'],
      identity: '<code>&lt;conn&gt;__accountEndpoint</code>; role Cosmos DB Built-in Data Contributor.', retries: 'Governed by the trigger; SDK retries 429s.',
      tips: 'Watch RU throttling (429). For many writes use bulk mode through the SDK client.',
      code: `[Function("Save")]
[CosmosDBOutput("shop", "orders", Connection = "CosmosConn")]
public Order Run([ServiceBusTrigger("orders", Connection = "SbConn")] Order o) => o;`, link: L('functions-bindings-cosmosdb-v2-output') }),

    // ------------------------------------------------------------------ Azure SQL
    B({ name: 'Azure SQL trigger', short: 'Runs when rows change in a table (SQL change tracking).', cat: 'Trigger', service: 'Azure SQL / SQL Server',
      purpose: 'Fires on inserts, updates and deletes using SQL <b>change tracking</b> (must be enabled on DB and table; table needs a primary key). Stores state in a <code>az_func</code> schema. Delivers rows with an <code>Operation</code> (Insert/Update/Delete).',
      plans: 'All plans for execution; scale-out behaviour differs: dynamic scaling needs the plan to support runtime scale monitoring (Premium, and Consumption/Flex with checks; hedged).',
      scaling: 'Polling based. Scales out with the number of changes, but a single table is processed by sharing leases across instances; <code>MaxBatchSize</code> and polling interval bound throughput.',
      settings: ['<code>TableName</code>', '<code>ConnectionStringSetting</code>', 'App setting <code>Sql_Trigger_MaxBatchSize</code> (default 100)', '<code>Sql_Trigger_PollingIntervalMs</code> (default 1000)', '<code>Sql_Trigger_MaxChangesPerWorker</code> (default 1000)'],
      identity: 'Connection string with <code>Authentication=Active Directory Managed Identity</code> (SQL binding uses a connection string, not <code>__</code> suffix settings). Grant the managed identity a contained database user.',
      retries: 'A row failing 5 times is skipped ("poison"); host retry policy hedged. Check docs for the current behaviour.', tips: 'Changes are batched, so ordering across rows is not guaranteed. Not supported on SQL Edge/Synapse (check).',
      code: `[Function("OnRow")]
public void Run([SqlTrigger("dbo.Orders", "SqlConn")] IReadOnlyList<SqlChange<Order>> changes) { }`, link: L('functions-bindings-azure-sql-trigger') }),

    B({ name: 'Azure SQL input', short: 'Runs a query or stored procedure and passes rows to your function.', cat: 'Input', service: 'Azure SQL / SQL Server',
      purpose: 'Executes <code>CommandText</code> (SQL or stored procedure name) with <code>Parameters</code> like <code>@id={id}</code>.', plans: ALL, scaling: 'No effect.',
      settings: ['<code>CommandText</code>', '<code>CommandType</code> (Text / StoredProcedure)', '<code>Parameters</code>', '<code>ConnectionStringSetting</code>'],
      identity: 'Managed identity via connection string authentication keyword.', retries: 'Governed by the trigger.', tips: 'Never concatenate user input into <code>CommandText</code>; use <code>Parameters</code>.',
      code: `[Function("List")]
public IEnumerable<Order> Run([HttpTrigger(AuthorizationLevel.Function, "get")] HttpRequestData r,
    [SqlInput("SELECT * FROM dbo.Orders WHERE Status=@s", "SqlConn", parameters: "@s={Query.status}")] IEnumerable<Order> rows) => rows;`, link: L('functions-bindings-azure-sql-input') }),

    B({ name: 'Azure SQL output', short: 'Upserts rows into a table.', cat: 'Output', service: 'Azure SQL / SQL Server',
      purpose: 'Performs an upsert (MERGE on primary key) of a POCO or collection into <code>CommandText</code> (table name).', plans: ALL, scaling: 'No effect.',
      settings: ['<code>CommandText</code> = table name', '<code>ConnectionStringSetting</code>'], identity: 'Managed identity via connection string.', retries: 'Governed by the trigger.',
      tips: 'The target table needs a primary key. Properties must match column names.',
      code: `[Function("Save")]
[SqlOutput("dbo.Orders", "SqlConn")]
public Order Run([ServiceBusTrigger("orders", Connection = "SbConn")] Order o) => o;`, link: L('functions-bindings-azure-sql-output') }),

    // ------------------------------------------------------------------ MySQL
    B({ name: 'Azure Database for MySQL input and output', short: 'Query rows (input) or upsert rows (output) on MySQL; extension is in preview.', cat: 'Extension', service: 'Azure Database for MySQL',
      purpose: 'Input runs a query/stored procedure; output upserts rows. As of my knowledge the MySQL bindings are <b>preview</b> and have no trigger. Verify status before production use.',
      plans: ALL + ' (preview; hedged).', scaling: 'No effect (no trigger).', settings: ['<code>commandText</code>, <code>commandType</code>, <code>parameters</code>', '<code>connectionStringSetting</code>'],
      identity: 'Connection string; Entra ID auth for MySQL flexible server requires token-based setup (check docs).', retries: 'Governed by the trigger.', tips: 'Use parameters, never string concatenation.',
      code: `[Function("Cust")]
public Customer[] Run([HttpTrigger(AuthorizationLevel.Function, "get")] HttpRequestData r,
    [MySqlInput("select * from customers", "MySqlConn")] Customer[] rows) => rows;`, link: L('functions-bindings-azure-mysql') }),

    // ------------------------------------------------------------------ Redis
    B({ name: 'Azure Cache for Redis triggers', short: 'Runs on pub/sub messages, list pushes, stream entries or keyspace events.', cat: 'Trigger', service: 'Azure Cache for Redis',
      purpose: 'Triggers: <code>RedisPubSubTrigger</code> (channel), <code>RedisListTrigger</code> (list push), <code>RedisStreamTrigger</code> (stream entries), keyspace notifications via pub/sub on <code>__keyevent@0__:*</code> channels (enable <code>notify-keyspace-events</code>). The extension was in preview when last checked.',
      plans: NOCONS, scaling: 'Pub/sub triggers are not partitioned: every instance gets every message, so scale-out duplicates work. Streams/lists use consumer semantics (check).',
      settings: ['<code>Connection</code> (app setting name)', 'Channel, list key, stream key, polling interval, batch size'],
      identity: 'Entra ID auth supported by the extension via <code>&lt;conn&gt;__redisHostName</code> + managed identity (preview; verify).', retries: 'Not supported through host retry policy (verify).',
      tips: 'Pub/sub is fire-and-forget; messages sent while the function is down are lost. Use streams for reliability.',
      code: `[Function("OnChannel")]
public void Run([RedisPubSubTrigger("RedisConn", "orders-updates")] string message) { }`, link: L('functions-bindings-cache') }),

    B({ name: 'Azure Cache for Redis input and output', short: 'Run a Redis command (GET, etc.) and use the result, or write via SET.', cat: 'Input', service: 'Azure Cache for Redis',
      purpose: '<code>RedisInput</code> runs a command such as <code>GET key</code>; <code>RedisOutput</code> runs a write command such as <code>SET</code>. Preview extension.',
      plans: NOCONS, scaling: 'No effect.', settings: ['<code>connection</code>', '<code>command</code>'], identity: 'See Redis triggers.', retries: 'Governed by the trigger.', tips: 'For richer access use <code>StackExchange.Redis</code> directly.',
      code: `[Function("Get")]
public string Run([HttpTrigger(AuthorizationLevel.Function, "get")] HttpRequestData r,
    [RedisInput("RedisConn", "GET greeting")] string value) => value;`, link: L('functions-bindings-cache-input') }),

    // ------------------------------------------------------------------ SignalR / Web PubSub
    B({ name: 'SignalR Service input (negotiate)', short: 'Returns the connection info (URL + token) a client needs.', cat: 'Input', service: 'Azure SignalR Service',
      purpose: 'Used in a <code>negotiate</code> HTTP function so browsers can connect to Azure SignalR Service in serverless mode.', plans: ALL, scaling: 'No effect.',
      settings: ['<code>HubName</code>', '<code>ConnectionStringSetting</code>', '<code>UserId</code> binding expression for per-user tokens'], identity: 'Identity-based: <code>AzureSignalRConnectionString__serviceUri</code> (verify).', retries: 'Not applicable.',
      tips: 'Authenticate the negotiate endpoint; do not let anonymous callers mint tokens.',
      code: `[Function("negotiate")]
public static string Negotiate([HttpTrigger(AuthorizationLevel.Anonymous)] HttpRequestData r,
    [SignalRConnectionInfoInput(HubName = "chat")] string connectionInfo) => connectionInfo;`, link: L('functions-bindings-signalr-service-input') }),

    B({ name: 'SignalR Service output', short: 'Sends messages or manages groups through SignalR Service.', cat: 'Output', service: 'Azure SignalR Service',
      purpose: 'Broadcast to all, a user, or a group; add/remove users from groups.', plans: ALL, scaling: 'No effect.', settings: ['<code>HubName</code>', '<code>ConnectionStringSetting</code>'],
      identity: 'See input.', retries: 'Governed by the trigger.', tips: 'Fan-out cost is per message to each connection.',
      code: `[Function("Broadcast")]
[SignalROutput(HubName = "chat")]
public SignalRMessageAction Run([EventGridTrigger] CloudEvent e) => new SignalRMessageAction("newEvent") { Arguments = new object[] { e.Subject } };`, link: L('functions-bindings-signalr-service-output') }),

    B({ name: 'SignalR Service trigger', short: 'Runs when a SignalR client sends a message or connects/disconnects (upstream).', cat: 'Trigger', service: 'Azure SignalR Service',
      purpose: 'Receives upstream messages from SignalR Service in serverless mode. Requires an upstream URL pointing to the function app.', plans: ALL, scaling: 'Push model like HTTP.',
      settings: ['<code>HubName</code>, <code>Category</code> (connections/messages), <code>Event</code>', '<code>ConnectionStringSetting</code>'], identity: 'See input.', retries: 'None.', tips: 'The function app must be reachable from the SignalR service.',
      code: `[Function("OnMessage")]
public void Run([SignalRTrigger("chat", "messages", "send", "text")] SignalRInvocationContext ctx, string text) { }`, link: L('functions-bindings-signalr-service-trigger') }),

    B({ name: 'Web PubSub trigger, input and output', short: 'WebSocket messaging with Azure Web PubSub: client events in, messages and tokens out.', cat: 'Extension', service: 'Azure Web PubSub',
      purpose: '<b>Trigger</b> (<code>WebPubSubTrigger</code>) receives client events (connect, connected, disconnected, user events). <b>Input</b> (<code>WebPubSubConnection</code>) returns the client access URL/token. <b>Output</b> (<code>WebPubSub</code>) sends to all, a user, a group or a connection and manages groups.',
      plans: ALL, scaling: 'Trigger is push (CloudEvents webhook), scales like HTTP.', settings: ['<code>Hub</code>', '<code>Connection</code>', 'Event name / type for trigger'],
      identity: 'Connection string; identity-based variants are available (verify <code>__serviceUri</code> setting).', retries: 'Not applicable.', tips: 'Validate the abuse-protection handshake (handled by the extension).',
      code: `[Function("OnMsg")]
public void Run([WebPubSubTrigger("chat", WebPubSubEventType.User, "message")] UserEventRequest req) { }`, link: L('functions-bindings-web-pubsub') }),

    // ------------------------------------------------------------------ Notification Hubs / SendGrid / Twilio
    B({ name: 'Notification Hubs output', short: 'Sends push notifications to mobile devices.', cat: 'Output', service: 'Azure Notification Hubs',
      purpose: 'Sends a platform notification (FCM, APNs, WNS) via a notification hub. Supported mostly in older in-process model and Functions 1.x; check isolated support before choosing.',
      plans: ALL + ' (hedged for isolated worker).', scaling: 'No effect.', settings: ['<code>hubName</code>', '<code>connection</code>', '<code>tagExpression</code>', '<code>platform</code>'], identity: 'Connection string based.', retries: 'Governed by the trigger.',
      tips: 'For new work, call the Notification Hubs SDK directly from code.', code: `// Prefer: NotificationHubClient from Microsoft.Azure.NotificationHubs inside the function`, link: L('functions-bindings-notification-hubs') }),

    B({ name: 'SendGrid output', short: 'Sends an email through SendGrid.', cat: 'Output', service: 'SendGrid (third party)',
      purpose: 'Output binding that sends a <code>SendGridMessage</code>. Needs a SendGrid API key in an app setting (<code>AzureWebJobsSendGridApiKey</code> by default).', plans: ALL, scaling: 'No effect.',
      settings: ['<code>apiKey</code> (setting name)', '<code>to</code>, <code>from</code>, <code>subject</code>, <code>text</code>'], identity: 'API key in Key Vault reference.', retries: 'Governed by the trigger; a SendGrid 429 fails the run.',
      tips: 'Emails are not idempotent: a retry sends a second mail. Use a queue + dedupe key.', code: `[Function("Mail")]
[SendGridOutput(ApiKey = "SendGridKey")]
public SendGridMessage Run([QueueTrigger("mail")] string to) => new SendGridMessage { From = new EmailAddress("noreply@contoso.com"), Subject = "Hi" };`, link: L('functions-bindings-sendgrid') }),

    B({ name: 'Twilio SMS output', short: 'Sends an SMS (or WhatsApp) message using Twilio.', cat: 'Output', service: 'Twilio (third party)',
      purpose: 'Sends SMS through your Twilio account; uses account SID and auth token app settings (<code>TwilioAccountSid</code>, <code>TwilioAuthToken</code>).', plans: ALL, scaling: 'No effect.',
      settings: ['<code>accountSidSetting</code>', '<code>authTokenSetting</code>', '<code>from</code>, <code>to</code>', '<code>body</code>'], identity: 'Secrets via Key Vault references.', retries: 'Governed by the trigger.',
      tips: 'Indian SMS requires DLT registration of templates and sender IDs; Twilio behaviour for India differs from other countries.', code: `[Function("Sms")]
[TwilioSmsOutput(AccountSidSetting = "TwilioAccountSid", AuthTokenSetting = "TwilioAuthToken", From = "+15005550006")]
public CreateMessageOptions Run([QueueTrigger("sms")] string to) => new CreateMessageOptions(new PhoneNumber(to)) { Body = "Your OTP is 1234" };`, link: L('functions-bindings-twilio') }),

    // ------------------------------------------------------------------ Kafka / RabbitMQ
    B({ name: 'Apache Kafka trigger', short: 'Runs for messages from a Kafka topic (Confluent Cloud, self-hosted, Event Hubs Kafka).', cat: 'Trigger', service: 'Apache Kafka',
      purpose: 'Consumes a Kafka topic with a consumer group. Supports SASL/SSL and Avro/Protobuf. Event Hubs for Kafka can be used, but the native Event Hubs trigger is simpler.',
      plans: 'Elastic Premium and Dedicated (the Kafka trigger is not supported on Consumption; Flex Consumption: check current docs).',
      scaling: 'Scale controller scales by consumer lag, up to the number of partitions. Requires <b>runtime scale monitoring</b> enabled on Premium.',
      settings: ['<code>BrokerList</code>', '<code>Topic</code>, <code>ConsumerGroup</code>', '<code>Protocol</code>, <code>AuthenticationMode</code> (Plain, ScramSha256...)', '<code>Username</code>, <code>Password</code> (app setting names)', '<code>extensions.kafka</code> options in host.json'],
      identity: 'Credentials via Key Vault references; managed identity auth not generally available (verify for Event Hubs Kafka).', retries: 'Supports host retry policy.', tips: 'Network: the Premium app must reach the brokers (VNet integration).',
      code: `[Function("OnKafka")]
public void Run([KafkaTrigger("BrokerList", "orders", ConsumerGroup = "func", Protocol = BrokerProtocol.SaslSsl, AuthenticationMode = BrokerAuthenticationMode.Plain, Username = "KafkaUser", Password = "KafkaPass")] string value) { }`, link: L('functions-bindings-kafka') }),

    B({ name: 'Apache Kafka output', short: 'Produces messages to a Kafka topic.', cat: 'Output', service: 'Apache Kafka',
      purpose: 'Sends <code>KafkaEventData</code> or strings to a topic.', plans: 'Elastic Premium and Dedicated (hedged).', scaling: 'No effect.', settings: ['<code>BrokerList</code>, <code>Topic</code>', 'Auth settings as trigger'],
      identity: 'Credentials via Key Vault references.', retries: 'Client retries; invocation fails on error.', tips: 'Set a message key for partition ordering.', code: `[Function("ToKafka")]
[KafkaOutput("BrokerList", "orders", Username = "KafkaUser", Password = "KafkaPass", Protocol = BrokerProtocol.SaslSsl, AuthenticationMode = BrokerAuthenticationMode.Plain)]
public string Run([QueueTrigger("k")] string m) => m;`, link: L('functions-bindings-kafka-output') }),

    B({ name: 'RabbitMQ trigger', short: 'Runs for messages from a RabbitMQ queue.', cat: 'Trigger', service: 'RabbitMQ',
      purpose: 'Consumes a queue with <code>prefetchCount</code> in-flight messages and acks on success.', plans: 'Premium and Dedicated (RabbitMQ trigger does not scale on Consumption; hedged).',
      scaling: 'Premium: scale controller can scale based on queue length with runtime scale monitoring. Dedicated: manual scale.', settings: ['<code>QueueName</code>', '<code>ConnectionStringSetting</code> (amqp URI)', '<code>extensions.rabbitMQ.prefetchCount</code> (default 30)', '<code>queueLength</code>', '<code>port</code>'],
      identity: 'Connection string / credentials; use Key Vault references.', retries: 'A failure nacks the message; behaviour depends on broker DLX config.', tips: 'Configure a dead-letter exchange on the queue.',
      code: `[Function("OnRabbit")]
public void Run([RabbitMQTrigger("orders", ConnectionStringSetting = "RabbitConn")] string msg) { }`, link: L('functions-bindings-rabbitmq') }),

    B({ name: 'RabbitMQ output', short: 'Publishes messages to a RabbitMQ queue.', cat: 'Output', service: 'RabbitMQ',
      purpose: 'Publishes strings/POCOs/bytes to a queue.', plans: 'Premium and Dedicated (hedged).', scaling: 'No effect.', settings: ['<code>QueueName</code>', '<code>ConnectionStringSetting</code>'],
      identity: 'Connection string.', retries: 'Invocation fails on error.', tips: 'The connection is opened per function instance; keep instance counts in mind for broker limits.', code: `[Function("ToRabbit")]
[RabbitMQOutput(QueueName = "orders", ConnectionStringSetting = "RabbitConn")]
public string Run([QueueTrigger("x")] string m) => m;`, link: L('functions-bindings-rabbitmq-output') }),

    // ------------------------------------------------------------------ Dapr
    B({ name: 'Dapr triggers (binding, service invocation, topic)', short: 'Functions on Azure Container Apps can be triggered by Dapr input bindings, service invocation and pub/sub topics.', cat: 'Trigger', service: 'Dapr (Container Apps)',
      purpose: 'Three triggers: <code>daprBindingTrigger</code> (input binding component event), <code>daprServiceInvocationTrigger</code> (another app calls <code>/method</code> via Dapr), <code>daprTopicTrigger</code> (pub/sub topic message). The Dapr extension works only when the function app is hosted on <b>Azure Container Apps</b> with Dapr enabled.',
      plans: 'Functions on Azure Container Apps only (not Consumption/Premium/Dedicated classic).', scaling: 'Container Apps KEDA scale rules apply, not the Functions scale controller.',
      settings: ['<code>bindingName</code> / <code>methodName</code> / <code>pubsubName</code> + <code>topic</code>', 'Dapr component names defined in the Container Apps environment'], identity: 'Dapr components use their own auth (managed identity on the component).', retries: 'Dapr pub/sub retry and resiliency policies, not Functions host retry.',
      tips: 'Extension is documented as preview in places; check current status.', code: `[Function("Orders")]
public void Run([DaprTopicTrigger("pubsub", Topic = "orders")] string order) { }`, link: L('functions-bindings-dapr') }),

    B({ name: 'Dapr input bindings (state, secret)', short: 'Read Dapr state store values or secrets.', cat: 'Input', service: 'Dapr (Container Apps)',
      purpose: '<code>daprState</code> reads a key from a Dapr state store; <code>daprSecret</code> reads from a Dapr secret store.', plans: 'Functions on Azure Container Apps only.', scaling: 'No effect.',
      settings: ['<code>stateStore</code>, <code>key</code>', '<code>secretStoreName</code>, <code>key</code>'], identity: 'Component-level identity.', retries: 'Dapr resiliency.', tips: 'Use secret binding for non-sensitive lookups only if you cannot use Key Vault references.', code: `[Function("State")]
public string Run([HttpTrigger(AuthorizationLevel.Function, "get")] HttpRequestData r,
    [DaprStateInput("statestore", Key = "cart")] string cart) => cart;`, link: L('functions-bindings-dapr-input-state') }),

    B({ name: 'Dapr output bindings (state, invoke, publish, binding)', short: 'Save state, call another service, publish to a topic, or call an output binding.', cat: 'Output', service: 'Dapr (Container Apps)',
      purpose: '<code>daprState</code> (save), <code>daprInvoke</code> (service invocation), <code>daprPublish</code> (pub/sub), <code>daprBinding</code> (output binding component such as SMTP, Kafka, queues).', plans: 'Functions on Azure Container Apps only.', scaling: 'No effect.',
      settings: ['<code>stateStore</code>/<code>key</code>', '<code>appId</code>/<code>methodName</code>/<code>httpVerb</code>', '<code>pubsubname</code>/<code>topic</code>', '<code>bindingName</code>/<code>operation</code>'], identity: 'Component-level identity.', retries: 'Dapr resiliency.', tips: 'Compare with calling the Dapr HTTP API directly.', code: `[Function("Publish")]
[DaprPublishOutput(PubSubName = "pubsub", Topic = "orders")]
public string Run([HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequestData r) => "{}";`, link: L('functions-bindings-dapr-output') }),

    // ------------------------------------------------------------------ Durable
    B({ name: 'Durable orchestration trigger', short: 'Marks the orchestrator function that coordinates activities.', cat: 'Trigger', service: 'Durable Functions',
      purpose: '<code>[OrchestrationTrigger] TaskOrchestrationContext</code> runs deterministic workflow code (call activities, timers, external events, sub-orchestrations). Replayed from history after each await.', plans: ALL,
      scaling: 'Uses control queues (Azure Storage provider: 4 partitions by default) and work-item queue. Scale follows queue depth. Netherite and MSSQL providers are alternatives.',
      settings: ['<code>extensions.durableTask.hubName</code>', '<code>maxConcurrentOrchestratorFunctions</code>', '<code>extendedSessionsEnabled</code>', '<code>storageProvider</code> (<code>type</code>, <code>partitionCount</code>)', '<code>controlQueueBatchSize</code>'],
      identity: 'Storage provider supports identity-based connection: <code>storageProvider.connectionName</code> with <code>__accountName</code>/<code>__queueServiceUri</code> etc.', retries: 'Use <code>TaskOptions</code> retry policy on activity calls (the code is deterministic, so retry is part of orchestration state).',
      tips: 'No I/O, no <code>DateTime.Now</code>, no random, no Guid.NewGuid in the orchestrator; use <code>context.CurrentUtcDateTime</code> and activities.', code: `[Function("Flow")]
public static async Task<string> Run([OrchestrationTrigger] TaskOrchestrationContext ctx)
{
    var a = await ctx.CallActivityAsync<string>("Step1", "x");
    return await ctx.CallActivityAsync<string>("Step2", a);
}`, link: L('durable/durable-functions-bindings') }),

    B({ name: 'Durable activity trigger', short: 'A normal unit of work called by an orchestrator.', cat: 'Trigger', service: 'Durable Functions',
      purpose: '<code>[ActivityTrigger]</code> receives one input, may do I/O, and returns a result stored in the orchestration history.', plans: ALL, scaling: 'Work-item queue drives scale; concurrency set by <code>maxConcurrentActivityFunctions</code> (default 10 x cores).',
      settings: ['<code>extensions.durableTask.maxConcurrentActivityFunctions</code>'], identity: 'As orchestration trigger.', retries: 'Retried by the orchestrator retry policy; activity code must be idempotent (at least once).',
      tips: 'Keep inputs and outputs small (history is stored in the task hub).', code: `[Function("Step1")]
public static string Step1([ActivityTrigger] string input) => input.ToUpperInvariant();`, link: L('durable/durable-functions-bindings') }),

    B({ name: 'Durable entity trigger', short: 'Stateful actors with serialized operations.', cat: 'Trigger', service: 'Durable Functions',
      purpose: '<code>[EntityTrigger]</code> defines a durable entity (counter, cart, lock) addressed by name + key; operations run one at a time per entity.', plans: ALL, scaling: 'Same infrastructure as orchestrations.',
      settings: ['<code>extensions.durableTask.maxConcurrentEntityFunctions</code>'], identity: 'As orchestration trigger.', retries: 'Operations are at least once; make them idempotent.', tips: 'Prefer the class-based syntax; keep state small.',
      code: `[Function(nameof(Counter))]
public static Task Counter([EntityTrigger] TaskEntityDispatcher d) => d.DispatchAsync<CounterEntity>();`, link: L('durable/durable-functions-entities') }),

    B({ name: 'Durable client input', short: 'Starts, queries and signals orchestrations and entities.', cat: 'Input', service: 'Durable Functions',
      purpose: '<code>[DurableClient] DurableTaskClient</code> lets any function (usually HTTP/queue triggered) schedule new orchestrations, raise events, terminate, purge, or read status. Use <code>CreateCheckStatusResponseAsync</code> for the async HTTP API pattern.', plans: ALL, scaling: 'No effect on its own.',
      settings: ['<code>TaskHub</code> (optional), <code>ConnectionName</code>'], identity: 'As orchestration trigger.', retries: 'Governed by the trigger.', tips: 'Use stable instance IDs (business key) to get singleton orchestrations.',
      code: `[Function("Start")]
public async Task<HttpResponseData> Run([HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequestData req,
    [DurableClient] DurableTaskClient client)
{
    string id = await client.ScheduleNewOrchestrationInstanceAsync("Flow");
    return await client.CreateCheckStatusResponseAsync(req, id);
}`, link: L('durable/durable-functions-http-api') }),

    // ------------------------------------------------------------------ OpenAI / ADX / Mobile
    B({ name: 'Azure OpenAI extension (text completion, assistants, embeddings, semantic search)', short: 'Bindings that call Azure OpenAI and AI Search from a function (preview).', cat: 'Extension', service: 'Azure OpenAI',
      purpose: 'Input bindings <code>textCompletion</code>, <code>embeddings</code>, <code>semanticSearch</code>, <code>assistantQuery</code>; output <code>embeddingsStore</code>, <code>assistantPost</code>; trigger-like <code>assistantCreate</code>. Supports C#, Python, JavaScript, Java. The extension is <b>preview</b>; syntax changes between versions.',
      plans: ALL + ' (preview; hedged).', scaling: 'No effect; capacity limited by your Azure OpenAI deployment quota (tokens per minute).', settings: ['<code>AZURE_OPENAI_ENDPOINT</code>', '<code>chatModel</code> / <code>embeddingsModel</code> deployment names', '<code>maxTokens</code>, <code>temperature</code>'],
      identity: 'Managed identity by default when only <code>AZURE_OPENAI_ENDPOINT</code> is set (role Cognitive Services OpenAI User); key via <code>AZURE_OPENAI_KEY</code> optional.', retries: 'Handle 429 with back-off.', tips: 'Mind prompt injection: treat model output as untrusted input.',
      code: `# Python v2
@app.route(route="ask", methods=["POST"])
@app.text_completion_input(arg_name="r", prompt="{Query.q}", chat_model="%CHAT_MODEL%")
def ask(req: func.HttpRequest, r: str) -> func.HttpResponse:
    return func.HttpResponse(r)`, link: L('functions-bindings-openai') }),

    B({ name: 'Azure Data Explorer input and output', short: 'Run KQL queries or ingest rows into Azure Data Explorer (Kusto).', cat: 'Extension', service: 'Azure Data Explorer',
      purpose: 'Input runs a KQL query or function; output ingests data (queued ingestion). No trigger.', plans: 'All plans (hedged: check extension support for isolated worker).', scaling: 'No effect.',
      settings: ['<code>Database</code>, <code>KqlCommand</code>, <code>KqlParameters</code>', '<code>Connection</code> (connection string with <code>Authentication</code>)', '<code>TableName</code>, <code>MappingRef</code>, <code>DataFormat</code>'], identity: 'Entra ID auth through connection string (managed identity).', retries: 'Governed by the trigger.', tips: 'Queued ingestion has a delay of seconds to minutes.',
      code: `[Function("Q")]
public string Run([HttpTrigger(AuthorizationLevel.Function, "get")] HttpRequestData r,
    [KustoInput(Database = "ops", KqlCommand = "Events | take 10", Connection = "KustoConn")] IEnumerable<EventRow> rows) => rows.Count().ToString();`, link: L('functions-bindings-azure-data-explorer') }),

    B({ name: 'Mobile Apps (legacy)', short: 'Legacy input/output for Azure Mobile Apps tables; Functions 1.x only.', cat: 'Extension', service: 'Azure Mobile Apps (legacy)',
      purpose: 'Read and write records in an Azure Mobile Apps table. Supported only in Functions runtime 1.x; not available in v4. Azure Mobile Apps / App Service Mobile is legacy; do not start new work with it.', plans: 'Functions 1.x only (not v4 plans).', scaling: 'No effect.', settings: ['<code>tableName</code>, <code>id</code>', '<code>connection</code> and <code>apiKey</code> settings'],
      identity: 'API key.', retries: 'Governed by trigger.', tips: 'Migrate to Cosmos DB / Azure SQL bindings.', code: `// Functions 1.x only - no sample for v4`, link: L('functions-bindings-mobile-apps') }),

    // ------------------------------------------------------------------ host.json
    B({ name: 'functionTimeout', short: 'Maximum run time of one function execution.', cat: 'host.json', service: 'Host',
      purpose: 'Top-level <code>"functionTimeout": "00:05:00"</code>. Defaults: Consumption 5 min (max 10 min); Premium and Dedicated 30 min (can be <code>-1</code> = unbounded, but the host can still be recycled); Flex Consumption 30 min default (hedged; unbounded allowed).',
      plans: 'All; limits differ per plan.', scaling: 'Long runs hold instances. Scale-in waits (up to a grace period) for running executions.', settings: ['<code>functionTimeout</code>'], identity: '—', retries: 'A timeout is a failure and follows the trigger retry rules.',
      tips: 'HTTP triggers still time out at about 230 seconds for the response. For long work use queues or Durable Functions.', code: `{ "version": "2.0", "functionTimeout": "00:10:00" }`, link: L('functions-host-json#functiontimeout') }),
    B({ name: 'logging and logLevel', short: 'Log filtering by category.', cat: 'host.json', service: 'Host',
      purpose: '<code>"logging": { "logLevel": { "default": "Information", "Function": "Information", "Host.Results": "Error", "Host.Aggregator": "Trace" } }</code>. Category <code>Function.&lt;name&gt;</code> and <code>Function.&lt;name&gt;.User</code> let you tune one function.',
      plans: 'All.', scaling: 'Verbose logs raise Application Insights cost, not scale.', settings: ['<code>logLevel.default</code>', '<code>logLevel.Host.Results</code>', '<code>logLevel.Function</code>', '<code>logLevel.Host.Aggregator</code>', '<code>fileLoggingMode</code> (never/always/debugOnly)'],
      identity: '—', retries: '—', tips: 'Raise <code>Host.Results</code> to Error only if you accept losing successful request telemetry. Prefer sampling first. The isolated worker also needs its own logging config in <code>Program.cs</code> (filters in host.json do not filter worker logs the same way).', code: `{ "logging": { "logLevel": { "default": "Warning", "Function": "Information" } } }`, link: L('functions-host-json#logging') }),
    B({ name: 'applicationInsights sampling', short: 'Adaptive sampling of telemetry sent to Application Insights.', cat: 'host.json', service: 'Host',
      purpose: '<code>"logging": { "applicationInsights": { "samplingSettings": { "isEnabled": true, "maxTelemetryItemsPerSecond": 20, "excludedTypes": "Request;Exception" } } }</code>. Defaults: sampling on, 20 items/second per host.',
      plans: 'All.', scaling: '—', settings: ['<code>isEnabled</code>', '<code>maxTelemetryItemsPerSecond</code> (default 20)', '<code>excludedTypes</code>, <code>includedTypes</code>', '<code>enableLiveMetrics</code>', '<code>enableDependencyTracking</code>', '<code>enablePerformanceCountersCollection</code>', '<code>httpAutoCollectionOptions</code>'],
      identity: '—', retries: '—', tips: 'Exclude <code>Request</code> from sampling if you need exact request counts; metrics you chart from sampled data should use <code>itemCount</code>.', code: `{ "logging": { "applicationInsights": { "samplingSettings": { "isEnabled": true, "excludedTypes": "Request" } } } }`, link: L('functions-host-json#applicationinsights') }),
    B({ name: 'extensionBundle', short: 'Which bundle of binding extensions the host loads.', cat: 'host.json', service: 'Host',
      purpose: '<code>"extensionBundle": { "id": "Microsoft.Azure.Functions.ExtensionBundle", "version": "[4.*, 5.0.0)" }</code>. Used for non-.NET apps (and for .NET only when you do not use NuGet extensions). Remove it for .NET isolated, which references extensions as NuGet packages.',
      plans: 'All.', scaling: '—', settings: ['<code>id</code>', '<code>version</code> range', 'Related: <code>Microsoft.Azure.Functions.ExtensionBundle.Preview</code>'], identity: '—', retries: '—',
      tips: 'The bundle is downloaded at first start; locked-down networks must allow the CDN or use a pre-installed/offline bundle.', code: `{ "version": "2.0", "extensionBundle": { "id": "Microsoft.Azure.Functions.ExtensionBundle", "version": "[4.*, 5.0.0)" } }`, link: L('functions-bindings-register') }),
    B({ name: 'extensions.serviceBus', short: 'Service Bus trigger tuning.', cat: 'host.json', service: 'Service Bus',
      purpose: 'Block under <code>extensions.serviceBus</code>: <code>prefetchCount</code>, <code>autoCompleteMessages</code>, <code>maxAutoLockRenewalDuration</code> (default 00:05:00), <code>maxConcurrentCalls</code> (default 16), <code>maxConcurrentSessions</code> (default 8), <code>maxMessageBatchSize</code> (default 1000), <code>sessionIdleTimeout</code>, <code>enableCrossEntityTransactions</code>, <code>clientRetryOptions</code>.',
      plans: 'All.', scaling: 'Concurrency per instance x instances = total parallelism; downstream capacity limits what is sensible.', settings: ['<code>maxConcurrentCalls</code>', '<code>maxAutoLockRenewalDuration</code>', '<code>autoCompleteMessages</code>', '<code>prefetchCount</code>'], identity: '—', retries: 'Delivery count is on the entity.',
      tips: 'Set <code>autoCompleteMessages: false</code> only if you complete manually with <code>ServiceBusMessageActions</code>.', code: `{ "extensions": { "serviceBus": { "maxConcurrentCalls": 8, "maxAutoLockRenewalDuration": "00:10:00" } } }`, link: L('functions-bindings-service-bus#hostjson-settings') }),
    B({ name: 'extensions.queues', short: 'Storage queue trigger tuning.', cat: 'host.json', service: 'Queue Storage',
      purpose: '<code>batchSize</code> (16), <code>newBatchThreshold</code> (batchSize/2), <code>maxDequeueCount</code> (5), <code>maxPollingInterval</code> (00:01:00), <code>visibilityTimeout</code> (00:00:00), <code>messageEncoding</code> (base64).', plans: 'All.', scaling: 'See Queue trigger.',
      settings: ['<code>batchSize</code>', '<code>newBatchThreshold</code>', '<code>maxDequeueCount</code>', '<code>visibilityTimeout</code>', '<code>maxPollingInterval</code>'], identity: '—', retries: 'Poison queue after maxDequeueCount.', tips: 'Lower <code>maxPollingInterval</code> costs more storage transactions.', code: `{ "extensions": { "queues": { "batchSize": 4, "newBatchThreshold": 2, "maxDequeueCount": 3 } } }`, link: L('functions-bindings-storage-queue#hostjson-settings') }),
    B({ name: 'extensions.eventHubs', short: 'Event Hubs trigger tuning.', cat: 'host.json', service: 'Event Hubs',
      purpose: '<code>maxEventBatchSize</code> (100), <code>batchCheckpointFrequency</code> (1), <code>prefetchCount</code> (300), <code>initialOffsetOptions</code>, <code>clientRetryOptions</code>, <code>transportType</code>, <code>targetUnprocessedEventThreshold</code> (target-based scaling).', plans: 'All.', scaling: 'Bounded by partitions.',
      settings: ['<code>maxEventBatchSize</code>', '<code>batchCheckpointFrequency</code>', '<code>prefetchCount</code>', '<code>initialOffsetOptions</code>'], identity: '—', retries: 'See retry.', tips: 'Larger batch = higher throughput but a larger blast radius on failure.', code: `{ "extensions": { "eventHubs": { "maxEventBatchSize": 200, "batchCheckpointFrequency": 5 } } }`, link: L('functions-bindings-event-hubs#hostjson-settings') }),
    B({ name: 'extensions.http', short: 'HTTP trigger host options.', cat: 'host.json', service: 'HTTP',
      purpose: '<code>routePrefix</code> (api), <code>maxOutstandingRequests</code>, <code>maxConcurrentRequests</code>, <code>dynamicThrottlesEnabled</code>, <code>hsts</code>, <code>customHeaders</code>. Defaults on Consumption are conservative (outstanding 200, concurrent 100) and larger on other plans.', plans: 'All (defaults vary).', scaling: 'Excess requests beyond limits get 429 instead of queuing forever.',
      settings: ['<code>routePrefix</code>', '<code>maxConcurrentRequests</code>', '<code>maxOutstandingRequests</code>', '<code>dynamicThrottlesEnabled</code>', '<code>customHeaders</code>'], identity: '—', retries: '—', tips: 'Not used by Flex Consumption, which has its own HTTP concurrency setting (hedged).', code: `{ "extensions": { "http": { "routePrefix": "", "maxConcurrentRequests": 100 } } }`, link: L('functions-bindings-http-webhook#hostjson-settings') }),
    B({ name: 'retry (host-level policy)', short: 'Fixed-delay or exponential back-off retry for supported triggers.', cat: 'host.json', service: 'Host',
      purpose: '<code>"retry": { "strategy": "exponentialBackoff", "maxRetryCount": 5, "minimumInterval": "00:00:10", "maximumInterval": "00:15:00" }</code> or <code>"strategy": "fixedDelay", "maxRetryCount": 5, "delayInterval": "00:00:10"</code>. <code>maxRetryCount</code> -1 means retry forever. Also available per function as attributes/decorators.',
      plans: 'All. Applies to triggers that support it: Timer, Event Hubs, Cosmos DB, Kafka (and Event Grid, hedged). Not for HTTP, Queue, Service Bus, Blob (those have broker-side handling).', scaling: 'Retries hold the partition/lease; one stuck event blocks the rest of that partition.',
      settings: ['<code>strategy</code>', '<code>maxRetryCount</code>', '<code>delayInterval</code>', '<code>minimumInterval</code>, <code>maximumInterval</code>'], identity: '—', retries: 'This is the policy.', tips: 'Infinite retry on a poison event stalls the stream. Prefer bounded retries then dead-letter in code.', code: `{ "retry": { "strategy": "fixedDelay", "maxRetryCount": 3, "delayInterval": "00:00:05" } }`, link: L('functions-bindings-error-pages') }),
    B({ name: 'concurrency (dynamic concurrency)', short: 'Let the host tune per-instance concurrency automatically.', cat: 'host.json', service: 'Host',
      purpose: '<code>"concurrency": { "dynamicConcurrencyEnabled": true, "snapshotPersistenceEnabled": true }</code>. Supported for Blob, Queue and Service Bus triggers (with current extension versions); the host raises or lowers concurrency based on CPU/memory/thread health. Static options (e.g. <code>batchSize</code>) are ignored when it is on.', plans: 'All (opt-in).', scaling: 'Complements instance scale-out; works within one instance.',
      settings: ['<code>dynamicConcurrencyEnabled</code>', '<code>snapshotPersistenceEnabled</code> (default true)'], identity: '—', retries: '—', tips: 'Good default for variable workloads; turn off if downstream limits need a hard cap.', code: `{ "concurrency": { "dynamicConcurrencyEnabled": true } }`, link: L('functions-concurrency') }),
    B({ name: 'healthMonitor', short: 'Host self-health checks that can recycle an unhealthy host.', cat: 'host.json', service: 'Host',
      purpose: '<code>enabled</code> (true), <code>healthCheckInterval</code> (10 s), <code>healthCheckWindow</code> (2 min), <code>healthCheckThreshold</code> (6), <code>counterThreshold</code> (0.80). If the threshold of failed checks is hit within the window, the host restarts.', plans: 'All.', scaling: '—',
      settings: ['<code>enabled</code>', '<code>healthCheckThreshold</code>', '<code>counterThreshold</code>'], identity: '—', retries: '—', tips: 'Rarely changed. Different from the App Service Health check feature (<code>healthCheckPath</code>), which is a platform probe.', code: `{ "healthMonitor": { "enabled": true, "healthCheckThreshold": 6 } }`, link: L('functions-host-json#healthmonitor') }),
    B({ name: 'singleton', short: 'Lock settings used by timers and [Singleton] functions.', cat: 'host.json', service: 'Host',
      purpose: '<code>lockPeriod</code> (00:00:15), <code>listenerLockPeriod</code> (00:01:00), <code>listenerLockRecoveryPollingInterval</code> (00:01:00), <code>lockAcquisitionTimeout</code> (infinite), <code>lockAcquisitionPollingInterval</code>. Locks are blob leases in the <code>AzureWebJobsStorage</code> account.', plans: 'All.', scaling: 'Guarantees single execution across scaled-out instances.',
      settings: ['<code>lockPeriod</code>', '<code>listenerLockPeriod</code>', '<code>lockAcquisitionTimeout</code>'], identity: 'Needs blob access to the host storage account.', retries: '—', tips: 'Lock contention shows up as functions waiting; check storage account throttling.', code: `{ "singleton": { "lockPeriod": "00:00:15", "listenerLockPeriod": "00:01:00" } }`, link: L('functions-host-json#singleton') }),
    B({ name: 'extensions.blobs and aggregator', short: 'Blob trigger parallelism and metrics aggregation.', cat: 'host.json', service: 'Host',
      purpose: '<code>extensions.blobs.maxDegreeOfParallelism</code>, <code>poisonBlobThreshold</code> (5). <code>aggregator</code>: <code>batchSize</code> 1000, <code>flushTimeout</code> 00:00:30 for the Host.Aggregator metrics. Also <code>watchDirectories</code> and <code>functions</code> (list of functions to load).', plans: 'All.', scaling: '—',
      settings: ['<code>maxDegreeOfParallelism</code>', '<code>poisonBlobThreshold</code>', '<code>aggregator.batchSize</code>', '<code>functions</code> array'], identity: '—', retries: '—', tips: 'Use the <code>functions</code> array (or <code>AzureWebJobs.&lt;name&gt;.Disabled</code>) to run only some functions in a worker pool.', code: `{ "extensions": { "blobs": { "maxDegreeOfParallelism": 4 } }, "functions": [ "Ingest", "Worker" ] }`, link: L('functions-host-json') }),
    B({ name: 'extensions.durableTask', short: 'Durable Functions host settings.', cat: 'host.json', service: 'Durable Functions',
      purpose: '<code>hubName</code>, <code>maxConcurrentActivityFunctions</code>, <code>maxConcurrentOrchestratorFunctions</code>, <code>maxConcurrentEntityFunctions</code>, <code>extendedSessionsEnabled</code>, <code>extendedSessionIdleTimeoutInSeconds</code>, <code>storageProvider</code> (<code>type</code>: <code>azure_storage</code> / <code>netherite</code> / <code>mssql</code>, <code>connectionName</code>, <code>partitionCount</code>).', plans: 'All.', scaling: 'See Durable triggers.',
      settings: ['<code>hubName</code>', '<code>storageProvider.type</code>', '<code>maxConcurrent*Functions</code>', '<code>extendedSessionsEnabled</code>'], identity: 'storageProvider.connectionName + <code>__accountName</code> or per-service URIs.', retries: '—', tips: 'Give each app its own <code>hubName</code> when sharing a storage account.', code: `{ "extensions": { "durableTask": { "hubName": "OrdersHub", "maxConcurrentActivityFunctions": 20 } } }`, link: L('durable/durable-functions-bindings#hostjson-settings') }),

    // ------------------------------------------------------------------ App settings
    B({ name: 'AzureWebJobsStorage', short: 'The host storage account (locks, checkpoints, keys, timers, Durable state).', cat: 'App settings', service: 'Host / Storage',
      purpose: 'Connection string, or identity-based: <code>AzureWebJobsStorage__accountName</code> (plus optional <code>__credential</code>, <code>__clientId</code>; or explicit <code>__blobServiceUri</code>, <code>__queueServiceUri</code>, <code>__tableServiceUri</code>). Required by every trigger except HTTP (and the host itself on most plans).',
      plans: 'All. Flex Consumption uses a separate deployment storage and supports identity for host storage.', scaling: '—',
      settings: ['Identity roles on the host storage account: Storage Blob Data Owner, Storage Queue Data Contributor, Storage Table Data Contributor (plus Storage Account Contributor for some features)'], identity: 'See purpose. Remove the key-based value when switching.', retries: '—',
      tips: 'Use a general-purpose v2 account in the same region. Do not share it between unrelated production apps. Do not use zone-redundant/premium-file variants without checking support.', code: `az functionapp config appsettings set -g rg-shop-prod -n func-orders-prod --settings AzureWebJobsStorage__accountName=stshopprod01`, link: L('functions-app-settings#azurewebjobsstorage') }),
    B({ name: 'FUNCTIONS_WORKER_RUNTIME', short: 'Selects the language worker.', cat: 'App settings', service: 'Host',
      purpose: 'One of <code>dotnet-isolated</code>, <code>dotnet</code> (in-process), <code>node</code>, <code>python</code>, <code>java</code>, <code>powershell</code>, <code>custom</code>. Required (v4). Flex Consumption does not use this setting; runtime is a site property (<code>functionAppConfig.runtime</code>).', plans: 'Consumption, Premium, Dedicated.', scaling: '—', settings: ['dotnet-isolated | node | python | java | powershell | custom'], identity: '—', retries: '—',
      tips: 'In-process .NET support ends in November 2026; plan the move to isolated worker.', code: `FUNCTIONS_WORKER_RUNTIME=dotnet-isolated`, link: L('functions-app-settings#functions_worker_runtime') }),
    B({ name: 'FUNCTIONS_EXTENSION_VERSION', short: 'Runtime major version, normally ~4.', cat: 'App settings', service: 'Host',
      purpose: '<code>~4</code> = latest 4.x runtime. Version 1.x/2.x/3.x are end of life. Not used on Flex Consumption.', plans: 'Consumption, Premium, Dedicated.', scaling: '—', settings: ['~4'], identity: '—', retries: '—', tips: 'Pinning to an exact patch (e.g. <code>4.1036.1</code>) is possible but you then own upgrades.', code: `FUNCTIONS_EXTENSION_VERSION=~4`, link: L('functions-app-settings#functions_extension_version') }),
    B({ name: 'WEBSITE_RUN_FROM_PACKAGE', short: 'Runs the app from a read-only zip.', cat: 'App settings', service: 'Deployment',
      purpose: '<code>1</code> = run from the zip in <code>d:\\home\\data\\SitePackages</code> (zip deploy sets this); a <b>URL</b> = run from a blob (SAS or managed-identity-protected URL). Files in wwwroot become read-only. Linux Consumption uses the URL or <code>1</code> as well. Not used on Flex Consumption (uses the deployment container).', plans: 'Consumption, Premium, Dedicated.', scaling: 'Faster, more reliable cold start than file copy.', settings: ['1', 'URL to .zip'], identity: 'Blob URL can use managed identity: <code>WEBSITE_RUN_FROM_PACKAGE_BLOB_MI_RESOURCE_ID</code>.', retries: '—',
      tips: 'Expired SAS tokens make the app fail to start after a restart. Prefer <code>1</code> with zip deploy, or a managed-identity URL.', code: `az functionapp deployment source config-zip -g rg-shop-prod -n func-orders-prod --src app.zip`, link: L('run-functions-from-deployment-package') }),
    B({ name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', short: 'Where telemetry goes.', cat: 'App settings', service: 'Observability',
      purpose: 'Connection string of the Application Insights (workspace-based) resource. Replaces the older <code>APPINSIGHTS_INSTRUMENTATIONKEY</code>. Remove <code>AzureWebJobsDashboard</code> (legacy).', plans: 'All.', scaling: '—', settings: ['InstrumentationKey=...;IngestionEndpoint=...'], identity: 'Entra authentication for ingestion is possible (<code>APPLICATIONINSIGHTS_AUTHENTICATION_STRING=Authorization=AAD</code>) with role Monitoring Metrics Publisher.', retries: '—', tips: 'Cost is driven by volume: tune sampling and log levels.', code: `APPLICATIONINSIGHTS_CONNECTION_STRING=InstrumentationKey=00000000-0000-0000-0000-000000000000;IngestionEndpoint=https://centralindia-0.in.applicationinsights.azure.com/`, link: L('configure-monitoring') }),
    B({ name: 'WEBSITE_CONTENTAZUREFILECONNECTIONSTRING and WEBSITE_CONTENTSHARE', short: 'Azure Files share holding the app content on Windows Consumption / Premium.', cat: 'App settings', service: 'Hosting',
      purpose: 'Storage connection string and share name for the content share used by Consumption (Windows) and Premium plans. Required for scale-out on those plans. Not supported with identity-based connections (needs the key) in most cases, and not used on Flex Consumption or Dedicated.', plans: 'Windows Consumption, Premium (not Flex, usually not Dedicated).', scaling: 'Needed so new instances can mount the same content.',
      settings: ['<code>WEBSITE_CONTENTAZUREFILECONNECTIONSTRING</code>', '<code>WEBSITE_CONTENTSHARE</code>', '<code>WEBSITE_CONTENTOVERVNET=1</code> (legacy) / <code>vnetContentShareEnabled</code> site property when storage is behind a firewall', '<code>WEBSITE_SKIP_CONTENTSHARE_VALIDATION=1</code>'], identity: 'Key based. A storage account behind a firewall needs private endpoints for file, blob, queue and table.', retries: '—',
      tips: 'Do not rotate the storage key without updating this setting. Deleting the share breaks the app.', code: `WEBSITE_CONTENTSHARE=func-orders-prod-share`, link: L('functions-app-settings#website_contentazurefileconnectionstring') }),
    B({ name: 'WEBSITE_TIME_ZONE', short: 'Time zone used by timer triggers and local time.', cat: 'App settings', service: 'Host',
      purpose: 'Windows plans: Windows time zone ID (e.g. <code>India Standard Time</code>). Linux plans: IANA ID (e.g. <code>Asia/Kolkata</code>). Affects NCRONTAB schedules and <code>DateTime.Now</code>. Not supported on Linux Consumption (hedged).', plans: 'Windows: all. Linux: Premium/Dedicated (hedged).', scaling: '—', settings: ['India Standard Time | Asia/Kolkata'], identity: '—', retries: '—',
      tips: 'Daylight saving can skip or double-run a schedule in zones that have DST; IST has none.', code: `WEBSITE_TIME_ZONE=India Standard Time`, link: L('functions-bindings-timer#ncrontab-time-zones') }),
    B({ name: 'AzureFunctionsJobHost__*', short: 'Override any host.json value with an app setting.', cat: 'App settings', service: 'Host',
      purpose: 'Use <code>__</code> (double underscore) as the JSON path separator. Example: <code>AzureFunctionsJobHost__extensions__serviceBus__maxConcurrentCalls=4</code> overrides <code>extensions.serviceBus.maxConcurrentCalls</code>. Arrays use index: <code>AzureFunctionsJobHost__functions__0=Ingest</code>.', plans: 'All.', scaling: 'Lets you tune concurrency per environment without redeploy.', settings: ['AzureFunctionsJobHost__&lt;path&gt;=value'], identity: '—', retries: '—',
      tips: 'On Linux you must also use the double underscore (not colon). Changing an app setting restarts the app.', code: `AzureFunctionsJobHost__logging__logLevel__default=Warning`, link: L('functions-host-json#override-hostjson-values') }),
    B({ name: 'SCM_DO_BUILD_DURING_DEPLOYMENT and ENABLE_ORYX_BUILD', short: 'Run a remote build (pip install, npm install) on deploy.', cat: 'App settings', service: 'Deployment',
      purpose: 'With zip deploy to Linux, <code>SCM_DO_BUILD_DURING_DEPLOYMENT=true</code> and <code>ENABLE_ORYX_BUILD=true</code> make Kudu/Oryx restore dependencies. Python apps commonly use remote build. Remote build is not supported on Linux Consumption in some cases (use run-from-package with a prebuilt zip). Flex Consumption has its own build flag on deploy.', plans: 'Premium/Dedicated Linux; Consumption (limited).', scaling: '—', settings: ['true / false'], identity: '—', retries: '—',
      tips: 'Local build + <code>WEBSITE_RUN_FROM_PACKAGE=1</code> is more reproducible.', code: `SCM_DO_BUILD_DURING_DEPLOYMENT=true
ENABLE_ORYX_BUILD=true`, link: L('functions-deployment-technologies') }),
    B({ name: 'vnetRouteAllEnabled (WEBSITE_VNET_ROUTE_ALL)', short: 'Send all outbound traffic through the integrated VNet.', cat: 'App settings', service: 'Networking',
      purpose: 'Site property <code>vnetRouteAllEnabled</code> (CLI: <code>az functionapp config set --vnet-route-all-enabled true</code>). The legacy app setting <code>WEBSITE_VNET_ROUTE_ALL=1</code> does the same. Without it only RFC1918 traffic goes through the VNet, so calls to public IPs bypass NSGs/firewall/NAT gateway. Related: <code>vnetContentShareEnabled</code>, <code>vnetImagePullEnabled</code>.', plans: 'Premium, Dedicated, Flex (VNet integration); not Consumption.', scaling: '—',
      settings: ['<code>vnetRouteAllEnabled</code>', '<code>WEBSITE_DNS_SERVER</code>', '<code>WEBSITE_CONTENTOVERVNET</code>'], identity: '—', retries: '—', tips: 'Set it when you need a fixed outbound IP via NAT gateway. Check DNS: private endpoints need the VNet DNS or private DNS zones.', code: `az functionapp config set -g rg-shop-prod -n func-orders-prod --vnet-route-all-enabled true`, link: L('functions-networking-options') }),
    B({ name: 'AzureWebJobs.<name>.Disabled and other host switches', short: 'Disable one function, and other commonly used toggles.', cat: 'App settings', service: 'Host',
      purpose: '<code>AzureWebJobs.MyFunc.Disabled=true</code> disables a function without redeploy. Others: <code>FUNCTIONS_WORKER_PROCESS_COUNT</code> (worker processes per host), <code>PYTHON_THREADPOOL_THREAD_COUNT</code>, <code>WEBSITE_MAX_DYNAMIC_APPLICATION_SCALE_OUT</code> (cap scale-out on Consumption/Premium; Flex uses <code>maximumInstanceCount</code>), <code>FUNCTIONS_REQUEST_BODY_SIZE_LIMIT</code>, <code>WEBSITE_ENABLE_SYNC_UPDATE_SITE</code>, <code>AzureWebJobsFeatureFlags=EnableWorkerIndexing</code> (Python v2/Node v4 older runtimes).', plans: 'Varies by setting.', scaling: '<code>WEBSITE_MAX_DYNAMIC_APPLICATION_SCALE_OUT</code> protects downstream systems.', settings: ['See purpose'], identity: '—', retries: '—',
      tips: 'Timers disabled by this flag still show as registered. Use it for blue/green slots (<code>slot-sticky</code> settings).', code: `AzureWebJobs.Nightly.Disabled=true
WEBSITE_MAX_DYNAMIC_APPLICATION_SCALE_OUT=10`, link: L('disable-function') }),
  ];

  BOOK.add({
    id: 'ref-bindings', part: 18, order: 4, icon: '🔌', minutes: 45,
    title: 'Functions triggers, bindings & settings',
    tagline: 'Every trigger and binding, host.json knobs and app settings, with scaling and retry behaviour.',
    summary: 'A <b>trigger</b> starts a function; <b>bindings</b> connect it to data without boilerplate. Each trigger scales and retries differently, which is the part that bites in production. This page is the reference: use the Catalog tab to look up any binding, host.json setting or app setting.',
    analogy: 'A function is a chef. The <b>trigger</b> is the order bell (it decides when the chef starts). <b>Input bindings</b> are ingredients fetched for you. <b>Output bindings</b> are the plates sent out. Different bells have different rules: some ring once per order (queue), some ring for everyone (Event Grid webhook), some ring on a clock (timer).',
    points: [
      'Exactly <b>one trigger</b> per function; any number of input and output bindings.',
      'Extensions are versioned packages: <b>extension bundles</b> (non-.NET) or <b>NuGet packages</b> (.NET isolated).',
      '<b>Identity-based connections</b> replace secrets: set <code>&lt;name&gt;__fullyQualifiedNamespace</code> (or the service-specific suffix) and grant a data role.',
      'Scale-out depends on the trigger: queues scale on backlog, Event Hubs on partitions, timers never scale out, HTTP on request load.',
      'Retry is <b>not uniform</b>: host retry policies only apply to some triggers; queues and Service Bus use broker-side delivery counts.',
      '<code>host.json</code> holds behaviour (concurrency, batching, timeouts); app settings hold environment (storage, runtime, networking). <code>AzureFunctionsJobHost__...</code> bridges the two.',
    ],
    read: [
      { h: 'Trigger, input binding, output binding', p: `
        <table><tr><th></th><th>Trigger</th><th>Input binding</th><th>Output binding</th></tr>
        <tr><td>Count per function</td><td>Exactly 1 (HTTP, queue, timer...)</td><td>0 or more</td><td>0 or more</td></tr>
        <tr><td>Role</td><td>Decides <b>when</b> the function runs and supplies the payload</td><td>Reads extra data at start (blob, row, document)</td><td>Writes data when the function ends (queue message, document, email)</td></tr>
        <tr><td>Scaling impact</td><td>Yes: the scale controller watches the event source</td><td>No</td><td>No</td></tr>
        <tr><td>Example</td><td><code>[ServiceBusTrigger]</code></td><td><code>[CosmosDBInput]</code></td><td><code>[QueueOutput]</code></td></tr></table>
        <p>You can skip bindings and use the SDK directly (for example <code>ServiceBusSender</code>). Bindings are convenient for simple reads and writes; the SDK is better when you need control (partition keys, transactions, bulk mode, custom retry).</p>` },
      { h: 'Extension bundles vs explicit extensions', p: `
        <p><b>Extension bundle</b>: a versioned set of extensions downloaded by the host at start. Declared in host.json (<code>"extensionBundle": { "id": "Microsoft.Azure.Functions.ExtensionBundle", "version": "[4.*, 5.0.0)" }</code>). Default for Python, Node, Java, PowerShell, and the simplest option for scripting.</p>
        <p><b>Explicit extensions</b>: NuGet packages like <code>Microsoft.Azure.Functions.Worker.Extensions.ServiceBus</code>. The default for .NET isolated (and in-process). You control the exact version, and <b>no bundle</b> is declared in host.json.</p>
        <ul><li>Bundles need outbound access to the CDN on first start. In locked-down networks pre-package the bundle or allow it.</li><li>Newer binding versions (for example Cosmos DB extension 4.x, Storage 5.x) change app setting names to the identity-friendly style. Check the version before copying settings from a blog.</li><li>Do not mix: a .NET app with NuGet extensions must not also rely on a bundle for the same binding.</li></ul>` },
      { h: 'Identity-based connections (no secrets)', p: `
        <p>Most Azure extensions accept a <b>connection name</b> (<code>Connection = "SbConn"</code>) that points to app settings. With managed identity, you do not create <code>SbConn</code> but a setting with a <b>suffix</b>:</p>
        <table><tr><th>Service</th><th>Setting</th><th>Role needed</th></tr>
        <tr><td>Service Bus / Event Hubs</td><td><code>SbConn__fullyQualifiedNamespace</code></td><td>Data Receiver / Sender / Owner</td></tr>
        <tr><td>Storage (blob/queue/table)</td><td><code>StorageConn__blobServiceUri</code>, <code>__queueServiceUri</code>, <code>__tableServiceUri</code></td><td>Blob Data Owner/Contributor, Queue Data Contributor, Table Data Contributor</td></tr>
        <tr><td>Host storage</td><td><code>AzureWebJobsStorage__accountName</code></td><td>Blob Data Owner + Queue/Table Data Contributor</td></tr>
        <tr><td>Cosmos DB</td><td><code>CosmosConn__accountEndpoint</code></td><td>Cosmos DB Built-in Data Contributor (data plane RBAC, via <code>az cosmosdb sql role assignment</code>)</td></tr>
        <tr><td>Event Grid output</td><td><code>EgConn__topicEndpointUri</code></td><td>EventGrid Data Sender</td></tr>
        <tr><td>Azure SQL</td><td>Connection string with <code>Authentication=Active Directory Managed Identity</code></td><td>Contained database user</td></tr></table>
        <p>Optional extras: <code>__credential = managedidentity</code>, <code>__clientId</code> (for user-assigned identity), <code>__tenantId</code>. With a user-assigned identity you <b>must</b> give the client ID or the system-assigned identity is used (or none).</p>
        <p class="note">Role assignments take a few minutes to propagate. After removing the key-based setting, restart the app and watch for 401/403 in the host logs.</p>` },
      { h: 'How scaling differs per trigger', p: `
        <table><tr><th>Trigger</th><th>What the scale controller looks at</th><th>Upper limit that matters</th></tr>
        <tr><td>HTTP</td><td>Request rate and concurrency</td><td>Plan max instances; per-instance concurrency</td></tr>
        <tr><td>Queue (Storage)</td><td>Queue length and message age</td><td>Plan max; <code>batchSize</code> per instance</td></tr>
        <tr><td>Service Bus</td><td>Active message count, age (target-based)</td><td>Entity throughput; sessions</td></tr>
        <tr><td>Event Hubs</td><td>Unprocessed events per partition</td><td><b>Partition count</b></td></tr>
        <tr><td>Cosmos DB trigger</td><td>Change feed lag per lease</td><td>Physical partitions / leases</td></tr>
        <tr><td>Blob (polling)</td><td>Cannot see changes well; slow</td><td>Switch to Event Grid source</td></tr>
        <tr><td>Event Grid</td><td>Push; behaves like HTTP</td><td>Endpoint capacity</td></tr>
        <tr><td>Timer</td><td>Does not scale out (singleton)</td><td>1 instance runs it</td></tr>
        <tr><td>Kafka, RabbitMQ, SQL, Redis</td><td>Needs <b>runtime scale monitoring</b> on Premium; not on plain Consumption</td><td>Partitions / queue; plan support</td></tr>
        <tr><td>Durable</td><td>Control and work-item queue depth</td><td>Partition count of the task hub</td></tr></table>
        <p><b>Target-based scaling</b> (supported for Service Bus, Event Hubs, Storage queues, Cosmos DB in current extensions) computes the instance count directly from backlog and a per-instance target, so it scales faster than the older incremental method.</p>` },
      { h: 'Retry policies: who retries what?', p: `
        <table><tr><th>Trigger</th><th>Who retries</th></tr>
        <tr><td>Timer, Event Hubs, Cosmos DB, Kafka (and Event Grid, check docs)</td><td><b>Host retry policy</b> (fixedDelay / exponentialBackoff, attribute or host.json)</td></tr>
        <tr><td>Storage queue</td><td>Queue visibility timeout; poison queue after <code>maxDequeueCount</code> (5)</td></tr>
        <tr><td>Service Bus</td><td>Broker: lock expiry / abandon, <code>MaxDeliveryCount</code>, then DLQ</td></tr>
        <tr><td>Blob</td><td>Poison tracking after 5 attempts (<code>webjobs-blobtrigger-poison</code>)</td></tr>
        <tr><td>Event Grid</td><td>Event Grid service (up to 24 h)</td></tr>
        <tr><td>HTTP</td><td>Nobody; the client</td></tr></table>
        <p class="note">Retrying inside a stream trigger (Event Hubs, Cosmos) <b>blocks that partition or lease</b> until it succeeds or the count is exhausted. Always bound retries and handle poison data yourself.</p>` },
      { h: 'host.json vs app settings vs function attributes', p: `
        <ul><li><b>Function attributes</b> (code): per-function details like queue name, cron, auth level.</li>
        <li><b>host.json</b> (deployed with code): behaviour of the host and extensions; same for all environments unless overridden.</li>
        <li><b>App settings</b> (environment): connections, runtime selection, networking, secrets. Override host.json with <code>AzureFunctionsJobHost__section__key</code>.</li>
        <li>Any attribute string can use <code>%SettingName%</code> to read an app setting (queue names, cron, hub names), so one code package works in dev and prod.</li></ul>
        <p><b>Flex Consumption</b> note: several classic settings (<code>FUNCTIONS_WORKER_RUNTIME</code>, <code>FUNCTIONS_EXTENSION_VERSION</code>, <code>WEBSITE_RUN_FROM_PACKAGE</code>, Azure Files content settings) are not used; runtime, scale and deployment storage live in the site's <code>functionAppConfig</code>.</p>` },
    ],
    terms: [
      ['Trigger', 'The single event source that starts a function (queue message, HTTP request, timer tick...).'],
      ['Binding', 'Declarative connection to a service; an input binding reads, an output binding writes.'],
      ['Extension bundle', 'A versioned package of binding extensions that the host downloads based on host.json.'],
      ['NCRONTAB', 'Six-field cron format used by the Timer trigger, with seconds first.'],
      ['Scale controller', 'The platform component that watches trigger sources and adds or removes instances (Consumption, Flex, Premium with runtime scale monitoring).'],
      ['Target-based scaling', 'Scaling method that computes desired instances directly from backlog divided by a per-instance target.'],
      ['Dynamic concurrency', 'Host feature that automatically tunes how many invocations run in parallel per instance.'],
      ['Poison message', 'A message that keeps failing; moved to a poison queue (Storage) or DLQ (Service Bus) after the limit.'],
      ['Checkpoint', 'Stored read position for a stream trigger (Event Hubs) so processing resumes after restart.'],
      ['Lease container', 'Cosmos DB container that stores change feed progress for the trigger.'],
      ['Singleton lock', 'Blob lease in the host storage account that ensures only one instance runs a timer.'],
      ['Identity-based connection', 'Connection that uses a managed identity and a suffix setting (<code>__fullyQualifiedNamespace</code>) instead of a key.'],
      ['Isolated worker', 'Out-of-process .NET model; recommended; extensions are NuGet packages and your code owns the host builder.'],
      ['Runtime scale monitoring', 'Premium plan option letting the platform scale some triggers (Kafka, RabbitMQ, SQL, Redis) that it cannot otherwise observe.'],
    ],
    links: [
      ['Triggers and bindings overview', 'https://learn.microsoft.com/azure/azure-functions/functions-triggers-bindings'],
      ['Supported bindings table', 'https://learn.microsoft.com/azure/azure-functions/functions-triggers-bindings#supported-bindings'],
      ['host.json reference', 'https://learn.microsoft.com/azure/azure-functions/functions-host-json'],
      ['App settings reference', 'https://learn.microsoft.com/azure/azure-functions/functions-app-settings'],
      ['Event-driven scaling', 'https://learn.microsoft.com/azure/azure-functions/event-driven-scaling'],
      ['Identity-based connections tutorial', 'https://learn.microsoft.com/azure/azure-functions/functions-identity-based-connections-tutorial'],
      ['Error handling and retries', 'https://learn.microsoft.com/azure/azure-functions/functions-bindings-error-pages'],
    ],
    arch: [
      {
        id: 'trigflow', title: 'Queue trigger, output binding, retries', vb: [360, 470],
        desc: 'A queue-triggered function reads a message, writes to a database and emits an output message. If the database is down, the message goes back to the queue; after the delivery limit it lands in the poison queue.',
        normal: 'Normal day: messages are processed and results appear in the output queue.',
        zones: [{ label: 'Function app', x: 8, y: 150, w: 344, h: 190, tone: 'net' }],
        nodes: [
          { id: 'src', label: 'Producer', sub: 'API / timer', icon: '📤', x: 90, y: 40, kind: 'source', rate: 1.2,
            info: { what: 'Whatever puts work on the queue (an HTTP function with a queue output binding, another service).' } },
          { id: 'q', label: 'Input queue', sub: 'dequeue count 5', icon: '📬', x: 90, y: 120, kind: 'queue', queue: true, qmax: 30, cap: 10, maxDelivery: 5, lock: 1.5,
            info: { what: 'Storage queue or Service Bus queue. The trigger polls it and the scale controller watches its length.', how: ['Storage: <code>maxDequeueCount</code> 5 then <code>-poison</code>', 'Service Bus: <code>MaxDeliveryCount</code> then DLQ'], breaks: ['Poison queue nobody monitors'] } },
          { id: 'fn', label: 'Function', sub: 'queue trigger', icon: '⚡', x: 90, y: 215, conc: 4, cap: 2.5, fanout: true,
            info: { what: 'Runs once per message. <code>batchSize</code> and <code>maxConcurrentCalls</code> control parallelism per instance; more instances are added when the queue grows.', how: ['Throws on error so the message is retried', 'Idempotent writes'], breaks: ['Catching the exception and returning normally → message is deleted, data lost'], see: 'functions' } },
          { id: 'db', label: 'Database', sub: 'input/output binding', icon: '🗄️', x: 90, y: 300, kind: 'store', conc: 6, cap: 20,
            info: { what: 'Cosmos DB / SQL write (output binding or SDK).', breaks: ['Throttling (429) or outage: invocation fails, message returns to the queue'] } },
          { id: 'out', label: 'Output queue', sub: 'output binding', icon: '📮', x: 270, y: 300, kind: 'store', conc: 6, cap: 20,
            info: { what: 'The output binding writes a message here when the function returns successfully.' } },
          { id: 'poison', label: 'Poison queue', sub: 'after 5 tries', icon: '☠️', x: 270, y: 120, kind: 'dlq', queue: true, qmax: 30,
            info: { what: 'Messages that failed the maximum number of times. Alert on it.' } },
        ],
        links: [
          { from: 'src', to: 'q', label: 'enqueue' },
          { from: 'q', to: 'fn', label: 'trigger' },
          { from: 'fn', to: 'db', label: 'binding', sync: true },
          { from: 'fn', to: 'out', label: 'output', at: 0.6, via: [[270, 215]] },
          { from: 'q', to: 'poison', label: 'poison', fail: true },
        ],
        scenarios: [
          { id: 'spike', label: 'Traffic spike', desc: 'Producer rate triples. The queue grows; the scale controller would add instances (not simulated), so watch the backlog as the signal.', load: 3 },
          { id: 'dbdown', label: 'Database down', desc: 'The write fails, the message returns to the queue and delivery count rises. After 5 tries messages go to the poison queue.', load: 1, down: ['db'] },
          { id: 'slowdb', label: 'Slow database', desc: 'The function slots stay busy waiting on the database; backlog builds because each invocation takes longer.', load: 1, slow: { db: 0.1 } },
        ],
      },
    ],
    flows: [
      { title: 'Life of a queue message', diagram: 'trigflow', desc: 'What the host does for one message.', steps: [
        { t: 'Producer enqueues', links: ['src>q'], nodes: ['src'], d: 'The message is stored durably in the queue.' },
        { t: 'Scale controller watches', nodes: ['q'], d: 'The platform samples queue length and age and decides how many instances should run.', tip: 'Premium without runtime scale monitoring does not see all trigger types.' },
        { t: 'Trigger fetches a batch', links: ['q>fn'], nodes: ['fn'], d: 'The host dequeues up to <code>batchSize</code> messages and hides them (visibility timeout / lock).' },
        { t: 'Binding work', links: ['fn>db'], nodes: ['db'], d: 'Your code runs; input/output bindings read and write.', warn: 'Bindings write when the function returns; a failure after a partial write can leave side effects.' },
        { t: 'Success: output and delete', links: ['fn>out'], nodes: ['out'], d: 'Output binding sends its message, then the host deletes (or completes) the input message.' },
        { t: 'Failure: retry and poison', links: ['q>poison'], nodes: ['poison'], d: 'An exception makes the message visible again. After the limit it moves to the poison queue.', tip: 'Alert on poison queue length.' },
      ] },
    ],
    quiz: [
      { q: 'How many triggers can one function have?', a: ['Any number', 'Exactly one', 'One per binding type'], c: 1, why: 'A function has exactly one trigger and zero or more input/output bindings.' },
      { q: 'Which trigger does NOT scale out beyond a single running instance?', a: ['Queue', 'Timer', 'Event Hubs'], c: 1, why: 'The timer uses a singleton lock so only one instance fires the schedule.' },
      { q: 'What caps the useful number of instances for an Event Hubs trigger?', a: ['Number of partitions', 'Number of consumer groups', 'Function timeout'], c: 0, why: 'One instance owns a partition at a time, so more instances than partitions do nothing.' },
      { q: 'Which setting turns on identity-based access to a Service Bus trigger connection named SbConn?', a: ['SbConn__fullyQualifiedNamespace', 'SbConn__accountName', 'SbConn__key'], c: 0, why: 'Service Bus and Event Hubs use the fully qualified namespace suffix.' },
      { q: 'Where does a Storage queue message go after maxDequeueCount failures?', a: ['Deleted', 'Dead-letter queue', '<queue>-poison'], c: 2, why: 'Storage queues have no built-in DLQ; the Functions host moves the message to a poison queue.' },
      { q: 'How can you override extensions.serviceBus.maxConcurrentCalls without redeploying?', a: ['App setting AzureFunctionsJobHost__extensions__serviceBus__maxConcurrentCalls', 'Edit local.settings.json in production', 'It cannot be overridden'], c: 0, why: 'AzureFunctionsJobHost__ plus the JSON path with double underscores overrides host.json values.' },
      { q: 'Why is polling-based Blob trigger discouraged for large containers?', a: ['It is slower and can miss the scale signal; use the Event Grid source', 'It costs more RUs', 'It cannot read blobs over 1 MB'], c: 0, why: 'Polling scans logs and containers with latency; Event Grid source is near real time.' },
    ],
    catalog: {
      intro: 'Every trigger and binding, the important <b>host.json</b> blocks and the app settings you meet most. Use the chips to filter by category (Trigger, Input, Output, Extension, host.json, App settings) or service. Defaults are those documented at the time of writing; always confirm against the linked page for your runtime and extension version.',
      groupBy: 'cat', filters: ['cat', 'service'], filterLabels: { cat: 'Category', service: 'Service' },
      fields: [['purpose', 'What it is for'], ['plans', 'Plans'], ['scaling', 'Scaling'], ['settings', 'Key settings'], ['identity', 'Identity-based connection'], ['retries', 'Retries'], ['tips', 'Tips & limits']],
      note: 'Preview extensions (MySQL, Redis, Dapr, OpenAI) change often. Statements marked "hedged" or "check docs" were not verified for every plan; confirm on Microsoft Learn before designing around them.',
      items: items,
    },
  });

  BOOK.extend('functions', { related: ['ref-bindings'] });
  BOOK.extend('functions-ops', { related: ['ref-bindings'] });
})();

(function () {
  var IO = 'inbound, outbound, backend, on-error';
  var IB = 'inbound, backend';
  var I = 'inbound';
  var ALLT = 'All tiers (Consumption, Developer, Basic, Standard, Premium, v2 tiers)';
  var NOCONS = 'Classic and v2 tiers; not Consumption (verify on the policy page)';
  function U(slug) { return 'https://learn.microsoft.com/azure/api-management/' + slug + '-policy'; }
  function P(name, cat, sections, tiers, short, purpose, code, tips, slug) {
    return { name: name, short: short, cat: cat, sections: sections, tiers: tiers, purpose: purpose, code: code, tips: tips, link: U(slug || name) };
  }

  var items = [
    // ---------------------------------------------------------------- Access restriction
    P('check-header', 'Access restriction', IO, ALLT, 'Require a request header (optionally with allowed values); fail with a status code.',
      'Checks that a header exists and, optionally, has one of the listed values. If not, returns the status you choose. Good for simple API keys in custom headers or required correlation headers.',
      `<check-header name="X-Tenant" failed-check-httpcode="400" failed-check-error-message="X-Tenant header required" ignore-case="true">
  <value>contoso</value>
  <value>fabrikam</value>
</check-header>`, 'Not a substitute for real authentication. Subscription keys or JWT are better.'),
    P('ip-filter', 'Access restriction', 'inbound', ALLT, 'Allow or deny callers by IP address or range.',
      'Either an <code>allow</code> list or a <code>forbid</code> list (<code>action</code> attribute) of single addresses and ranges. Returns 403 on mismatch.',
      `<ip-filter action="allow">
  <address>20.204.10.5</address>
  <address-range from="10.0.0.1" to="10.0.0.255" />
</ip-filter>`, 'Behind Front Door or Application Gateway the client IP is in <code>X-Forwarded-For</code>; use <code>context.Request.IpAddress</code> only if APIM sees the real client. Prefer network rules where possible. Supports CIDR in newer versions (check).'),
    P('quota', 'Access restriction', 'inbound', 'Not available in Consumption tier (hedged)', 'Limit calls or bandwidth per subscription over a long period (hour to year).',
      'Enforces a call count and/or kilobyte budget over a renewal period for a subscription. Returns 403 when exceeded. Can be set per API and operation inside.',
      `<quota calls="10000" renewal-period="86400" />`, 'Counters are per gateway region in multi-region and approximate across scaled units. Use for commercial plans, not for protection against bursts (use rate-limit).'),
    P('quota-by-key', 'Access restriction', 'inbound', 'Not available in Consumption tier (hedged)', 'Quota keyed by an expression (user, IP, tenant) instead of subscription.',
      'Same as quota, but the counter key is a policy expression such as <code>@(context.Request.IpAddress)</code> or a claim.',
      `<quota-by-key calls="1000" renewal-period="3600" counter-key="@(context.Request.Headers.GetValueOrDefault(&quot;X-Tenant&quot;,&quot;none&quot;))" />`, 'High-cardinality keys use gateway memory. Beware that the key can be spoofed if it comes from a client header.'),
    P('rate-limit', 'Access restriction', 'inbound', 'Not available in Consumption tier (hedged)', 'Limit call rate per subscription over a short window; returns 429.',
      'Prevents API usage spikes by limiting call rate for a subscription over a period in seconds. Can be nested per API and operation. Adds <code>Retry-After</code>.',
      `<rate-limit calls="20" renewal-period="60" remaining-calls-variable-name="remaining" />`, 'Gateway counters are not perfectly strict across scaled-out units; allow a small overshoot. Prefer rate-limit-by-key for per-user limits.'),
    P('rate-limit-by-key', 'Access restriction', 'inbound', 'Not available in Consumption tier (hedged); v2 supported', 'Rate limit by any key you compute (IP, user, JWT claim).',
      'Like rate-limit but with <code>counter-key</code> expression and optional <code>increment-condition</code> (e.g. count only errors). Optional <code>retry-after-header-name</code> etc.',
      `<rate-limit-by-key calls="10" renewal-period="60"
  counter-key="@(context.Request.IpAddress)"
  increment-condition="@(context.Response.StatusCode >= 400)" />`, 'Put it after authentication so the key is trusted (for example the JWT <code>oid</code> claim).'),
    P('validate-jwt', 'Access restriction', 'inbound', ALLT, 'Validate a JWT (signature, issuer, audience, claims, expiry).',
      'Validates tokens from any OpenID Connect provider. Supports <code>openid-config</code> URL for keys, <code>required-claims</code>, <code>audiences</code>, <code>issuers</code>, clock skew, and <code>output-token-variable-name</code>. Returns 401 on failure (customisable).',
      `<validate-jwt header-name="Authorization" failed-validation-httpcode="401" failed-validation-error-message="Unauthorized">
  <openid-config url="https://login.microsoftonline.com/{tenant-id}/v2.0/.well-known/openid-configuration" />
  <audiences><audience>api://contoso-orders</audience></audiences>
  <required-claims><claim name="roles" match="any"><value>Orders.Read</value></claim></required-claims>
</validate-jwt>`, 'Always set audience and issuer. Use named values for tenant IDs. For Entra tokens you can also use validate-azure-ad-token.'),
    P('validate-azure-ad-token', 'Access restriction', 'inbound', ALLT, 'Entra ID (Azure AD) token validation with tenant, client ID and role checks built in.',
      'Simpler than validate-jwt for Microsoft Entra: give <code>tenant-id</code>, <code>client-application-ids</code>, <code>audiences</code>, <code>backend-application-ids</code> and claims.',
      `<validate-azure-ad-token tenant-id="{{tenant-id}}">
  <audiences><audience>api://contoso-orders</audience></audiences>
  <client-application-ids><application-id>11111111-1111-1111-1111-111111111111</application-id></client-application-ids>
</validate-azure-ad-token>`, 'Entra only. For B2C or other IdPs use validate-jwt.'),
    P('validate-client-certificate', 'Access restriction', 'inbound', ALLT + '; Consumption needs client certificate negotiation enabled on the gateway', 'Validate the client TLS certificate (thumbprint, issuer, subject, expiry).',
      'Checks the certificate presented by the client against rules such as <code>validate-revocation</code>, <code>validate-trust</code> and an <code>identities</code> list.',
      `<validate-client-certificate validate-revocation="true" validate-trust="true" validate-not-before="true" validate-not-after="true">
  <identities><identity thumbprint="AB12..." /></identities>
</validate-client-certificate>`, 'Clients must be able to present certificates; enable "Negotiate client certificate" on the gateway or custom domain.'),
    P('get-authorization-context', 'Access restriction', 'inbound', 'Classic and v2 tiers (credential manager; verify)', 'Fetch an OAuth token from the APIM credential manager for a backend.',
      'Gets an access token (or other credential) stored/refreshed by an APIM <b>authorization</b> (credential manager) for a provider such as GitHub or Entra, and stores it in a variable so you can set it as a header.',
      `<get-authorization-context provider-id="github" authorization-id="auth1" context-variable-name="auth-context" identity-type="managed" ignore-error="false" />
<set-header name="Authorization" exists-action="override">
  <value>@("Bearer " + ((Authorization)context.Variables.GetValueOrDefault("auth-context"))?.AccessToken)</value>
</set-header>`, 'Grant APIM access policy to the managed identity on the authorization.'),
    P('limit-concurrency', 'Access restriction', IO, ALLT, 'Cap how many requests run in parallel for a key.',
      'Prevents more than <code>max-count</code> concurrent executions of the wrapped policies for a key; extras are rejected with 429 (or wait with a timeout in newer versions).',
      `<limit-concurrency key="@(context.Subscription.Id)" max-count="5">
  <forward-request />
</limit-concurrency>`, 'Good to protect slow backends such as an ERP. Hedged: classified under advanced policies in the docs.'),

    // ---------------------------------------------------------------- Authentication
    P('authentication-basic', 'Authentication', I, ALLT, 'Send a Basic Authorization header to the backend.',
      'Adds <code>Authorization: Basic ...</code> using username/password. Use named values (secret, Key Vault backed).',
      `<authentication-basic username="{{svc-user}}" password="{{svc-pass}}" />`, 'Prefer managed identity or certificates. Never inline credentials; use secret named values.'),
    P('authentication-certificate', 'Authentication', I, ALLT, 'Present a client certificate to the backend.',
      'Uses a certificate from the APIM certificate store (by thumbprint) or Key Vault (<code>certificate-id</code>) for mutual TLS to the backend.',
      `<authentication-certificate thumbprint="AB12CD..." />`, 'Expiring certificates cause 401s in the backend; monitor expiry. Key Vault certificates auto-refresh.'),
    P('authentication-managed-identity', 'Authentication', I, ALLT, 'Get a token with the APIM managed identity and add it as Bearer.',
      'Acquires a token for <code>resource</code> using the system-assigned or a user-assigned identity (<code>client-id</code>) and sets the Authorization header (or stores in a variable).',
      `<authentication-managed-identity resource="https://servicebus.azure.net" output-token-variable-name="sbToken" ignore-error="false" />`, 'Grant the identity a role on the target (for example Azure Service Bus Data Sender). The resource must match what the target expects.'),

    // ---------------------------------------------------------------- Caching
    P('cache-lookup', 'Caching', I, 'All tiers; Consumption requires an external cache (Redis)', 'Return a cached response if one exists.',
      'Looks up a response in the built-in or external cache by URL and optional vary-by headers/query parameters. On a hit, the rest of the pipeline is skipped. Pair with cache-store in outbound.',
      `<cache-lookup vary-by-developer="false" vary-by-developer-groups="false" downstream-caching-type="none" must-revalidate="true">
  <vary-by-header>Accept</vary-by-header>
  <vary-by-query-parameter>page</vary-by-query-parameter>
</cache-lookup>`, 'Do not cache personalised responses unless you vary by user. Built-in cache is per-unit and lost on restart; use external Redis for large or shared caches.'),
    P('cache-store', 'Caching', 'outbound', 'As cache-lookup', 'Store the response in the cache for a duration.',
      'Saves the backend response for <code>duration</code> seconds. Only 200 responses are cached by default.',
      `<cache-store duration="300" />`, 'Response size limits apply (a few MB). Set <code>cache-response</code> conditions with a <code>choose</code> if only some responses should be cached.'),
    P('cache-lookup-value', 'Caching', IO, 'As cache-lookup', 'Read a custom value from the cache by key into a variable.',
      'Key-value cache for anything: tokens, lookup data. Result goes to <code>variable-name</code>; use <code>default-value</code> on a miss.',
      `<cache-lookup-value key="@(&quot;token-&quot; + context.Subscription.Id)" variable-name="token" />`, 'Always check whether the variable exists before using it.'),
    P('cache-store-value', 'Caching', IO, 'As cache-lookup', 'Store a custom value in the cache for a duration.',
      'Stores any serialisable value under a key with a TTL.', `<cache-store-value key="@(&quot;token-&quot; + context.Subscription.Id)" value="@((string)context.Variables[&quot;token&quot;])" duration="3000" />`, 'Set TTL slightly shorter than the real token lifetime.'),
    P('cache-remove-value', 'Caching', IO, 'As cache-lookup', 'Delete a cached value by key.', 'Invalidate a key written with cache-store-value, for example after a PUT/DELETE.',
      `<cache-remove-value key="@(&quot;order-&quot; + context.Request.MatchedParameters[&quot;id&quot;])" />`, 'Keys are case sensitive.'),
    P('azure-openai-semantic-cache-lookup', 'AI gateway', I, 'Classic and v2 tiers except Consumption (verify)', 'Look up a cached completion by semantic similarity of the prompt (Azure OpenAI).',
      'Uses an embeddings backend and Redis-compatible store with vector search (Azure Managed Redis/Redis Enterprise) to return a cached response for prompts with similar meaning, controlled by <code>score-threshold</code>.',
      `<azure-openai-semantic-cache-lookup score-threshold="0.8" embeddings-backend-id="embeddings" embeddings-backend-auth="system-assigned" />`, 'Semantic caching can return a wrong but similar answer; use <code>vary-by</code> to separate users/tenants. Newer generic form: llm-semantic-cache-lookup.'),
    P('azure-openai-semantic-cache-store', 'AI gateway', 'outbound', 'As semantic-cache-lookup', 'Store a completion in the semantic cache.', 'Companion of the lookup policy; stores response for <code>duration</code> seconds.',
      `<azure-openai-semantic-cache-store duration="120" />`, 'Do not cache responses that contain personal data.'),
    P('llm-semantic-cache-lookup', 'AI gateway', I, 'As azure-openai variant', 'Semantic cache lookup for any OpenAI-compatible chat/completions API.',
      'Generic version supporting Azure AI Foundry model inference and other OpenAI-compatible APIs.', `<llm-semantic-cache-lookup score-threshold="0.8" embeddings-backend-id="embeddings" embeddings-backend-auth="system-assigned" />`, 'Use the llm-* policies for new work; azure-openai-* are the original names.'),
    P('llm-semantic-cache-store', 'AI gateway', 'outbound', 'As azure-openai variant', 'Store an LLM response in the semantic cache.', 'Companion to llm-semantic-cache-lookup.', `<llm-semantic-cache-store duration="120" />`, 'Pair with lookup in the same API scope.'),

    // ---------------------------------------------------------------- Cross-domain
    P('cors', 'Cross-domain', 'inbound (also backend / on-error)', ALLT, 'Add Cross-Origin Resource Sharing headers and answer preflight.',
      'Allows browsers on other origins to call the API; handles <code>OPTIONS</code> preflight. Define <code>allowed-origins</code>, methods and headers. Place it first in the inbound section.',
      `<cors allow-credentials="true">
  <allowed-origins><origin>https://app.contoso.com</origin></allowed-origins>
  <allowed-methods><method>GET</method><method>POST</method></allowed-methods>
  <allowed-headers><header>*</header></allowed-headers>
</cors>`, 'Do not use <code>*</code> origin with credentials. Put at API level (or global) so error responses carry CORS headers too.'),
    P('cross-domain', 'Cross-domain', I, ALLT, 'Allow Adobe Flash/Silverlight clients via crossdomain.xml (legacy).', 'Makes the gateway serve a <code>crossdomain.xml</code> policy file. Historical; effectively obsolete.',
      `<cross-domain>
  <allow-http-request-headers><header>*</header></allow-http-request-headers>
</cross-domain>`, 'You almost never need this today; use cors.'),
    P('jsonp', 'Cross-domain', 'outbound', ALLT, 'Wrap a JSON response in a callback (JSONP, legacy).', 'Adds JSONP support using a callback parameter. Legacy approach replaced by CORS.',
      `<jsonp callback-parameter-name="cb" />`, 'JSONP has security downsides; use cors instead.'),

    // ---------------------------------------------------------------- Transformation
    P('set-body', 'Transformation', IO, ALLT, 'Replace the request or response body (supports Liquid templates).',
      'Sets the body to a static text, expression result, or a <b>Liquid</b> template (<code>template="liquid"</code>). Use <code>preserveContent</code> when reading <code>context.Request.Body</code> beforehand.',
      `<set-body>@{
  var o = context.Request.Body.As&lt;JObject&gt;(preserveContent: true);
  o["source"] = "apim";
  return o.ToString();
}</set-body>`, 'Reading the body consumes the stream unless you pass <code>preserveContent: true</code>; forgetting this sends an empty body to the backend.'),
    P('set-header', 'Transformation', IO, ALLT, 'Add, override, skip or delete a header.', 'Actions: <code>override</code>, <code>skip</code>, <code>append</code>, <code>delete</code>.',
      `<set-header name="X-Correlation-Id" exists-action="skip">
  <value>@(Guid.NewGuid().ToString())</value>
</set-header>
<set-header name="X-Powered-By" exists-action="delete" />`, 'Delete <code>Server</code> / <code>X-Powered-By</code> / backend internal headers in outbound.'),
    P('set-query-parameter', 'Transformation', IB, ALLT, 'Add, override, skip or delete a query string parameter.', 'Same actions as set-header, for the query string.',
      `<set-query-parameter name="api-version" exists-action="override"><value>2024-06-01</value></set-query-parameter>`, 'Do not put secrets in query strings; they end up in logs.'),
    P('rewrite-uri', 'Transformation', I, ALLT, 'Change the backend path without redirecting the client.', 'Converts the request URL from the public form to the backend form; <code>template</code> may use template parameters (<code>{id}</code>).',
      `<rewrite-uri template="/v2/orders/{id}" copy-unmatched-params="true" />`, 'Does not change the host; use set-backend-service for that. Placed in inbound.'),
    P('set-backend-service', 'Transformation', IB, ALLT, 'Route to a different backend URL or a named backend entity.', 'Either <code>base-url</code> or <code>backend-id</code> (a Backend entity with circuit breaker, load-balancing pool, credentials).',
      `<set-backend-service backend-id="orders-pool" />`, 'Backends give you circuit breaker and pools (classic and v2 tiers; check). Use for blue/green or region routing.'),
    P('find-and-replace', 'Transformation', IO, ALLT, 'Replace a substring in the body.', 'Simple text replacement of <code>from</code> with <code>to</code>.', `<find-and-replace from="http://internal.contoso.local" to="https://api.contoso.com" />`, 'Plain string, not regex. For URLs use redirect-content-urls.'),
    P('redirect-content-urls', 'Transformation', 'outbound', ALLT, 'Rewrite absolute links in the response and Location headers to the gateway.', 'Re-writes backend URLs in body and <code>Location</code> header so clients stay on the APIM host.', `<redirect-content-urls />`, 'Applies to links in response bodies; no effect on request.'),
    P('json-to-xml', 'Transformation', IO, ALLT, 'Convert a JSON body to XML.', 'Options: <code>apply</code> (always, content-type-json), <code>consider-accept-header</code>, <code>parse-date</code>, <code>namespace-separator</code>, <code>namespace-prefix</code>, <code>attribute-block-name</code>.', `<json-to-xml apply="always" consider-accept-header="false" />`, 'Set the content-type header after conversion.'),
    P('xml-to-json', 'Transformation', IO, ALLT, 'Convert an XML body to JSON.', '<code>kind="direct"</code> or <code>javascript-friendly</code>; <code>apply</code> always or when the Accept header asks for JSON.', `<xml-to-json kind="direct" apply="always" consider-accept-header="false" />`, 'Namespaces and attributes become property names; test with real payloads.'),
    P('xsl-transform', 'Transformation', IO, ALLT, 'Transform an XML body with an XSLT stylesheet.', 'Inline <code>xsl:stylesheet</code>; supports XSLT 1.0 with parameters.', `<xsl-transform>
  <xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
    <xsl:output method="xml" indent="yes" />
    <xsl:template match="/"><out><xsl:value-of select="//id" /></out></xsl:template>
  </xsl:stylesheet>
</xsl-transform>`, 'XSLT 1.0 only; stylesheets can be large; keep them in fragments.'),
    P('set-method', 'Transformation', I, ALLT, 'Change the HTTP method of the request to the backend.', 'For example turn a GET from the client into a POST toward the backend.', `<set-method>POST</set-method>`, 'Also change body/headers accordingly.'),
    P('set-status', 'Transformation', IO + ' (response)', ALLT, 'Set the response status code and reason.', 'Typically used in outbound or on-error to map a backend status.', `<set-status code="404" reason="Not found" />`, 'Do not forget to set the body if clients expect one.'),
    P('mock-response', 'Transformation', IO, ALLT, 'Return a mock response from the API definition examples without calling the backend.', 'Uses examples/schemas of the operation. Choose status and content type. Great for early client development.', `<mock-response status-code="200" content-type="application/json" />`, 'If the operation has no example for that status/content type, nothing is returned.'),
    P('return-response', 'Transformation', IO, ALLT, 'Stop processing and return a constructed response.', 'Aborts the pipeline and responds immediately. Contains <code>set-status</code>, <code>set-header</code>, <code>set-body</code>.', `<return-response>
  <set-status code="429" reason="Too Many Requests" />
  <set-header name="Retry-After" exists-action="override"><value>30</value></set-header>
  <set-body>{"error":"slow down"}</set-body>
</return-response>`, 'The outbound section is skipped for the original response; set all headers you need.'),

    // ---------------------------------------------------------------- Advanced / routing
    P('choose', 'Advanced', IO, ALLT, 'If / else-if / otherwise control flow.', 'Contains <code>when condition="@(...)"</code> blocks and <code>otherwise</code>. Any policy can sit inside.', `<choose>
  <when condition="@(context.Response.StatusCode == 503)"><retry condition="true" count="2" interval="1" /></when>
  <otherwise />
</choose>`, 'Conditions are C# expressions; keep them short and null-safe.'),
    P('forward-request', 'Advanced', 'backend', ALLT, 'Send the request to the backend service (default behaviour).', 'Options: <code>timeout</code> (seconds), <code>follow-redirects</code>, <code>buffer-request-body</code>, <code>buffer-response</code>, <code>fail-on-error-status-code</code>. If omitted, APIM inserts one implicitly.', `<forward-request timeout="20" follow-redirects="false" buffer-response="true" fail-on-error-status-code="false" />`, 'Set <code>buffer-response="false"</code> for streaming/SSE. Always set a timeout shorter than the client timeout.'),
    P('include-fragment', 'Advanced', IO, 'Classic and v2 tiers (verify Consumption)', 'Insert a reusable policy fragment.', 'References a <b>policy fragment</b> by id. Good for shared CORS, logging or auth blocks.', `<include-fragment fragment-id="standard-auth" />`, 'A fragment can only contain policies valid in the section where you include it.'),
    P('log-to-eventhub', 'Advanced', IO, ALLT, 'Send a message to an Event Hub through an APIM logger.', 'Requires a logger resource (created with the API). Body is an expression; options <code>partition-id</code> or <code>partition-key</code>.', `<log-to-eventhub logger-id="eh-logger" partition-id="0">@{
  return new JObject(new JProperty("id", context.RequestId), new JProperty("op", context.Operation.Name)).ToString();
}</log-to-eventhub>`, 'It is asynchronous but consumes gateway resources; keep messages small. Event Hubs batch limit 200 KB applies.'),
    P('emit-metric', 'Advanced', IO, ALLT, 'Emit a custom metric to Application Insights.', 'Sends a custom metric with dimensions (up to 5). Needs Application Insights logger on the API.', `<emit-metric name="orders-created" value="1" namespace="contoso">
  <dimension name="Product" value="@(context.Product?.Name)" />
</emit-metric>`, 'High-cardinality dimensions inflate cost.'),
    P('retry', 'Advanced', IO, ALLT, 'Retry the enclosed policies when a condition is true.', 'Attributes: <code>condition</code>, <code>count</code>, <code>interval</code>, <code>max-interval</code>, <code>delta</code>, <code>first-fast-retry</code>. Typically wraps forward-request or send-request.', `<retry condition="@(context.Response.StatusCode >= 500)" count="3" interval="1" first-fast-retry="true">
  <forward-request buffer-request-body="true" />
</retry>`, 'Retries of non-idempotent POSTs can duplicate data. Request body must be buffered for retry.'),
    P('send-request', 'Advanced', IO, ALLT, 'Call an HTTP endpoint and store the response in a variable.', 'Synchronous side call (for example token service, lookup). Supports <code>mode="new"</code> or <code>copy</code>, timeout, and authentication child policies.', `<send-request mode="new" response-variable-name="lookup" timeout="10" ignore-error="false">
  <set-url>https://api.contoso.com/customers/42</set-url>
  <set-method>GET</set-method>
</send-request>`, 'Each call adds latency; cache results with cache-store-value.'),
    P('send-one-way-request', 'Advanced', IO, ALLT, 'Fire-and-forget HTTP request.', 'Same shape as send-request but does not wait for or return a response.', `<send-one-way-request mode="new">
  <set-url>https://hooks.contoso.com/audit</set-url>
  <set-method>POST</set-method>
  <set-body>@(context.Request.Url.Path)</set-body>
</send-one-way-request>`, 'Failures are invisible; log separately.'),
    P('send-service-bus-message', 'Advanced', IO, 'Classic and v2 tiers (preview when last checked; verify)', 'Publish a message to a Service Bus queue or topic from the gateway.', 'Sends a message with managed-identity authentication; useful for async ingestion APIs that return 202.', `<send-service-bus-message queue-name="orders" namespace="sb-orders-prod-01.servicebus.windows.net">
  <message-properties><message-property name="source">apim</message-property></message-properties>
  <payload>@(context.Request.Body.As&lt;string&gt;(preserveContent: true))</payload>
</send-service-bus-message>`, 'Verify availability and syntax on the policy page before use; grant the Data Sender role to APIM identity.'),
    P('set-variable', 'Advanced', IO, ALLT, 'Store a value in a context variable.', 'Variables live for the request; read via <code>context.Variables[&quot;name&quot;]</code>.', `<set-variable name="isMobile" value="@(context.Request.Headers.GetValueOrDefault(&quot;User-Agent&quot;,&quot;&quot;).Contains(&quot;Mobile&quot;))" />`, 'Cast variables when reading: <code>(bool)context.Variables["isMobile"]</code>.'),
    P('trace', 'Advanced', IO, ALLT, 'Write a message into the request trace (test console) and optionally Application Insights.', 'Visible when tracing is on (Ocp-Apim-Trace header / test console). <code>severity</code> and <code>source</code>.', `<trace source="orders" severity="information"><message>@(context.Request.Url.ToString())</message></trace>`, 'Trace output also needs tracing enabled; do not log secrets.'),
    P('wait', 'Advanced', IO, ALLT, 'Run several send-request/cache-lookup-value/choose policies in parallel and wait.', '<code>for="all"</code> or <code>for="any"</code>. Only specific child policies are allowed.', `<wait for="all">
  <send-request mode="new" response-variable-name="a"><set-url>https://a.contoso.com</set-url></send-request>
  <send-request mode="new" response-variable-name="b"><set-url>https://b.contoso.com</set-url></send-request>
</wait>`, 'Great for aggregating two backends in one call.'),
    P('proxy', 'Advanced', I, 'Classic tiers (verify v2)', 'Route requests through an HTTP proxy.', 'Sets proxy address, credentials for the forward-request leg.', `<proxy url="http://proxy.contoso.local:8080" username="{{proxy-user}}" password="{{proxy-pass}}" />`, 'The proxy must be reachable from the gateway (VNet).'),
    P('&lt;base /&gt; element', 'Advanced', IO, ALLT, 'The &lt;base /&gt; element (not a policy): inherit parent-scope policies at that position.', 'Inside a section, <code>&lt;base /&gt;</code> pulls in the policies of the higher scope (operation inherits API, API inherits product/global). Remove it and the parent policies are <b>skipped</b>.', `<inbound>
  <base />
  <set-header name="X-Op" exists-action="override"><value>orders</value></set-header>
</inbound>`, 'Where you put <code>&lt;base /&gt;</code> decides order. Security policies (validate-jwt) at API scope with base first.', 'api-management-howto-policies'),

    // ---------------------------------------------------------------- Validation
    P('validate-content', 'Validation', IO, ALLT, 'Validate request/response body against JSON/XML schema, size and content type.', 'Compares to schemas in the API definition; actions <code>ignore</code>, <code>prevent</code>, <code>detect</code>. Includes <code>size-exceeded-action</code> and <code>unspecified-content-type-action</code>.', `<validate-content unspecified-content-type-action="prevent" max-size="102400" size-exceeded-action="prevent" errors-variable-name="reqErrors">
  <content type="application/json" validate-as="json" action="prevent" />
</validate-content>`, 'Start with <code>detect</code> to see violations in logs before switching to <code>prevent</code>.'),
    P('validate-headers', 'Validation', IO, ALLT, 'Validate request or response headers against the API definition.', 'Checks that headers are declared and valid; <code>specified-header-action</code>, <code>unspecified-header-action</code>.', `<validate-headers specified-header-action="prevent" unspecified-header-action="ignore" errors-variable-name="hdrErrors" />`, 'Unspecified headers are usually set to <code>ignore</code>.'),
    P('validate-parameters', 'Validation', I, ALLT, 'Validate query, path and header parameters.', 'Actions for specified/unspecified parameters; uses the operation definition (OpenAPI).', `<validate-parameters specified-parameter-action="prevent" unspecified-parameter-action="prevent" errors-variable-name="parErrors" />`, 'Import a good OpenAPI definition so the policy knows the rules.'),
    P('validate-status-code', 'Validation', 'outbound', ALLT, 'Check the response status code against the API definition.', 'Prevents or detects undeclared status codes from the backend.', `<validate-status-code unspecified-status-code-action="prevent" errors-variable-name="statusErrors" />`, 'Leaks fewer backend surprises; map to a generic 502 in on-error.'),
    P('validate-odata-request', 'Validation', I, ALLT, 'Validate OData request syntax and limits.', 'Checks OData query options such as <code>$filter</code> and limits like <code>max-size</code>, <code>default-odata-version</code>, <code>min-odata-version</code>.', `<validate-odata-request default-odata-version="4.0" max-size="1024" />`, 'Protects OData backends from expensive queries.'),

    // ---------------------------------------------------------------- GraphQL
    P('validate-graphql-request', 'GraphQL', I, 'Classic tiers (verify v2)', 'Validate a GraphQL request against the schema and limits.', 'Checks syntax and schema, with <code>max-size</code>, <code>max-depth</code> and authorization child elements for field-level rules.', `<validate-graphql-request error-variable-name="gqlErrors" max-size="102400" max-depth="4">
  <authorize><rule path="/__*" action="reject" /></authorize>
</validate-graphql-request>`, 'Set <code>max-depth</code> to block abusive nested queries. Block introspection in production if not needed.'),
    P('set-graphql-resolver', 'GraphQL', 'backend', 'Developer, Basic, Standard, Premium (+ v2 check)', 'Define a resolver for a field in a synthetic GraphQL API.', 'Contains <code>http-data-source</code> with request/response policies for one field.', `<set-graphql-resolver parent-type="Query" field="order">
  <http-data-source>
    <http-request><set-method>GET</set-method><set-url>https://orders.contoso.com/o/@(context.Request.Body.As&lt;string&gt;())</set-url></http-request>
  </http-data-source>
</set-graphql-resolver>`, 'Resolvers can be written per field; mind the N+1 call pattern.'),
    P('http-data-source', 'GraphQL', 'backend (inside set-graphql-resolver)', 'As set-graphql-resolver', 'Configure the HTTP call (and response shaping) used by a resolver.', 'Child element/policy for a resolver defining <code>http-request</code>, optional <code>backend</code> and <code>http-response</code> mapping.', `<http-data-source>
  <http-request><set-method>GET</set-method><set-url>https://orders.contoso.com/orders</set-url></http-request>
  <http-response><set-body template="liquid">{{body.items}}</set-body></http-response>
</http-data-source>`, 'Use Liquid templates to map REST responses onto GraphQL shapes.'),
    P('publish-event', 'GraphQL', 'backend', 'As set-graphql-resolver (verify)', 'Publish an event to GraphQL subscriptions.', 'Triggers subscription events for a GraphQL API (WebSocket-based subscriptions through APIM).', `<publish-event>
  <targets><graphql-subscription id="orderUpdated" /></targets>
</publish-event>`, 'Requires a synthetic or pass-through GraphQL API with subscriptions configured.'),

    // ---------------------------------------------------------------- Dapr
    P('publish-to-dapr', 'Dapr', I, 'Self-hosted gateway only', 'Publish a message to a Dapr topic.', 'Uses the Dapr sidecar next to the self-hosted gateway; body is the message.', `<publish-to-dapr pubsub-name="pubsub" topic="orders" response-variable-name="out">@(context.Request.Body.As&lt;string&gt;())</publish-to-dapr>`, 'Not supported on the managed gateway. Needs Dapr enabled for the self-hosted gateway deployment.'),
    P('invoke-dapr-binding', 'Dapr', I, 'Self-hosted gateway only', 'Call a Dapr output binding.', 'Triggers a Dapr binding (queue, SMTP, storage) by name and operation.', `<invoke-dapr-binding name="mailer" operation="create" response-variable-name="r">@(context.Request.Body.As&lt;string&gt;())</invoke-dapr-binding>`, 'Same constraints as publish-to-dapr. Also exists: <code>send-request</code> to the sidecar as an alternative.', 'invoke-dapr-binding'),

    // ---------------------------------------------------------------- AI gateway
    P('azure-openai-token-limit', 'AI gateway', I, NOCONS, 'Limit Azure OpenAI tokens per key (tokens-per-minute) with 429 when exceeded.', 'Counts prompt (and optionally estimated) tokens and enforces <code>tokens-per-minute</code> or a <code>token-quota</code> by <code>counter-key</code>. Can add remaining-token headers.', `<azure-openai-token-limit counter-key="@(context.Subscription.Id)" tokens-per-minute="5000" estimate-prompt-tokens="false" remaining-tokens-variable-name="remainingTokens" />`, 'Newer generic llm-token-limit does the same for any OpenAI-compatible API.'),
    P('llm-token-limit', 'AI gateway', I, NOCONS, 'Token rate limit and quota for LLM APIs.', 'Generic version: <code>tokens-per-minute</code>, <code>token-quota</code> + <code>token-quota-period</code>, <code>estimate-prompt-tokens</code>, <code>retry-after-header-name</code>.', `<llm-token-limit counter-key="@(context.Request.IpAddress)" tokens-per-minute="10000" estimate-prompt-tokens="true" />`, 'Streaming responses need estimation of prompt tokens; completion tokens are counted afterwards.'),
    P('azure-openai-emit-token-metric', 'AI gateway', I, NOCONS, 'Emit token usage metrics (prompt, completion, total) with custom dimensions.', 'Sends metrics to Application Insights for cost attribution per team/app.', `<azure-openai-emit-token-metric namespace="llm">
  <dimension name="Subscription ID" />
  <dimension name="Team" value="@(context.Request.Headers.GetValueOrDefault(&quot;X-Team&quot;,&quot;none&quot;))" />
</azure-openai-emit-token-metric>`, 'Dimension count is limited (up to a few). Generic version: llm-emit-token-metric.'),
    P('llm-emit-token-metric', 'AI gateway', I, NOCONS, 'Emit token usage metrics for LLM APIs.', 'Generic version of the policy for OpenAI-compatible and Foundry inference APIs.', `<llm-emit-token-metric namespace="llm"><dimension name="API ID" /></llm-emit-token-metric>`, 'Needs Application Insights integration on the APIM instance.'),
    P('llm-content-safety', 'AI gateway', I, NOCONS, 'Check prompts with Azure AI Content Safety before reaching the model.', 'Calls a Content Safety backend; categories with thresholds (Hate, Violence, SelfHarm, Sexual), <code>shield-prompt</code> for jailbreak attempts, and <code>blocklists</code>.', `<llm-content-safety backend-id="content-safety" shield-prompt="true">
  <categories output-type="EightSeverityLevels"><category name="Hate" threshold="4" /></categories>
</llm-content-safety>`, 'Adds latency and cost per call. Needs the managed identity to have access to the Content Safety resource.'),
  ];

  BOOK.add({
    id: 'ref-apim-policies', part: 18, order: 5, icon: '📜', minutes: 50,
    title: 'API Management policy reference',
    tagline: 'Every APIM policy, where it runs, which tiers support it, with an XML example.',
    summary: 'API Management <b>policies</b> are small XML statements that run on the gateway before and after your backend is called: authenticate, limit, cache, transform, route, validate, log. This page explains how policies are organised and lists them all in the Catalog tab.',
    analogy: 'Think of airport security. Policies are the checkpoints a passenger (request) passes through: ID check (validate-jwt), baggage limit (rate-limit), a fast lane for frequent flyers (cache-lookup), and a lost-and-found desk (on-error) when something goes wrong. The flight itself is your backend.',
    points: [
      'Four sections: <b>inbound</b> (request, before backend), <b>backend</b> (the call), <b>outbound</b> (response), <b>on-error</b> (when something throws).',
      'Scopes stack: <b>global</b> &rarr; <b>product</b> &rarr; <b>API</b> &rarr; <b>operation</b>. The <code>&lt;base /&gt;</code> element says where the parent scope runs.',
      'Policy <b>expressions</b> are C# in <code>@(...)</code> or <code>@{...}</code>; only a safe subset of .NET types is allowed.',
      '<b>Named values</b> hold config and secrets (Key Vault-backed); <b>fragments</b> hold reusable policy blocks.',
      'Put authentication first and rate limiting right after it; cache lookups before expensive calls.',
      'Tier matters: Consumption and v2 tiers lack some policies. Check each catalog entry and the linked page.',
    ],
    read: [
      { h: 'Policy sections: inbound, backend, outbound, on-error', p: `
        <table><tr><th>Section</th><th>Runs</th><th>Typical policies</th></tr>
        <tr><td><code>inbound</code></td><td>When the request arrives, before the backend</td><td>validate-jwt, rate-limit, cors, set-header, rewrite-uri, cache-lookup, set-backend-service</td></tr>
        <tr><td><code>backend</code></td><td>Around the call to the backend</td><td><code>forward-request</code>, retry, set-backend-service (some)</td></tr>
        <tr><td><code>outbound</code></td><td>When the response comes back</td><td>cache-store, set-header (remove), find-and-replace, json-to-xml, validate-status-code</td></tr>
        <tr><td><code>on-error</code></td><td>If any earlier step throws or a policy fails</td><td>return-response, set-body with error text, log-to-eventhub, trace</td></tr></table>
        <p>If an error happens, APIM jumps to <b>on-error</b> and skips the rest of inbound/backend/outbound. In on-error you can read <code>context.LastError</code> (<code>Source</code>, <code>Reason</code>, <code>Message</code>, <code>Section</code>, <code>Policy</code>). An error response comes from <code>return-response</code> or a default 4xx/5xx.</p>
        <p class="note">A rejected request (e.g. rate-limit 429, validate-jwt 401) is an <b>error</b> too, so it also goes through on-error. Use that to log and shape all error bodies in one place.</p>` },
      { h: 'Scopes and the &lt;base /&gt; element', p: `
        <p>Policies can be defined at four scopes. The effective policy is built by merging them.</p>
        <table><tr><th>Scope</th><th>Applies to</th></tr>
        <tr><td>Global (all APIs)</td><td>Every request through the instance</td></tr>
        <tr><td>Product</td><td>All APIs in a product (only for requests with a subscription key of that product)</td></tr>
        <tr><td>API</td><td>All operations of one API</td></tr>
        <tr><td>Operation</td><td>One operation (for example GET /orders/{id})</td></tr></table>
        <p>In each section you write <code>&lt;base /&gt;</code> where the parent's policies should run. In <b>inbound</b> the order is global &rarr; product &rarr; API &rarr; operation; in <b>outbound</b> it is reversed. If a section has no <code>&lt;base /&gt;</code>, the parent policies are <b>not applied</b> - a common cause of "my JWT check vanished".</p>` },
      { h: 'Policy expressions and context variables', p: `
        <p>Anywhere an attribute or element value accepts an expression you can write C# 7 in <code>@(expression)</code> or a multi-statement <code>@{ ... return x; }</code>. Only an allow-listed set of .NET types is available (strings, collections, JSON.NET <code>JObject</code>, <code>XDocument</code>, <code>Regex</code>, <code>Convert</code>, <code>Guid</code>, <code>DateTime</code>, crypto helpers...). No reflection, file or network APIs.</p>
        <p>The <code>context</code> object includes:</p>
        <ul><li><code>context.Request</code> (Method, Url, Headers, Body, IpAddress, MatchedParameters)</li>
        <li><code>context.Response</code> (StatusCode, Headers, Body)</li>
        <li><code>context.Subscription</code>, <code>context.User</code>, <code>context.Product</code>, <code>context.Api</code>, <code>context.Operation</code></li>
        <li><code>context.Variables</code> (your own variables), <code>context.LastError</code>, <code>context.RequestId</code>, <code>context.Timestamp</code>, <code>context.Elapsed</code></li></ul>
        <p>Body gotcha: <code>context.Request.Body.As&lt;string&gt;(preserveContent: true)</code>. Without <code>preserveContent</code> the stream is consumed and the backend receives an empty body.</p>` },
      { h: 'Named values and Key Vault', p: `
        <p><b>Named values</b> are key/value pairs referenced as <code>{{name}}</code> inside policies: URLs, tenant IDs, headers. Types: plain, secret (encrypted, hidden), and <b>Key Vault</b> reference (APIM fetches the secret with its managed identity and refreshes about every four hours).</p>
        <ul><li>Grant the APIM identity <i>Key Vault Secrets User</i> (RBAC) on the vault.</li><li>Use named values for anything that differs per environment: backend URL, audience, allowed origins.</li><li>Do not use a named value for large data; use a cache or backend instead.</li></ul>` },
      { h: 'Policy fragments', p: `
        <p>A <b>fragment</b> is a reusable policy snippet (for example standard CORS + JWT validation + correlation id) that you insert with <code>&lt;include-fragment fragment-id="..." /&gt;</code>. Update the fragment once and every API using it changes. Fragments can contain anything valid in the section where they are used; they cannot reference <code>&lt;base /&gt;</code>.</p>` },
      { h: 'Testing and tracing', p: `
        <ul><li><b>Test console</b> in the portal: choose operation, send, and turn on <b>Trace</b> to see every policy step, variable and timing.</li>
        <li>With a subscription key you can request a trace by sending <code>Ocp-Apim-Trace: true</code> (and a trace token) if enabled; handle with care since traces expose internals.</li>
        <li><code>trace</code> policy writes your own messages into the trace.</li>
        <li>Use the VS Code <i>Azure API Management</i> extension to author and debug policies, and Application Insights / diagnostic logs for production.</li>
        <li>Keep policies in source control: export with ARM/Bicep or the APIOps toolkit.</li></ul>` },
      { h: 'Tiers and gateways: what to check', p: `
        <ul><li><b>Consumption</b>: no built-in cache, some limit/quota policies unavailable, no self-hosted gateway.</li>
        <li><b>v2 tiers (Basic v2, Standard v2, Premium v2)</b>: most policies work; some features (self-hosted gateway, some GraphQL, workspaces) differ. Always read the "supported tiers" note on the policy page.</li>
        <li><b>Self-hosted gateway</b>: some policies behave differently or are unsupported; Dapr policies only work there.</li>
        <li>Policy sets change quickly (especially AI gateway policies); the catalog entries are hedged accordingly.</li></ul>` },
    ],
    terms: [
      ['Policy', 'An XML statement executed by the gateway at a given point in the request pipeline.'],
      ['Section', 'inbound, backend, outbound or on-error: the stage in which policies run.'],
      ['Scope', 'Where a policy is attached: global, product, API or operation.'],
      ['&lt;base /&gt;', 'Placeholder that inserts the parent scope\'s policies for that section at that position.'],
      ['Policy expression', 'C# code in <code>@(...)</code> evaluated at run time with the <code>context</code> object.'],
      ['Named value', 'Reusable value referenced as <code>{{name}}</code>; can be secret or Key Vault-backed.'],
      ['Policy fragment', 'Reusable block of policy XML included with <code>include-fragment</code>.'],
      ['Subscription key', 'Key identifying a consumer of a product/API; sent in <code>Ocp-Apim-Subscription-Key</code>.'],
      ['Backend entity', 'APIM resource describing a backend URL with credentials, circuit breaker and pools.'],
      ['Self-hosted gateway', 'Container version of the gateway you run on-prem or in other clouds, managed from APIM.'],
      ['Counter key', 'Expression that decides which bucket a rate-limit-by-key / quota-by-key call is counted in.'],
      ['Token limit', 'AI gateway policy limiting tokens per minute or per period for LLM calls.'],
      ['Semantic caching', 'Caching LLM answers by prompt meaning using embeddings and vector search.'],
    ],
    links: [
      ['API Management policy reference index', 'https://learn.microsoft.com/azure/api-management/api-management-policies'],
      ['Set or edit policies', 'https://learn.microsoft.com/azure/api-management/set-edit-policies'],
      ['Policy expressions', 'https://learn.microsoft.com/azure/api-management/api-management-policy-expressions'],
      ['Named values', 'https://learn.microsoft.com/azure/api-management/api-management-howto-properties'],
      ['Policy fragments', 'https://learn.microsoft.com/azure/api-management/policy-fragments'],
      ['Error handling in policies', 'https://learn.microsoft.com/azure/api-management/api-management-error-handling-policies'],
      ['AI gateway in API Management', 'https://learn.microsoft.com/azure/api-management/genai-gateway-capabilities'],
    ],
    arch: [
      {
        id: 'policyflow', title: 'A request through the policy sections', vb: [360, 520],
        desc: 'The request enters the gateway, passes inbound policies (JWT check, rate limit), is forwarded to the backend, and the response runs the outbound policies. Any failure jumps to on-error.',
        normal: 'Normal day: requests pass JWT and rate limit, reach the backend and return through outbound.',
        zones: [{ label: 'API Management gateway', x: 8, y: 80, w: 344, h: 400, tone: 'net' }],
        nodes: [
          { id: 'src', label: 'Client', sub: 'app / browser', icon: '📱', x: 130, y: 40, kind: 'source', rate: 1.1,
            info: { what: 'A consumer calling the API with a subscription key and a bearer token.' } },
          { id: 'gw', label: 'Gateway', sub: 'request in', icon: '🚪', x: 130, y: 115, conc: 8, cap: 20,
            info: { what: 'Receives the request, matches API and operation, builds the effective policy from all scopes.', see: 'apim' } },
          { id: 'jwt', label: 'validate-jwt', sub: 'inbound', icon: '🔑', x: 130, y: 190, kind: 'sec', conc: 8, cap: 20,
            info: { what: 'Checks signature, issuer, audience and claims. Failure = 401 and jump to on-error.', breaks: ['Missing audience check lets tokens for other APIs through'] } },
          { id: 'rl', label: 'rate-limit', sub: 'inbound', icon: '⏱️', x: 130, y: 265, conc: 1, cap: 3, maxWait: 1,
            info: { what: 'Counts calls per subscription or key. Over the limit = 429 with Retry-After and jump to on-error.', breaks: ['Counter key from a spoofable header'] } },
          { id: 'fwd', label: 'forward-request', sub: 'backend', icon: '➡️', x: 130, y: 340, conc: 6, cap: 10, retries: 2, retryDelay: 1,
            info: { what: 'Sends the request to the backend with a timeout, optionally wrapped in <code>retry</code>.', how: ['Timeout shorter than client timeout'], breaks: ['No timeout: slow backend ties up gateway capacity'] } },
          { id: 'be', label: 'Backend', sub: 'API / Function', icon: '⚙️', x: 130, y: 415, kind: 'ext', conc: 6, cap: 10,
            info: { what: 'Your actual service. Errors (5xx) come back as a failed forward-request.' } },
          { id: 'out', label: 'outbound', sub: 'response', icon: '📤', x: 130, y: 485, kind: 'store', conc: 8, cap: 20,
            info: { what: 'Response policies: strip internal headers, cache-store, transform. Then the response goes to the client.' } },
          { id: 'err', label: 'on-error', sub: 'log + shape error', icon: '🧯', x: 290, y: 265, kind: 'dlq', queue: true, qmax: 30,
            info: { what: 'Runs when any policy or the backend fails. Log, add a correlation id and return a uniform error body.', how: ['<code>context.LastError</code> has Source, Reason, Message'] } },
        ],
        links: [
          { from: 'src', to: 'gw', label: 'HTTPS' },
          { from: 'gw', to: 'jwt' },
          { from: 'jwt', to: 'rl' },
          { from: 'rl', to: 'fwd' },
          { from: 'fwd', to: 'be', sync: true },
          { from: 'be', to: 'out' },
          { from: 'gw', to: 'err', label: 'error', fail: true, via: [[290, 115]] },
          { from: 'jwt', to: 'err', label: '401', fail: true, via: [[290, 190]] },
          { from: 'fwd', to: 'err', label: '5xx', fail: true, via: [[290, 340]] },
        ],
        scenarios: [
          { id: 'rate', label: 'Rate limit hit', desc: 'Traffic jumps and the rate-limit step is the bottleneck. Extra calls are rejected (429) and go to on-error.', load: 5, slow: { rl: 0.3 } },
          { id: 'badjwt', label: 'JWT invalid', desc: 'The token check fails; the request never reaches rate-limit or the backend and goes straight to on-error (401).', load: 1, down: ['rl'] },
          { id: 'backend', label: 'Backend error', desc: 'The backend is down: forward-request retries, then gives up and the request goes to on-error (502/503).', load: 1, down: ['be'] },
        ],
      },
    ],
    flows: [
      { title: 'One request, step by step', diagram: 'policyflow', desc: 'What happens in each section.', steps: [
        { t: 'Request arrives', links: ['src>gw'], nodes: ['gw'], d: 'The gateway matches API/operation and merges policies from global, product, API and operation scopes.' },
        { t: 'Authenticate', links: ['gw>jwt'], nodes: ['jwt'], d: '<code>validate-jwt</code> verifies the token. On failure APIM goes to on-error with a 401.', tip: 'Keep authentication before anything expensive.' },
        { t: 'Throttle', links: ['jwt>rl'], nodes: ['rl'], d: '<code>rate-limit-by-key</code> counts calls. Over limit gives 429 with <code>Retry-After</code>.' },
        { t: 'Forward to backend', links: ['rl>fwd', 'fwd>be'], nodes: ['fwd', 'be'], d: '<code>forward-request</code> calls the backend with a timeout; <code>retry</code> may repeat on 5xx.', warn: 'Retrying POST can duplicate work.' },
        { t: 'Outbound', links: ['be>out'], nodes: ['out'], d: 'Remove internal headers, cache-store, transform the body, then return to the client.' },
        { t: 'On error', links: ['fwd>err'], nodes: ['err'], d: 'Any failure lands in on-error: log with <code>log-to-eventhub</code> and respond with a standard error body.' },
      ] },
    ],
    quiz: [
      { q: 'A policy in the operation scope has no <base /> element. What happens to the API-level policies?', a: ['They still run first', 'They are skipped for that section', 'They run last'], c: 1, why: 'Without <base /> the parent scope policies are not applied in that section.' },
      { q: 'Which section runs when validate-jwt fails?', a: ['outbound', 'on-error', 'backend'], c: 1, why: 'A failing policy raises an error and processing jumps to on-error.' },
      { q: 'Why use preserveContent: true when reading the request body in an expression?', a: ['To speed up parsing', 'So the body is not consumed and can still be forwarded', 'To compress the body'], c: 1, why: 'Reading without it consumes the stream and the backend receives an empty body.' },
      { q: 'You need a per-user limit using a JWT claim. Which policy?', a: ['rate-limit', 'rate-limit-by-key', 'quota'], c: 1, why: 'rate-limit-by-key lets you compute the counter key from an expression.' },
      { q: 'Where should a cache-store policy be placed?', a: ['inbound', 'outbound', 'on-error'], c: 1, why: 'cache-store saves the backend response, so it belongs in outbound (cache-lookup is inbound).' },
      { q: 'Which policies only work on the self-hosted gateway?', a: ['Dapr publish-to-dapr / invoke-dapr-binding', 'validate-jwt', 'cors'], c: 0, why: 'Dapr integration needs the sidecar next to the self-hosted gateway.' },
      { q: 'What is a named value of type Key Vault?', a: ['A value copied once into APIM', 'A reference APIM resolves and refreshes using its managed identity', 'A certificate store'], c: 1, why: 'APIM fetches the secret from Key Vault with its identity and refreshes it periodically.' },
    ],
    catalog: {
      intro: 'Every API Management policy by family: access restriction, authentication, caching, cross-domain, transformation, advanced/routing, validation, GraphQL, Dapr and the AI gateway. Each card lists the sections where it is allowed, tier support, an XML example and tips. <code>&lt;base /&gt;</code> is included as a reminder though it is not a policy.',
      groupBy: 'cat', filters: ['cat'], filterLabels: { cat: 'Category' },
      fields: [['purpose', 'What it does'], ['sections', 'Allowed sections'], ['tiers', 'Tiers'], ['tips', 'Tips & limits']],
      note: 'Tier and section support changes with releases (especially v2 tiers and AI gateway policies). Entries marked "verify" were not confirmed for every tier. Open the linked Learn page for the authoritative table and full attribute list.',
      items: items,
    },
  });

  BOOK.extend('apim', { related: ['ref-apim-policies'] });
})();
