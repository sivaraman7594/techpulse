(function () {
// ============================================================ Part 18 Reference: integration
// Catalog helper. c(name, cat, type, plans, short, purpose, triggers, actions, auth, onprem, tips, slug)
var BASE = 'https://learn.microsoft.com/connectors/';
var REF = 'https://learn.microsoft.com/connectors/connector-reference/connector-reference-logicapps-connectors';
var CONN = [];
function c(name, cat, type, plans, short, purpose, triggers, actions, auth, onprem, tips, slug) {
  CONN.push({
    name: name, short: short, cat: cat, type: type, plans: plans, purpose: purpose,
    triggers: triggers && triggers.length ? triggers : ['None (actions only)'],
    actions: actions, auth: auth, onprem: onprem, tips: tips,
    link: slug ? (BASE + slug + '/') : REF
  });
}
var B = 'Built-in', BS = 'Built-in (Standard service provider)', MS = 'Managed – Standard', ME = 'Managed – Enterprise', TP = 'Premium-certified third party', CU = 'Custom';
var BOTH = 'Both', STD = 'Standard', CON = 'Consumption';
var NOAUTH = 'None. Runs inside the workflow engine.';
var NO = 'No';
var OAUTH = 'OAuth 2.0 sign-in (user or service account)';

// ---------------------------------------------------------------- Core built-in
var K = 'Core built-in';
c('Recurrence', K, B, BOTH, 'Trigger that fires on a fixed schedule (every N seconds to months).',
  'Starts a workflow on a clock: every 5 minutes, daily at 02:00 IST, first of the month. Needs no external system.',
  ['<b>Recurrence</b> (interval, frequency, start time, time zone, at-these-hours / at-these-minutes / on-these-days)'],
  ['n/a – it is a trigger'], NOAUTH, NO,
  'Set the <b>time zone</b> explicitly (default is UTC). A schedule trigger does not start a new run while its previous run is still going only if you turn on concurrency limit 1. Minimum useful interval is about a few seconds; Consumption bills each run.', '');
c('Sliding Window', K, B, CON, 'Schedule trigger that never skips a time slice, even after downtime.',
  'Like Recurrence but each run receives a window start and end time. If the workflow was off or delayed, missed windows are caught up so you can process data slice by slice.',
  ['<b>Sliding Window</b> (interval, frequency, delay, start time)'],
  ['n/a – it is a trigger'], NOAUTH, NO,
  'Use <code>triggerOutputs()[\'windowStartTime\']</code> and <code>windowEndTime</code> in queries. Catch-up runs can burst after an outage; limit concurrency. Not available as a built-in in every plan – check the plan you use.', '');
c('Delay', K, B, BOTH, 'Pauses the run for a set time.',
  'Wait a fixed time (seconds to days) before the next action, for example give a downstream system 10 minutes to finish.',
  [], ['<b>Delay</b> (count + unit)'], NOAUTH, NO,
  'The run stays "Running" while it waits. Total run duration is capped (about 90 days by default). Cheap on Consumption (one action).', '');
c('Delay until', K, B, BOTH, 'Pauses until a specific date and time.',
  'Wait until an absolute timestamp, such as "next business day 09:00".',
  [], ['<b>Delay until</b> (timestamp, ISO 8601)'], NOAUTH, NO,
  'Compute the timestamp with <code>addDays</code>, <code>startOfDay</code> or <code>convertTimeZone</code>. If the time is in the past the workflow continues at once.', '');
c('Request', K, B, BOTH, 'Trigger: gives your workflow an HTTPS endpoint (webhook-style).',
  'The most-used trigger. Exposes a callback URL with a SAS signature. Any system can POST JSON to start the workflow. Pair with a Response action for request/response behaviour.',
  ['<b>When an HTTP request is received</b> (optional JSON schema, method)', '<b>When a Teams/Chat style request</b> (Standard, conversational / agent workflows; preview)'],
  ['n/a – it is a trigger'], 'URL contains a SAS key (<code>sig=</code>). Optionally restrict callers by IP and require OAuth (Microsoft Entra) via authorization policies.', NO,
  'Synchronous responses must be sent within about 2 minutes on Consumption (about 230 seconds idle limit on Standard) or the caller gets 504. Treat the full URL as a secret. Put APIM in front for real clients.', '');
c('Response', K, B, BOTH, 'Sends the HTTP answer back to the caller of a Request trigger.',
  'Return status code, headers and body to whoever called the Request trigger. Without it, the caller receives a plain 202 Accepted.',
  [], ['<b>Response</b> (status code, headers, body)'], NOAUTH, NO,
  'Only valid in workflows that start with a Request (or HTTP webhook) trigger. For long jobs, return 202 early and use a callback pattern. Response ends the synchronous wait but later actions still run.', '');
c('HTTP', K, B, BOTH, 'Call any REST endpoint, or poll one as a trigger.',
  'Universal escape hatch: when no connector exists, call the API directly (GET, POST, PUT, PATCH, DELETE). Also available as a polling trigger.',
  ['<b>HTTP</b> (polling trigger on a recurrence)'], ['<b>HTTP</b> (method, URI, headers, queries, body, authentication, retry policy)'],
  'None, Basic, Client certificate, Active Directory OAuth, Raw header, Managed identity (system or user-assigned).', 'No (public endpoints; use Standard VNet integration for private ones)',
  'Outbound timeout is about 2 minutes per call on Consumption; use the async pattern (202 + Location header) for longer jobs. Default retry policy is 4 retries with exponential back-off; set it explicitly. Response size and message limits apply (about 100 MB, chunking available).', '');
c('HTTP Webhook', K, B, BOTH, 'Subscribe to a callback and wait until the other system calls back.',
  'Trigger or action that registers a callback URL with a remote API (subscribe) and unregisters when done. Good for long-running external jobs and approvals.',
  ['<b>HTTP Webhook</b> (subscribe URI, unsubscribe URI)'], ['<b>HTTP Webhook</b> (waits for callback)'],
  'Same options as HTTP (Basic, certificate, Microsoft Entra OAuth, managed identity).', NO,
  'The remote API must support subscribe/unsubscribe semantics and call the <code>@listCallbackUrl()</code> address. If the callback never comes, the run waits until its timeout (up to the run duration limit).', '');
c('HTTP + Swagger', K, B, CON, 'Call an API described by an OpenAPI (Swagger) file.',
  'Point to a Swagger URL and Logic Apps builds a friendly action with typed inputs and outputs, without writing a custom connector.',
  ['<b>HTTP + Swagger</b> (polling trigger)'], ['<b>HTTP + Swagger</b>'],
  'Same as HTTP.', NO,
  'The Swagger document must be reachable by Logic Apps and CORS-enabled for the designer. For repeated use across many workflows, create a custom connector. Check availability in Standard.', '');
c('Workflow operations (Call workflow)', K, B, BOTH, 'Call another workflow as a child.',
  'Break big flows into reusable pieces. Consumption: action "Logic Apps – Choose a Logic Apps workflow". Standard: "Invoke a workflow in this workflow app" (same app, in-process and fast).',
  ['<b>When a HTTP request is received</b> in the child (child must start with Request trigger)'], ['<b>Invoke a workflow in this workflow app</b> (Standard)', '<b>Choose a Logic Apps workflow</b> (Consumption)'],
  'Managed in-platform. Caller identity is the workflow\'s own access key.', NO,
  'Child must have a Request trigger. Parent waits for the Response action; a child that never responds blocks the parent until timeout. Pass correlation IDs for tracing.', '');
c('Azure Functions', K, B, BOTH, 'Call an HTTP-triggered Azure Function.',
  'Run custom code that is too big for Inline Code: call a Function in your subscription from the designer.',
  [], ['<b>Choose an Azure function</b> (Consumption)', 'Call as an HTTP action with managed identity (Standard)'],
  'Function key, or Microsoft Entra authentication with managed identity.', 'No (Function can use VNet integration)',
  'Function must be HTTP-triggered. Request timeout is about 230 seconds at the platform edge. Use durable pattern + callback for long work.', '');
c('Azure API Management', K, B, CON, 'Call an API exposed in your APIM instance.',
  'Pick an APIM service and API from a list and call its operations without typing URLs. Subscription key is added for you.',
  ['<b>API Management trigger</b> (call APIM-hosted API as a webhook)'], ['<b>Choose an Azure API Management action</b>'],
  'APIM subscription key.', 'No (APIM can reach private back ends)',
  'In Standard, call APIM with the HTTP action instead. Good place to apply throttling and auth policies in front of Logic Apps endpoints.', '');
c('Azure App Services', K, B, CON, 'Call an API App or Web App that has Swagger.',
  'Select a web app in your subscription that publishes a Swagger file and call its operations.',
  [], ['<b>Choose an Azure App Services action</b>'], 'App-level authentication configured on the App Service.', NO,
  'Legacy-style option. For new work, call the app with the HTTP action and managed identity.', '');
c('Condition', K, B, BOTH, 'If / else branch.', 'Run one set of actions when a test is true and another when false. Equivalent to <code>if()</code> in code.',
  [], ['<b>Condition</b> (and / or groups; or advanced mode with an expression)'], NOAUTH, NO,
  'Compare types carefully: a string "10" is not equal to number 10 in many cases. Nesting deeper than 8 levels is not allowed (nesting limit). Use <b>Switch</b> for many cases.', '');
c('Switch', K, B, BOTH, 'Multi-way branch on one value.', 'Pick one branch out of several by matching a value (for example <code>status</code>), with a Default branch.',
  [], ['<b>Switch</b> (on value, cases, default)'], NOAUTH, NO,
  'Case matching is exact (case-insensitive for strings in most cases; verify). Up to about 25 cases per switch.', '');
c('For each', K, B, BOTH, 'Loop over an array.', 'Run actions once per item. Items can run in parallel (concurrency 1–50, default 20 when enabled).',
  [], ['<b>For each</b> (array, concurrency control)'], NOAUTH, NO,
  'Array limit about 100,000 items per loop. Set concurrency to 1 when order matters. Variables are unsafe in parallel loops (use <code>Compose</code> / <code>Select</code> instead). Prefer <b>Select</b> / <b>Filter array</b> when no side effects are needed.', '');
c('Until', K, B, BOTH, 'Loop until a condition becomes true.', 'Repeat actions until a test passes, for polling a status. Always has a count and a timeout limit.',
  [], ['<b>Until</b> (condition, count, timeout)'], NOAUTH, NO,
  'Default limits are 60 iterations or 1 hour (ISO 8601 <code>PT1H</code>), whichever first; the maximum count is 5,000 on Consumption. Add a <b>Delay</b> inside to avoid hammering APIs.', '');
c('Scope', K, B, BOTH, 'Group actions together.', 'Wrap several actions so you can handle their success or failure as a block (try/catch pattern with run-after).',
  [], ['<b>Scope</b>'], NOAUTH, NO,
  'The scope\'s status is the worst status of its children. Use <code>result(\'Scope_Name\')</code> in the catch scope to read errors. Scopes count toward nesting limits.', '');
c('Terminate', K, B, BOTH, 'End the run with a chosen status.', 'Stop the workflow now and mark the run Succeeded, Failed or Cancelled (with code and message).',
  [], ['<b>Terminate</b> (status, error code, message)'], NOAUTH, NO,
  'Use in catch scopes so alerts see "Failed" runs. Terminate with "Succeeded" hides real errors if used carelessly.', '');
c('Parallel branches and run after', K, B, BOTH, 'Control-flow features, not separate connectors.', 'Click "+" beside an action to add a parallel branch. Run-after settings let an action run when the previous one Succeeded, Failed, Skipped or Timed out.',
  [], ['Parallel branch', 'Configure run after'], NOAUTH, NO,
  'Parallel branches share the run but variables are not thread-safe across them. Default run-after is Succeeded only, so errors stop the chain unless you add failure paths.', '');
c('Compose', K, B, BOTH, 'Evaluate an expression or hold a value.', 'Store the result of an expression for reuse; also the standard way to debug (outputs show in run history).',
  [], ['<b>Compose</b> (inputs)'], NOAUTH, NO,
  'Compose outputs are visible in run history; hide secrets with secure outputs on the action. Cheapest way to reshape data.', '');
c('Parse JSON', K, B, BOTH, 'Turn JSON text into typed tokens.', 'Provide a schema (or paste a sample payload to generate one) so later actions can pick fields from a list.',
  [], ['<b>Parse JSON</b> (content, schema)'], NOAUTH, NO,
  'Strict schema with <code>required</code> fields fails the run if a field is missing; relax the schema or use <code>?[\'field\']</code> in expressions for optional fields. Not needed if you only use expressions.', '');
c('Select', K, B, BOTH, 'Map (transform) an array.', 'Reshape each item: rename fields, build new objects, or project a single value. Equivalent to <code>map()</code>.',
  [], ['<b>Select</b> (from, map)'], NOAUTH, NO,
  'Far faster than For each with Compose. Output is an array. A text-mode map yields array of strings.', '');
c('Filter array', K, B, BOTH, 'Keep items that match a condition.', 'Return only matching items of an array.',
  [], ['<b>Filter array</b> (from, condition)'], NOAUTH, NO,
  'Result is an array even for one match; use <code>first()</code> to get it. Case-sensitive comparison for strings unless you wrap with <code>toLower()</code>.', '');
c('Join', K, B, BOTH, 'Join array items into one string.', 'Combine array items with a separator, for example to make a comma-separated list for an e-mail.',
  [], ['<b>Join</b> (from, join with)'], NOAUTH, NO,
  'Works on arrays of strings; Select first to extract a field.', '');
c('Create CSV table', K, B, BOTH, 'Array of objects to CSV text.', 'Convert an array to CSV text with a header row. Choose automatic or custom columns.',
  [], ['<b>Create CSV table</b>'], NOAUTH, NO,
  'Values containing commas are quoted. For other delimiters or full control, build text with Select + Join.', '');
c('Create HTML table', K, B, BOTH, 'Array of objects to an HTML table.', 'Create an HTML table string, handy in HTML e-mail bodies.',
  [], ['<b>Create HTML table</b>'], NOAUTH, NO,
  'Output has no styling; add CSS inline in the e-mail. Large tables make large e-mails.', '');
c('Variables', K, B, BOTH, 'Initialize, set, increment, decrement, append.', 'Hold mutable state during a run: counters, flags, accumulators. Types: Boolean, Integer, Float, String, Array, Object.',
  [], ['<b>Initialize variable</b>', '<b>Set variable</b>', '<b>Increment variable</b>', '<b>Decrement variable</b>', '<b>Append to string variable</b>', '<b>Append to array variable</b>'], NOAUTH, NO,
  'Initialize only at top level (not inside a loop, condition or scope). Not safe inside parallel For each; set concurrency to 1. Each variable action is billed as an action on Consumption.', '');
c('Date Time', K, B, BOTH, 'Date and time helper actions.', 'Do date arithmetic without writing expressions.',
  [], ['<b>Add to time</b>', '<b>Subtract from time</b>', '<b>Convert time zone</b>', '<b>Current time</b>', '<b>Get future time</b>', '<b>Get past time</b>'], NOAUTH, NO,
  'Time zone names are Windows names such as <code>India Standard Time</code> (UTC+05:30, no daylight saving).', '');
c('Inline Code (JavaScript)', K, B, BOTH, 'Run a short JavaScript snippet in the workflow.', 'Transform data when expressions get unreadable: loops, regex, math. Access earlier outputs through the <code>workflowContext</code> object.',
  [], ['<b>Execute JavaScript Code</b>'], NOAUTH, NO,
  'Short execution time budget (about 5 seconds on Consumption), limited Node.js features, no network or npm packages. On Consumption it needs an <b>integration account</b> linked to the app. For anything heavy use an Azure Function.', '');
c('Inline Code (C# script)', K, B, STD, 'Run C# script in a Standard workflow.', 'Write C# (.csx) code that reads trigger and action outputs and returns a value.',
  [], ['<b>Execute CSharp Script Code</b>'], NOAUTH, NO,
  'Standard only. Script runs in the app host (same compute). Keep it quick; heavy code belongs in a Function. Keep inline code out of hot loops.', '');
c('Inline Code (PowerShell)', K, B, STD, 'Run PowerShell in a Standard workflow.', 'Run short PowerShell (Azure PowerShell modules available) in the workflow host.',
  [], ['<b>Execute PowerShell Code</b>'], NOAUTH, NO,
  'Standard only and may be in preview in some regions; first run is slow (cold start of the PowerShell runtime). Verify current status before relying on it.', '');
c('Batch', K, B, CON, 'Collect messages and release them as a group.', 'Two workflows work together: a batch receiver (trigger) and senders that add messages to it, released by count or schedule.',
  ['<b>Batch messages</b> (release criteria: message count, size, schedule)'], ['<b>Send messages to batch</b>'], NOAUTH, NO,
  'Batch is a Consumption feature; in Standard use a queue or Service Bus session instead. Sender and receiver must be in the same region and subscription.', '');
c('Flat File', K, B, BOTH, 'Decode and encode positional / delimited text.', 'Convert flat files to XML and back using an XSD with flat-file annotations.',
  [], ['<b>Flat File Decoding</b>', '<b>Flat File Encoding</b>'], 'Schema from an Integration Account (Consumption) or local artifacts (Standard).', NO,
  'Schemas need flat-file annotations (made in BizTalk / Visual Studio tooling). Large files: use chunking or process in batches.', '');
c('XML operations', K, B, BOTH, 'Transform and validate XML.', 'Transform with XSLT maps, validate against XSD, compose or parse XML with a schema.',
  [], ['<b>Transform XML</b>', '<b>XML Validation</b>', '<b>Compose XML with schema</b>', '<b>Parse XML with schema</b>'], 'Maps and schemas from an Integration Account (Consumption) or the Artifacts folder (Standard).', NO,
  'XSLT 1.0 maps are best supported; extension objects and large documents have size limits (maps/schemas are limited in size – about 8 MB for artifacts in basic accounts; check the limits page).', '');
c('Liquid', K, B, BOTH, 'Transform with Liquid templates.', 'Convert JSON to JSON, JSON to text, XML to JSON, XML to text using DotLiquid templates.',
  [], ['<b>Transform JSON to JSON</b>', '<b>Transform JSON to Text</b>', '<b>Transform XML to JSON</b>', '<b>Transform XML to Text</b>'], 'Templates stored in an Integration Account (Consumption) or as files in the Standard app.', NO,
  'DotLiquid syntax, not the Shopify one: some filters differ and names are in CamelCase. Test templates with sample data first.', '');
c('Data Mapper (XSLT)', K, B, STD, 'Visual mapping in VS Code for Standard.', 'Design source-to-target maps visually; it generates XSLT and runs it with the <b>Transform using Data Mapper XSLT</b> action.',
  [], ['<b>Transform using Data Mapper XSLT</b>'], 'Maps are files in the Standard project.', NO,
  'Authoring happens in VS Code (Azure Logic Apps (Standard) extension). Maps deploy with the app, no Integration Account needed.', '');
c('Chunk text / Parse a document', K, B, STD, 'Document helpers for AI (RAG) workflows.', 'Split text into chunks and parse documents (PDF, Word and others) so you can send them to Azure AI Search or Azure OpenAI.',
  [], ['<b>Parse a document</b>', '<b>Chunk text</b>'], NOAUTH, NO,
  'AI features in Standard evolve quickly (preview labels common). Check current availability and tokenizer choices on Learn.', '');
c('Agent loop (Standard AI agents)', K, B, STD, 'Conversational and autonomous agent workflows.', 'In Standard you can build a workflow whose "Agent" action uses an Azure OpenAI model plus tools (other actions) to decide steps itself.',
  ['<b>When a chat message is received</b> (conversational)', 'Any trigger (autonomous)'], ['<b>Agent</b> (model, instructions, tools)'], 'Model connection (Azure OpenAI key or managed identity).', NO,
  'New capability (announced 2025, preview at the time of writing – verify status). Costs follow model tokens plus workflow executions. Always add guard rails and approvals for write actions.', '');

// ---------------------------------------------------------------- B2B
K = 'B2B & EDI';
c('Integration account artifact lookup', K, B, CON, 'Read schemas, maps and agreements from an integration account.', 'Look up an artifact (map, schema, partner, agreement) by name for use in later actions.',
  [], ['<b>Integration Account Artifact Lookup</b>'], 'Integration account link (access key stored in the Logic App).', NO,
  'Needs an Integration Account (Basic, Standard or Premium SKU, billed per hour). In Standard workflows maps and schemas are normally local files.', '');
c('AS2 (v2)', K, B, BOTH, 'Secure B2B messaging over HTTP (AS2).', 'Receive and send EDI or other business documents with signing, encryption and MDN receipts (acknowledgements).',
  ['<b>When an HTTP request is received</b> then <b>AS2 Decode</b>'], ['<b>AS2 Decode</b>', '<b>AS2 Encode</b>'], 'Partner certificates and agreement in the Integration Account.', NO,
  'Needs trading-partner agreements and certificates; test MDN handling with every partner. AS2 (v1) managed connector is deprecated – use v2.', '');
c('X12', K, B, BOTH, 'US EDI standard (ANSI X12).', 'Decode, encode and validate X12 interchanges (850, 810, 856, 997 and more) against schemas.',
  [], ['<b>X12 Decode</b>', '<b>X12 Encode</b>', '<b>Batch encode</b> / <b>Batch X12</b>'], 'Integration account (partners, agreements, schemas).', NO,
  'Control numbers must be unique per partner. Large interchanges: enable splitting. Keep schemas versioned.', '');
c('EDIFACT', K, B, BOTH, 'International EDI standard (UN/EDIFACT).', 'Decode, encode, validate EDIFACT interchanges (ORDERS, INVOIC, DESADV …).',
  [], ['<b>EDIFACT Decode</b>', '<b>EDIFACT Encode</b>', '<b>Batch EDIFACT</b>'], 'Integration account.', NO,
  'Same agreement model as X12. Acknowledgement (CONTRL) handling is configured in the agreement.', '');
c('RosettaNet', K, ME, CON, 'High-tech supply-chain PIP messages.', 'Process RosettaNet partner interface processes (PIPs) with an Integration Account.',
  ['<b>RosettaNet PIP triggers</b>'], ['<b>RosettaNet Encode / Decode</b>'], 'Integration account.', NO,
  'Niche and available mainly with Consumption workflows. Check current availability before design.', '');
c('SWIFT (MT messages)', K, B, BOTH, 'Banking SWIFT MT message encode/decode.', 'Encode and decode SWIFT MT messages with validation, used in financial messaging flows.',
  [], ['<b>SWIFT Encode</b>', '<b>SWIFT Decode</b>'], 'Integration account (schemas).', NO,
  'Requires the SWIFT schemas and license from SWIFT. Often paired with the AS2 / MQ connectors. Verify plan availability.', '');
c('Integration account (trading partners)', K, B, BOTH, 'Not a connector: the store for B2B artifacts.', 'Holds partners, agreements, schemas, maps, certificates and assemblies shared by workflows.',
  [], ['Linked to the Logic App; used by AS2 / X12 / EDIFACT / XML actions'], 'Access key / managed identity link.', NO,
  'Free, Basic, Standard SKUs; Premium is retired in newer wording (check). Link only accounts in the same region and subscription.', '');
c('BizTalk Server', K, ME, BOTH, 'Call a BizTalk Server on-premises.', 'Receive messages from and send messages to BizTalk receive/send ports through the on-premises data gateway.',
  ['<b>Receive message from BizTalk</b>'], ['<b>Send message to BizTalk</b>'], 'Gateway and BizTalk account.', 'Yes – on-premises data gateway',
  'Useful in step-wise migration off BizTalk. Verify support status of your BizTalk version.', 'biztalk');
c('HL7 / MLLP (via BizTalk or partners)', K, ME, BOTH, 'Healthcare HL7 v2 messaging – verify path.', 'Process HL7 v2 messages. Logic Apps does not ship a single native HL7 action set; solutions use the MLLP adapter on BizTalk Server, partner components, or custom code.',
  [], ['Via BizTalk, Function or third-party'], 'Depends on component.', 'Often yes',
  'Treat as a design item, not a connector click. Verify current options on Learn. (Health data may also use Azure Health Data Services.)', '');
//__P2__

// ---------------------------------------------------------------- Standard service-provider built-ins
K = 'Standard built-in';
var MI = 'Connection string, or Microsoft Entra managed identity (recommended), or service principal';
var VN = 'No – reach private systems with VNet integration / private endpoints';
c('Azure Service Bus (built-in)', K, BS, STD, 'Queues and topics, running in your app.', 'Send, receive, peek and manage messages in Service Bus queues and topic subscriptions from inside the Standard runtime.',
  ['<b>When messages are available in a queue / topic subscription</b> (auto-complete or peek-lock)'], ['<b>Send message</b>', '<b>Complete / abandon / dead-letter message</b>', '<b>Renew lock</b>', '<b>Receive messages</b>', '<b>Get message (deferred)</b>', '<b>Schedule message</b>'], MI, VN,
  'Supports sessions and peek-lock. Lock duration vs workflow run time is the classic duplicate cause. Throughput scales with the app, not with per-connection managed limits.', 'servicebus');
c('Azure Event Hubs (built-in)', K, BS, STD, 'Stream events in and out.', 'Read events from an Event Hub with checkpointing and send events.',
  ['<b>When events are available in Event Hub</b> (batch trigger)'], ['<b>Send event</b>', '<b>Get events</b>'], MI, VN,
  'Trigger processes batches; the checkpoint is stored in the app storage account. Match instance count to partitions for parallelism.', 'eventhubs');
c('Azure Blob Storage (built-in)', K, BS, STD, 'Read and write blobs in-process.', 'Create, read, list, delete and copy blobs; trigger when a blob is added.',
  ['<b>When a blob is added or updated</b>'], ['<b>Read blob content</b>', '<b>Upload blob</b>', '<b>List blobs</b>', '<b>Delete blob</b>', '<b>Generate SAS URL</b>', '<b>Check if blob exists</b>'], MI, VN,
  'The trigger polls and compares timestamps; for event-driven starts use Event Grid. Large blob content: stream to the next action instead of holding in memory.', 'azureblob');
c('Azure Queue Storage (built-in)', K, BS, STD, 'Simple storage queues.', 'Put and get messages on Azure Storage queues.',
  ['<b>When there are messages in a queue</b>'], ['<b>Put a message on a queue</b>', '<b>Get messages</b>', '<b>Delete message</b>'], MI, VN,
  'Message size up to 64 KB, no built-in dead-letter queue. Use Service Bus when you need DLQ or topics.', 'azurequeues');
c('Azure Table Storage (built-in)', K, BS, STD, 'Key-value rows in Storage tables.', 'Insert, merge, replace, query and delete entities in Table Storage.',
  [], ['<b>Insert entity</b>', '<b>Get entity</b>', '<b>Query entities</b>', '<b>Upsert / merge entity</b>', '<b>Delete entity</b>'], MI, VN,
  'PartitionKey + RowKey design drives speed. A good place for idempotency keys and run state.', 'azuretables');
c('Azure Files (built-in)', K, BS, STD, 'Azure file shares.', 'Read and write files on Azure Files shares.',
  [], ['<b>Get file content</b>', '<b>Create file</b>', '<b>List files</b>', '<b>Delete file</b>'], 'Storage account key or identity', VN,
  'Good when an on-prem job already drops files on an SMB share mounted in Azure.', 'azurefile');
c('Azure Cosmos DB (built-in)', K, BS, STD, 'Documents in Cosmos DB (NoSQL API).', 'Read, query and upsert JSON documents, and react to the change feed.',
  ['<b>When a document is created or modified</b> (change feed)'], ['<b>Create or update document</b>', '<b>Read document</b>', '<b>Query documents</b>', '<b>Delete document</b>'], MI, VN,
  'Mind RU/s cost on queries. Change-feed trigger needs a lease container.', 'documentdb');
c('SQL Server (built-in)', K, BS, STD, 'SQL Server, Azure SQL, Managed Instance.', 'Run queries and stored procedures and react to row changes, inside the workflow engine (no gateway needed on VNet).',
  ['<b>When a row is inserted / modified</b> (needs change tracking)'], ['<b>Execute query</b>', '<b>Execute stored procedure</b>', '<b>Get rows</b>', '<b>Insert row</b>', '<b>Update row</b>', '<b>Delete rows</b>'], 'SQL auth, Windows auth, or managed identity (Entra) for Azure SQL', 'Reaches on-prem SQL through VNet / ExpressRoute / VPN, not a gateway',
  'Parameterize queries to avoid injection. Use stored procedures for multi-statement logic.', 'sql');
c('IBM MQ (built-in)', K, BS, STD, 'IBM MQ queues from Standard.', 'Browse, receive and send messages on IBM MQ queue managers directly over TCP/IP.',
  ['<b>When a message is available in a queue</b>'], ['<b>Send message</b>', '<b>Receive message</b>', '<b>Browse messages</b>'], 'MQ user and password (TLS supported)', 'Needs network path to MQ (VNet/VPN); no gateway',
  'Requires MQ server 8.0 or newer (verify). Use TLS and CCDT or direct host settings. Unit-of-work handling matters for exactly-once.', 'mq');
c('IBM DB2 (built-in)', K, BS, STD, 'Db2 queries from Standard.', 'Run SQL against IBM Db2 for LUW, z/OS or i via the built-in provider.',
  [], ['<b>Execute query</b>', '<b>Get tables</b>', '<b>Insert / update / delete row</b>'], 'Db2 user and password', 'No gateway; needs network path',
  'Package/collection names matter on z/OS. Test with real data volumes.', 'db2');
c('IBM Host File (built-in)', K, BS, STD, 'Mainframe host files (via HIS).', 'Parse and generate fixed-width host files with a schema (HIDX) from the Host Integration Designer.',
  [], ['<b>Parse Host File Content</b>', '<b>Generate Host File Content</b>'], NOAUTH, NO,
  'Needs a schema made in the Host Integration Designer XT tool. Useful for mainframe COBOL copybook records.', '');
c('IBM CICS / IMS / 3270 (built-in)', K, BS, STD, 'Mainframe transaction connectors (verify status).', 'Call CICS programs, IMS transactions and 3270 screens using Host Integration Server style definitions. Some of these are new built-ins in Standard.',
  [], ['<b>Call a CICS program</b>', '<b>Call an IMS transaction</b>', '<b>Run 3270 screen navigation</b>'], 'Host credentials / TLS', 'No gateway; needs private network to the mainframe',
  'Availability and preview status of each mainframe operation varies. Confirm on the connector reference before committing.', '');
c('SAP (built-in)', K, BS, STD, 'SAP via RFC / BAPI / IDoc, in-process.', 'Call BAPIs and RFCs, send and receive IDocs, using the SAP .NET connector libraries inside the app.',
  ['<b>When a message is received from SAP</b>'], ['<b>Call BAPI / RFC</b>', '<b>Send IDoc</b>', '<b>Get IDoc status</b>', '<b>Commit / rollback BAPI transaction</b>'], 'SAP user and password, or SNC', 'No gateway; needs private network path to SAP',
  'You must install SAP NCo libraries into the app (licensed from SAP). Use stateful sessions when you chain BAPI then commit.', 'sap');
c('JDBC (built-in)', K, BS, STD, 'Generic JDBC database access (preview/new).', 'Query databases that have a JDBC driver, from Standard workflows.',
  [], ['<b>Execute query</b>'], 'DB user and password', NO,
  'Newer built-in; check current status and supported driver list.', '');
c('SFTP (built-in)', K, BS, STD, 'SFTP over SSH in-process.', 'List, get, put, rename and delete files on SFTP servers; trigger when files arrive.',
  ['<b>When a file is added or modified</b>'], ['<b>Get file content</b>', '<b>Upload file content</b>', '<b>List files and subfolders</b>', '<b>Delete file</b>', '<b>Rename file</b>'], 'Username + password or private key', 'No gateway; the app\'s outbound IP must be allowed by the partner',
  'Static outbound IP via NAT gateway when partner whitelists. Folder polling cost grows with file count.', 'sftpwithssh');
c('FTP (built-in)', K, BS, STD, 'FTP / FTPS from Standard.', 'Read and write files on FTP servers.',
  ['<b>When a file is added or modified</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>List files</b>'], 'Username + password', NO,
  'Prefer SFTP or FTPS; plain FTP sends credentials in clear text.', 'ftp');
c('SMTP (built-in)', K, BS, STD, 'Send e-mail from any SMTP server.', 'Send mail through your own relay or a provider such as SendGrid SMTP.',
  [], ['<b>Send email</b>'], 'SMTP user and password', NO,
  'Port 25 outbound is blocked in Azure for many subscriptions; use 587 / 465.', 'smtp');
c('File System (built-in)', K, BS, STD, 'Files on a local or mounted path.', 'Read and write files on a path reachable by the app (for example Azure Files mount or on-prem share through VNet).',
  [], ['<b>Get file content</b>', '<b>Create file</b>', '<b>List files</b>'], 'Share credentials', 'Via VNet / VPN to the file server',
  'Path-based; watch for locking and partial files being written.', 'filesystem');
c('Azure Key Vault (built-in)', K, BS, STD, 'Read secrets and keys.', 'Get secrets, encrypt and decrypt with keys inside a workflow.',
  [], ['<b>Get secret</b>', '<b>Get secret versions</b>', '<b>Encrypt data with key</b>', '<b>Decrypt data with key</b>', '<b>Sign / verify with key</b>'], 'Managed identity (needs Key Vault Secrets User role)', VN,
  'Secure the action outputs so the secret does not appear in run history.', 'keyvault');
c('Azure AI Search (built-in)', K, BS, STD, 'Index and query documents.', 'Add or update documents in a search index and run vector or keyword queries (RAG scenarios).',
  [], ['<b>Index a document</b>', '<b>Index multiple documents</b>', '<b>Search vectors</b>', '<b>Search documents</b>', '<b>Delete document</b>'], 'Admin key or managed identity', VN,
  'Pair with Azure OpenAI embeddings. Index schema must exist first.', '');
c('Azure OpenAI (built-in)', K, BS, STD, 'Chat completions and embeddings.', 'Call Azure OpenAI deployments from the workflow.',
  [], ['<b>Get chat completions</b>', '<b>Get an embedding</b>', '<b>Get multiple embeddings</b>'], 'API key or managed identity (Cognitive Services OpenAI User role)', VN,
  'Quota (tokens per minute) per deployment causes 429; use retry with back-off. Never log prompts that contain personal data.', 'azureopenai');
c('Azure Automation (built-in)', K, BS, STD, 'Run runbooks.', 'Start Automation runbooks and read job status/output (verify built-in availability for your region).',
  [], ['<b>Create job</b>', '<b>Get job</b>', '<b>Get job output</b>'], 'Managed identity', VN,
  'Runbooks are asynchronous; poll with Until or wait for a webhook callback.', 'azureautomation');
c('Azure Event Grid Publisher (built-in)', K, BS, STD, 'Publish events.', 'Send events to an Event Grid topic or domain.',
  [], ['<b>Publish event</b>'], 'Topic key or managed identity (EventGrid Data Sender)', VN,
  'Receive Event Grid events with the Request trigger plus validation handshake or the managed Event Grid trigger.', 'azureeventgrid');
c('Azure Data Lake / ADLS Gen2 (via Blob built-in)', K, BS, STD, 'Hierarchical namespace storage.', 'Use the Blob built-in against a Storage account with hierarchical namespace for data-lake folders.',
  [], ['Same as Azure Blob Storage built-in'], MI, VN, 'The legacy Data Lake Storage Gen1 service is retired; do not design with it.', '');
c('MQTT (built-in, verify)', K, BS, STD, 'MQTT publish/subscribe (new, verify).', 'IoT style messaging for Standard workflows. Verify if available in your region before use.',
  ['<b>When a message arrives on a topic</b>'], ['<b>Publish message</b>'], 'Broker credentials / certificates', 'Via VNet',
  'Listed because it has appeared in Standard previews. Treat as unconfirmed.', '');

// ---------------------------------------------------------------- Azure managed connectors
K = 'Azure';
function az(name, short, purpose, trig, act, auth, tips, slug, type) {
  c(name, K, type || MS, BOTH, short, purpose, trig, act, auth, NO, tips, slug);
}
var AZAUTH = 'Sign in (OAuth) or service principal; managed identity for many';
az('Azure Blob Storage', 'Blob containers and files (managed).', 'Store and fetch files in Blob Storage or Data Lake Gen2.',
  ['<b>When a blob is added or modified (properties only)</b>'], ['<b>Get blob content</b>', '<b>Create blob (V2)</b>', '<b>Delete blob</b>', '<b>Copy blob</b>', '<b>Create SAS URI by path</b>', '<b>List blobs</b>', '<b>Extract archive to folder</b>'],
  'Access key, Entra sign-in, service principal or managed identity',
  'About 1,250 calls per minute per connection (verify). Files over about 50 MB need chunking, up to 1 GB. Trigger is polling; for instant reaction use Event Grid. Firewalled storage accounts need the trusted-services exception or the Standard built-in.', 'azureblob');
az('Azure Table Storage', 'Table entities (managed).', 'Read and write NoSQL table rows.', [], ['<b>Insert entity</b>', '<b>Get entities</b>', '<b>Get entity</b>', '<b>Update/Merge entity</b>', '<b>Delete entity</b>'], 'Storage key', 'Use OData filter for queries. Row size 1 MB.', 'azuretables');
az('Azure Queues', 'Storage queues (managed).', 'Send and receive Storage queue messages.', ['<b>When there are messages in a queue</b>'], ['<b>Put a message on a queue</b>', '<b>Get messages</b>', '<b>Delete message</b>'], 'Storage key', 'No DLQ; poison handling is yours.', 'azurequeues');
az('Azure File Storage', 'Azure Files shares (managed).', 'Manage files in Azure file shares.', ['<b>When a file is added or modified</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>Copy file</b>', '<b>List files</b>', '<b>Delete file</b>'], 'Storage key', 'Files up to about 100 MB by default; chunk for more.', 'azurefile');
az('Azure Cosmos DB', 'Cosmos DB documents (managed).', 'CRUD and query on JSON documents.', ['<b>When a document is created or modified</b>'], ['<b>Create or update document</b>', '<b>Get a document</b>', '<b>Query documents</b>', '<b>Delete a document</b>'], 'Account key / managed identity', 'Queries cost RUs; keep partition key in the query.', 'documentdb');
az('Azure Service Bus (managed)', 'Service Bus queues and topics (managed).', 'Send and receive messages in Service Bus.', ['<b>When a message is received in a queue (auto-complete)</b>', '<b>When a message is received in a topic subscription (peek-lock)</b>'], ['<b>Send message</b>', '<b>Complete the message</b>', '<b>Dead-letter the message</b>', '<b>Get messages from a queue</b>', '<b>Renew lock</b>'], 'Connection string; Entra on newer connector', 'About 6,000 calls per minute per connection (verify). Private namespaces: use Standard built-in. Polling interval adds latency.', 'servicebus');
az('Azure Event Hubs (managed)', 'Event Hubs (managed).', 'Send and read events from an Event Hub.', ['<b>When events are available in Event Hub</b>'], ['<b>Send event</b>', '<b>Send multiple events</b>'], 'Connection string / Entra', 'Batches only; not for very high volume streams. Use Stream Analytics or Functions for heavy streaming.', 'eventhubs');
az('Azure Event Grid', 'React to Azure resource events.', 'Subscribe to events from Azure resources (Blob, Resource Groups, Key Vault …) and push them to the workflow.', ['<b>When a resource event occurs</b>'], ['<b>Publish event</b>', '<b>List topics</b>'], AZAUTH, 'Push trigger (no polling cost). Add subject filters to avoid noise.', 'azureeventgrid');
az('Azure Key Vault', 'Secrets and keys (managed).', 'Read, set and rotate secrets, encrypt and decrypt.', [], ['<b>Get secret</b>', '<b>Set secret</b>', '<b>Encrypt with key</b>', '<b>Decrypt with key</b>', '<b>List secrets</b>'], 'Sign-in or managed identity', 'Enable secure inputs/outputs on actions that handle secrets.', 'keyvault');
az('Azure Monitor Logs', 'Query Log Analytics (KQL).', 'Run KQL queries and render charts for reports and alerts.', [], ['<b>Run query and list results</b>', '<b>Run query and visualize results</b>'], AZAUTH, 'Query results are capped (about 30,000 rows / 64 MB per call; verify). Needs Reader on the workspace.', 'azuremonitorlogs');
az('Azure Log Analytics Data Collector', 'Send custom logs.', 'Post JSON records into a Log Analytics workspace.', [], ['<b>Send Data</b>'], 'Workspace ID and key', 'Legacy HTTP Data Collector API is being replaced by the Logs Ingestion API (DCR). Plan migration.', '');
az('Azure Data Explorer', 'Kusto queries (ADX).', 'Run KQL and management commands on Azure Data Explorer.', [], ['<b>Run KQL query</b>', '<b>Run async control command</b>', '<b>Render a chart</b>'], AZAUTH, 'Result size and timeout limits apply (about 64 MB / 500k rows typical).', 'kusto');
az('Azure Resource Manager', 'ARM operations.', 'Create deployments, read resources and manage resource groups from a workflow.', [], ['<b>Create or update a resource</b>', '<b>Read a resource</b>', '<b>List resources by resource group</b>', '<b>Create a deployment</b>'], AZAUTH, 'Needs RBAC on the target scope. Often used for ops automation like stop/start of VMs.', 'arm');
az('Azure Automation (managed)', 'Runbook jobs.', 'Create jobs from Automation runbooks and read outputs.', [], ['<b>Create job</b>', '<b>Get job output</b>', '<b>Get job status</b>'], AZAUTH, 'Asynchronous jobs: poll or use webhook.', 'azureautomation');
az('Azure Data Factory', 'Run ADF pipelines.', 'Start a pipeline run and monitor it.', [], ['<b>Create a pipeline run</b>', '<b>Get a pipeline run</b>', '<b>Cancel a pipeline run</b>'], AZAUTH, 'Pipelines are long; poll with Until. ADF has its own triggers for most needs.', 'azuredatafactory');
az('Azure Container Instance', 'Run containers on demand.', 'Create, start, stop and delete container groups.', [], ['<b>Create or update container group</b>', '<b>Get logs</b>', '<b>Delete container group</b>'], AZAUTH, 'Good for short batch tasks.', 'aci');
az('Azure VM', 'Virtual machine control.', 'Start, stop, deallocate and list VMs (basic).', [], ['<b>Start virtual machine</b>', '<b>Stop virtual machine</b>', '<b>Get virtual machine</b>'], AZAUTH, 'For big ops use Automation or ARM actions.', 'azurevm');
az('Azure DevOps', 'Boards, repos, pipelines.', 'Work with work items, queue builds and release pipelines.', ['<b>When a work item is created / updated</b>', '<b>When a build completes</b>'], ['<b>Create a work item</b>', '<b>Update a work item</b>', '<b>Queue a new build</b>', '<b>Create a release</b>'], 'Entra sign-in or PAT', 'Slug on Learn is visualstudioteamservices.', 'visualstudioteamservices');
az('Azure Functions action', 'Call Azure Functions.', 'Run HTTP-triggered functions (see Core: Azure Functions).', [], ['<b>Choose an Azure Function</b>'], 'Function key / Entra', 'Same limits as HTTP call (about 230 s).', '');
az('Azure API Management (action)', 'Call APIM APIs.', 'See Core built-in: Azure API Management.', [], ['<b>Choose an API Management operation</b>'], 'Subscription key', 'Prefer plain HTTP in Standard.', 'apimanagement');
az('Azure OpenAI (managed)', 'Azure OpenAI service.', 'Chat, completions and embeddings in Consumption (managed connector).', [], ['<b>Get chat completions</b>', '<b>Get embeddings</b>', '<b>Get completions</b>'], 'API key or Entra', 'Quota 429 handling via retry. Standard has the built-in version too.', 'azureopenai');
az('Azure AI Search', 'Search index operations.', 'Index and query documents.', [], ['<b>Index documents</b>', '<b>Merge or upload document</b>', '<b>Query documents</b>'], 'Admin key / Entra', 'Same service as built-in; managed connector works in both plans.', '');
az('Azure AI Translator', 'Text translation.', 'Translate text and detect language.', [], ['<b>Translate text</b>', '<b>Detect language</b>', '<b>Transliterate</b>'], 'Translator key and region', 'Per-character billing. Slug: microsofttranslator.', 'microsofttranslator');
az('Azure AI Document Intelligence', 'Read forms, invoices, receipts.', 'Analyze documents with prebuilt or custom models (formerly Form Recognizer).', [], ['<b>Analyze document</b>', '<b>Get analyze results</b>'], 'Resource key', 'Asynchronous; poll or use Until. Scanned PDFs cost per page.', 'formrecognizer');
az('Azure AI Language (Text Analytics)', 'Sentiment, entities, key phrases.', 'Detect language, extract entities, sentiment, PII.', [], ['<b>Detect sentiment</b>', '<b>Key phrases</b>', '<b>Named entity recognition</b>', '<b>Detect language</b>'], 'Resource key', 'Batch up to documented limits per call. Legacy name Text Analytics.', 'cognitiveservicestextanalytics');
az('Azure AI Vision (Computer Vision)', 'Image analysis and OCR.', 'Describe images, OCR, tag and detect objects.', [], ['<b>Analyze image</b>', '<b>OCR to text</b>', '<b>Describe image</b>'], 'Resource key', 'Image size limits (about 4 MB for some operations).', 'cognitiveservicescomputervision');
az('Azure AI Face', 'Face detection.', 'Detect and verify faces (restricted access features apply).', [], ['<b>Detect faces</b>', '<b>Verify faces</b>'], 'Resource key', 'Identification features need Microsoft approval (limited access).', 'cognitiveservicesface');
az('Azure AI Content Safety', 'Moderate text and images.', 'Score text or images for harmful content.', [], ['<b>Analyze text</b>', '<b>Analyze image</b>'], 'Resource key', 'Verify connector availability; may be preview. Replaces Content Moderator, which is being retired.', '');
az('Content Moderator', 'Older moderation service.', 'Screen text and images (service retiring – prefer Content Safety).', [], ['<b>Detect profanity</b>', '<b>Evaluate image</b>'], 'Resource key', 'Retirement announced; do not start new designs.', 'cognitiveservicescontentmoderator');
az('Custom Vision', 'Train and call image models.', 'Classify or detect objects with your trained model.', [], ['<b>Classify image</b>', '<b>Detect objects</b>'], 'Prediction key', 'Verify service status; retirement notices have been published.', '');
az('Azure Microsoft Entra ID', 'Directory (Azure AD).', 'Manage users and groups.', [], ['<b>Get user</b>', '<b>Create user</b>', '<b>Add user to group</b>', '<b>List groups</b>'], 'Sign-in (admin consent)', 'Needs Graph permissions. Microsoft Graph via HTTP may be more complete.', 'azuread');
az('Azure Synapse (SQL pool)', 'Dedicated SQL pool.', 'Run queries on Synapse dedicated SQL pools (Azure SQL Data Warehouse connector).', [], ['<b>Execute a SQL query</b>', '<b>Get rows</b>', '<b>Insert row</b>'], 'SQL / Entra', 'Slug sqldw. Pool must be running (not paused).', 'sqldw');
az('Azure Application Insights', 'Query telemetry.', 'Run Application Insights analytics queries and visualize.', [], ['<b>Run query and list results</b>', '<b>Run query and visualize</b>'], AZAUTH, 'Same KQL limits as Azure Monitor Logs.', 'applicationinsights');
az('Azure Digital Twins', 'IoT twins graph.', 'Manage digital twins and relationships.', [], ['<b>Add or replace twin</b>', '<b>Query twins</b>'], 'Entra', 'Niche IoT scenarios.', '');
az('Azure Communication Services (SMS / Email)', 'Send SMS and e-mail.', 'Send mail and text messages through ACS (verify exact connector names).', [], ['<b>Send email</b>', '<b>Send SMS</b>'], 'Connection string', 'India SMS needs DLT registration; verify regional support.', '');
az('Microsoft Sentinel', 'SIEM incident automation.', 'Trigger on incidents and alerts, and update them. Playbooks are Logic Apps.', ['<b>Microsoft Sentinel incident / alert / entity trigger</b>'], ['<b>Update incident</b>', '<b>Add comment to incident</b>', '<b>Get entities</b>'], 'Managed identity (recommended)', 'Slug azuresentinel. Sentinel contributor / responder roles required.', 'azuresentinel');
az('Azure Defender / Defender for Cloud', 'Security alerts.', 'React to Defender for Cloud alerts and recommendations (workflow automation).', ['<b>When an Microsoft Defender for Cloud alert is created or triggered</b>'], ['<b>Change alert status</b>'], AZAUTH, 'Defender for Cloud workflow automation calls a Logic App with this trigger.', '');
az('Azure Blob (Azure Data Lake Gen1) – retired', 'Do not use.', 'Data Lake Storage Gen1 reached end of life in 2024.', [], ['n/a'], 'n/a', 'Migrate to ADLS Gen2 and use the Blob connector.', '');
//__P3__

// ---------------------------------------------------------------- Microsoft 365
K = 'Microsoft 365';
var O365 = 'Microsoft Entra sign-in (user, or a service/shared mailbox account)';
function m(name, short, purpose, trig, act, tips, slug, auth, type) {
  c(name, K, type || MS, BOTH, short, purpose, trig, act, auth || O365, NO, tips, slug);
}
m('Office 365 Outlook', 'Work mail, calendar, contacts.', 'Send and receive e-mail, manage calendar events, contacts and approvals with Exchange Online.',
  ['<b>When a new email arrives (V3)</b>', '<b>When an event is added / modified / upcoming</b>', '<b>When a flagged email is received</b>'],
  ['<b>Send an email (V2)</b>', '<b>Send email from a shared mailbox (V2)</b>', '<b>Send approval email</b>', '<b>Reply to email</b>', '<b>Move email</b>', '<b>Create event (V4)</b>', '<b>Get attachment</b>', '<b>Get emails (V3)</b>'],
  'About 300 calls per connection per minute (verify). Mail runs as the connected user: use a service mailbox, not a person. Attachment size limits (about 25–49 MB, verify). Trigger polls; high volume mailboxes can miss nothing but create bursts.', 'office365');
m('Outlook.com', 'Personal Microsoft e-mail.', 'Same operations for consumer Outlook.com / Hotmail accounts.', ['<b>When a new email arrives</b>'], ['<b>Send an email</b>', '<b>Create event</b>'], 'Consumer accounts only; use Office 365 Outlook for work accounts.', 'outlook', 'Microsoft account sign-in');
m('Office 365 Users', 'Profiles and org chart.', 'Look up users, managers, direct reports, photos and presence-style profile data.', [], ['<b>Get user profile (V2)</b>', '<b>Get manager (V2)</b>', '<b>Get direct reports (V2)</b>', '<b>Search for users (V2)</b>', '<b>Get user photo</b>'], 'Good for approval routing (find manager). Directory throttling applies.', 'office365users');
m('Office 365 Groups', 'Microsoft 365 groups.', 'Create groups, list members, add or remove members.', [], ['<b>List group members</b>', '<b>Add member to group</b>', '<b>Remove member from group</b>', '<b>List my groups</b>'], 'Needs group owner or admin rights.', 'office365groups');
m('Office 365 Groups Mail', 'Group conversations.', 'Trigger on and post to group mailboxes.', ['<b>When a new email arrives in group</b>'], ['<b>Post to group</b>', '<b>Reply to group conversation</b>'], 'Group inbox model differs from user mailboxes.', 'office365groupsmail');
m('SharePoint', 'Lists, libraries and files.', 'Create and update list items, read and write files, manage permissions, and react to changes.',
  ['<b>When an item is created</b>', '<b>When an item is created or modified</b>', '<b>When a file is created in a folder</b>', '<b>For a selected item / file</b>'],
  ['<b>Get items</b>', '<b>Create item</b>', '<b>Update item</b>', '<b>Get file content</b>', '<b>Create file</b>', '<b>Send an HTTP request to SharePoint</b>', '<b>Grant access to an item or a folder</b>', '<b>Check in / out file</b>'],
  'About 600 calls per connection per minute (verify). List view threshold of 5,000 items applies: use filter queries on indexed columns. "Get items" returns 100 rows by default; set pagination. On-prem SharePoint Server works via gateway. File size limit with chunking is large; plain "Get file content" is capped around 100 MB.', 'sharepointonline');
m('OneDrive', 'Personal OneDrive.', 'Files in personal Microsoft accounts.', ['<b>When a file is created</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>Create share link</b>'], 'Consumer accounts. For work use OneDrive for Business.', 'onedrive', 'Microsoft account sign-in');
m('OneDrive for Business', 'Files in work OneDrive.', 'Read, write and share files in a user\'s OneDrive for Business.', ['<b>When a file is created</b>', '<b>When a file is modified</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>Convert file</b>', '<b>Create share link</b>'], 'Runs as one user, so a leaver breaks the flow. Prefer SharePoint document libraries for shared processes.', 'onedriveforbusiness');
m('Excel Online (Business)', 'Excel tables in OneDrive/SharePoint.', 'Read and write rows in Excel tables.', [], ['<b>List rows present in a table</b>', '<b>Add a row into a table</b>', '<b>Update a row</b>', '<b>Delete a row</b>', '<b>Run script</b>', '<b>Create table</b>'], 'Data must be in an <b>Excel table</b>. Not a database: slow for thousands of rows, file lock on edits. File must be in OneDrive/SharePoint.', 'excelonlinebusiness');
m('Excel Online (OneDrive)', 'Excel in consumer OneDrive.', 'Same operations on personal OneDrive files.', [], ['<b>Get rows</b>', '<b>Add a row</b>'], 'Consumer scenario only.', 'excelonline', 'Microsoft account sign-in');
m('Word Online (Business)', 'Word templates and PDF.', 'Fill content controls in a Word template and convert to PDF.', [], ['<b>Populate a Microsoft Word template</b>', '<b>Convert Word Document to PDF</b>'], 'Template must use content controls. Good for letters and invoices.', 'wordonlinebusiness');
m('PowerPoint Online (Business)', 'Presentation conversions (preview-ish).', 'Convert PowerPoint to other formats.', [], ['<b>Convert PowerPoint to PDF</b>'], 'Verify availability.', '');
m('OneNote (Business)', 'Notebooks.', 'Create pages and sections in OneNote.', [], ['<b>Create page in section</b>', '<b>List sections</b>', '<b>Insert image</b>'], 'Notebook structure limits apply.', 'onenote');
m('Microsoft Teams', 'Chat, channels, meetings.', 'Post messages and adaptive cards, create channels and teams, start meetings, and wait for replies.',
  ['<b>When a new channel message is added</b>', '<b>When I am @mentioned</b>', '<b>When a new team member is added</b>', '<b>When a new chat message is added</b>'],
  ['<b>Post message in a chat or channel</b>', '<b>Post adaptive card and wait for a response</b>', '<b>Create a channel</b>', '<b>Add a member to a team</b>', '<b>Create an online meeting</b>', '<b>Reply with a message to a channel message</b>'],
  'Posting as "Flow bot" needs the Workflows app. Rate limits are tight (about 100 calls per minute per connection, verify). Adaptive cards with wait are great for approvals. Delegated user permissions apply.', 'teams');
m('Microsoft Planner', 'Tasks and plans.', 'Create and update Planner tasks.', ['<b>When a new task is created</b>', '<b>When a task is completed</b>'], ['<b>Create a task</b>', '<b>Update a task</b>', '<b>List tasks</b>'], 'Plans belong to M365 groups.', 'planner');
m('Microsoft Forms', 'Survey and form responses.', 'Trigger when a form is submitted and read the response.', ['<b>When a new response is submitted</b>'], ['<b>Get response details</b>', '<b>Create form</b>'], 'The trigger gives only an ID; add Get response details. Forms owner account needs to stay valid.', 'microsoftforms');
m('Microsoft To-Do (Business)', 'To-do lists.', 'Create tasks and lists in To Do.', [], ['<b>Add a to-do (V3)</b>', '<b>List to-dos</b>', '<b>Update a to-do</b>'], 'Per-user lists.', 'todo');
m('Outlook Tasks', 'Exchange tasks.', 'Manage Outlook tasks.', ['<b>When a task is added</b>'], ['<b>Create task</b>', '<b>Update task</b>'], 'Legacy-style; To Do is the modern replacement.', 'outlooktasks');
m('Microsoft Bookings', 'Appointments.', 'Read and create Bookings appointments, customers and services.', ['<b>When an appointment is created</b>'], ['<b>Create appointment</b>', '<b>List services</b>'], 'Needs Bookings business set-up. Verify connector name.', '');
m('Viva Engage (Yammer)', 'Social posts.', 'Post messages and read feeds in Viva Engage.', ['<b>When there is a new message in a group</b>'], ['<b>Post message</b>'], 'API changes ongoing; verify supported operations.', 'yammer');
m('Microsoft 365 Compliance', 'Audit logs.', 'Search the Microsoft 365 audit log and retrieve records.', [], ['<b>Search the audit logs</b>', '<b>Get audit log records</b>'], 'Needs compliance roles.', 'microsoft365compliance');
m('Microsoft Graph (via HTTP with Entra ID)', 'Any Graph API.', 'No dedicated connector: call Graph REST (users, mail, calendar, Teams, SharePoint, Intune) with the HTTP action and managed identity or Entra app.', [], ['<b>HTTP</b> to <code>https://graph.microsoft.com/v1.0/...</code>', '<b>HTTP with Microsoft Entra ID (preauthorized)</b> managed connector'], 'Grant Graph application permissions to the managed identity with PowerShell/CLI, not the portal. Page results with <code>@odata.nextLink</code>.', '', 'Managed identity / Entra app', B);
m('Power BI', 'Datasets and dashboards.', 'Refresh datasets and push rows to streaming datasets.', [], ['<b>Refresh a dataset</b>', '<b>Add rows to a dataset</b>', '<b>Run a query against a dataset</b>'], 'Refresh limits depend on Power BI capacity (8 per day for Pro shared capacity). Verify.', 'powerbi');
m('Microsoft Graph Security', 'Security alerts via Graph.', 'List and update security alerts from many Microsoft security products.', ['<b>When a new alert is created</b>'], ['<b>Get alerts</b>', '<b>Update alert</b>'], 'Being superseded by the newer Security API. Verify.', 'microsoftgraphsecurity');
m('Microsoft Defender for Endpoint (ATP)', 'Endpoint security actions.', 'Isolate machines, run scans, read alerts.', ['<b>Triggers on alerts</b>'], ['<b>Isolate machine</b>', '<b>Run antivirus scan</b>', '<b>Get machine</b>', '<b>Advanced hunting query</b>'], 'Needs Defender permissions. Slug wdatp.', 'wdatp');
m('Microsoft Defender for Cloud Apps', 'CASB alerts.', 'Work with cloud app security alerts and files.', [], ['<b>Get alert</b>', '<b>Update alert</b>'], 'Verify slug and current name (formerly Cloud App Security).', '');
m('Microsoft Intune (via Graph)', 'Device management.', 'Intune has no standalone Logic Apps connector; automate through Graph (<code>deviceManagement</code> endpoints) using the HTTP action.', [], ['HTTP to Graph deviceManagement APIs'], 'Application permissions such as DeviceManagementManagedDevices.ReadWrite.All.', '', 'Managed identity', B);
m('Microsoft Entra ID Protection', 'Risky users and sign-ins.', 'Read risk detections and confirm or dismiss risky users (verify connector; Graph also works).', [], ['<b>List risky users</b>', '<b>Dismiss risky user</b>'], 'Needs IdentityRiskEvent permissions.', '');

// ---------------------------------------------------------------- Dynamics & Power Platform
K = 'Dynamics & Dataverse';
m('Microsoft Dataverse', 'Tables in Dataverse.', 'Create, read, update, relate and delete rows; trigger on row changes; run actions.', ['<b>When a row is added, modified or deleted</b>'], ['<b>List rows</b>', '<b>Add a new row</b>', '<b>Update a row</b>', '<b>Relate rows</b>', '<b>Perform a bound / unbound action</b>'], 'Service protection limits throw 429 under heavy loads. Use <code>$select</code> and <code>$filter</code> on List rows. Same service as the Power Platform.', 'commondataserviceforapps', 'Entra sign-in or service principal');
m('Dataverse (legacy)', 'Older Common Data Service connector.', 'Legacy actions kept for old flows.', ['<b>When a record is created</b>'], ['<b>Create a new record</b>', '<b>List records</b>'], 'Replaced by Microsoft Dataverse; do not use for new work.', 'commondataservice');
m('Dynamics 365 Business Central', 'ERP for SMB.', 'Read and write Business Central entities (customers, sales orders, items) via APIs.', ['<b>When a record is created / modified / deleted</b>'], ['<b>Create record (V3)</b>', '<b>Get records (V3)</b>', '<b>Update record</b>', '<b>Call a Business Central action</b>'], 'Specify environment and company. API pages versioned (v2.0). Webhook subscriptions expire after 3 days (renewed by connector; verify).', 'dynamicssmbsaas');
m('Dynamics 365 Finance and Operations', 'Large ERP.', 'Call data entities and actions in Finance & Operations apps (OData).', ['<b>When a business event occurs</b>'], ['<b>Create record</b>', '<b>Get records</b>', '<b>Execute action</b>', '<b>Update a record</b>'], 'Throttling and priority-based limits apply on the F&O side. Slug dynamicsax.', 'dynamicsax');
m('Dynamics 365 Customer Insights', 'Customer data platform.', 'Work with segments, entities and measures.', [], ['<b>Get segments</b>', '<b>Get entities</b>'], 'Verify availability.', '');
m('Dynamics NAV', 'Older on-prem ERP.', 'Work with NAV web services via the gateway.', [], ['<b>Get records</b>', '<b>Create record</b>'], 'Legacy product; plan migration to Business Central.', 'dynamicsnav', 'Windows / basic', MS);
m('Dynamics 365 (deprecated)', 'Older CRM connector.', 'Predecessor of Dataverse connector.', [], ['<b>Create a new record</b>'], 'Deprecated; use Dataverse.', 'dynamicscrmonline');
m('Microsoft Copilot Studio (verify)', 'Call copilots.', 'Send a prompt to a Copilot Studio agent and read the reply (verify availability and plan).', [], ['<b>Execute Copilot</b>'], 'Premium Power Platform licensing may apply to the agent.', '');

// ---------------------------------------------------------------- Enterprise & data
K = 'Enterprise & data';
var GW = 'Yes – on-premises data gateway (for on-prem servers)';
function e(name, short, purpose, trig, act, auth, onprem, tips, slug, type) {
  c(name, K, type || MS, BOTH, short, purpose, trig, act, auth, onprem, tips, slug);
}
e('SAP (managed)', 'SAP ERP / S/4HANA via the gateway.', 'Call BAPI/RFC, send and receive IDocs, read tables from SAP ECC, S/4HANA and other NetWeaver systems.',
  ['<b>When a message is received from SAP</b>'], ['<b>Call BAPI</b>', '<b>Call RFC</b>', '<b>Send IDoc</b>', '<b>Read table</b>', '<b>Generate schema</b>'],
  'SAP user and password or SNC', GW, 'Install the SAP NCo (.NET connector) next to the gateway. Use stateful sessions for BAPI + commit. For the cloud-only path in Standard, use the built-in SAP connector. Dedicate a SAP service user.', 'sap', ME);
e('IBM MQ (managed)', 'IBM MQ via the gateway.', 'Send, browse and receive IBM MQ messages from Consumption workflows or when MQ is only on-prem.',
  ['<b>When a message is available in a queue</b>'], ['<b>Send message</b>', '<b>Browse messages</b>', '<b>Receive message</b>'], 'MQ user/password; TLS option', 'Yes, or direct TCP when MQ is reachable', 'Message size and text format (CCSID) mapping matter. Use the built-in version in Standard.', 'mq', ME);
e('IBM 3270', '3270 terminal screens.', 'Automate mainframe screens using a screen-navigation definition (HIDX).', [], ['<b>Run a 3270 screen navigation</b>'], 'Host credentials', GW, 'Fragile when screens change; prefer CICS / MQ if possible.', 'ibm3270', ME);
e('IBM DB2', 'Db2 database.', 'Query and update IBM Db2 for LUW, z/OS and i.', [], ['<b>Get rows</b>', '<b>Insert row</b>', '<b>Update row</b>', '<b>Delete row</b>', '<b>Execute a SQL statement</b>'], 'Db2 user and password', GW, 'Rows limit per call applies; page results.', 'db2');
e('IBM Informix', 'Informix database.', 'Tables, rows and queries on Informix.', [], ['<b>Get tables</b>', '<b>Get rows</b>', '<b>Insert row</b>', '<b>Execute query</b>'], 'Basic', GW, 'Niche; verify driver version.', 'informix');
e('Oracle Database', 'Oracle DB.', 'Select, insert, update and delete rows, run stored procedures in Oracle Database.', [], ['<b>Get rows</b>', '<b>Insert row</b>', '<b>Update row</b>', '<b>Execute stored procedure</b>'], 'Basic / Windows', 'Yes for on-prem; Oracle client install on gateway machine', 'Oracle Client must be installed on the gateway host. Cloud Oracle reachable over the internet can connect without a gateway if firewalled correctly.', 'oracle');
e('Teradata', 'Teradata warehouse.', 'Query Teradata tables.', [], ['<b>Get rows</b>', '<b>Execute query</b>'], 'Basic', GW, 'Heavy analytic queries belong in a data platform, not in a workflow.', 'teradata');
e('SQL Server (managed)', 'SQL Server, Azure SQL, Managed Instance.', 'Rows, stored procedures, and triggers on row changes (Consumption and managed use).',
  ['<b>When an item is created (V2)</b>', '<b>When an item is modified (V2)</b>'], ['<b>Get rows (V2)</b>', '<b>Insert row (V2)</b>', '<b>Update row (V2)</b>', '<b>Delete row (V2)</b>', '<b>Execute a SQL query (V2)</b>', '<b>Execute stored procedure (V2)</b>'],
  'SQL login, Windows, Entra (OAuth / managed identity)', 'Yes for on-prem SQL; no for Azure SQL', 'About 1,000 calls per connection per minute (verify). Query results limit about 2,048 rows or 100 MB per call by default; enable pagination. Triggers need an <code>IDENTITY</code> or <code>ROWVERSION</code> column. Prefer stored procedures.', 'sql');
e('MySQL', 'MySQL / Azure Database for MySQL.', 'Read and write MySQL tables.', ['<b>When an item is created / modified</b>'], ['<b>Get rows</b>', '<b>Insert row</b>', '<b>Update row</b>', '<b>Delete row</b>'], 'Basic / SSL', 'Yes for on-prem', 'Require SSL for cloud MySQL.', 'mysql');
e('PostgreSQL', 'PostgreSQL / Azure Database for PostgreSQL.', 'Run queries and CRUD on PostgreSQL.', [], ['<b>Get rows</b>', '<b>Insert row</b>', '<b>Update row</b>', '<b>Delete row</b>', '<b>Execute a SQL query</b>'], 'Basic / SSL', 'Yes for on-prem', 'Verify trigger support; mostly actions.', 'postgresql');
e('Azure SQL Data Warehouse (Synapse)', 'Dedicated pool queries.', 'See Azure category (sqldw).', [], ['<b>Execute a SQL query</b>'], 'SQL / Entra', NO, 'Duplicate listing for readers searching "SQL" – same connector as Azure Synapse.', 'sqldw');
e('SFTP – SSH', 'SFTP file transfer (managed).', 'List, read, write, move, delete files on SFTP servers, with chunking for large files.',
  ['<b>When a file is added or modified</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>Copy file</b>', '<b>Rename file</b>', '<b>Delete file</b>', '<b>Extract archive to folder</b>'], 'Username + password / SSH private key', 'No (server must be reachable from Azure; allow the connector IPs)', 'Managed connector IPs are shared; for a fixed IP use the Standard built-in SFTP behind a NAT gateway. Chunking makes files up to GB sizes possible.', 'sftpwithssh');
e('SFTP (legacy)', 'Older SFTP connector.', 'Preceded the SSH version.', [], ['<b>Get file content</b>'], 'Basic', NO, 'Deprecated in favour of SFTP – SSH.', 'sftp');
e('FTP', 'FTP / FTPS.', 'File actions over FTP.', ['<b>When a file is added or modified</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>List files in folder</b>', '<b>Delete file</b>'], 'Username + password', NO, 'Enable SSL (FTPS). Passive mode required.', 'ftp');
e('File System', 'Files on on-prem servers.', 'Read and write files on a Windows file share through the gateway.', ['<b>When a file is created</b>', '<b>When a file is modified</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>Append to file</b>', '<b>List files in folder</b>', '<b>Delete file</b>', '<b>Extract archive to folder</b>'], 'Windows account on the share', GW, 'File size up to about 50 MB per call without chunking (verify). Reads can collide with writers still writing the file.', 'filesystem');
e('SMTP', 'Send mail via any SMTP server.', 'Send e-mail with attachments.', [], ['<b>Send email</b>'], 'SMTP credentials', 'No (or yes for an internal relay with gateway)', 'Prefer Office 365 Outlook or SendGrid for cloud apps.', 'smtp');
e('POP3 / IMAP (verify)', 'Mailbox protocols.', 'Read mail through IMAP or POP3. Availability has varied; check the reference list.', ['<b>When a new email arrives</b>'], ['<b>Get emails</b>'], 'Mailbox credentials', NO, 'Mark as unconfirmed.', '');
e('SOAP (via HTTP / custom connector / APIM)', 'Call SOAP web services.', 'Pass-through SOAP actions in Consumption using the "Azure Logic Apps SOAP" custom connector, or let API Management convert SOAP to REST.', [], ['<b>Custom connector from WSDL</b>', '<b>HTTP</b> with XML body'], 'Basic / certificate / WS-Security via APIM', 'Optional', 'Use XML actions and set <code>SOAPAction</code> header. APIM can expose SOAP as REST.', '', CU);
e('Azure Relay / Hybrid Connections (verify path)', 'Private on-prem endpoints.', 'Expose a private service through Hybrid Connections, then call it with HTTP.', [], ['HTTP to relay'], 'Relay key', 'Relay agent on-prem', 'Not a connector, a network pattern. Gateways and VNet usually replace it.', '', B);
e('On-premises SharePoint Server', 'SharePoint Server through the gateway.', 'Use the SharePoint connector with the "Connect via on-premises data gateway" option.', [], ['Same as SharePoint'], 'Windows / basic / OAuth', GW, 'Gateway machine needs line of sight to the farm.', 'sharepointonline');
e('Exchange Server (via Office 365 / HTTP)', 'On-prem mail.', 'No native on-prem Exchange connector; use Exchange Online connectors or Exchange Web Services through the HTTP action.', [], ['HTTP to EWS'], 'Basic / NTLM via gateway not supported in HTTP', 'Via VPN', 'Verify current options.', '', B);
e('Active Directory (on-prem)', 'AD users and groups.', 'On-prem Active Directory management (gateway).', [], ['<b>Get user</b>', '<b>Add user to group</b>'], 'AD account', GW, 'Verify connector availability.', '');
e('Snowflake', 'Snowflake warehouse.', 'Run SQL against Snowflake.', [], ['<b>Submit SQL statement</b>', '<b>Get statement result</b>'], 'Snowflake sign-in', NO, 'Warehouse suspend/resume timing affects run time. Verify actions.', 'snowflake', TP);
e('Azure Databricks', 'Databricks jobs and SQL.', 'Run jobs and queries in Databricks.', [], ['<b>Run now (job)</b>', '<b>Get run</b>', '<b>Execute a SQL statement</b>'], 'Personal access token / Entra', NO, 'Job runs are asynchronous. Verify slug.', 'azuredatabricks');
e('MongoDB (via Atlas / HTTP)', 'Document database.', 'MongoDB Atlas exposes a Data API / HTTPS endpoints; use the HTTP action. A third-party connector may exist (verify).', [], ['HTTP to Atlas Data API'], 'API key', NO, 'Atlas Data API deprecation was announced; verify before use.', '', B);
e('Redis (via Functions / HTTP)', 'Cache access.', 'No native connector; call a Function that talks to Azure Cache for Redis.', [], ['HTTP to Function'], 'Function key', NO, 'Listed so you do not look for it.', '', B);
e('Cassandra / Elasticsearch / Kafka (via HTTP/Function)', 'No native connectors.', 'Use HTTP, Event Hubs (Kafka endpoint) or Functions.', [], ['HTTP / Event Hubs'], 'n/a', NO, 'Event Hubs speaks the Kafka protocol, so Kafka producers can send to it.', '', B);

// ---------------------------------------------------------------- SaaS & business
K = 'SaaS & business';
function s(name, short, purpose, trig, act, tips, slug, auth, type) {
  c(name, K, type || MS, BOTH, short, purpose, trig, act, auth || OAUTH, NO, tips, slug);
}
var TPV = ' Tier (Standard vs Premium) and exact actions can change; check the connector page.';
s('Salesforce', 'CRM: records, queries, bulk jobs.', 'Create, update, query objects; react to new or changed records; run SOQL and bulk jobs.', ['<b>When a record is created</b>', '<b>When a record is modified</b>'], ['<b>Create record</b>', '<b>Update record</b>', '<b>Get records</b>', '<b>Execute a SOQL query</b>', '<b>Create job (bulk)</b>', '<b>Send email</b>'], 'Salesforce API request limits are per org per day, not per workflow. Use SOQL for filters; bulk for thousands of rows.' + TPV, 'salesforce');
s('ServiceNow', 'ITSM incidents and requests.', 'Create and update incidents, change requests and catalog items.', ['<b>When a record is created</b>'], ['<b>Create Record</b>', '<b>Update Record</b>', '<b>Get Record</b>', '<b>List Records</b>'], 'Use a service account with limited roles.' + TPV, 'service-now');
s('Jira', 'Issues and projects.', 'Create and update issues, comments and transitions.', ['<b>When an issue is created</b>', '<b>When an issue is updated</b>'], ['<b>Create issue</b>', '<b>Add comment</b>', '<b>Transition issue</b>', '<b>Search issues (JQL)</b>'], 'Cloud and server supported; API token required.', 'jira', 'Atlassian API token / basic');
s('GitHub', 'Repos, issues, PRs.', 'React to repo events and manage issues and pull requests.', ['<b>When an issue is opened</b>', '<b>When a pull request is created</b>'], ['<b>Create an issue</b>', '<b>Get repository</b>', '<b>List pull requests</b>'], 'Rate limits per user token. Consider GitHub Actions for CI work.', 'github');
s('GitLab', 'GitLab projects (verify).', 'Issues and merge requests in GitLab. May be a partner connector; verify before design.', [], ['<b>Create issue</b>', '<b>Get project</b>'], 'Use HTTP with a personal access token if the connector is missing.', '', 'Access token', TP);
s('Slack', 'Channel messaging.', 'Post messages and read channels.', ['<b>When a new message is posted to a channel</b>'], ['<b>Post message</b>', '<b>Create a channel</b>', '<b>Add reaction</b>'], 'Bot vs user token matters for posting identity. Slack rate tiers apply.', 'slack');
s('Zendesk', 'Support tickets.', 'Create and update tickets.', ['<b>When a ticket is created</b>'], ['<b>Create ticket</b>', '<b>Update ticket</b>', '<b>Get ticket</b>'], 'Zendesk API rate limits depend on plan.' + TPV, 'zendesk');
s('Freshdesk', 'Support tickets.', 'Tickets, contacts and notes.', ['<b>When a ticket is created</b>'], ['<b>Create ticket</b>', '<b>Add note</b>'], 'API key based. Per-minute rate limits by plan.', 'freshdesk', 'API key');
s('Freshservice', 'IT service desk.', 'Tickets and assets.', ['<b>When a ticket is created</b>'], ['<b>Create ticket</b>'], 'API key.', 'freshservice', 'API key');
s('HubSpot', 'CRM and marketing.', 'Contacts, deals, companies and engagements.', ['<b>When a contact is created</b>', '<b>When a deal stage changes</b>'], ['<b>Create contact</b>', '<b>Update deal</b>', '<b>Search</b>'], 'Private-app tokens preferred.' + TPV, 'hubspot');
s('Marketo', 'Marketing automation.', 'Leads and campaigns.', ['<b>When a lead is created</b>'], ['<b>Create / update lead</b>', '<b>Request campaign</b>'], 'Marketo API quotas apply (daily).', 'marketo', 'Client id and secret');
s('Mailchimp', 'E-mail campaigns.', 'Lists, members and campaigns.', ['<b>When a subscriber is added</b>'], ['<b>Add member to list</b>', '<b>Send campaign</b>'], 'Respect consent and unsubscribe rules.', 'mailchimp');
s('SendGrid', 'Transactional e-mail.', 'Send templated mail through SendGrid.', [], ['<b>Send email (V4)</b>', '<b>Add contact</b>'], 'Easier than SMTP for bulk and tracking. Free tier limits.', 'sendgrid', 'API key');
s('Twilio', 'SMS and voice.', 'Send SMS and get messages.', ['<b>When a new message is received</b>'], ['<b>Send text message (SMS)</b>', '<b>Get message</b>'], 'India SMS needs DLT registration of sender ID and templates.', 'twilio', 'Account SID + auth token');
s('DocuSign', 'E-signature.', 'Send envelopes and track signing.', ['<b>When an envelope status changes</b>'], ['<b>Create envelope</b>', '<b>Get envelope documents</b>'], 'Demo and production use different base URLs.', 'docusign');
s('Adobe Acrobat Sign', 'E-signature.', 'Agreements and signing flows.', ['<b>When an agreement event occurs</b>'], ['<b>Create agreement</b>', '<b>Get agreement</b>'], 'Verify current name (formerly Adobe Sign).', 'adobesign');
s('Adobe PDF Services', 'PDF operations.', 'Create, merge and extract PDFs.', [], ['<b>Create PDF</b>', '<b>Extract text</b>'], 'Premium; free tier limited. Verify.', '', 'Client credentials', TP);
s('Dropbox', 'File storage.', 'Files and folders.', ['<b>When a file is created</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>Create share link</b>'], 'File size limit with chunking.', 'dropbox');
s('Box', 'Enterprise content.', 'Files, folders, metadata.', ['<b>When a file is created</b>'], ['<b>Get file content</b>', '<b>Upload file</b>', '<b>Create shared link</b>'], 'Rate limits per user.', 'box');
s('Google Drive', 'Cloud files.', 'Files and folders in Google Drive.', ['<b>When a file is created</b>'], ['<b>Get file content</b>', '<b>Create file</b>', '<b>Copy file</b>'], 'Google OAuth consent screen verification required for public apps.', 'googledrive');
s('Google Sheets', 'Spreadsheets.', 'Rows and cells.', ['<b>When a row is added</b>'], ['<b>Insert row</b>', '<b>Get rows</b>', '<b>Update row</b>'], 'Google API quotas per minute.', 'googlesheet');
s('Google Calendar', 'Events.', 'Create and read calendar events.', ['<b>When an event is added</b>'], ['<b>Create event</b>', '<b>Get events</b>'], 'OAuth with calendar scopes.', 'googlecalendar');
s('Gmail', 'Google mail.', 'Send and read Gmail.', ['<b>When a new email arrives</b>'], ['<b>Send email</b>', '<b>Get email</b>'], 'Restricted scopes need Google verification for production apps.', 'gmail');
s('Google Contacts', 'Contacts.', 'Contacts management.', [], ['<b>Create contact</b>', '<b>Get contacts</b>'], 'OAuth.', 'googlecontacts');
s('Google Tasks', 'Tasks.', 'Task lists.', [], ['<b>Create task</b>'], 'OAuth.', 'googletasks');
s('Shopify', 'E-commerce.', 'Orders, products and customers (verify actions and tier).', ['<b>When an order is created</b>'], ['<b>Get orders</b>', '<b>Create product</b>'], 'Shopify API call limits (leaky bucket).', 'shopify');
s('Stripe', 'Payments.', 'Charges, customers, invoices (verify).', ['<b>When a payment event occurs</b>'], ['<b>Create customer</b>', '<b>Create invoice</b>'], 'Use webhooks with signature checks. For India, confirm RBI-specific rules.', 'stripe', 'API key');
s('QuickBooks Online', 'Accounting.', 'Invoices, customers, bills (verify).', [], ['<b>Create invoice</b>', '<b>Get customer</b>'], 'Verify current availability in your region.', '');
s('Xero', 'Accounting.', 'Invoices, contacts, payments.', ['<b>When an invoice is created</b>'], ['<b>Create invoice</b>', '<b>Get contacts</b>'], 'Verify region support. Tally and Zoho Books integrations use HTTP or custom connectors.', 'xero');
s('SAP SuccessFactors', 'HR cloud.', 'Employee and org data via OData (verify connector).', [], ['<b>Get employee</b>'], 'Needs API user and company ID. Often done with HTTP + OData.', '', 'Basic / OAuth SAML');
s('Workday', 'HCM (verify).', 'Workday REST and SOAP APIs. A certified connector may exist; otherwise use HTTP with the Workday REST / RaaS endpoints.', [], ['<b>Get workers</b>'], 'Integration system user (ISU) with domain security.', '', 'ISU credentials', TP);
s('Smartsheet', 'Sheets and automation.', 'Rows and attachments.', ['<b>When a row is added or modified</b>'], ['<b>Insert row</b>', '<b>Update row</b>'], 'API limit: about 300 requests per minute per token.', 'smartsheet');
s('Trello', 'Boards.', 'Cards and lists.', ['<b>When a card is added</b>'], ['<b>Create a card</b>', '<b>Move card</b>'], 'API key + token.', 'trello');
s('Asana', 'Tasks.', 'Tasks, projects and comments.', ['<b>When a task is added</b>'], ['<b>Create task</b>', '<b>Update task</b>'], 'Rate limited per user.', 'asana');
s('Monday.com', 'Work boards.', 'Items and updates.', ['<b>When an item is created</b>'], ['<b>Create item</b>', '<b>Change column value</b>'], 'Verify connector name and tier.', 'monday', 'API token', TP);
s('Zoom Meetings', 'Video meetings.', 'Create and list meetings (verify).', [], ['<b>Create meeting</b>'], 'Server-to-server OAuth recommended.', 'zoom');
s('Cisco Webex Meetings', 'Video meetings.', 'Meetings and recordings.', [], ['<b>Create meeting</b>'], 'OAuth.', 'ciscowebexmeetings');
s('SurveyMonkey', 'Surveys.', 'Respond to new responses.', ['<b>When a new response is created</b>'], ['<b>Get response</b>'], 'Free tier restricts API.', 'surveymonkey');
s('Typeform', 'Forms.', 'Responses from Typeform.', ['<b>When a response is submitted</b>'], ['<b>Get responses</b>'], 'Verify.', 'typeform');
s('Encodian', 'Document processing suite.', 'Convert, merge, split, OCR, watermark and fill documents (PDF, Word, Excel).', [], ['<b>Convert Word to PDF</b>', '<b>Merge PDFs</b>', '<b>Extract text</b>', '<b>Add watermark</b>'], 'Paid API-key subscription from the vendor; price per operation. Check vendor terms.', 'encodian', 'Vendor API key', TP);
s('Plumsail Documents', 'Document generation.', 'Generate DOCX/XLSX/PDF from templates, merge and convert.', [], ['<b>Generate DOCX from template</b>', '<b>Convert to PDF</b>'], 'Vendor subscription.', 'plumsail', 'Vendor API key', TP);
s('Muhimbi PDF', 'PDF tools.', 'Convert and watermark files.', [], ['<b>Convert document</b>', '<b>Merge documents</b>'], 'Vendor subscription (now part of Nintex).', 'muhimbipdf', 'Vendor API key', TP);
s('Cloudmersive (document and validation APIs)', 'Utility APIs.', 'Convert documents, validate email/address, scan files for viruses.', [], ['<b>Convert document to PDF</b>', '<b>Virus scan</b>'], 'Free tier and paid plans.', '', 'API key', TP);
s('Content Conversion', 'HTML to text.', 'Convert HTML into plain text.', [], ['<b>Convert HTML to text</b>'], 'Simple; no auth.', 'conversionservice', 'None');
s('RSS', 'Feeds.', 'Trigger on new items in an RSS/Atom feed and read a feed.', ['<b>When a feed item is published</b>'], ['<b>List all RSS feed items</b>'], 'Polling trigger, minimal cost.', 'rss', 'None');
s('Bing Search', 'Web search (retired).', 'The Bing Search APIs were retired in 2025; migrate to Azure AI Foundry "Grounding with Bing" or other search.', [], ['<b>Search</b>'], 'Do not build new flows on it; verify status.', 'bingsearch');
s('X (Twitter)', 'Social posts (status uncertain).', 'Post and monitor posts. The connector depends on X API access tiers and paid plans; availability has been unreliable since 2023.', ['<b>When a new post matches a search</b>'], ['<b>Post a tweet</b>'], 'Verify before use. X API fees apply.', 'twitter');
s('YouTube', 'Videos.', 'Search and manage YouTube videos.', [], ['<b>Search videos</b>', '<b>Upload video</b>'], 'API quota units per day.', 'youtube');
s('LinkedIn (V2)', 'Posts.', 'Share posts on LinkedIn.', [], ['<b>Share an article</b>'], 'Limited by LinkedIn partner program.', 'linkedinv2');
s('Facebook / Instagram (verify)', 'Social pages.', 'Older Facebook connector deprecated; use Graph API via HTTP.', [], ['<b>HTTP to Meta Graph API</b>'], 'App review needed.', '', 'Meta token', B);
s('Notion', 'Workspaces and databases.', 'Pages and database rows.', ['<b>When a database item is created</b>'], ['<b>Create page</b>', '<b>Query database</b>'], 'Verify connector tier; Notion API rate limit about 3 requests per second.', 'notion', 'Integration token', TP);
s('Airtable', 'Bases.', 'Records in Airtable bases.', ['<b>When a record is created</b>'], ['<b>Create record</b>', '<b>List records</b>', '<b>Update record</b>'], 'Rate limit about 5 requests per second per base.', 'airtable', 'API token');
s('Eventbrite', 'Events.', 'Attendee events.', ['<b>When an attendee registers</b>'], ['<b>Get event</b>'], 'Verify.', 'eventbrite');
s('Todoist', 'Tasks.', 'Tasks and projects.', ['<b>When a task is created</b>'], ['<b>Create task</b>'], 'API token.', 'todoist');
s('PagerDuty', 'Incident response.', 'Trigger and manage incidents.', ['<b>When an incident is created</b>'], ['<b>Create incident</b>', '<b>Resolve incident</b>'], 'Good for ops alerts.', 'pagerduty', 'API key');
s('Pipedrive', 'Sales CRM.', 'Deals, persons, organizations.', ['<b>When a deal is created</b>'], ['<b>Create deal</b>'], 'Verify.', 'pipedrive');
s('Intercom', 'Customer messaging.', 'Contacts and conversations.', [], ['<b>Create contact</b>'], 'Verify.', 'intercom');
s('WordPress', 'Blog.', 'Create posts and read comments.', [], ['<b>Create post</b>'], 'Application password.', 'wordpress', 'Application password');
s('Mandrill', 'Transactional e-mail.', 'Send mail via Mailchimp Transactional.', [], ['<b>Send email</b>'], 'API key.', 'mandrill', 'API key');
s('Bitly', 'Short links.', 'Shorten URLs.', [], ['<b>Shorten URL</b>'], 'OAuth.', 'bitly');
s('Harvest', 'Time tracking.', 'Time entries.', [], ['<b>Create time entry</b>'], 'OAuth.', 'harvest');
s('Miro', 'Whiteboards.', 'Boards and items (verify).', [], ['<b>Create board</b>'], 'Verify.', 'miro');
s('Gravatar', 'Avatars.', 'Get profile image by e-mail hash.', [], ['<b>Get profile</b>'], 'Public.', 'gravatar', 'None');
s('Bing Maps / Azure Maps (verify)', 'Geocoding.', 'Bing Maps connector exists for older flows; Azure Maps has REST APIs through HTTP.', [], ['<b>Get location by address</b>'], 'Bing Maps for Enterprise is being retired; use Azure Maps.', 'bingmaps');
s('Dynamic content / OpenWeatherMap (verify)', 'Weather.', 'Weather connectors have changed often (MSN Weather retired). Use HTTP with a weather API.', [], ['HTTP'], 'Verify.', '', 'API key', B);

// ---------------------------------------------------------------- Custom
K = 'Custom & extensibility';
c('Custom connector (OpenAPI)', K, CU, CON, 'Wrap your own REST API.', 'Create a connector from an OpenAPI/Swagger file so makers get typed actions and triggers. Defined in Azure as a Logic Apps custom connector resource.', ['Polling or webhook triggers you define'], ['Any operation in the OpenAPI file'], 'API key, Basic, OAuth 2.0, or none', 'Optional (via gateway)', 'Create in the portal wizard or by ARM. Custom connectors made for Power Platform are separate artifacts.', 'custom-connectors');
c('Custom connector (SOAP)', K, CU, CON, 'Wrap a WSDL service.', 'Generate REST-style actions from a WSDL, or pass SOAP through.', [], ['Operations in the WSDL'], 'Basic / API key / OAuth', 'Optional', 'Pass-through mode keeps XML. For complex WS-* use APIM.', 'custom-connectors');
c('Custom connector (Postman)', K, CU, CON, 'Create from a Postman collection.', 'Import a Postman collection to define operations.', [], ['Operations in the collection'], 'As configured', 'Optional', 'Fine for quick starts; prefer OpenAPI for source control.', 'custom-connectors');
c('Custom built-in connector (Standard)', K, CU, STD, 'Your own in-process connector in a Standard app.', 'Build a service-provider connector with the Azure Logic Apps Standard extensibility SDK (.NET) and ship it with the app. It runs in-process like Service Bus.', ['Your own triggers'], ['Your own actions'], 'As you implement', 'Via VNet', 'Requires development in .NET and deployment as extension bundle files. Version it like application code.', '');
c('Azure Function as a connector', K, CU, BOTH, 'Typical pattern for custom code.', 'Put complex logic in a Function and call it from the workflow with the Azure Functions action or HTTP.', ['HTTP'], ['HTTP / Function action'], 'Function key or Entra', 'No', 'Often cheaper and easier to test than a custom connector.', '', B);
c('API Management as a facade', K, CU, BOTH, 'Make any API look uniform.', 'Wrap legacy, SOAP or inconsistent APIs in APIM and call them from workflows with one auth style.', [], ['HTTP / APIM action'], 'APIM subscription key / Entra', 'No (VNet mode possible)', 'Handles throttling, caching and transformation.', 'apimanagement', B);
c('On-premises data gateway (concept)', K, CU, BOTH, 'Not a connector: the bridge to on-prem.', 'A Windows service that relays managed-connector calls to private systems over outbound HTTPS to Azure Relay.', [], ['Used by SQL, File System, SAP, Oracle, DB2, MQ and others'], 'Gateway admin sign-in; data source credentials stored encrypted', 'This is the gateway', 'Use a cluster of two or more machines. Version updates monthly. The gateway Azure resource must match the region of the Logic App (Consumption).', '');
//__P5__


BOOK.add({
  id: 'ref-connectors', part: 18, order: 2, icon: '🔌', minutes: 30,
  title: 'Logic Apps connectors catalog',
  tagline: 'Every kind of connector, how it connects, what it costs, and a searchable list of 200+ of them.',
  summary: 'A <b>connector</b> is a ready-made wrapper around a service or protocol. It gives your workflow <b>triggers</b> (start when something happens) and <b>actions</b> (do something), and it hides the authentication and API details. Logic Apps has built-in operations that run inside the workflow engine, and <b>more than 1,400 managed connectors</b> that run in a shared Azure service. This chapter explains the kinds, how connections and gateways work, and lists the connectors you will meet most, in the Catalog tab.',
  analogy: 'Think of travel adapters. <b>Built-in</b> operations are the plug that already fits the wall: no adapter, fast, nothing shared. A <b>managed connector</b> is an adapter you borrow from a shared box at the airport: it works for hundreds of sockets, but many travellers share it, so there can be a queue (throttling). The <b>on-premises gateway</b> is the extension cable that runs from the hotel room back to your own house.',
  points: [
    '<b>Built-in</b> operations (HTTP, Request, Schedule, Compose, Service Bus in Standard) run <b>in-process</b>: fast, no shared connector throttling.',
    '<b>Managed connectors</b> run in a multi-tenant Azure connector service and are billed per call as <b>Standard</b> or <b>Enterprise</b> class.',
    'In <b>Standard</b> workflows many services have a <b>service-provider built-in</b> version (Service Bus, Blob, SQL, SAP, MQ …) that uses VNet integration and managed identity.',
    'A <b>connection</b> stores the credentials. Prefer <b>managed identity</b>; use OAuth for SaaS; avoid connection strings and personal accounts.',
    '<b>Polling</b> triggers cost a call on every check, even when nothing is new. Prefer <b>push</b> (webhook / Event Grid) triggers.',
    'Managed connectors are <b>throttled per connection</b> (often a few hundred calls per minute). Plan retries and split high volume over several connections.',
    'Reach private systems with the <b>on-premises data gateway</b> (managed connectors) or with <b>VNet integration</b> (Standard built-ins). The <b>ISE</b> option was retired.',
    'The full list is long and changes. Always confirm a connector on Microsoft Learn before you design around it.',
  ],
  read: [
    { h: 'What a connector is (and what the numbers mean)', p: `
      <p>Every Logic Apps workflow is a chain: <b>one trigger</b>, then <b>actions</b>. A connector is a package of triggers and actions for one service. "SharePoint" has triggers such as <i>When an item is created</i> and actions such as <i>Get items</i>, <i>Update item</i>.</p>
      <p>Microsoft lists <b>more than 1,400 connectors</b> across Logic Apps, Power Automate and Power Apps. Not every one works in Logic Apps and many are Power Platform-only. The official Logic Apps list is here: <a href="https://learn.microsoft.com/connectors/connector-reference/connector-reference-logicapps-connectors">connector reference for Azure Logic Apps</a>. Each connector page shows its operations, throttling limits and known issues.</p>
      <p class="note">The list grows every month and some connectors are retired. The Catalog tab in this chapter is a curated, hand-checked guide, not the full list. Items marked "verify" were uncertain when this book was written.</p>` },
    { h: 'The four kinds of connector', p: `
      <table><tr><th>Kind</th><th>Where it runs</th><th>Billing (Consumption)</th><th>Examples</th></tr>
      <tr><td><b>Built-in</b> (also called in-app)</td><td>Inside the Logic Apps runtime</td><td>Billed as a normal <i>action</i> (about $0.000025 per execution)</td><td>Recurrence, Request, HTTP, Compose, Parse JSON, Condition, Variables, Inline Code</td></tr>
      <tr><td><b>Managed – Standard class</b></td><td>Shared multi-tenant connector service in the region</td><td>About $0.000125 per call</td><td>Office 365 Outlook, SharePoint, Blob, Salesforce, Slack, SQL, SFTP-SSH</td></tr>
      <tr><td><b>Managed – Enterprise class</b></td><td>Same shared service</td><td>About $0.001 per call</td><td>SAP, IBM MQ, IBM 3270, BizTalk Server, some EDI</td></tr>
      <tr><td><b>Service-provider built-in</b> (Standard only)</td><td>Inside your Standard app, in-process, built on an SDK</td><td>No per-call connector charge; you pay for the plan compute</td><td>Service Bus, Event Hubs, Blob, Queue, Table, Cosmos DB, SQL, SAP, IBM MQ, SFTP, Key Vault, Azure OpenAI</td></tr>
      <tr><td><b>Custom</b></td><td>Your own API wrapped as a connector, or your own built-in extension (Standard)</td><td>Custom connectors bill as Standard-class calls; custom built-ins have no per-call charge</td><td>OpenAPI custom connector, WSDL custom connector</td></tr></table>
      <p>Prices are approximate list prices (USD) and change; check the pricing page. In <b>Standard</b> plan workflows, built-in actions are included in the hosting plan, while managed connectors still bill per call.</p>
      <p><b>How to choose:</b> prefer built-in or service-provider built-in when one exists. It is faster, cheaper at volume, supports private networking with VNet integration and does not share a throttling pool with other tenants.</p>` },
    { h: 'Trigger types: polling, push, webhook', p: `
      <table><tr><th>Type</th><th>How it starts</th><th>Cost and latency</th><th>Examples</th></tr>
      <tr><td><b>Polling</b></td><td>The runtime asks the service every N seconds or minutes: "anything new?"</td><td>Each check is a billable call even if empty. Latency up to the polling interval.</td><td>When a new email arrives, When a file is added, SQL row triggers</td></tr>
      <tr><td><b>Push (subscription)</b></td><td>The connector registers a callback with the service. The service calls Logic Apps when something happens.</td><td>No empty checks. Near-instant.</td><td>Event Grid, Teams, SharePoint (some), Dataverse</td></tr>
      <tr><td><b>Webhook / Request</b></td><td>You expose a URL, or HTTP Webhook subscribes to a remote URL</td><td>Instant. Pay only for runs.</td><td>When an HTTP request is received, HTTP Webhook</td></tr>
      <tr><td><b>Recurrence</b></td><td>A timer</td><td>Fixed schedule</td><td>Recurrence, Sliding Window</td></tr></table>
      <p>Useful trigger settings: <b>concurrency</b> (how many runs at once), <b>split on</b> (turn an array into one run per item), <b>trigger conditions</b> (skip the run unless an expression is true, which saves money), and <b>number of items</b> limits for batch triggers.</p>` },
    { h: 'Connections and authentication', p: `
      <p>A <b>connection</b> is a saved credential used by one or more workflows. In Consumption the connection is an Azure resource (<code>Microsoft.Web/connections</code>). In Standard, service-provider connections live in <code>connections.json</code> of the app.</p>
      <table><tr><th>Method</th><th>When</th><th>Watch out</th></tr>
      <tr><td><b>Managed identity</b> (system or user-assigned)</td><td>Azure services: Blob, Service Bus, Key Vault, SQL, HTTP calls to Entra-protected APIs</td><td>Give the identity the right <b>RBAC role</b> (for example Storage Blob Data Contributor). Best option: no secrets.</td></tr>
      <tr><td><b>OAuth 2.0 sign-in</b></td><td>Microsoft 365 and most SaaS</td><td>The connection runs as <b>that user</b>. If the person leaves or their password policy expires the workflow stops. Use a service account and watch for MFA and token expiry (the connection shows "Unauthorized" or "needs re-authentication").</td></tr>
      <tr><td><b>Service principal</b> (app registration)</td><td>Non-interactive Azure and some Microsoft services</td><td>Client secret expires; rotate or use a certificate.</td></tr>
      <tr><td><b>API key / connection string</b></td><td>SendGrid, Twilio, Service Bus connection string</td><td>Store in Key Vault. Rotate. Prefer identities.</td></tr>
      <tr><td><b>Basic / Windows (via gateway)</b></td><td>On-prem SQL, file shares, SAP</td><td>Credentials are encrypted and stored with the gateway cluster.</td></tr></table>
      <p>Turn on <b>secure inputs and outputs</b> on actions that handle secrets so values do not appear in run history. Use Azure Policy and access control to restrict who can create connections.</p>` },
    { h: 'On-premises data gateway: which connectors need it', p: `
      <p>The <b>on-premises data gateway</b> is a Windows service you install inside your network. It opens an <b>outbound</b> connection (443 and Service Bus / Azure Relay ports) to Azure, so no inbound firewall hole is needed. Managed connectors send their calls through it to private systems.</p>
      <p><b>Typical connectors that use the gateway:</b> SQL Server (on-prem), File System, Oracle Database, DB2, Informix, Teradata, MySQL/PostgreSQL (private), SAP (managed), IBM MQ (managed), IBM 3270, SharePoint Server, BizTalk Server, SFTP/FTP on private networks (verify per connector, the connection dialog shows the gateway option).</p>
      <ul>
        <li>Create a <b>gateway resource</b> in Azure (<code>Microsoft.Web/connectionGateways</code>) that points at your installed gateway. For Consumption it should be in the same region as the Logic App.</li>
        <li>Install on <b>two or more machines as a cluster</b>. One machine rebooting for patches must not stop the business.</li>
        <li>Standard built-in connectors <b>do not use the gateway</b>. They reach private systems with <b>VNet integration</b>, private endpoints, VPN or ExpressRoute.</li>
        <li>Monitor latency and queueing on the gateway host. A slow disk or CPU on the gateway looks like "connector is slow".</li>
      </ul>` },
    { h: 'Throttling, limits and what to do about 429', p: `
      <p>Managed connectors have a <b>per-connection</b> limit on calls per minute (the number differs per connector and is shown on its Learn page). When it is exceeded the service answers <code>429 Too Many Requests</code> with a <code>Retry-After</code> header. Examples (verify on the connector page): Office 365 Outlook about 300 per minute per connection, SharePoint about 600, Blob about 1,250, Service Bus about 6,000.</p>
      <ol>
        <li><b>Retry policy</b>: default is 4 retries with exponential back-off. Set it explicitly (fixed or exponential, count, interval).</li>
        <li><b>Spread load</b>: create more than one connection (different accounts or service principals) and route by hash.</li>
        <li><b>Reduce calls</b>: use filter queries, <code>$top</code> and batch operations instead of one call per row; cut empty polls with trigger conditions.</li>
        <li><b>Control concurrency</b> on triggers and loops so you do not generate the burst yourself.</li>
        <li><b>Move to a built-in</b> (Standard) where one exists. Limits are then your app's CPU and the target service's limits.</li>
        <li>Remember the <b>target service</b> has its own limits too (Salesforce daily API quota, Microsoft Graph throttling, Dataverse service protection limits).</li>
      </ol>
      <p>Other platform limits that bite: HTTP request timeout about 2 minutes (Consumption), run duration up to 90 days, message size about 100 MB (chunking supported by some connectors), For each array up to about 100,000 items. Always check the <a href="https://learn.microsoft.com/azure/logic-apps/logic-apps-limits-and-config">limits and configuration</a> page.</p>` },
    { h: 'ISE is retired; how to find the full list', p: `
      <p>The <b>Integration Service Environment (ISE)</b>, a dedicated environment with its own "ISE-labelled" connectors, was <b>retired on 31 August 2024</b>. The replacement for isolation is a <b>Logic Apps Standard</b> app with VNet integration and private endpoints. If you see "ISE" in old documents, translate it to Standard.</p>
      <p><b>How to see everything available to you:</b></p>
      <ul>
        <li>Official list: <a href="https://learn.microsoft.com/connectors/connector-reference/connector-reference-logicapps-connectors">Connector reference for Azure Logic Apps</a>. It marks each connector as Built-in, Standard, or Enterprise and shows which plans support it.</li>
        <li>Each connector page lists <b>actions, triggers, throttling limits and known limitations</b>.</li>
        <li>In the designer, the <b>Add an action</b> panel filters by <i>Built-in</i>, <i>Azure</i> and <i>Shared</i>. In Standard, the "In-app" tab shows built-ins.</li>
        <li>Azure CLI: <code>az rest --method get --url "https://management.azure.com/subscriptions/&lt;sub-id&gt;/providers/Microsoft.Web/locations/centralindia/managedApis?api-version=2016-06-01"</code> lists the managed APIs in a region.</li>
      </ul>` },
  ],
  terms: [
    ['Connector', 'A package of triggers and actions for one service or protocol.'],
    ['Trigger', 'The first step of a workflow that decides when a run starts.'],
    ['Action', 'A step that does work: call an API, transform data, send a message.'],
    ['Built-in operation', 'An operation that runs inside the Logic Apps runtime (in-app). Examples: HTTP, Request, Compose.'],
    ['Managed connector', 'A connector run by Microsoft in a shared, multi-tenant Azure service, billed per call.'],
    ['Service-provider connector', 'The built-in version of a service connector in Standard (for example Service Bus), running in your app and supporting VNet and managed identity.'],
    ['Standard / Enterprise class', 'Billing tiers of managed connectors. Enterprise is more expensive (SAP, IBM MQ and others).'],
    ['Connection', 'A saved credential and target used by connector operations.'],
    ['Polling trigger', 'A trigger that checks a service on a timer; each check is billed.'],
    ['Push trigger', 'A trigger where the service calls Logic Apps when something happens.'],
    ['On-premises data gateway', 'Windows service that relays managed connector calls to private systems over outbound connections.'],
    ['Throttling (429)', 'The service refusing calls because a rate limit was exceeded; it often returns a Retry-After header.'],
    ['Custom connector', 'Your own API described with OpenAPI or WSDL and exposed to workflows as a connector.'],
    ['ISE', 'Integration Service Environment. Retired 31 August 2024; use Standard with VNet integration.'],
    ['Integration account', 'Storage for B2B artifacts such as partners, agreements, schemas and maps.'],
  ],
  links: [
    ['Connector reference for Azure Logic Apps', 'https://learn.microsoft.com/connectors/connector-reference/connector-reference-logicapps-connectors'],
    ['Connectors overview', 'https://learn.microsoft.com/azure/connectors/introduction'],
    ['Built-in connectors', 'https://learn.microsoft.com/azure/connectors/built-in'],
    ['Managed connectors', 'https://learn.microsoft.com/azure/connectors/managed'],
    ['Limits and configuration', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-limits-and-config'],
    ['On-premises data gateway', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-gateway-connection'],
    ['Custom connectors', 'https://learn.microsoft.com/connectors/custom-connectors/'],
    ['Logic Apps pricing', 'https://azure.microsoft.com/pricing/details/logic-apps/'],
  ],
  arch: [
    {
      id: 'conn', title: 'Three ways a call leaves a workflow', vb: [360, 400],
      desc: 'One workflow calls a <b>built-in</b> operation (in-process), a <b>managed connector</b> (through the shared connector runtime) and a private SQL (through the <b>data gateway</b>). Try the failure scenarios.',
      normal: 'Normal day: all three paths deliver. The managed path is the only one that shares capacity with other tenants.',
      zones: [
        { label: 'Azure', x: 8, y: 70, w: 344, h: 172, tone: 'net' },
        { label: 'Internet SaaS', x: 128, y: 262, w: 104, h: 100, tone: 'ext' },
        { label: 'On-prem', x: 244, y: 262, w: 108, h: 100, tone: 'onprem' },
      ],
      nodes: [
        { id: 'src', label: 'Trigger', sub: 'event arrives', icon: '🔔', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'A push, polling or schedule trigger that starts a run for each event.' } },
        { id: 'wf', label: 'Workflow', sub: 'Logic App run', icon: '🔗', x: 180, y: 112, conc: 6, cap: 8, retries: 3, retryDelay: 2,
          info: { what: 'Runs the actions in order. A retry policy on each action decides what happens after a 429 or 5xx.', how: ['Default retry: 4 tries, exponential back-off', 'Set concurrency on triggers and loops'], breaks: ['Retries stacked on a throttled connector make the burst worse'], see: 'logic-apps' } },
        { id: 'bi', label: 'Built-in', sub: 'in-process', icon: '⚙️', x: 65, y: 200, w: 96, conc: 6, cap: 12,
          info: { what: 'Operations running inside the runtime: HTTP, Compose, and in Standard the Service Bus or Blob service-provider connector.', how: ['No shared connector pool', 'Capacity = your plan'], cost: 'Standard plan: included in hosting. Consumption: a normal action charge.', breaks: ['Standard app too small → CPU bound'], see: 'logic-apps-standard' } },
        { id: 'mc', label: 'Connector rt', sub: 'shared managed', icon: '🧩', x: 180, y: 200, w: 96, conc: 3, cap: 4, maxWait: 3,
          info: { what: 'The multi-tenant connector service in the region. Your connection is one of many sharing it.', how: ['Per-connection call limits', 'Returns 429 + Retry-After when exceeded'], cost: 'About $0.000125 (Standard class) or $0.001 (Enterprise class) per call.', breaks: ['429 throttling', 'Token expired → 401'] } },
        { id: 'gw', label: 'Data gateway', sub: 'on-prem agent', icon: '🔌', x: 295, y: 200, w: 96, kind: 'ext', conc: 4, cap: 10,
          info: { what: 'Windows service that relays calls to private systems over an outbound link.', how: ['Cluster of 2+ machines'], breaks: ['Single machine rebooted → every on-prem call fails'], see: 'integration-patterns' } },
        { id: 'sb', label: 'Service Bus', sub: 'queue', icon: '📨', x: 65, y: 312, w: 90, kind: 'store', conc: 6, cap: 20,
          info: { what: 'A target reached directly with managed identity from the built-in connector.' } },
        { id: 'saas', label: 'SaaS API', sub: 'Salesforce / M365', icon: '☁️', x: 180, y: 312, w: 90, kind: 'ext', conc: 3, cap: 6,
          info: { what: 'External service with its own quotas. An outage there is not your fault but is your incident.', breaks: ['Provider outage', 'Daily API quota used up'] } },
        { id: 'onp', label: 'On-prem SQL', sub: 'ERP database', icon: '🗄️', x: 295, y: 312, w: 90, kind: 'ext', conc: 3, cap: 6,
          info: { what: 'Private database reachable only through the gateway.' } },
      ],
      links: [
        { from: 'src', to: 'wf', label: 'event' },
        { from: 'wf', to: 'bi', label: 'built-in', w: 4, sync: true },
        { from: 'wf', to: 'mc', label: 'managed', w: 4, sync: true },
        { from: 'wf', to: 'gw', label: 'gateway', w: 2, sync: true },
        { from: 'bi', to: 'sb', sync: true },
        { from: 'mc', to: 'saas', sync: true },
        { from: 'gw', to: 'onp', sync: true },
      ],
      scenarios: [
        { id: 'throttle', label: 'Connector 429', desc: 'Load triples and the shared connector slows: its calls take much longer (429 and Retry-After waits). Watch the workflow slots stay busy and fewer items finish, while built-in and gateway paths stay healthy.', load: 3, slow: { mc: 0.2 } },
        { id: 'gwdown', label: 'Gateway down', desc: 'The only gateway machine is offline. On-prem calls fail after retries; built-in and managed paths are unaffected. A cluster would avoid this.', down: ['gw'] },
        { id: 'saasdown', label: 'SaaS outage', desc: 'The SaaS provider is down. Managed calls fail and retry; nothing you can scale fixes it. Decide: queue and retry later, or fail fast.', down: ['saas'] },
      ],
    },
  ],
  flows: [
    { title: 'Life of a managed connector call', diagram: 'conn', desc: 'From trigger to the SaaS API, and what differs for built-in and gateway calls.', steps: [
      { t: 'Trigger fires', links: ['src>wf'], nodes: ['src'], d: 'A push trigger delivers the event, or a polling trigger found new data. The runtime starts a run and stores the trigger outputs in run history.' },
      { t: 'Built-in action', links: ['wf>bi', 'bi>sb'], nodes: ['bi'], d: 'The action runs in-process. In Standard, the Service Bus provider uses a managed identity token and talks straight to the namespace (VNet-integrated if you set it up).', tip: 'No shared pool, so no connector 429. The target can still throttle.' },
      { t: 'Managed action', links: ['wf>mc'], nodes: ['mc'], d: 'The runtime sends an HTTPS request to the regional connector service with the connection reference. The service attaches the stored credential.' },
      { t: 'Call to the SaaS API', links: ['mc>saas'], nodes: ['saas'], d: 'The connector service calls the real API, for example Microsoft Graph or Salesforce, and returns the response (or the provider error) to the workflow.', warn: 'A 429 from the connector or from the SaaS comes back with Retry-After. The retry policy waits and tries again.' },
      { t: 'Gateway action', links: ['wf>gw', 'gw>onp'], nodes: ['gw'], d: 'For a private SQL, the connector service hands the request to the on-premises data gateway cluster through Azure Relay. The gateway makes the local call and returns rows.', tip: 'Gateway traffic is outbound only: no inbound firewall rule.' },
      { t: 'Result and retries', links: ['wf>mc', 'wf>gw'], nodes: ['wf'], d: 'Success moves to the next action. Failure follows the retry policy and then run-after paths (catch scope). Log the connector name, status code and correlation ID.' },
    ] },
  ],
  quiz: [
    { q: 'Which operation type runs inside the workflow engine without the shared connector service?', a: ['Managed connector', 'Built-in operation', 'Custom connector', 'ISE connector'], c: 1, why: 'Built-in operations run in-process; managed connectors run in the shared multi-tenant service.' },
    { q: 'A polling trigger on an empty mailbox checks every minute. What does that cost on Consumption?', a: ['Nothing', 'Only when a mail is found', 'A billable call for every check', 'A flat monthly fee'], c: 2, why: 'Each poll is a connector call and is billed even if there is no new data.' },
    { q: 'Your Standard app must call Service Bus inside a private VNet. What is the best choice?', a: ['Managed Service Bus connector with gateway', 'Service-provider built-in Service Bus with VNet integration and managed identity', 'HTTP action with connection string in the URL', 'Retired ISE'], c: 1, why: 'Standard built-ins run in your app and use VNet integration and identities.' },
    { q: 'Connector calls return 429 with Retry-After. What is the first thing to do?', a: ['Delete the connection', 'Tune the retry policy and reduce or spread calls', 'Switch to HTTP trigger', 'Increase the Logic App size'], c: 1, why: '429 means a rate limit. Respect back-off, cut calls, spread over connections, or move to a built-in.' },
    { q: 'Which connectors typically need the on-premises data gateway (as managed connectors)?', a: ['Blob and Table Storage', 'Office 365 Outlook', 'On-prem SQL Server, File System, Oracle, SAP', 'Recurrence and Compose'], c: 2, why: 'Private data sources use the gateway; cloud services do not.' },
    { q: 'What replaced ISE (retired 31 August 2024) for isolated, private Logic Apps?', a: ['Logic Apps Standard with VNet integration', 'Power Automate', 'Azure Batch', 'Integration account'], c: 0, why: 'Standard supports VNet integration and private endpoints.' },
    { q: 'Why is an OAuth connection created with a personal account risky?', a: ['OAuth is slow', 'It runs as that person: leaving, a password change or MFA can break it', 'It cannot send email', 'It needs a gateway'], c: 1, why: 'Use service accounts or managed identity where possible.' },
  ],
  catalog: {
    intro: 'Search by name, purpose or action. This list contains built-in operations, Standard service-provider built-ins, Azure, Microsoft 365, Dynamics, enterprise and the most used SaaS connectors. The <b>type</b> and <b>plans</b> show how it is billed and where it works. Fields marked <i>verify</i> were uncertain when written. The full Microsoft list has more than 1,400 connectors.',
    groupBy: 'cat',
    filters: ['cat', 'type', 'plans'],
    filterLabels: { cat: 'Category', type: 'Type', plans: 'Plan' },
    fields: [['purpose', 'What it is for'], ['triggers', 'Triggers'], ['actions', 'Key actions'], ['auth', 'Authentication'], ['onprem', 'Needs on-prem gateway?'], ['tips', 'Tips, limits and gotchas']],
    note: 'Connector availability, class (Standard vs Enterprise), preview status and limits change often. Always confirm on the <a href="https://learn.microsoft.com/connectors/connector-reference/connector-reference-logicapps-connectors">official connector reference</a>. Entries without a specific link point to the full list. Prices are approximate.',
    items: CONN,
  },
  related: ['logic-apps', 'logic-apps-standard', 'integration-patterns', 'ref-expressions'],
});
//__P6__


// ============================================================ Expression functions
var FX = [];
function f(name, cat, syntax, short, purpose, example, tips) {
  FX.push({ name: name, short: short, cat: cat, syntax: '<code>' + syntax + '</code>', purpose: purpose, example: '<code>' + example + '</code>', tips: tips || '' });
}
var S = 'String', CL = 'Collection', LG = 'Logical comparison', CV = 'Conversion', IM = 'Implicit conversion notes', MA = 'Math', DT = 'Date and time', WF = 'Workflow', UR = 'URI parsing', MN = 'Manipulation (JSON & XML)', SY = 'Syntax';

// Syntax
f('@{ } interpolation', SY, `Text @{expression} more text`, 'Insert an expression result inside a string.', 'Anything in @{...} is evaluated and converted to text, so you can build sentences, URLs and JSON strings.', `Order @{triggerBody()?['id']} is ready → Order 1042 is ready`, 'The whole value stays a <b>string</b>. Numbers and booleans become text. Objects and arrays become JSON text. Null becomes an empty string.');
f('@ function call', SY, `@functionName(args)`, 'Start a value with @ to make it an expression.', 'If a field value starts with @, the rest is evaluated and the result keeps its real type (number, array, object).', `@add(1,2) → 3 (a number)`, 'Compare: <code>@{add(1,2)}</code> inside text gives the string "3". Use plain @ when you need the real type.');
f('@@ escape', SY, `@@`, 'Write a literal @ sign.', 'A double @@ at the start (or anywhere in text) produces one @.', `@@hello → @hello`, 'Single quotes inside strings are escaped by doubling them: <code>\'It\'\'s\'</code>.');
f('? null-safe property', SY, `body?['prop']  or  body?[0]`, 'Read a property or item without failing if the parent is null.', 'The ? operator returns null instead of an error when the object or key is missing. Use it for optional JSON fields.', `triggerBody()?['address']?['city'] → null if address is missing`, 'Without ? a missing property raises "InvalidTemplate ... property not found". Combine with coalesce for a default.');
f('[ ] index and property', SY, `object['name']  or  array[0]`, 'Read a property by name or an array item by position.', 'Bracket syntax works with any property name, including spaces and symbols. Arrays are zero-based.', `body('Parse_JSON')['first name'] → value`, 'Dot syntax (<code>body.name</code>) is accepted in some places but brackets are the safe form.');
f('Nested expression', SY, `fn1(fn2(x))`, 'Combine functions by nesting.', 'Evaluation goes from the inside out.', `toUpper(trim(' abc ')) → ABC`, 'Deep nesting is hard to read; split into Compose actions.');

// String
f('concat', S, `concat(text1, text2, ...)`, 'Join text values.', 'Combine two or more strings (also arrays, when all inputs are arrays).', `concat('Hello', ' ', 'World') → Hello World`, 'Prefer @{ } interpolation for readability.');
f('endsWith', S, `endsWith(text, suffix)`, 'Does the text end with a suffix?', 'Returns true or false. Not case-sensitive.', `endsWith('report.PDF', '.pdf') → true`, 'Handy for file type checks.');
f('formatNumber', S, `formatNumber(number, format, locale?)`, 'Format a number as text.', 'Uses .NET numeric format strings and an optional locale.', `formatNumber(1234567.891, 'N2', 'en-IN') → 12,34,567.89`, 'Locale en-IN groups digits as lakhs and crores. Verify the grouping on your runtime.');
f('guid', S, `guid(format?)`, 'Make a new GUID.', 'Generates a random unique ID. Formats N, D (default), B, P, X.', `guid() → c2ecc88d-88c8-4096-912c-d6f2e2b138ce`, 'Use as correlation or idempotency key. A new value on every call.');
f('indexOf', S, `indexOf(text, search)`, 'Position of first match.', 'Zero-based start index of a substring, or -1 if not found. Not case-sensitive.', `indexOf('hello world', 'world') → 6`, '');
f('lastIndexOf', S, `lastIndexOf(text, search)`, 'Position of last match.', 'Zero-based start of the last occurrence, or -1.', `lastIndexOf('hello world', 'o') → 7`, '');
f('nthIndexOf', S, `nthIndexOf(text, search, n)`, 'Position of the nth match.', 'Zero-based start of the nth occurrence; negative n counts from the end.', `nthIndexOf('abcabcabc', 'abc', 2) → 3`, 'Returns -1 if there are fewer than n matches.');
f('replace', S, `replace(text, old, new)`, 'Replace all occurrences.', 'Replaces every occurrence of a substring. Case-sensitive.', `replace('the old string', 'old', 'new') → the new string`, 'Replace with an empty string to delete text. There is no regex support.');
f('slice', S, `slice(text, start, end?)`, 'Part of a string.', 'Returns text between start (included) and end (excluded). Negative numbers count from the end.', `slice('Hello, World', 2, 5) → llo`, 'Also works on arrays.');
f('split', S, `split(text, delimiter)`, 'Text to array.', 'Splits a string into an array of strings at each delimiter.', `split('a,b,c', ',') → ["a","b","c"]`, 'Combine with last() to get the file extension.');
f('startsWith', S, `startsWith(text, prefix)`, 'Does the text begin with a prefix?', 'Returns true or false. Not case-sensitive.', `startsWith('Hello world', 'hello') → true`, '');
f('substring', S, `substring(text, start, length)`, 'Part of a string by length.', 'Returns "length" characters from a zero-based start index.', `substring('hello world', 6, 5) → world`, 'Errors if start+length is past the end; check length() first.');
f('toLower', S, `toLower(text)`, 'Lowercase.', 'Converts text to lowercase.', `toLower('Hello') → hello`, 'Wrap both sides before comparing text with equals().');
f('toUpper', S, `toUpper(text)`, 'Uppercase.', 'Converts text to uppercase.', `toUpper('Hello') → HELLO`, '');
f('trim', S, `trim(text)`, 'Remove spaces at both ends.', 'Removes leading and trailing whitespace.', `trim('  abc  ') → abc`, 'Use on data from files and e-mails before matching.');

// Collection
f('chunk', CL, `chunk(collectionOrString, size)`, 'Split into pieces of N.', 'Returns an array of arrays (or strings) each with at most N items.', `chunk('abcdefgh', 3) → ["abc","def","gh"]`, 'Great for batching calls to APIs that accept a limited number of rows.');
f('contains', CL, `contains(collection, value)`, 'Is the value inside?', 'Works on strings (substring), arrays (item) and objects (key). Case-sensitive.', `contains('hello world', 'world') → true`, 'For objects it tests the key name, not values.');
f('empty', CL, `empty(value)`, 'Is it null, empty text, empty array or empty object?', 'Returns true for null, "", [] and {}.', `empty('') → true`, 'A common guard before first().');
f('first', CL, `first(collection)`, 'First item or character.', 'Returns the first element of an array or first character of a string.', `first(createArray(0,1,2)) → 0`, 'On an empty array returns null.');
f('intersection', CL, `intersection(c1, c2, ...)`, 'Items present in all.', 'Returns items common to all given arrays (or objects).', `intersection(createArray(1,2,3), createArray(2,3,4)) → [2,3]`, '');
f('join', CL, `join(array, delimiter)`, 'Array to text.', 'Combines array items into a string with a delimiter.', `join(createArray('a','b','c'), '-') → a-b-c`, 'Items must be strings or simple values.');
f('last', CL, `last(collection)`, 'Last item or character.', 'Returns the last element.', `last('abcd') → d`, '');
f('length', CL, `length(collection)`, 'Number of items or characters.', 'Counts array items, characters or object keys.', `length('abcd') → 4`, 'Use <code>length(body(...))</code> to check for empty result sets.');
f('reverse', CL, `reverse(collection)`, 'Reverse the order.', 'Returns the array in reverse order.', `reverse(createArray(0,1,2,3)) → [3,2,1,0]`, '');
f('skip', CL, `skip(collection, count)`, 'Drop the first N items.', 'Returns the rest after removing N items.', `skip(createArray(1,2,3,4), 2) → [3,4]`, 'With take() you can page through arrays.');
f('sort', CL, `sort(collection, property?)`, 'Sort ascending.', 'Sorts an array; for arrays of objects give the property name.', `sort(createArray(3,1,2)) → [1,2,3]`, 'Reverse the result for descending order.');
f('take', CL, `take(collection, count)`, 'First N items.', 'Returns the first N items or characters.', `take(createArray(1,2,3,4), 2) → [1,2]`, '');
f('union', CL, `union(c1, c2, ...)`, 'Combine without duplicates.', 'Returns all items from all arrays, dropping duplicates. For objects it merges the properties.', `union(createArray(1,2), createArray(2,3)) → [1,2,3]`, 'Use with objects to merge JSON (later values win for same key; verify).');

// Logical comparison
f('and', LG, `and(expr1, expr2, ...)`, 'All must be true.', 'Returns true only if every argument is true.', `and(true, false) → false`, '');
f('or', LG, `or(expr1, expr2, ...)`, 'At least one is true.', 'Returns true if any argument is true.', `or(true, false) → true`, '');
f('not', LG, `not(expr)`, 'Negate.', 'Flips true and false.', `not(false) → true`, '');
f('equals', LG, `equals(a, b)`, 'Are two values equal?', 'Compares values. Strings, numbers, arrays and objects can be compared.', `equals(1, 1) → true`, 'Types must match in practice: <code>equals(1, \'1\')</code> is false. Convert with int() or string().');
f('greater', LG, `greater(a, b)`, 'a larger than b?', 'Works for numbers, strings and dates in ISO format.', `greater(10, 5) → true`, '');
f('greaterOrEquals', LG, `greaterOrEquals(a, b)`, 'a at least b?', 'Returns true if a is greater than or equal to b.', `greaterOrEquals(5, 5) → true`, '');
f('less', LG, `less(a, b)`, 'a smaller than b?', 'Returns true if a is less than b.', `less(5, 10) → true`, 'Comparing ISO date strings works because they sort alphabetically.');
f('lessOrEquals', LG, `lessOrEquals(a, b)`, 'a at most b?', 'Returns true if a is less than or equal to b.', `lessOrEquals(5, 5) → true`, '');
f('if', LG, `if(test, valueIfTrue, valueIfFalse)`, 'Inline condition.', 'Returns one of two values depending on a boolean test. Only the chosen branch is evaluated.', `if(equals(1,1), 'yes', 'no') → yes`, 'Use if() to avoid errors, e.g. only call first() when not empty().');
f('coalesce', LG, `coalesce(v1, v2, ...)`, 'First value that is not null.', 'Returns the first non-null argument; null if all are null. The standard way to default optional values.', `coalesce(null, 'hello', null) → hello`, 'An empty string is not null. Combine with the ? operator: <code>coalesce(body?[\'x\'], \'n/a\')</code>.');
f('isInt', LG, `isInt(value)`, 'Is it an integer?', 'True when a string or number is an integer.', `isInt('10') → true`, 'Use before int() to avoid failures.');
f('isFloat', LG, `isFloat(value)`, 'Is it a decimal number?', 'True when a string or number is a floating-point value.', `isFloat('10.5') → true`, 'Locale may be passed as the second argument.');

// Conversion
f('array', CV, `array(value)`, 'Wrap a value in an array.', 'Returns a one-item array containing the value.', `array('abc') → ["abc"]`, 'To make a multi-item array use createArray().');
f('createArray', CV, `createArray(v1, v2, ...)`, 'Build an array.', 'Creates an array from the given values.', `createArray('a', 'b') → ["a","b"]`, 'Needs at least one value.');
f('base64', CV, `base64(text)`, 'Encode text as Base64.', 'Returns the Base64 representation of a string.', `base64('hello') → aGVsbG8=`, 'Used in Basic auth headers and file content.');
f('base64ToString', CV, `base64ToString(text)`, 'Decode Base64 to text.', 'Decodes a Base64 string to its UTF-8 text.', `base64ToString('aGVsbG8=') → hello`, 'Replaces the deprecated decodeBase64().');
f('base64ToBinary', CV, `base64ToBinary(text)`, 'Decode Base64 to binary.', 'Returns binary content for use as file content.', `base64ToBinary('aGVsbG8=') → binary (bytes of "hello")`, 'Use for attachments and Blob uploads.');
f('binary', CV, `binary(text)`, 'Text to binary.', 'Returns the binary version of a string.', `binary('hello') → binary`, '');
f('decodeBase64', CV, `decodeBase64(text)`, 'Old name of base64ToString.', 'Deprecated. Decodes Base64 to text.', `decodeBase64('aGVsbG8=') → hello`, 'Use base64ToString.');
f('bool', CV, `bool(value)`, 'Convert to boolean.', 'Accepts true/false, 1/0 and the strings "true"/"false".', `bool(1) → true`, '');
f('dataUri', CV, `dataUri(text)`, 'Text to data URI.', 'Creates a <code>data:</code> URI containing the text.', `dataUri('hello') → data:text/plain;charset=utf-8;base64,aGVsbG8=`, '');
f('dataUriToBinary', CV, `dataUriToBinary(uri)`, 'Data URI to binary.', 'Extracts binary content from a data URI.', `dataUriToBinary('data:text/plain;base64,aGVsbG8=') → binary`, '');
f('dataUriToString', CV, `dataUriToString(uri)`, 'Data URI to text.', 'Extracts the text from a data URI.', `dataUriToString('data:text/plain;charset=utf-8;base64,aGVsbG8=') → hello`, '');
f('decodeDataUri', CV, `decodeDataUri(uri)`, 'Old name for dataUriToBinary.', 'Returns the binary content of a data URI (kept for compatibility).', `decodeDataUri('data:text/plain;base64,aGVsbG8=') → binary`, 'Prefer dataUriToBinary or dataUriToString.');
f('decimal', CV, `decimal(text)`, 'Text to decimal number.', 'Converts a string to a decimal number with high precision.', `decimal('1.2345678912312131') → 1.2345678912312131`, 'Use for money to avoid float rounding.');
f('float', CV, `float(value, locale?)`, 'Convert to floating point.', 'Converts text to a floating-point number, with optional locale.', `float('10.333') → 10.333`, 'Fails if the text is not numeric; test with isFloat().');
f('int', CV, `int(value)`, 'Convert to integer.', 'Converts text to a whole number.', `int('10') → 10`, 'Fails for "10.5"; use float() then round with other logic.');
f('string', CV, `string(value)`, 'Convert to text.', 'Converts any value to its text form. Objects and arrays become JSON text.', `string(10) → '10'`, 'Use before concat when mixing types.');
f('json', CV, `json(text or xml)`, 'Parse JSON text or convert XML.', 'Converts a JSON string, or an XML string, to a JSON object.', `json('{"name":"Asha"}') → {"name":"Asha"}`, 'The first step before reading properties from a string body.');
f('xml', CV, `xml(value)`, 'JSON object or text to XML.', 'Converts a JSON object (or XML-looking string) to XML.', `xml(json('{"person":{"name":"Asha"}}')) → <person><name>Asha</name></person>`, 'The JSON must have a single root property.');
f('encodeUriComponent', CV, `encodeUriComponent(text)`, 'URL-encode text.', 'Escapes characters that are not safe in a URL part.', `encodeUriComponent('https://contoso.com') → https%3A%2F%2Fcontoso.com`, 'Needed for query values with spaces, &amp; or slashes.');
f('decodeUriComponent', CV, `decodeUriComponent(text)`, 'URL-decode text.', 'Reverses URL escaping.', `decodeUriComponent('https%3A%2F%2Fcontoso.com') → https://contoso.com`, '');
f('uriComponent', CV, `uriComponent(text)`, 'Same as encodeUriComponent.', 'Returns the URI-encoded version of a string.', `uriComponent('a b') → a%20b`, 'Older name; both work.');
f('uriComponentToString', CV, `uriComponentToString(text)`, 'Same as decodeUriComponent.', 'Decodes URI-encoded text.', `uriComponentToString('a%20b') → a b`, '');
f('uriComponentToBinary', CV, `uriComponentToBinary(text)`, 'URL-decode to binary.', 'Decodes URI-encoded text and returns binary.', `uriComponentToBinary('hello%20world') → binary`, '');

// Implicit conversion notes
f('Implicit: text to number', IM, `add('1', 2)`, 'Many functions accept numeric text.', 'Math functions can convert numeric strings automatically. Behaviour is not the same for every function.', `add('1', 2) → 3 (verify in your runtime)`, 'Do not rely on it. Convert with int() or float() so the intent is clear and errors are early.');
f('Implicit: value to text in @{ }', IM, `@{variables('count')}`, 'Interpolation always produces text.', 'Inside a string, numbers, booleans and dates become their text form. Null becomes an empty string. Objects become JSON.', `Count: @{add(1,2)} → Count: 3`, 'If you need the number, use a lone <code>@add(1,2)</code>, not interpolation.');
f('Implicit: comparing different types', IM, `equals(1, '1')`, 'Different types are usually not equal.', 'equals() and similar functions generally treat a number and a string as different values.', `equals(1, '1') → false`, 'Convert both to the same type first. The designer sometimes adds int() or string() for you in conditions.');
f('Implicit: boolean text', IM, `bool('true')`, 'The strings "true" and "false" need bool().', 'In a Condition, the text "true" is not the same as the boolean true.', `equals(true, 'true') → false`, 'Use bool() on values from forms, CSV and query strings.');
f('Implicit: date text', IM, `greater('2025-01-02', '2025-01-01')`, 'Dates are strings, not a date type.', 'Workflow has no separate date type: dates are ISO 8601 strings. They sort correctly as text if the format is the same.', `greater('2025-01-02T00:00:00Z', '2025-01-01T00:00:00Z') → true`, 'Compare with ticks() if formats or time zones differ.');

// Math
f('add', MA, `add(a, b)`, 'Add numbers.', 'Returns a + b.', `add(1, 1.5) → 2.5`, 'Use addDays etc. for dates.');
f('sub', MA, `sub(a, b)`, 'Subtract.', 'Returns a − b.', `sub(10.3, 0.3) → 10`, '');
f('mul', MA, `mul(a, b)`, 'Multiply.', 'Returns a × b.', `mul(2, 3) → 6`, '');
f('div', MA, `div(a, b)`, 'Divide.', 'Returns a ÷ b. With two integers the result is an integer (integer division).', `div(10, 5) → 2`, 'Use <code>div(float(a), b)</code> for decimals. Division by zero fails.');
f('mod', MA, `mod(a, b)`, 'Remainder.', 'Returns the remainder after division.', `mod(7, 3) → 1`, 'Use for even/odd or round-robin.');
f('min', MA, `min(n1, n2, ...)  or  min(array)`, 'Smallest value.', 'Takes numbers or one array.', `min(1, 2, 3) → 1`, '');
f('max', MA, `max(n1, n2, ...)  or  max(array)`, 'Largest value.', 'Takes numbers or one array.', `max(createArray(1,5,3)) → 5`, '');
f('rand', MA, `rand(min, max)`, 'Random integer.', 'Returns an integer from min up to but not including max.', `rand(1, 5) → 1, 2, 3 or 4`, 'Not for security. Use guid() for unique IDs.');
f('range', MA, `range(start, count)`, 'Array of consecutive integers.', 'Makes an array of "count" integers starting at start.', `range(1, 4) → [1,2,3,4]`, 'Limit is about 100,000 items. Useful to run a loop N times.');

// Date and time
f('utcNow', DT, `utcNow(format?)`, 'Current UTC time.', 'Returns the current date-time as text. The default is ISO 8601.', `utcNow() → 2025-03-15T13:27:36.1234567Z`, 'Each call returns a new value; store in a variable if you need the same time twice.');
f('formatDateTime', DT, `formatDateTime(timestamp, format?, locale?)`, 'Format a date.', 'Formats a timestamp using .NET custom or standard formats.', `formatDateTime('2025-03-15T13:00:00Z', 'dd/MM/yyyy') → 15/03/2025`, 'Remember MM is month and mm is minutes. HH is 24-hour.');
f('parseDateTime', DT, `parseDateTime(text, locale?, format?)`, 'Text to date.', 'Parses a date string in a given locale or format and returns ISO 8601.', `parseDateTime('20/10/2014', 'fr-fr') → 2014-10-20T00:00:00.0000000`, 'Use when the source uses day/month order.');
f('addDays', DT, `addDays(timestamp, days, format?)`, 'Add days.', 'Adds (or with a negative number subtracts) days.', `addDays('2025-03-15T00:00:00Z', 9) → 2025-03-24T00:00:00.0000000Z`, '');
f('addHours', DT, `addHours(timestamp, hours, format?)`, 'Add hours.', 'Adds hours to a timestamp.', `addHours('2025-03-15T00:00:00Z', 12) → 2025-03-15T12:00:00.0000000Z`, '');
f('addMinutes', DT, `addMinutes(timestamp, minutes, format?)`, 'Add minutes.', 'Adds minutes to a timestamp.', `addMinutes('2025-03-15T00:00:00Z', 30) → 2025-03-15T00:30:00.0000000Z`, '');
f('addSeconds', DT, `addSeconds(timestamp, seconds, format?)`, 'Add seconds.', 'Adds seconds to a timestamp.', `addSeconds('2025-03-15T00:00:00Z', 30) → 2025-03-15T00:00:30.0000000Z`, '');
f('addToTime', DT, `addToTime(timestamp, interval, unit, format?)`, 'Add any unit.', 'Adds an interval in Second, Minute, Hour, Day, Week or Month (also Year).', `addToTime('2025-01-01T00:00:00Z', 7, 'Day') → 2025-01-08T00:00:00.0000000Z`, 'Month arithmetic clamps to the last valid day.');
f('subtractFromTime', DT, `subtractFromTime(timestamp, interval, unit, format?)`, 'Subtract any unit.', 'Subtracts an interval in the chosen unit.', `subtractFromTime('2025-01-02T00:00:00Z', 1, 'Day') → 2025-01-01T00:00:00.0000000Z`, '');
f('getFutureTime', DT, `getFutureTime(interval, unit, format?)`, 'Now plus an interval.', 'Current UTC time plus the interval.', `getFutureTime(5, 'Day') → a time 5 days from now`, 'Shortcut for addToTime(utcNow(), ...).');
f('getPastTime', DT, `getPastTime(interval, unit, format?)`, 'Now minus an interval.', 'Current UTC time minus the interval.', `getPastTime(7, 'Day') → a time 7 days ago`, 'Common in "since last week" filters.');
f('convertFromUtc', DT, `convertFromUtc(timestamp, destinationTimeZone, format?)`, 'UTC to a time zone.', 'Converts UTC to a Windows time zone name.', `convertFromUtc('2025-01-01T08:00:00Z', 'India Standard Time') → 2025-01-01T13:30:00.0000000`, 'Output has no Z because it is local time. IST = UTC+05:30.');
f('convertToUtc', DT, `convertToUtc(timestamp, sourceTimeZone, format?)`, 'Time zone to UTC.', 'Converts a local time to UTC.', `convertToUtc('01/01/2025 00:00:00', 'Pacific Standard Time') → 2025-01-01T08:00:00.0000000Z`, '');
f('convertTimeZone', DT, `convertTimeZone(timestamp, sourceTimeZone, destinationTimeZone, format?)`, 'Between two zones.', 'Converts from any zone to any zone.', `convertTimeZone('2025-01-01T08:00:00Z', 'UTC', 'India Standard Time') → 2025-01-01T13:30:00.0000000`, 'Zone names are Windows names, not Asia/Kolkata.');
f('dateDifference', DT, `dateDifference(startDate, endDate)`, 'Time between two dates.', 'Returns a timespan text (d.hh:mm:ss) from start to end.', `dateDifference('2015-02-08', '2018-07-30') → 1268.00:00:00`, 'Negative if end is before start.');
f('dayOfMonth', DT, `dayOfMonth(timestamp)`, 'Day number in month.', 'Returns 1–31.', `dayOfMonth('2025-03-15T13:27:36Z') → 15`, '');
f('dayOfWeek', DT, `dayOfWeek(timestamp)`, 'Day of the week.', 'Returns 0 (Sunday) to 6 (Saturday).', `dayOfWeek('2018-03-15T13:27:36Z') → 4`, '15 March 2018 was a Thursday.');
f('dayOfYear', DT, `dayOfYear(timestamp)`, 'Day number in year.', 'Returns 1–366.', `dayOfYear('2018-03-15T13:27:36Z') → 74`, '');
f('startOfDay', DT, `startOfDay(timestamp, format?)`, 'Midnight of that day.', 'Returns the start of the day.', `startOfDay('2018-03-15T13:30:30Z') → 2018-03-15T00:00:00.0000000Z`, 'Convert to local time first if you need local midnight.');
f('startOfHour', DT, `startOfHour(timestamp, format?)`, 'Start of the hour.', 'Returns the beginning of the hour.', `startOfHour('2018-03-15T13:30:30Z') → 2018-03-15T13:00:00.0000000Z`, '');
f('startOfMonth', DT, `startOfMonth(timestamp, format?)`, 'First moment of the month.', 'Returns the start of the month.', `startOfMonth('2018-03-15T13:30:30Z') → 2018-03-01T00:00:00.0000000Z`, 'Month-end = addToTime(startOfMonth(next), -1 tick) style logic.');
f('ticks', DT, `ticks(timestamp)`, 'Date as a number.', 'Returns 100-nanosecond ticks since 0001-01-01. Good for comparisons.', `ticks('2018-01-01T00:00:00.0000000Z') → 636503904000000000`, 'A big integer. Compare with greater().');

// Workflow
f('action', WF, `action()`, 'Current action info.', 'Returns the outputs of the current action. Used in run-after style expressions inside it (for example retry policy conditions).', `action().outputs.statusCode → 200`, 'Use actions(\'Name\') to reach another action.');
f('actions', WF, `actions('name')`, 'Outputs of a named action.', 'Returns an object with inputs, outputs, status and more of an earlier action.', `actions('HTTP').outputs.statusCode → 200`, 'Name uses underscores in code view: Get_items, not "Get items".');
f('body', WF, `body('name')`, 'Body of an action result.', 'Shortcut for <code>actions(\'name\').outputs.body</code>.', `body('HTTP')?['id'] → 42`, 'The most used workflow function.');
f('outputs', WF, `outputs('name')`, 'All outputs of an action.', 'Returns the outputs object (headers, statusCode, body).', `outputs('HTTP')['statusCode'] → 200`, '');
f('result', WF, `result('scopeName')`, 'Results of actions inside a scope.', 'Returns an array with the status, inputs, outputs and errors of each top-level action in a scope or loop.', `result('Try') → [{name, status, code, error, ...}]`, 'Filter by status Failed in the catch scope to log errors.');
f('trigger', WF, `trigger()`, 'Trigger info.', 'Returns the trigger object: inputs, outputs, startTime, scheduledTime.', `trigger().startTime → 2025-03-15T13:27:36Z`, '');
f('triggerBody', WF, `triggerBody()`, 'Body of the trigger.', 'Shortcut for the trigger outputs body.', `triggerBody()?['orderId'] → 1042`, 'Use ? for optional fields.');
f('triggerOutputs', WF, `triggerOutputs()`, 'All trigger outputs.', 'Returns headers, body and other trigger outputs.', `triggerOutputs()['headers']['x-correlation-id'] → abc-123`, 'Use for HTTP headers sent to a Request trigger.');
f('triggerFormDataValue', WF, `triggerFormDataValue('key')`, 'One field of form data.', 'Reads a field from a form-data (multipart) request that started the workflow.', `triggerFormDataValue('name') → Asha`, 'Fails if the key is repeated: use the MultiValues version.');
f('triggerFormDataMultiValues', WF, `triggerFormDataMultiValues('key')`, 'All values for a form key.', 'Returns an array of values for that form field.', `triggerFormDataMultiValues('tag') → ["a","b"]`, '');
f('triggerMultipartBody', WF, `triggerMultipartBody(index)`, 'A part of a multipart request.', 'Returns the body of part number N (zero-based) of the trigger request.', `triggerMultipartBody(0) → first part`, '');
f('formDataValue', WF, `formDataValue('action', 'key')`, 'Form field from an action output.', 'Reads a single value from form-data output of an action.', `formDataValue('HTTP', 'name') → Asha`, '');
f('formDataMultiValues', WF, `formDataMultiValues('action', 'key')`, 'All form values from an action.', 'Returns the array of values for a key.', `formDataMultiValues('HTTP', 'tag') → ["a","b"]`, '');
f('multipartBody', WF, `multipartBody('action', index)`, 'A part of an action\'s multipart output.', 'Returns the body of part N of an action result.', `multipartBody('HTTP', 1) → second part`, '');
f('item', WF, `item()`, 'Current item in a loop.', 'Returns the current item inside For each, Filter array or Select. Use items(\'Loop_name\') for outer loops.', `item()?['name'] → Asha`, 'Inside Filter array / Select, item() is the current element.');
f('items', WF, `items('loopName')`, 'Current item of a named loop.', 'Returns the item being processed by the named For each or Until.', `items('For_each')?['id'] → 1042`, 'Needed in nested loops.');
f('iterationIndexes', WF, `iterationIndexes('loopName')`, 'Loop counter.', 'Returns the current iteration index (zero-based) of an Until loop.', `iterationIndexes('Until') → 3`, 'Use for back-off timing inside Until.');
f('parameters', WF, `parameters('name')`, 'Workflow parameter value.', 'Reads a parameter defined in the workflow (or Standard app parameters).', `parameters('apiBaseUrl') → https://api.contoso.com`, 'Use parameters for environment-specific values.');
f('variables', WF, `variables('name')`, 'Variable value.', 'Reads the current value of a variable.', `variables('counter') → 3`, 'Variable must be initialized before.');
f('workflow', WF, `workflow()`, 'Workflow and run info.', 'Returns properties: name, id, type, location, and run (name, id).', `workflow().run.name → 08585...`, 'Use run name as a correlation ID in logs.');
f('listCallbackUrl', WF, `listCallbackUrl()`, 'Callback URL of the trigger or action.', 'Returns the URL a webhook-style action expects to be called back on.', `listCallbackUrl() → https://prod-.../resume?sig=...`, 'Contains a secret signature: do not log it.');

// URI parsing
f('uriHost', UR, `uriHost(uri)`, 'Host name.', 'Returns the host of a URI.', `uriHost('https://www.contoso.com/catalog/shownew.htm?date=today') → www.contoso.com`, '');
f('uriPath', UR, `uriPath(uri)`, 'Path.', 'Returns the path without the query.', `uriPath('https://www.contoso.com/catalog/shownew.htm?date=today') → /catalog/shownew.htm`, '');
f('uriPathAndQuery', UR, `uriPathAndQuery(uri)`, 'Path plus query.', 'Returns path and query string.', `uriPathAndQuery('https://www.contoso.com/catalog/shownew.htm?date=today') → /catalog/shownew.htm?date=today`, '');
f('uriPort', UR, `uriPort(uri)`, 'Port number.', 'Returns the port (default for the scheme when absent).', `uriPort('https://www.contoso.com') → 443`, '');
f('uriQuery', UR, `uriQuery(uri)`, 'Query string.', 'Returns the query including the question mark.', `uriQuery('https://www.contoso.com/a?date=today') → ?date=today`, 'Split on & and = to read values.');
f('uriScheme', UR, `uriScheme(uri)`, 'Scheme.', 'Returns http or https.', `uriScheme('https://www.contoso.com') → https`, '');

// Manipulation
f('addProperty', MN, `addProperty(object, 'name', value)`, 'Add a key to JSON.', 'Returns a new object with the property added. Fails if the key already exists.', `addProperty(json('{"a":1}'), 'b', 2) → {"a":1,"b":2}`, 'Use setProperty to add or overwrite.');
f('setProperty', MN, `setProperty(object, 'name', value)`, 'Set a key in JSON.', 'Adds the property or replaces its value.', `setProperty(json('{"a":1}'), 'a', 5) → {"a":5}`, 'Nest calls to set several.');
f('removeProperty', MN, `removeProperty(object, 'name')`, 'Remove a key.', 'Returns the object without that property.', `removeProperty(json('{"a":1,"b":2}'), 'b') → {"a":1}`, 'Use to strip secrets before logging.');
f('xpath', MN, `xpath(xml, 'xpathExpression')`, 'Query XML.', 'Returns an array of nodes or values matching the XPath.', `xpath(xml(body('Get_order')), '/order/id/text()') → ["1042"]`, 'Returns an array; use first(). For namespaces use local-name().');
f('xml (convert)', MN, `xml(json(...))`, 'JSON to XML (see Conversion).', 'Listed here because XML work usually pairs xml() with xpath().', `xml(json('{"a":{"b":"1"}}')) → <a><b>1</b></a>`, 'Single root required.');
f('union (merge objects)', MN, `union(obj1, obj2)`, 'Merge JSON objects.', 'Combines properties of several objects into one.', `union(json('{"a":1}'), json('{"b":2}')) → {"a":1,"b":2}`, 'If both have the same key, test which wins in your runtime.');
f('json (parse)', MN, `json(text)`, 'Parse JSON text (see Conversion).', 'Convert a string to an object before using property functions.', `json('{"id":1}')?['id'] → 1`, 'Needed when an API returns JSON as plain text.');
f('coalesce (defaults)', MN, `coalesce(body?['x'], 'default')`, 'Default for missing JSON (see Logical).', 'Typical use is after ? to supply fallbacks.', `coalesce(triggerBody()?['region'], 'centralindia') → centralindia`, 'Remember empty text is not null.');

BOOK.add({
  id: 'ref-expressions', part: 18, order: 3, icon: 'ƒx', minutes: 25,
  title: 'Workflow expression functions',
  tagline: 'Every function you can use in a Logic Apps expression, with syntax and a worked example.',
  summary: 'Workflow expressions let you compute values inside a workflow: join text, read JSON, add days, default a missing field. They use the <b>Workflow Definition Language</b>, shared by Logic Apps (Consumption and Standard) and Power Automate. The Catalog tab lists the functions grouped by purpose, each with syntax, a result and a tip.',
  analogy: 'Expressions are the formulas in a spreadsheet cell. The workflow data (trigger body, action outputs, variables) are the cells, and functions like <code>concat</code> or <code>addDays</code> are the formulas you can type in the formula bar.',
  points: [
    'Start a value with <code>@</code> to evaluate it; use <code>@{ }</code> to place a result inside text.',
    '<code>@add(1,2)</code> keeps the <b>type</b> (number); <code>"Total @{add(1,2)}"</code> always gives <b>text</b>.',
    'Use <code>?</code> for optional properties: <code>triggerBody()?[\'address\']?[\'city\']</code> returns null instead of failing.',
    'Wrap optional values in <code>coalesce(value, default)</code> to avoid empty fields downstream.',
    'Dates are <b>ISO 8601 strings</b>; time zones use Windows names such as <code>India Standard Time</code>.',
    'Action names in code use <b>underscores</b>: <code>body(\'Get_items\')</code>.',
    'Prefer built-in actions (<b>Select</b>, <b>Filter array</b>) over loops; use expressions for small reshaping.',
  ],
  read: [
    { h: 'Syntax: @fn() versus @{...}', p: `
      <p>In the designer, a field is either plain text or an expression. Behind the scenes (code view) the rules are:</p>
      <table><tr><th>You write</th><th>Result</th><th>Why</th></tr>
      <tr><td><code>@add(1,2)</code></td><td>number 3</td><td>The whole value is an expression, type is kept.</td></tr>
      <tr><td><code>Total: @{add(1,2)}</code></td><td>text "Total: 3"</td><td>Interpolation always builds a string.</td></tr>
      <tr><td><code>@@add(1,2)</code></td><td>text "@add(1,2)"</td><td>@@ is an escaped @.</td></tr>
      <tr><td><code>@{triggerBody()?['items']}</code> inside text</td><td>JSON text of the array</td><td>Arrays and objects become JSON strings in text.</td></tr></table>
      <p>Single quotes delimit strings. A quote inside a string is written twice: <code>'Asha''s'</code>. Function names are not case-sensitive but property names are.</p>` },
    { h: 'Null handling: ?, coalesce and safe reads', p: `
      <ul>
        <li><b>Read optional JSON</b>: <code>body('Parse_JSON')?['customer']?['email']</code>. Each <code>?</code> stops the chain and returns null if the part before is missing.</li>
        <li><b>Give a default</b>: <code>coalesce(body('Parse_JSON')?['email'], 'unknown@contoso.com')</code>.</li>
        <li><b>Empty vs null</b>: <code>coalesce('', 'x')</code> returns the empty string because it is not null. Use <code>if(empty(value), 'x', value)</code> to cover both.</li>
        <li><b>First of a list</b>: <code>first()</code> of an empty array is null; guard with <code>if(empty(arr), null, first(arr))</code> or use <code>coalesce(first(arr), 'none')</code>.</li>
        <li><b>Condition on missing field</b>: <code>not(equals(triggerBody()?['x'], null))</code>.</li>
      </ul>
      <p class="note">If you see <i>InvalidTemplate: property not found</i>, you forgot a <code>?</code> or Parse JSON schema marks the field required but the payload omits it.</p>` },
    { h: 'String interpolation recipes', p: `
      <table><tr><th>Need</th><th>Expression</th></tr>
      <tr><td>URL with encoded value</td><td><code>https://api.contoso.com/search?q=@{encodeUriComponent(triggerBody()?['term'])}</code></td></tr>
      <tr><td>File name with date</td><td><code>invoice-@{formatDateTime(utcNow(), 'yyyyMMdd')}.pdf</code></td></tr>
      <tr><td>Message with run link</td><td><code>Run @{workflow().run.name} failed</code></td></tr>
      <tr><td>JSON body built as text</td><td><code>{"id": "@{guid()}", "at": "@{utcNow()}"}</code> (prefer Compose with a real object)</td></tr></table>` },
    { h: 'Common recipes', p: `
      <table><tr><th>Goal</th><th>Expression</th></tr>
      <tr><td>Today in India (IST)</td><td><code>convertTimeZone(utcNow(), 'UTC', 'India Standard Time', 'yyyy-MM-dd')</code></td></tr>
      <tr><td>Yesterday, start of day, UTC</td><td><code>startOfDay(addDays(utcNow(), -1))</code></td></tr>
      <tr><td>Last day of this month</td><td><code>addDays(startOfMonth(addToTime(utcNow(), 1, 'Month')), -1)</code></td></tr>
      <tr><td>File extension</td><td><code>last(split(triggerBody()?['name'], '.'))</code></td></tr>
      <tr><td>Count items</td><td><code>length(body('Filter_array'))</code></td></tr>
      <tr><td>Is array empty?</td><td><code>empty(body('Get_items')?['value'])</code></td></tr>
      <tr><td>Basic auth header</td><td><code>concat('Basic ', base64(concat(parameters('user'), ':', parameters('pass'))))</code> (keep secrets in Key Vault)</td></tr>
      <tr><td>Merge two objects</td><td><code>union(body('A'), body('B'))</code></td></tr>
      <tr><td>Page through 100 at a time</td><td><code>take(skip(variables('all'), mul(variables('page'), 100)), 100)</code></td></tr>
      <tr><td>Error text of failed action</td><td><code>actions('HTTP')?['outputs']?['body']?['error']?['message']</code></td></tr></table>` },
    { h: 'Where expressions run and common traps', p: `
      <ul>
        <li>Expressions are evaluated by the workflow engine. A bad expression fails the action with <code>InvalidTemplate</code> before the call.</li>
        <li>Use the <b>expression editor</b> in the designer; it shows dynamic content and function help.</li>
        <li>Dates are strings. <code>formatDateTime</code> output depends on the format; use <code>yyyy-MM-ddTHH:mm:ssZ</code> style for APIs.</li>
        <li>Equality is type-sensitive: compare <code>string(x)</code> with text, <code>int(x)</code> with numbers.</li>
        <li>Large loops with heavy expressions are slow. Use <b>Select</b>, <b>Filter array</b>, <b>Join</b> instead.</li>
        <li>The function list is shared with Power Automate; a few functions (for example <code>chunk</code>, <code>nthIndexOf</code>, <code>dateDifference</code>) arrived later, so very old workflows or tools may not know them.</li>
      </ul>` },
  ],
  terms: [
    ['Expression', 'A formula evaluated at run time, starting with @.'],
    ['Interpolation', 'Placing <code>@{ }</code> results inside text.'],
    ['Dynamic content', 'Designer tokens that insert expressions like <code>body(\'Get_items\')</code> for you.'],
    ['? operator', 'Null-safe property or index access.'],
    ['coalesce', 'Returns the first non-null argument.'],
    ['ISO 8601', 'Standard date-time text like 2025-03-15T13:27:36Z.'],
    ['Ticks', 'Count of 100-nanosecond units since 0001-01-01; used to compare dates.'],
    ['Windows time zone name', 'Names such as "India Standard Time", used by time-zone functions.'],
    ['Idempotency key', 'A value such as guid() or a business ID used to make repeats harmless.'],
    ['Workflow Definition Language', 'The JSON-based language behind workflows and expressions.'],
    ['Run-after', 'Setting that decides when an action runs depending on the previous action status.'],
  ],
  links: [
    ['Reference guide to workflow expression functions', 'https://learn.microsoft.com/azure/logic-apps/workflow-definition-language-functions-reference'],
    ['Workflow definition language schema', 'https://learn.microsoft.com/azure/logic-apps/logic-apps-workflow-definition-language'],
    ['Custom date and time format strings (.NET)', 'https://learn.microsoft.com/dotnet/standard/base-types/custom-date-and-time-format-strings'],
    ['Default time zone IDs (Windows)', 'https://learn.microsoft.com/windows-hardware/manufacture/desktop/default-time-zones'],
  ],
  quiz: [
    { q: 'What is the difference between <code>@add(1,2)</code> and <code>Total @{add(1,2)}</code>?', a: ['No difference', 'The first keeps a number; the second is text', 'The second fails', 'The first is text'], c: 1, why: 'Interpolation always creates a string.' },
    { q: 'Which expression safely reads an optional nested property?', a: ['body[\'a\'][\'b\']', 'body?[\'a\']?[\'b\']', 'body.a.b!', 'body(\'a\',\'b\')'], c: 1, why: 'The ? operator returns null when a part is missing.' },
    { q: 'What does <code>coalesce(null, \'x\')</code> return?', a: ['null', 'x', 'empty string', 'error'], c: 1, why: 'The first non-null value.' },
    { q: 'Which function converts UTC to Indian time?', a: ['convertFromUtc(ts, \'India Standard Time\')', 'addHours(ts, 5)', 'formatDateTime(ts, \'IST\')', 'utcNow(\'IST\')'], c: 0, why: 'Use Windows time zone names. Adding 5 hours ignores the 30 minutes.' },
    { q: 'You need the result of the Filter array action as the first match only. Use:', a: ['body(\'Filter_array\')', 'first(body(\'Filter_array\'))', 'item()', 'last(variables())'], c: 1, why: 'Filter returns an array even for one match.' },
    { q: 'How do you write a literal @ at the start of text?', a: ['\\@', '@@', '@{@}', '%@'], c: 1, why: '@@ is the escape.' },
  ],
  catalog: {
    intro: 'Every function of the workflow expression language, grouped by purpose. Tap an entry to see its syntax, a worked example and a tip. Examples use the form <i>input → result</i>. The <b>Syntax</b> group lists operators and the <b>Implicit conversion notes</b> group explains how types behave.',
    groupBy: 'cat',
    filters: ['cat'],
    filterLabels: { cat: 'Category' },
    fields: [['syntax', 'Syntax'], ['purpose', 'What it does'], ['example', 'Example'], ['tips', 'Tips']],
    note: 'Function lists grow over time and a few functions behave slightly differently in Power Automate or older runtimes. Check the <a href="https://learn.microsoft.com/azure/logic-apps/workflow-definition-language-functions-reference">official function reference</a> when something differs. Some examples are marked "verify" where behaviour depends on runtime.',
    items: FX,
  },
  related: ['ref-connectors', 'logic-apps'],
});

BOOK.extend('logic-apps', { related: ['ref-connectors', 'ref-expressions'] });
BOOK.extend('logic-apps-standard', { related: ['ref-connectors'] });
BOOK.extend('integration-patterns', { related: ['ref-connectors'] });
})();


