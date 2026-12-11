BOOK.add({
  id: 'azure-openai', part: 16, order: 1, icon: '🤖', minutes: 40,
  title: 'Azure OpenAI in Azure AI Foundry',
  tagline: 'Models, deployments, tokens, quotas and 429s, safety, private access and an APIM AI gateway.',
  summary: '<b>Azure OpenAI</b> gives you OpenAI-family models (chat, reasoning, embeddings, image, speech) as an Azure service, inside your tenant, with Entra ID, private endpoints, content safety and enterprise terms. You create a <b>resource</b> in <b>Azure AI Foundry</b> (also branded Microsoft Foundry), <b>deploy</b> a model, and call it over REST/SDK. You pay per <b>token</b> (or for reserved capacity), and you must handle <b>quotas and 429 errors</b>.',
  analogy: 'Think of a rented kitchen with a strict gas supply. The model is the chef; a <b>deployment</b> is the chef\'s station with a fixed gas allowance (tokens per minute). Order too fast and the supply valve closes (HTTP 429): you wait or use another station. Tokens are the grams of ingredients: each order is charged for what goes in and what comes out.',
  points: [
    'A <b>model</b> (for example a GPT chat model) is made available through a named <b>deployment</b> with a type (Standard, Global, DataZone, Provisioned, Batch) and a <b>capacity</b> (TPM quota).',
    '<b>Tokens</b> are pieces of words (about 4 English characters, less for Indian languages). You pay for <b>input</b> and <b>output</b> tokens, output usually costing 3-5x more per token.',
    '<b>Quota</b> is per subscription, region and model, in <b>TPM</b> (tokens per minute) with a matching RPM. When you exceed it you get <b>429</b> with a <code>Retry-After</code> header.',
    'Your prompts and outputs are <b>not used to train</b> the base models and stay in your tenant; use <b>private endpoints + managed identity</b> and turn off key access.',
    '<b>Content filters</b> check prompts and answers for harm categories, jailbreaks and (optionally) protected material. Tune them per deployment.',
    'Put <b>API Management</b> in front as an <b>AI gateway</b>: per-team token limits, token metrics for chargeback, retries and load balancing across several deployments.',
  ],
  read: [
    { h: 'What you actually get', p: `
      <ul>
        <li><b>Azure OpenAI resource</b>: an endpoint like <code>https://oai-shop-prod.openai.azure.com/</code> (a Cognitive Services account of kind <code>OpenAI</code>). It can also be an <b>Azure AI Foundry</b> resource, which adds the model catalog (OpenAI plus other vendors\' models), the playground, evaluations, safety tooling and Agent Service on the same account.</li>
        <li><b>Models</b>: chat/reasoning models, small and large variants, <b>embedding</b> models (for search and RAG), image, audio/speech and realtime models. Names and versions change every few months. Check the model catalog and the retirement dates before you build; a retired model stops working.</li>
        <li><b>Enterprise controls</b>: Entra ID and RBAC, private networking, customer-managed keys, diagnostic logs, regional/data-zone options and content safety.</li>
        <li><b>Data</b>: prompts and completions are not used to train foundation models. Abuse monitoring may retain data briefly; qualifying customers can request modified abuse monitoring. Confirm current terms with your compliance team.</li>
      </ul>
      <p class="note">Azure OpenAI vs the public OpenAI API: the models are the same family but the contracts, networking, identity, SLAs and region availability differ. For corporate data choose Azure.</p>` },
    { h: 'Deployment types: where and how it runs', p: `
      <table><tr><th>Type</th><th>Billing</th><th>Data processed</th><th>Use when</th></tr>
      <tr><td><b>Global Standard</b></td><td>Pay per token</td><td>Any Azure region (data at rest stays in your resource region)</td><td>Default for most workloads: best availability and quota</td></tr>
      <tr><td><b>DataZone Standard</b></td><td>Pay per token (slightly higher)</td><td>Within a data zone (US or EU)</td><td>Residency rules limit processing to a zone</td></tr>
      <tr><td><b>Standard (regional)</b></td><td>Pay per token</td><td>Only in the resource region</td><td>Strict regional processing; limited models and quota</td></tr>
      <tr><td><b>Provisioned (PTU)</b></td><td>Fixed price per PTU-hour (reservations give discounts)</td><td>Regional, DataZone or Global variants</td><td>Steady high volume, low and predictable latency, no 429 within capacity</td></tr>
      <tr><td><b>Batch</b></td><td>About 50% below standard price</td><td>Global or DataZone</td><td>Offline jobs with up to 24 h turnaround (classification, summaries, embeddings)</td></tr></table>
      <p>India note: model availability in Central India is limited and changes often, and there was no India data zone at the time of writing. Most Indian teams use Global Standard and check their own data-residency obligations, or pick the nearest region that hosts the model (for example Sweden or UAE North regions) and say so in the architecture review.</p>` },
    { h: 'Tokens and pricing basics', p: `
      <p>A <b>token</b> is a chunk of text: "unbelievable" may be 3 tokens. English averages about 0.75 words per token; Hindi and other Indic scripts use <b>more tokens per word</b> (often 2-4x), so they cost more. Images and tool schemas also count.</p>
      <table><tr><th>Item</th><th>What is billed</th></tr>
      <tr><td>Input (prompt) tokens</td><td>System prompt + conversation history + retrieved documents + tool definitions + user message</td></tr>
      <tr><td>Output (completion) tokens</td><td>Everything the model writes, including hidden <b>reasoning tokens</b> for reasoning models</td></tr>
      <tr><td>Cached input</td><td>Repeated prompt prefixes are often billed at a discount (prompt caching). Put the stable part first</td></tr></table>
      <p><b>Approximate list prices</b> (USD per 1 million tokens, change often; always check the pricing page): small chat model about $0.15 input / $0.60 output; large general model about $2.5 input / $10 output; embeddings about $0.02-0.13 input. Use the cost tab to try your own numbers.</p>
      <p><b>Cost levers:</b> shorter prompts, smaller models for easy tasks (route by difficulty), limit <code>max_tokens</code>, trim chat history, cache answers, batch for offline work, prompt caching, and retrieve fewer but better chunks.</p>` },
    { h: 'Quotas, TPM/RPM and 429s', p: `
      <ul>
        <li><b>Quota</b> is granted per subscription + region + model + deployment type, measured in <b>TPM</b> (thousands of tokens per minute). Each deployment you create takes a slice of that quota. RPM is derived, about 6 requests per minute per 1,000 TPM for chat models.</li>
        <li>The limit is checked on <b>estimated tokens</b> = prompt + <code>max_tokens</code>. A huge <code>max_tokens</code> reserves quota you never use, causing needless 429s. Set it realistically.</li>
        <li>Exceed it and you get <b>HTTP 429</b> with <code>Retry-After</code> (seconds). Provisioned deployments return 429 too when you exceed provisioned capacity.</li>
        <li><b>Client handling</b>: honour <code>Retry-After</code>, exponential back-off with jitter, bounded retries, a queue for non-interactive work. The official SDKs retry a couple of times by default.</li>
        <li><b>Scale beyond one deployment</b>: several deployments (other regions or other subscriptions) behind a gateway; request more quota; move steady load to PTU; push offline work to Batch.</li>
      </ul>` },
    { h: 'Safety, content filtering and responsible use', p: `
      <ul>
        <li><b>Content filters</b> run on prompt and completion: hate, sexual, violence and self-harm at severity levels, plus <b>Prompt Shields</b> (jailbreak and indirect prompt injection), groundedness detection and protected-material detection. A filtered request returns an error or a truncated answer with <code>finish_reason: content_filter</code>.</li>
        <li>Create a custom filter policy per deployment (stricter for public chatbots, looser for internal analysis, with approval for changes).</li>
        <li><b>Prompt injection</b>: any text the model reads (web pages, emails, documents) can contain instructions. Never give the model power it should not have: scope tools narrowly, require human approval for actions, validate arguments, and never put secrets in prompts.</li>
        <li><b>PII</b>: redact or avoid sending personal data unless needed; log carefully.</li>
        <li><b>Human oversight and evaluation</b>: test with red-team prompts before go-live; add a feedback button.</li>
      </ul>` },
    { h: 'Private access and identity', p: `
      <ul>
        <li>Use <b>Entra ID</b>: give the app\'s <b>managed identity</b> the role <i>Cognitive Services OpenAI User</i> (inference only) on the resource. Developers who deploy models need <i>Cognitive Services OpenAI Contributor</i> or similar. Set <code>disableLocalAuth: true</code> so API keys cannot be used.</li>
        <li>Add a <b>private endpoint</b> (sub-resource <code>account</code>) and set <b>public network access: Disabled</b>. Private DNS zones: <code>privatelink.openai.azure.com</code> and <code>privatelink.cognitiveservices.azure.com</code>.</li>
        <li>If you run APIM or an app in a VNet, the model resource only needs to accept traffic from the gateway.</li>
        <li><b>Diagnostics</b>: send audit and request logs to Log Analytics (be careful whether prompt content is logged).</li>
      </ul>` },
    { h: 'Prompt engineering and tool calling, practical basics', p: `
      <ul>
        <li><b>System message</b>: role, audience, tone, boundaries, output format. Keep it short, specific and testable.</li>
        <li><b>Be explicit</b>: say what to do and what not to do; give 1-3 examples (few-shot) of the exact output format; ask for JSON with a schema (<b>structured outputs</b>) when code consumes the answer.</li>
        <li><b>Ground it</b>: pass the facts it should use and say "if not in the context, say you do not know" (see the RAG chapter).</li>
        <li><b>Temperature</b>: low (0-0.3) for extraction and classification; higher for brainstorming. Reasoning models ignore or restrict some sampling settings.</li>
        <li><b>Function / tool calling</b>: you describe functions (name, description, JSON schema) in the request; the model replies with a <code>tool_calls</code> message naming a function and arguments; <b>your code</b> runs it and sends the result back as a <code>tool</code> message; the model then writes the final answer. The model never executes anything itself. Validate arguments and limit what each tool can do.</li>
        <li><b>Evaluate changes</b>: keep a set of 30-100 real questions with expected answers; re-run after each prompt or model change.</li>
      </ul>` },
    { h: 'Monitoring tokens and cost; APIM as the AI gateway', p: `
      <p><b>Monitor</b>: Azure Monitor metrics on the resource (processed prompt tokens, generated completion tokens, requests, latency, throttled requests); diagnostic logs; for cost per team or app, you need an identity in front, which is what the gateway provides.</p>
      <p><b>API Management as AI gateway</b> gives you one stable URL and policies:</p>
      <ul>
        <li><code>llm-token-limit</code> (earlier name <code>azure-openai-token-limit</code>): tokens-per-minute or quota per subscription key, app or user. Rejects with 429 before spending quota.</li>
        <li><code>llm-emit-token-metric</code>: sends prompt/completion token counts with dimensions (team, app) to Application Insights for showback.</li>
        <li><b>Backend pool</b>: several model deployments behind one backend with <b>weighted</b>, <b>priority</b> (failover) or round-robin balancing and a <b>circuit breaker</b> that stops sending to a deployment returning 429/5xx until its <code>Retry-After</code> passes.</li>
        <li><b>Retry policy</b> on 429/5xx so a second deployment answers; semantic caching (cache similar prompts), content safety policy, authentication with managed identity so clients never hold model keys.</li>
      </ul>
      <p class="note">Pattern: PTU deployment as priority 1 for baseline load, Global Standard deployment as priority 2 for overflow, both behind APIM.</p>` },
  ],
  terms: [
    ['Token', 'A piece of text (word fragment) the model reads or writes. Billing and limits are measured in tokens.'],
    ['Deployment', 'A named instance of a model in your resource with a type and capacity. Your app calls the deployment name.'],
    ['TPM / RPM', 'Tokens per minute and requests per minute: the rate limits of a deployment.'],
    ['429 / Retry-After', 'HTTP status for "too many requests" and the header telling you how many seconds to wait.'],
    ['PTU', 'Provisioned throughput unit: reserved model capacity billed per hour, giving stable latency and throughput.'],
    ['Global / DataZone / Regional Standard', 'Pay-per-token deployment types that differ in where prompts are processed.'],
    ['Batch deployment', 'Asynchronous processing at about half price with up to 24 hours turnaround.'],
    ['Embedding', 'A vector of numbers that represents the meaning of text, used for similarity search.'],
    ['Context window', 'Maximum tokens (prompt plus answer) a model can handle in one request.'],
    ['Function / tool calling', 'The model returns a structured request to call your function; your code runs it and returns the result.'],
    ['Structured outputs', 'Forcing the model\'s answer to match a JSON schema.'],
    ['Content filter', 'Safety classifiers on prompts and completions with configurable severity thresholds.'],
    ['Prompt injection', 'Malicious instructions hidden in content the model reads, trying to change its behaviour.'],
    ['AI gateway', 'API Management in front of model endpoints, adding token limits, metrics, retries and load balancing.'],
    ['Backend pool', 'APIM object grouping several backends with weights, priorities and circuit breakers.'],
    ['Prompt caching', 'Discounted billing for repeated prompt prefixes.'],
  ],
  links: [
    ['Azure OpenAI documentation', 'https://learn.microsoft.com/azure/ai-services/openai/overview'],
    ['Deployment types', 'https://learn.microsoft.com/azure/ai-services/openai/how-to/deployment-types'],
    ['Quotas and limits', 'https://learn.microsoft.com/azure/ai-services/openai/quotas-limits'],
    ['Provisioned throughput', 'https://learn.microsoft.com/azure/ai-services/openai/concepts/provisioned-throughput'],
    ['Content filtering', 'https://learn.microsoft.com/azure/ai-services/openai/concepts/content-filter'],
    ['Authenticate with Microsoft Entra ID', 'https://learn.microsoft.com/azure/ai-services/openai/how-to/managed-identity'],
    ['AI gateway capabilities in API Management', 'https://learn.microsoft.com/azure/api-management/genai-gateway-capabilities'],
    ['Azure OpenAI pricing', 'https://azure.microsoft.com/pricing/details/cognitive-services/openai-service/'],
  ],

  arch: [
    {
      id: 'gateway', title: 'APIM AI gateway over two deployments', vb: [360, 390],
      desc: 'An app calls one gateway URL. API Management applies token limits and spreads traffic over two model deployments with weights and retries. When a deployment answers 429 or is down, APIM retries and then falls back. A fallback deployment catches what the pair cannot serve.',
      normal: 'Normal day: both deployments share the load roughly evenly and no request fails.',
      zones: [{ label: 'Azure', x: 8, y: 70, w: 344, h: 320, tone: 'net' }],
      nodes: [
        { id: 'app', label: 'App / agents', sub: 'many clients', icon: '📱', x: 180, y: 36, kind: 'source', rate: 2,
          info: { what: 'Chatbots, back-end jobs and agents calling the model through one URL.', how: ['Subscription key or Entra token per team', 'Honour Retry-After from the gateway'] } },
        { id: 'apim', label: 'APIM gateway', sub: 'limits + routing', icon: '🛡️', x: 180, y: 115, conc: 12, cap: 25, maxWait: 8, retries: 2, retryDelay: 0.5,
          info: { what: 'The AI gateway. Authenticates the caller, enforces token limits, emits token metrics and picks a backend.', how: ['<code>llm-token-limit</code>', '<code>llm-emit-token-metric</code>', 'Backend pool with weights 50/50 and a circuit breaker', 'Retry on 429 and 5xx'], cost: 'Basic v2 about $0.17 per hour (about $125 a month); Developer tier about $50 for tests; Consumption tier has no backend pools.', breaks: ['Clients bypass it with the model key: disable local auth'], see: 'apim' } },
        { id: 'dA', label: 'Deployment A', sub: 'Region 1 · weight 50', icon: '🧠', x: 65, y: 215, w: 96, conc: 3, cap: 3, maxWait: 3,
          info: { what: 'First model deployment (for example in one region). Quota is a slice of the subscription\'s TPM.', how: ['Standard pay-per-token', 'Own content filter policy'], cost: 'Per token. No idle cost.', breaks: ['Quota exhausted → 429', 'Regional incident'], see: 'monitor-insights' } },
        { id: 'dB', label: 'Deployment B', sub: 'Region 2 · weight 50', icon: '🧠', x: 180, y: 215, w: 96, conc: 3, cap: 3, maxWait: 3,
          info: { what: 'Second deployment, ideally in another region or subscription with its own quota.', how: ['Same model and version as A', 'Priority 2 if A is a PTU deployment'], cost: 'Per token. A PTU deployment instead costs a fixed hourly price.' } },
        { id: 'dC', label: 'Fallback', sub: 'PTU / 2nd sub', icon: '🛟', x: 295, y: 215, w: 96, conc: 3, cap: 3, maxWait: 3,
          info: { what: 'Second-tier deployment used only when the weighted pair fails or throttles (priority 2): for example a Provisioned deployment, or a deployment in a different subscription with separate quota.', cost: 'Idle cost is zero for pay-per-token; a PTU fallback has a fixed hourly price.', breaks: ['Fallback has smaller capacity: it also returns 429 when overloaded'] } },
        { id: 'metrics', label: 'Token metrics', sub: 'App Insights', icon: '📊', x: 180, y: 315, kind: 'store', conc: 20, cap: 40,
          info: { what: 'Prompt and completion token counts per team and app, for showback and alerts.', how: ['Alert on tokens per hour', 'Workbook by team'], cost: 'Log ingestion cost, small.' } },
      ],
      links: [
        { from: 'app', to: 'apim', label: 'HTTPS', sync: true },
        { from: 'apim', to: 'dA', label: 'weight 50', w: 1, sync: true },
        { from: 'apim', to: 'dB', label: 'weight 50', w: 1, sync: true },
        { from: 'dA', to: 'metrics' },
        { from: 'dB', to: 'metrics' },
        { from: 'apim', to: 'dC', fail: true, label: 'after retries', via: [[330, 115], [330, 190]] },
        { from: 'dC', to: 'metrics' },
      ],
      scenarios: [
        { id: 'quota', label: 'Quota 429s', load: 5, desc: '<b>A burst of 5x requests exceeds both deployments\' TPM.</b> Each deployment rejects excess requests with 429 (<code>maxWait</code> throttle). APIM retries on the other deployment; the rest spills to the <b>Fallback</b> deployment, and what still cannot be served is rejected back to the client (<b>lost</b>, red; in real life a 429 with Retry-After). Add a token limit per team so one client cannot take all quota.' },
        { id: 'regiondown', label: 'Region down', down: ['dB'], desc: '<b>Deployment B\'s region has an incident.</b> Calls routed to B fail, APIM retries (amber) and then sends the request to the <b>Fallback</b> deployment, so users still get answers. In real APIM the circuit breaker also removes B from the pool for a minute so retries are rare.' },
        { id: 'spike', label: 'Traffic spike x3', load: 3, desc: '<b>A campaign triples requests.</b> The two deployments run near their limits, queues of waiting calls grow and a few requests bounce. This is the signal to request more quota, add PTU for the baseline or move offline work to Batch.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One chat request through the gateway', diagram: 'gateway',
      steps: [
        { t: 'App calls the gateway URL', links: ['app>apim'], d: '<p>A POST to <code>/openai/deployments/chat/chat/completions</code> on the APIM host with the team\'s subscription key (or an Entra token). The app never sees the model key.</p>' },
        { t: 'Policies run: auth and token limit', links: ['app>apim'], nodes: ['apim'], d: '<p>APIM checks the subscription, then <code>llm-token-limit</code> estimates the prompt tokens and compares with the team\'s tokens-per-minute. Over the limit: immediate 429 from the gateway, no model quota used.</p>' },
        { t: 'Backend pool picks a deployment', links: ['apim>dA', 'apim>dB'], d: '<p>Weighted choice (or priority). Circuit-broken backends are skipped. APIM authenticates to the model with its <b>managed identity</b>.</p>' },
        { t: 'The model answers (or throttles)', links: ['apim>dA', 'apim>dB'], d: '<p>The deployment returns the completion with a <code>usage</code> block (prompt, completion, total tokens). If it is over TPM it returns 429 with Retry-After.</p>', warn: 'Reserve of quota is based on prompt tokens plus max_tokens, not on what was actually generated.' },
        { t: 'Retry on the other deployment', links: ['apim>dA', 'apim>dB'], nodes: ['apim'], d: '<p>On 429 or 5xx the <code>retry</code> policy sends the request again, normally to the other backend. Keep the total retry time under your client timeout.</p>' },
        { t: 'Tokens are recorded', links: ['dA>metrics', 'dB>metrics'], d: '<p><code>llm-emit-token-metric</code> writes counts with dimensions such as team and app. Finance gets cost per team from these.</p>' },
        { t: 'All busy: fallback, then degrade gracefully', links: ['apim>dC'], d: '<p>If the pool still fails, the request goes to the priority-2 fallback. If that is saturated too, return 429 with <code>Retry-After</code> or enqueue the work. The client shows "busy, try in a moment" instead of failing silently.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Choose the deployment type by traffic shape, latency needs and residency. You can mix them behind one gateway.',
    cols: ['', 'Global Standard', 'DataZone Standard', 'Regional Standard', 'Provisioned (PTU)', 'Batch'],
    rows: [
      ['Billing', 'Per token', 'Per token (premium)', 'Per token (premium)', 'Per PTU-hour, fixed', 'Per token, about 50% off'],
      ['Latency', 'Variable', 'Variable', 'Variable', 'Low and predictable', 'Hours (async)'],
      ['429 risk', 'Medium (shared quota)', 'Medium', 'Higher (small quotas)', 'Only above provisioned capacity', 'Queued, not rejected'],
      ['Data processing', 'Any Azure region', 'Inside US or EU zone', 'Inside the region', 'Regional/DataZone/Global options', 'Global or DataZone'],
      ['Minimum commitment', 'None', 'None', 'None', 'Capacity block, monthly/annual reservation helps', 'None'],
      ['Best for', 'Most apps, prototypes', 'Residency rules', 'Strict regional rules', 'Steady heavy traffic, SLAs', 'Offline classification, summaries'],
    ],
    best: [
      { name: 'Global Standard', when: 'Default for prototypes and most production apps; highest quota and newest models.' },
      { name: 'Provisioned (PTU)', when: 'You send steady high volume (for example millions of tokens an hour all day) and need predictable latency. Often cheaper than pay-per-token above a utilisation threshold.' },
      { name: 'Batch', when: 'Nightly jobs: tag documents, translate, score. Half price, no interactive need.' },
      { name: 'Regional / DataZone', when: 'Policy requires processing to stay in a region or zone, accepting higher price and tighter quota.' },
    ],
  },
  decide: {
    title: 'Which deployment type?', start: 'q1',
    nodes: {
      q1: { q: 'Can the work wait hours (offline job, no user waiting)?', a: [['Yes', 'rBatch'], ['No, interactive', 'q2']] },
      q2: { q: 'Must prompts be processed only inside a region or zone?', a: [['Yes', 'rReg'], ['No', 'q3']] },
      q3: { q: 'Is traffic high and steady 24x7, and do you need predictable latency?', a: [['Yes', 'rPtu'], ['No, spiky or modest', 'rGlobal']] },
      rBatch: { r: 'Batch deployment', why: 'About half price and separate quota. Submit a file of requests, collect results within 24 hours.' },
      rReg: { r: 'DataZone or Regional Standard', why: 'Pick the smallest scope that satisfies policy. Plan for tighter quota and add a second deployment.' },
      rPtu: { r: 'Provisioned (PTU) with Global Standard overflow', why: 'PTU for baseline, spill the peaks to pay-per-token through the gateway.' },
      rGlobal: { r: 'Global Standard', why: 'Pay per token, no idle cost. Add APIM for limits and failover.' },
    },
  },

  cost: {
    intro: 'Monthly model cost for the same workload on different deployment choices. <b>Prices are approximate list prices in USD per million tokens and change often; edit them from the pricing page.</b> PTU is shown as a fixed price for a small deployment.',
    inputs: [
      { id: 'req', label: 'Requests per day', min: 100, max: 500000, val: 5000, log: true, unit: '/day' },
      { id: 'tin', label: 'Input tokens per request', min: 100, max: 20000, val: 1500, log: true, unit: 'tokens' },
      { id: 'tout', label: 'Output tokens per request', min: 20, max: 4000, val: 400, log: true, unit: 'tokens' },
    ],
    plans: [
      { name: 'Small model, Global Standard', note: 'about $0.15 in / $0.60 out per 1M tokens', items: [
        { label: 'Input tokens', unit: 'million', price: 0.15, qty: v => v.req * 30 * v.tin / 1e6 },
        { label: 'Output tokens', unit: 'million', price: 0.60, qty: v => v.req * 30 * v.tout / 1e6 },
      ] },
      { name: 'Large model, Global Standard', note: 'about $2.50 in / $10 out per 1M tokens', items: [
        { label: 'Input tokens', unit: 'million', price: 2.5, qty: v => v.req * 30 * v.tin / 1e6 },
        { label: 'Output tokens', unit: 'million', price: 10, qty: v => v.req * 30 * v.tout / 1e6 },
      ] },
      { name: 'Large model, Batch', note: 'about 50% of standard; offline work only', items: [
        { label: 'Input tokens', unit: 'million', price: 1.25, qty: v => v.req * 30 * v.tin / 1e6 },
        { label: 'Output tokens', unit: 'million', price: 5, qty: v => v.req * 30 * v.tout / 1e6 },
      ] },
      { name: 'Large model, Provisioned', noBest: false, note: 'about $1 per PTU-hour, 15 PTU minimum block (varies by model)', items: [
        { label: 'PTU hours', unit: 'PTU-hour', price: 1, qty: v => 15 * 730 },
      ] },
    ],
    tips: [
      'Output tokens usually cost 4x input. Short answers (structured JSON, "answer in 3 sentences") cut the bill more than short questions.',
      'Provisioned only wins when you keep it busy. Compare its fixed monthly price with your pay-per-token bill at <b>peak sustained</b> volume.',
      'Route easy requests (classification, extraction) to a small model and hard ones to a large one: often 5-10x cheaper overall.',
      'Trim chat history and retrieved text; every repeated token is paid each turn. Use prompt caching by putting static instructions first.',
      'Add an APIM token limit per team so a runaway loop cannot burn the budget overnight.',
    ],
  },

  build: {
    intro: 'Deploy a private Azure OpenAI resource with a model deployment, call it with managed identity (no keys), and put APIM in front with token limits, metrics and retry across two deployments.',
    arch: 'App with managed identity &rarr; APIM (<code>apim-ai-prod</code>) &rarr; two deployments <code>chat</code> in <code>oai-shop-a</code> and <code>oai-shop-b</code> &rarr; token metrics to Application Insights. Model resources have public access disabled and keys off.',
    steps: [
      { t: 'Create the resource and a deployment', d: 'Pick a region that hosts the model you want (check the model availability table). Capacity for chat deployments is in units of 1,000 TPM.',
        portal: '1. Portal → <b>Azure AI Foundry</b> (or Create a resource → Azure OpenAI) → create resource <code>oai-shop-a</code>.\n2. Open the Foundry portal → <b>Deployments → Deploy model</b> → choose the chat model → name <code>chat</code> → type <b>Global Standard</b> → set TPM (for example 100K).\n3. Under <b>Safety + security → Content filters</b>, create or assign the filter policy.',
        cli: 'az group create -n rg-ai-prod -l swedencentral\n\naz cognitiveservices account create -g rg-ai-prod -n oai-shop-a \\\n  -l swedencentral --kind OpenAI --sku S0 --custom-domain oai-shop-a\n\naz cognitiveservices account deployment create -g rg-ai-prod -n oai-shop-a \\\n  --deployment-name chat --model-name gpt-4o-mini --model-version "2024-07-18" \\\n  --model-format OpenAI --sku-name GlobalStandard --sku-capacity 100',
        bicep: "param location string = 'swedencentral'\n\nresource oai 'Microsoft.CognitiveServices/accounts@2024-10-01' = {\n  name: 'oai-shop-a'\n  location: location\n  kind: 'OpenAI'\n  sku: { name: 'S0' }\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    customSubDomainName: 'oai-shop-a'\n    disableLocalAuth: true\n    publicNetworkAccess: 'Disabled'\n  }\n}\n\nresource chat 'Microsoft.CognitiveServices/accounts/deployments@2024-10-01' = {\n  parent: oai\n  name: 'chat'\n  sku: { name: 'GlobalStandard', capacity: 100 }\n  properties: {\n    model: { format: 'OpenAI', name: 'gpt-4o-mini', version: '2024-07-18' }\n  }\n}" },
      { t: 'Private endpoint and identity-only access', d: 'Disable keys, add the private endpoint and give the app the inference-only role.',
        cli: 'OAI_ID=$(az cognitiveservices account show -g rg-ai-prod -n oai-shop-a --query id -o tsv)\n\naz network private-endpoint create -g rg-ai-prod -n pe-oai-shop-a \\\n  --vnet-name vnet-shop-prod --subnet snet-pe \\\n  --private-connection-resource-id $OAI_ID --group-id account \\\n  --connection-name oai-conn\n\n# private DNS zone for privatelink.openai.azure.com must be linked to the VNet (see private access chapter)\n\naz role assignment create --assignee <app-managed-identity-principal-id> \\\n  --role "Cognitive Services OpenAI User" --scope $OAI_ID' },
      { t: 'Call the model from code with a managed identity and a tool', d: 'No API key. The code handles 429 by waiting for <code>Retry-After</code>, and shows one tool-calling round trip.',
        code: "# pip install openai azure-identity\nimport json, time\nfrom openai import AzureOpenAI, RateLimitError\nfrom azure.identity import DefaultAzureCredential, get_bearer_token_provider\n\ntoken = get_bearer_token_provider(DefaultAzureCredential(),\n                                  'https://cognitiveservices.azure.com/.default')\nclient = AzureOpenAI(azure_endpoint='https://apim-ai-prod.azure-api.net',   # gateway, or the model endpoint\n                     azure_ad_token_provider=token, api_version='2024-10-21', max_retries=2)\n\ntools = [{'type': 'function', 'function': {\n    'name': 'get_order_status',\n    'description': 'Look up the status of an order by id',\n    'parameters': {'type': 'object', 'properties': {'order_id': {'type': 'string'}},\n                   'required': ['order_id']}}}]\n\nmessages = [\n  {'role': 'system', 'content': 'You are a support assistant for Contoso Shop. Be brief. Never guess order data; use tools.'},\n  {'role': 'user', 'content': 'Where is order A1042?'},\n]\n\ndef chat(msgs):\n    for attempt in range(4):\n        try:\n            return client.chat.completions.create(model='chat', messages=msgs, tools=tools,\n                                                  temperature=0.2, max_tokens=400)\n        except RateLimitError as e:\n            wait = float(e.response.headers.get('retry-after', 2 ** attempt))\n            time.sleep(min(wait, 30))\n    raise RuntimeError('model busy')\n\nresp = chat(messages)\nmsg = resp.choices[0].message\nif msg.tool_calls:\n    messages.append(msg)\n    for call in msg.tool_calls:\n        args = json.loads(call.function.arguments)\n        result = {'order_id': args['order_id'], 'status': 'Shipped'}   # your code runs the real lookup\n        messages.append({'role': 'tool', 'tool_call_id': call.id, 'content': json.dumps(result)})\n    resp = chat(messages)\nprint(resp.choices[0].message.content)\nprint('tokens', resp.usage.prompt_tokens, resp.usage.completion_tokens)" },
      { t: 'Create a backend pool and APIM policies', d: 'Two single backends with circuit breakers and a pool that balances them. API version <code>2024-05-01</code> or later supports pools and circuit breakers.',
        bicep: "param apimName string = 'apim-ai-prod'\n\nresource apim 'Microsoft.ApiManagement/service@2023-09-01-preview' existing = { name: apimName }\n\nresource beA 'Microsoft.ApiManagement/service/backends@2023-09-01-preview' = {\n  parent: apim\n  name: 'oai-a'\n  properties: {\n    url: 'https://oai-shop-a.openai.azure.com/openai'\n    protocol: 'http'\n    circuitBreaker: {\n      rules: [ {\n        name: 'trip-on-429'\n        failureCondition: { count: 3, interval: 'PT1M', statusCodeRanges: [ { min: 429, max: 429 }, { min: 500, max: 599 } ] }\n        tripDuration: 'PT1M'\n        acceptRetryAfter: true\n      } ]\n    }\n  }\n}\n\nresource beB 'Microsoft.ApiManagement/service/backends@2023-09-01-preview' = {\n  parent: apim\n  name: 'oai-b'\n  properties: {\n    url: 'https://oai-shop-b.openai.azure.com/openai'\n    protocol: 'http'\n    circuitBreaker: {\n      rules: [ {\n        name: 'trip-on-429'\n        failureCondition: { count: 3, interval: 'PT1M', statusCodeRanges: [ { min: 429, max: 429 }, { min: 500, max: 599 } ] }\n        tripDuration: 'PT1M'\n        acceptRetryAfter: true\n      } ]\n    }\n  }\n}\n\nresource pool 'Microsoft.ApiManagement/service/backends@2023-09-01-preview' = {\n  parent: apim\n  name: 'openai-pool'\n  properties: {\n    description: 'weighted pool of model deployments'\n    type: 'Pool'\n    pool: { services: [\n      { id: beA.id, weight: 1, priority: 1 }\n      { id: beB.id, weight: 1, priority: 1 }\n    ] }\n  }\n}",
        code: "<!-- API policy (XML) on the Azure OpenAI API in APIM -->\n<policies>\n  <inbound>\n    <base />\n    <authentication-managed-identity resource=\"https://cognitiveservices.azure.com\" />\n    <llm-token-limit counter-key=\"@(context.Subscription.Id)\" tokens-per-minute=\"20000\"\n        estimate-prompt-tokens=\"true\" remaining-tokens-header-name=\"x-remaining-tokens\" />\n    <llm-emit-token-metric namespace=\"llm\">\n      <dimension name=\"Subscription ID\" />\n      <dimension name=\"API ID\" />\n    </llm-emit-token-metric>\n    <set-backend-service backend-id=\"openai-pool\" />\n  </inbound>\n  <backend>\n    <retry condition=\"@(context.Response.StatusCode == 429 || context.Response.StatusCode >= 500)\" count=\"2\" interval=\"1\" first-fast-retry=\"true\">\n      <forward-request buffer-request-body=\"true\" />\n    </retry>\n  </backend>\n  <outbound><base /></outbound>\n  <on-error><base /></on-error>\n</policies>" },
      { t: 'Monitor tokens and alert', d: 'Watch usage and throttling on the resource; use the APIM metric for per-team numbers.',
        cli: '# processed prompt tokens and generated tokens per hour for the last day\naz monitor metrics list --resource $OAI_ID \\\n  --metric ProcessedPromptTokens GeneratedTokens \\\n  --interval PT1H --aggregation Total --offset 1d -o table\n\n# alert on request volume (use the portal to add a filter on status code 429)\naz monitor metrics alert create -g rg-ai-prod -n oai-429 --scopes $OAI_ID \\\n  --condition "total AzureOpenAIRequests > 1000" --window-size 5m --evaluation-frequency 5m \\\n  --action <action-group-id>' },
    ],
    verify: [
      'A key-based call fails (local auth disabled); the managed-identity call succeeds.',
      'From outside the VNet the model endpoint is unreachable; through APIM it works.',
      'Send a burst larger than the team token limit: APIM answers 429 with remaining-tokens headers.',
      'Stop deployment A (or point it at a bad URL): requests still succeed through B and the circuit breaker opens.',
      'Application Insights shows token metrics per subscription.',
    ],
  },

  pitfalls: [
    { t: 'Retry storms on 429', symptom: 'Latency explodes and the 429 rate grows when load rises.', cause: 'Clients retry immediately without back-off, multiplying load.', fix: 'Honour <code>Retry-After</code>, exponential back-off with jitter, limited retries, a queue for background work.' },
    { t: 'Huge max_tokens reserving quota', symptom: '429 at low real usage.', cause: 'Quota is reserved from prompt tokens plus max_tokens.', fix: 'Set <code>max_tokens</code> to the realistic answer size.' },
    { t: 'Keys in app settings and code', symptom: 'Key leaked in a repo; anyone with it can spend money.', cause: 'API key authentication left on.', fix: 'Managed identity, <code>disableLocalAuth</code>, RBAC role <i>Cognitive Services OpenAI User</i>.' },
    { t: 'Model retired', symptom: 'Calls fail with a deprecation error after a date.', cause: 'Pinned version reached retirement.', fix: 'Track retirement notices, use auto-update versions where safe, run your evaluation set before switching.' },
    { t: 'Unbounded chat history', symptom: 'Cost per request grows turn after turn; context window errors.', cause: 'Whole conversation re-sent each time.', fix: 'Summarise or truncate history; keep only relevant turns; cache static instructions.' },
    { t: 'Prompt injection through tools', symptom: 'The assistant emails or deletes something on a user\'s hidden instruction.', cause: 'Tools too powerful, model output trusted.', fix: 'Least-privilege tools, confirmation for actions, validate arguments, treat retrieved text as untrusted.' },
    { t: 'No cost attribution', symptom: 'One team consumes all quota; finance cannot see who.', cause: 'Everyone shares one key and endpoint.', fix: 'APIM per-team subscriptions, token limits and token metrics.' },
    { t: 'PTU bought, barely used', symptom: 'Fixed monthly bill with low utilisation.', cause: 'Sized for peak or optimism.', fix: 'Measure sustained tokens/min first; start small; use a gateway to overflow to pay-per-token.' },
  ],
  checklist: [
    'Models and versions chosen from the catalog; retirement dates tracked.',
    'Deployment type chosen per workload (Global, DataZone, PTU, Batch) with residency reviewed.',
    'Managed identity with <i>Cognitive Services OpenAI User</i>; local auth disabled; private endpoint and public access off.',
    'Content filter policies reviewed per deployment; prompt-injection defences and least-privilege tools.',
    'Gateway (APIM) with token limits per team, token metrics and retry/failover across two deployments.',
    '<code>max_tokens</code> set, history trimmed, retry with Retry-After and jitter implemented in clients.',
    'Alerts on throttled requests, token usage and daily cost; budget on the subscription.',
    'An evaluation set (30+ questions) re-run on every prompt or model change.',
  ],
  quiz: [
    { q: 'Your app gets HTTP 429 from Azure OpenAI. First thing to do in code?', a: ['Retry immediately in a loop', 'Wait for Retry-After and back off with jitter', 'Switch to GPT-4', 'Ignore it'], c: 1, why: 'Immediate retries make throttling worse.' },
    { q: 'Which deployment type suits a nightly job to classify 2 million documents?', a: ['Provisioned', 'Batch', 'Regional Standard', 'DataZone Standard'], c: 1, why: 'Batch is about half price and runs within 24 hours.' },
    { q: 'How do you stop applications from using API keys?', a: ['Rotate keys daily', 'Set disableLocalAuth and use Entra ID roles', 'Hide the endpoint URL', 'Use a longer key'], c: 1, why: 'Disabling local auth forces identity-based access.' },
    { q: 'What makes quota run out faster than the real traffic suggests?', a: ['A large max_tokens', 'Many deployments', 'Low temperature', 'Content filters'], c: 0, why: 'Quota is reserved using prompt tokens plus max_tokens.' },
    { q: 'In function calling, who executes the function?', a: ['The model', 'Azure OpenAI service', 'Your application code', 'API Management'], c: 2, why: 'The model only proposes a call; your code runs it.' },
    { q: 'What does the APIM llm-emit-token-metric policy give you?', a: ['Faster answers', 'Token counts by team/app for showback and alerts', 'Free tokens', 'A bigger context window'], c: 1, why: 'It emits prompt and completion token counts with dimensions.' },
  ],
});

BOOK.add({
  id: 'rag', part: 16, order: 2, icon: '📚', minutes: 40,
  title: 'RAG: chat with your own data',
  tagline: 'Chunking, embeddings, Azure AI Search (vector + hybrid + semantic), grounding, citations, evaluation and agents.',
  summary: '<b>Retrieval-augmented generation (RAG)</b> lets a language model answer from <b>your documents</b> without retraining it. You split documents into chunks, turn each into an <b>embedding</b> (a vector of numbers) and store them in <b>Azure AI Search</b>. At question time you search for the best chunks, hand them to the model with strict instructions, and return an answer with <b>citations</b>.',
  analogy: 'An open-book exam with a fast librarian. The student (the model) is clever but has not read your company handbook. The librarian (search) pulls the five most relevant pages in a second. The student answers only from those pages and writes the page numbers (citations) next to each claim. If the pages do not contain the answer, the student says so.',
  points: [
    'RAG = <b>retrieve</b> relevant chunks + <b>generate</b> an answer from them. It is cheaper, fresher and more auditable than fine-tuning for knowledge questions.',
    '<b>Ingestion quality decides answer quality</b>: parse layout properly, chunk by meaning (about 300-800 tokens with overlap), keep titles and source metadata.',
    '<b>Hybrid search</b> (keywords BM25 + vector) with the <b>semantic ranker</b> re-ranking the top results is the best default in Azure AI Search.',
    '<b>Grounding prompt</b>: "Answer only from the sources; cite as [1]; say you do not know otherwise." Show citations to users.',
    '<b>Security trimming</b>: store who may read each chunk (group IDs) and filter at query time with the user\'s groups. Never rely on the model to hide data.',
    '<b>Evaluate</b> with a test set (retrieval hit rate, groundedness, relevance). Cost drivers: search tier and replicas, embedding volume, tokens per answer.',
  ],
  read: [
    { h: 'The two pipelines of RAG', p: `
      <p><b>1. Ingestion (offline, repeated on change):</b> collect documents (PDF, Office, web, SQL rows) &rarr; extract text and layout (<b>Azure AI Document Intelligence</b> for scans, tables, forms) &rarr; <b>chunk</b> &rarr; <b>embed</b> each chunk with an embedding model &rarr; write chunk text, vector and metadata to an <b>AI Search index</b>.</p>
      <p><b>2. Query (online, per question):</b> authenticate the user &rarr; optionally rewrite the question using chat history &rarr; embed the question &rarr; <b>hybrid search</b> with a security filter &rarr; take top 3-8 chunks &rarr; build the prompt &rarr; call the chat model &rarr; return answer + citations &rarr; log for evaluation.</p>
      <p class="note">You can wire this by hand (full control), use <b>Foundry "On your data"</b> / the Foundry portal wizards (fast start), or the <b>integrated vectorization</b> feature of AI Search (an indexer chunks and embeds for you).</p>` },
    { h: 'Chunking and embeddings', p: `
      <ul>
        <li><b>Chunk size</b>: too small loses context, too large dilutes the match and wastes tokens. Start with 400-600 tokens and 10-20% overlap, split on headings and paragraphs, not mid-sentence.</li>
        <li><b>Keep structure</b>: store document title, section heading, page, URL and last modified date in separate fields. Prepend the title/heading to the chunk text before embedding; it greatly improves matches.</li>
        <li><b>Tables and scans</b>: use Document Intelligence (layout model) to get Markdown with tables; plain PDF text extraction destroys them.</li>
        <li><b>Embedding models</b>: <code>text-embedding-3-small</code> (1536 dimensions, cheapest) or <code>text-embedding-3-large</code> (3072, better recall, can be truncated to smaller dimensions). Use the <b>same model</b> for documents and queries; changing it means re-embedding everything.</li>
        <li><b>Multilingual</b>: embeddings handle Hindi, Tamil and others reasonably, but test with real queries; keyword search needs a suitable language analyzer.</li>
        <li><b>Freshness</b>: index only the latest version, delete chunks when a document is deleted (use a <code>doc_id</code> field), and schedule indexers or events for changes.</li>
      </ul>` },
    { h: 'Azure AI Search: vector, hybrid, semantic', p: `
      <table><tr><th>Mode</th><th>Strength</th><th>Weakness</th></tr>
      <tr><td>Keyword (BM25)</td><td>Exact terms, codes, names, error numbers</td><td>Misses paraphrases</td></tr>
      <tr><td>Vector</td><td>Meaning, paraphrases, cross-language</td><td>Can miss exact identifiers</td></tr>
      <tr><td><b>Hybrid</b></td><td>Runs both, merges with Reciprocal Rank Fusion</td><td>Slightly more cost/latency</td></tr>
      <tr><td><b>Hybrid + semantic ranker</b></td><td>A language model re-ranks the top 50 results for relevance; also returns captions and answers</td><td>Extra per-query charge after a free monthly allowance</td></tr></table>
      <ul>
        <li><b>Index fields</b>: key, <code>content</code> (searchable), <code>contentVector</code> (<code>Collection(Edm.Single)</code> with dimensions and a vector profile using <b>HNSW</b>), <code>title</code>, <code>source</code>, filterable metadata, <code>group_ids</code> for security.</li>
        <li><b>Service tiers</b>: Free (testing), Basic, Standard S1/S2/S3, storage-optimised L-tiers. Capacity is in <b>search units</b> = replicas x partitions. Replicas give query throughput and availability (2+ for read SLA, 3+ for read/write); partitions give storage and indexing speed.</li>
        <li><b>Quantisation and storage</b>: vector indexes use memory; compression options (scalar/binary quantisation, reduced dimensions) cut size and cost with small recall loss.</li>
        <li><b>Query-time knobs</b>: <code>top</code>, <code>k_nearest_neighbors</code>, filters, scoring profiles, semantic configuration.</li>
      </ul>` },
    { h: 'Grounding prompts and citations', p: `
      <p>A reliable RAG prompt has four parts: <b>role</b>, <b>rules</b>, <b>sources</b>, <b>question</b>.</p>
      <p><code>You are the HR helpdesk assistant. Answer ONLY from the SOURCES. If the answer is not in them, reply "I could not find this in the policy documents." Cite every claim as [1], [2] matching the source numbers. Be brief.</code></p>
      <ul>
        <li>Number each source and include its title: <code>[1] Leave policy v3, section 2.1: ...</code>.</li>
        <li>Return structured output (answer + list of used source IDs) so the UI can render clickable citations with page and URL.</li>
        <li>Temperature 0-0.2. Put the sources <b>before</b> the question. Keep total tokens under the model limit.</li>
        <li>Handle "no results": if the top score is below a threshold, skip the model call and say so (cheaper and safer).</li>
        <li>Add groundedness detection or a second check that each cited claim appears in the cited chunk for high-risk domains.</li>
      </ul>` },
    { h: 'Security trimming and data governance', p: `
      <ul>
        <li>Index <b>who can see each chunk</b>: <code>group_ids</code> (Entra group object IDs) or user IDs, from the source ACLs.</li>
        <li>At query time read the user\'s groups from the token (or Graph) and add a filter: <code>group_ids/any(g: search.in(g, 'id1,id2'))</code>. The filter runs inside the search engine, so forbidden chunks never reach the prompt.</li>
        <li>AI Search also supports <b>document-level access control</b> integrations for some sources (for example ADLS Gen2 and SharePoint ACL ingestion, in preview or newer GA). Check current support before relying on it.</li>
        <li>Use managed identity from app to Search and from Search to Storage/OpenAI; disable API keys; private endpoints on Search, OpenAI and Storage.</li>
        <li>Log queries and the sources used for audit, with retention and access controls.</li>
      </ul>` },
    { h: 'Evaluation: how you know it works', p: `
      <ol>
        <li>Collect <b>50-200 real questions</b> with the expected answer and the document that contains it.</li>
        <li><b>Retrieval metrics</b>: is the right chunk in the top 5 (hit rate / recall@k)? Fix chunking, hybrid weights, semantic ranker first; most bad answers are retrieval failures.</li>
        <li><b>Generation metrics</b>: <b>groundedness</b> (answer supported by sources), <b>relevance</b>, <b>coherence</b>, citation correctness. Azure AI Foundry has built-in evaluators (the <code>azure-ai-evaluation</code> package) that use a model as judge; sample some answers by hand too.</li>
        <li>Run the set on every change (prompt, chunk size, model, index schema) in CI. Track the score like a unit-test result.</li>
        <li>In production capture thumbs up/down and "no answer" rate; review the worst weekly.</li>
      </ol>` },
    { h: 'Agents, briefly', p: `
      <p>A plain RAG app searches once and answers. An <b>agent</b> decides what to do: it can search several times, call tools (APIs, SQL, calculators), and check its own work in a loop. <b>Azure AI Foundry Agent Service</b> hosts agents for you: you define instructions, a model and tools (<b>file/AI Search knowledge</b>, code interpreter, your own functions or OpenAPI/MCP tools). It manages threads (conversation state), tool calling and traces.</p>
      <ul>
        <li>Start with plain RAG. Add an agent when a question needs several steps or different sources.</li>
        <li>More freedom means more cost (many model calls per question), latency and risk. Keep tools narrow, require approval for actions that change data, and cap steps and tokens per request.</li>
        <li>Give agents their own managed identity with least privilege; log every tool call.</li>
      </ul>` },
    { h: 'Cost drivers', p: `
      <table><tr><th>Driver</th><th>What to do</th></tr>
      <tr><td>Search tier and replicas (fixed hourly price)</td><td>Basic for small/dev (about $74/month), S1 (about $245 per search unit) for production with 2+ replicas; keep Free for experiments only</td></tr>
      <tr><td>Embedding documents (one-off + on change)</td><td>Cheap per token; avoid re-embedding unchanged chunks (hash the text)</td></tr>
      <tr><td>Semantic ranker queries</td><td>First 1,000 per month free, then about $1 per 1,000 queries on the Standard plan</td></tr>
      <tr><td>Tokens per answer (sources + prompt + answer)</td><td>Fewer, better chunks (3-5), small model for easy questions, cache frequent questions</td></tr>
      <tr><td>Document Intelligence</td><td>Per page; use the cheaper Read model for plain text and layout only when tables matter</td></tr></table>` },
  ],
  terms: [
    ['RAG', 'Retrieval-augmented generation: search your data first, then let a model answer using the results.'],
    ['Chunk', 'A passage of a document (a few hundred tokens) stored as one searchable unit.'],
    ['Embedding', 'A vector of numbers representing the meaning of text; similar meanings give nearby vectors.'],
    ['Vector search', 'Finding the stored vectors closest to the query vector (approximate nearest neighbour, e.g. HNSW).'],
    ['Hybrid search', 'Keyword and vector search run together and merged into one ranking.'],
    ['Semantic ranker', 'Azure AI Search feature that re-ranks the top results with a language model for relevance.'],
    ['HNSW', 'Hierarchical Navigable Small World: the graph algorithm used for fast approximate vector search.'],
    ['Search unit', 'Replicas x partitions; the billing unit of an AI Search service.'],
    ['Replica / partition', 'Copy of the index for query load and availability / slice of the index for storage and speed.'],
    ['Indexer', 'Built-in crawler that pulls data from a source (Blob, SQL, Cosmos DB) into an index on a schedule.'],
    ['Integrated vectorization', 'Indexer skills that chunk and embed documents inside the search service.'],
    ['Grounding', 'Constraining the model to answer from supplied sources.'],
    ['Citation', 'A reference in the answer pointing to the source chunk.'],
    ['Security trimming', 'Filtering search results by the caller\'s permissions before the model sees them.'],
    ['Groundedness', 'How well every statement in the answer is supported by the retrieved sources.'],
    ['Agent Service', 'Foundry service that runs tool-using agents with threads, tools and tracing.'],
  ],
  links: [
    ['RAG and Azure AI Search', 'https://learn.microsoft.com/azure/search/retrieval-augmented-generation-overview'],
    ['Vector search in Azure AI Search', 'https://learn.microsoft.com/azure/search/vector-search-overview'],
    ['Hybrid search', 'https://learn.microsoft.com/azure/search/hybrid-search-overview'],
    ['Semantic ranking', 'https://learn.microsoft.com/azure/search/semantic-search-overview'],
    ['Security filters for trimming results', 'https://learn.microsoft.com/azure/search/search-security-trimming-for-azure-search'],
    ['Evaluate generative AI apps', 'https://learn.microsoft.com/azure/ai-foundry/concepts/evaluation-approach-gen-ai'],
    ['Azure AI Foundry Agent Service', 'https://learn.microsoft.com/azure/ai-foundry/agents/overview'],
    ['Azure AI Search pricing', 'https://azure.microsoft.com/pricing/details/search/'],
  ],

  arch: [
    {
      id: 'ingest', title: 'Ingestion pipeline', vb: [360, 410],
      desc: 'Documents land in Blob, are parsed and chunked, queued, embedded by the embedding model and written to the search index. The embedding model has a rate limit, so bulk loads can pile up in the queue.',
      normal: 'Normal day: new and changed documents flow into the index within moments.',
      zones: [{ label: 'Azure', x: 8, y: 70, w: 344, h: 325, tone: 'net' }],
      nodes: [
        { id: 'docs', label: 'Documents', sub: 'Blob / SharePoint', icon: '📄', x: 180, y: 36, kind: 'source', rate: 1.5,
          info: { what: 'PDFs, Word files, web pages, tickets. Changes are detected by indexer or Event Grid.', how: ['Store ACLs / group IDs as metadata'], see: 'storage' } },
        { id: 'parse', label: 'Parse + chunk', sub: 'Doc Intelligence', icon: '✂️', x: 180, y: 115, conc: 6, cap: 10,
          info: { what: 'Extracts text, tables and layout and splits into chunks of about 500 tokens with overlap.', cost: 'Document Intelligence Layout about $10 per 1,000 pages; Read about $1.50 per 1,000 pages.', breaks: ['Scanned PDFs without OCR produce empty chunks'] } },
        { id: 'cq', label: 'Chunk queue', sub: 'Service Bus / indexer', icon: '📥', x: 180, y: 190, kind: 'queue', queue: true, cap: 4, qmax: 40, maxDelivery: 5, lock: 1.2,
          info: { what: 'Buffers chunks so a slow or throttled embedding model does not lose work.', how: ['Retries then parks bad chunks'], see: 'messaging' } },
        { id: 'embed', label: 'Embedding model', sub: 'text-embedding-3', icon: '🧮', x: 180, y: 265, conc: 3, cap: 3,
          info: { what: 'Turns each chunk into a vector (for example 1536 numbers). Subject to TPM and RPM quota like any deployment.', cost: 'About $0.02 per million tokens for the small model; 1 million chunks of 500 tokens is about $10.', breaks: ['429 during bulk loads: lower batch size, back off, use a Batch deployment for first loads'], see: 'azure-openai' } },
        { id: 'index', label: 'AI Search index', sub: 'vectors + text', icon: '🔎', x: 180, y: 340, kind: 'store', conc: 4, cap: 6,
          info: { what: 'Stores text, vectors, filters and metadata. Serves hybrid queries.', how: ['HNSW vector profile', 'Semantic configuration', '<code>group_ids</code> filterable'], cost: 'Basic about $74 per month; S1 about $245 per search unit per month.', breaks: ['Index full (storage or vector quota per tier)'] } },
        { id: 'bad', label: 'Failed chunks', sub: 'poison / retry later', icon: '☠️', x: 295, y: 265, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Chunks that failed 5 times (oversized, unreadable, throttled too long). Review and re-run.' } },
      ],
      links: [
        { from: 'docs', to: 'parse', label: 'new / changed' },
        { from: 'parse', to: 'cq', label: 'chunks' },
        { from: 'cq', to: 'embed', label: 'embed', sync: true },
        { from: 'embed', to: 'index', label: 'vector + text', sync: true },
        { from: 'cq', to: 'bad', fail: true, label: '5 tries' },
      ],
      scenarios: [
        { id: 'throttled', label: 'Embeddings throttled', slow: { embed: 0.2 }, desc: '<b>The embedding deployment is near its TPM limit</b> (or shared with a chatbot). It handles fewer chunks per second, so the <b>chunk queue grows</b>. Nothing is lost: the pipeline just takes longer. Fix: back off and retry, bigger quota, a dedicated deployment for ingestion, or Batch for the first load.' },
        { id: 'indexdown', label: 'Index unavailable', down: ['index'], desc: '<b>The search service rejects writes</b> (service update, storage full). Chunks go back to the queue, are retried and finally land in <b>Failed chunks</b> (red). Alert on that count and replay after the fix.' },
        { id: 'bulk', label: 'Bulk load x6', load: 6, desc: '<b>A whole file share is re-indexed.</b> Parse keeps up, the queue and the embedding step become the bottleneck. This is when to schedule loads off-hours and spread them.' },
      ],
    },
    {
      id: 'query', title: 'Query-time flow', vb: [360, 480],
      desc: 'A user asks a question. The app checks permissions, embeds the question, runs a hybrid search with a security filter, builds a grounded prompt and calls the chat model. Each step is a synchronous call, so a slow step slows the answer.',
      normal: 'Normal day: questions are answered with citations in a few seconds.',
      zones: [{ label: 'Azure', x: 8, y: 70, w: 344, h: 395, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'User', sub: 'asks a question', icon: '🧑', x: 180, y: 36, kind: 'source', rate: 1.5,
          info: { what: 'Employee or customer using a chat UI.', how: ['Signs in with Entra ID'] } },
        { id: 'app', label: 'RAG app', sub: 'orchestrator', icon: '🧩', x: 180, y: 112, conc: 8, cap: 12,
          info: { what: 'Your API (App Service / Container Apps / Functions). Runs the steps below and returns answer + citations.', how: ['Managed identity to Search and OpenAI', 'Timeouts per step', 'Logs the question and sources used'], see: 'compute-choices' } },
        { id: 'acl', label: 'Entra groups', sub: 'who is the user?', icon: '🪪', x: 295, y: 112, w: 96, kind: 'ext', conc: 10, cap: 20,
          info: { what: 'Group memberships from the token (or Microsoft Graph) used to build the security filter.', see: 'entra-id' } },
        { id: 'embq', label: 'Embed query', sub: 'embedding model', icon: '🧮', x: 180, y: 190, conc: 4, cap: 5, maxWait: 2,
          info: { what: 'Turns the question into a vector with the same model used at ingestion.', cost: 'A few tokens per question; negligible money, but it shares quota.', breaks: ['Different model than the index → garbage results', '429 when ingestion jobs eat the quota'] } },
        { id: 'search', label: 'AI Search', sub: 'hybrid + semantic', icon: '🔎', x: 180, y: 268, conc: 4, cap: 5, maxWait: 2,
          info: { what: 'Runs keyword + vector search with the group filter, then semantic re-ranking; returns the top chunks.', how: ['top 5-8 chunks', 'filter: group_ids/any(...)', '2+ replicas for availability'], cost: 'Fixed per search unit hour; semantic ranker adds per-query charge after 1,000 free a month.', breaks: ['Slow queries from huge top-k or heavy filters', 'Single replica during maintenance'] } },
        { id: 'llm', label: 'Chat model', sub: 'answers from sources', icon: '🧠', x: 180, y: 346, conc: 3, cap: 3, maxWait: 2,
          info: { what: 'Receives the grounded prompt and writes the answer with [n] citations.', how: ['Temperature 0-0.2', 'Content filter on'], cost: 'Tokens: sources (about 2-4K) + answer (about 300).', breaks: ['429 at peak', 'Ignores the sources if the prompt is weak'], see: 'azure-openai' } },
        { id: 'ans', label: 'Answer + cites', sub: 'UI renders [1] [2]', icon: '✅', x: 180, y: 424, kind: 'store', conc: 10, cap: 20,
          info: { what: 'The final response with clickable citations; also logged for evaluation and feedback.' } },
      ],
      links: [
        { from: 'user', to: 'app', label: 'question', sync: true },
        { from: 'app', to: 'acl', label: 'groups', sync: true },
        { from: 'app', to: 'embq', label: 'embed', sync: true },
        { from: 'embq', to: 'search', label: 'vector', sync: true },
        { from: 'search', to: 'llm', label: 'top chunks', sync: true },
        { from: 'llm', to: 'ans' },
      ],
      scenarios: [
        { id: 'slowsearch', label: 'Search slow', slow: { search: 0.1 }, desc: '<b>AI Search answers 10x slower</b> (a heavy index, one replica, big filters). Everything upstream waits for it: the RAG app\'s slots fill up, throughput falls and users see long spinners and time-outs (lost, red). Add replicas, reduce top-k, check the query, and set timeouts.' },
        { id: 'embthrottle', label: 'Embedding throttled', slow: { embq: 0.12 }, desc: '<b>The embedding deployment is throttled</b> (shared with a bulk ingestion job). The embed step becomes the bottleneck and excess calls are rejected (lost, red). Give query embedding its own deployment or priority, and cache embeddings for repeated questions.' },
        { id: 'peak', label: 'Peak traffic x4', load: 4, desc: '<b>Everyone asks at 9 AM.</b> The chat model (3 slots) is the narrowest part; calls queue and some bounce with 429. Use two deployments behind a gateway, answer caching and a smaller model for simple questions.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Answering one question', diagram: 'query',
      steps: [
        { t: 'The user asks', links: ['user>app'], d: '<p>The browser sends the question and the Entra access token to your API. The API validates the token.</p>' },
        { t: 'Find out what the user may read', links: ['app>acl'], d: '<p>The group IDs come from the token\'s <code>groups</code> claim (watch the overage limit) or from Microsoft Graph. They become the security filter.</p>', warn: 'Do the filter in the search query, never in the prompt.' },
        { t: 'Embed the question', links: ['app>embq'], d: '<p>Call the same embedding model that built the index. You may first rewrite a follow-up question ("and for contractors?") into a standalone one using the chat history.</p>' },
        { t: 'Hybrid search with semantic ranking', links: ['embq>search'], d: '<p>One request carries the text query, the vector, the filter and the semantic configuration. Search merges keyword and vector rankings and re-ranks the top results.</p>' },
        { t: 'Build the grounded prompt and call the model', links: ['search>llm'], d: '<p>Numbered sources first, the question last, rules in the system message. If the best result is weak, answer "not found" without calling the model.</p>' },
        { t: 'Return the answer with citations', links: ['llm>ans'], d: '<p>Return the text and the list of used sources (title, page, URL). Log the question, chunk IDs and scores for evaluation and feedback.</p>', tip: 'Show source titles as links so users can verify.' },
      ],
    },
    {
      title: 'Getting a document into the index', diagram: 'ingest',
      steps: [
        { t: 'A document arrives or changes', links: ['docs>parse'], d: '<p>An indexer notices a new blob, or Event Grid triggers a function.</p>' },
        { t: 'Parse and chunk', links: ['docs>parse'], nodes: ['parse'], d: '<p>Layout extraction produces Markdown; split by headings with 10-20% overlap. Add title and section to each chunk.</p>' },
        { t: 'Buffer the chunks', links: ['parse>cq'], d: '<p>A queue protects the pipeline from embedding throttling.</p>' },
        { t: 'Embed', links: ['cq>embed'], d: '<p>Send batches of chunks to the embedding deployment; on 429 wait for Retry-After; after 5 failures park the chunk.</p>' },
        { t: 'Upsert into the index', links: ['embed>index'], d: '<p>Write by a stable chunk ID (<code>docId-chunkNo</code>) so re-runs replace old chunks; delete chunks of removed documents.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Ways to ground a model in your data. RAG is the default; the others solve different problems.',
    cols: ['', 'RAG with AI Search', 'Long-context (paste documents)', 'Fine-tuning', 'Agent with tools'],
    rows: [
      ['Best for', 'Questions over a large changing document set', 'A few documents, one-off analysis', 'Style, format, domain wording', 'Multi-step tasks, live data, actions'],
      ['Freshness', 'Minutes (re-index)', 'Immediate', 'Stale until retrained', 'Live via tools'],
      ['Cost per question', 'Low-medium', 'High (many input tokens)', 'Low after training', 'Higher (several model calls)'],
      ['Citations', 'Yes', 'Possible', 'No', 'Depends on tools'],
      ['Security trimming', 'Yes, with filters', 'Manual', 'Not possible (baked into weights)', 'Via tool identity'],
      ['Setup effort', 'Medium (ingestion + search)', 'Low', 'High', 'Medium-high'],
    ],
    best: [
      { name: 'RAG with AI Search', when: 'Knowledge assistants over policies, manuals, tickets, product catalogues. The default.' },
      { name: 'Long-context', when: 'Summarise or question one contract or report; no index needed.' },
      { name: 'Fine-tuning', when: 'You need a consistent tone or output format, not new facts.' },
      { name: 'Agent', when: 'The question needs several lookups or actions (check order, then create a return).' },
    ],
  },
  decide: {
    title: 'How should I build my AI assistant?', start: 'q1',
    nodes: {
      q1: { q: 'Is the knowledge more than a few documents, or does it change?', a: [['Yes', 'q2'], ['No, one or two files', 'rLong']] },
      q2: { q: 'Must users only see documents they are allowed to read?', a: [['Yes', 'rSec'], ['No, everyone can read all', 'q3']] },
      q3: { q: 'Does answering need actions or several different data sources?', a: [['Yes', 'rAgent'], ['No, just answers with citations', 'rRag']] },
      rLong: { r: 'Long-context prompt', why: 'Paste the document into a chat model with a large context window; no infrastructure.' },
      rSec: { r: 'RAG with security-trimmed AI Search', why: 'Index group IDs per chunk and filter on the user\'s groups at query time.' },
      rAgent: { r: 'Agent (Foundry Agent Service) with AI Search as a knowledge tool', why: 'Let the agent decide when to search and which tool to call. Cap steps and tokens.' },
      rRag: { r: 'Plain RAG: hybrid search + semantic ranker + grounded prompt', why: 'Simplest reliable design. Start here and measure before adding complexity.' },
    },
  },

  cost: {
    intro: 'Monthly running cost for a RAG assistant: search service plus model tokens. <b>Prices are approximate USD list prices; edit them.</b> The model cost assumes a small chat model and the small embedding model.',
    inputs: [
      { id: 'q', label: 'Questions per month', min: 1000, max: 2000000, val: 30000, log: true, unit: '/month' },
      { id: 'k', label: 'Chunks sent to the model', min: 1, max: 12, val: 5, unit: 'chunks' },
      { id: 'ct', label: 'Tokens per chunk', min: 100, max: 1200, val: 500, unit: 'tokens' },
    ],
    plans: [
      { name: 'Basic search + small model', note: '1 search unit, no replica redundancy', items: [
        { label: 'Search service (Basic, 1 unit)', unit: 'month', price: 74, qty: v => 1 },
        { label: 'Semantic ranker above 1,000 free queries', unit: '1,000 queries', price: 1, qty: v => Math.max(0, v.q / 1000 - 1) },
        { label: 'Chat input tokens (sources + prompt)', unit: 'million', price: 0.15, qty: v => v.q * (v.k * v.ct + 400) / 1e6 },
        { label: 'Chat output tokens (about 300 each)', unit: 'million', price: 0.60, qty: v => v.q * 300 / 1e6 },
        { label: 'Query embeddings', unit: 'million', price: 0.02, qty: v => v.q * 30 / 1e6 },
      ] },
      { name: 'Basic search + large model', note: 'better answers, higher token bill', items: [
        { label: 'Search service (Basic, 1 unit)', unit: 'month', price: 74, qty: v => 1 },
        { label: 'Semantic ranker above 1,000 free queries', unit: '1,000 queries', price: 1, qty: v => Math.max(0, v.q / 1000 - 1) },
        { label: 'Chat input tokens', unit: 'million', price: 2.5, qty: v => v.q * (v.k * v.ct + 400) / 1e6 },
        { label: 'Chat output tokens', unit: 'million', price: 10, qty: v => v.q * 300 / 1e6 },
        { label: 'Query embeddings', unit: 'million', price: 0.02, qty: v => v.q * 30 / 1e6 },
      ] },
      { name: 'S1 x 2 replicas + small model', note: 'production availability (read SLA)', items: [
        { label: 'Search service (S1, 2 search units)', unit: 'unit-month', price: 245, qty: v => 2 },
        { label: 'Semantic ranker above 1,000 free queries', unit: '1,000 queries', price: 1, qty: v => Math.max(0, v.q / 1000 - 1) },
        { label: 'Chat input tokens', unit: 'million', price: 0.15, qty: v => v.q * (v.k * v.ct + 400) / 1e6 },
        { label: 'Chat output tokens', unit: 'million', price: 0.60, qty: v => v.q * 300 / 1e6 },
        { label: 'Query embeddings', unit: 'million', price: 0.02, qty: v => v.q * 30 / 1e6 },
      ] },
      { name: 'Free search + small model', noBest: true, note: 'experiments only: 50 MB, no SLA, small limits', items: [
        { label: 'Search service (Free)', unit: 'month', price: 0, qty: v => 1 },
        { label: 'Chat input tokens', unit: 'million', price: 0.15, qty: v => v.q * (v.k * v.ct + 400) / 1e6 },
        { label: 'Chat output tokens', unit: 'million', price: 0.60, qty: v => v.q * 300 / 1e6 },
      ] },
    ],
    tips: [
      'For small assistants the search service (a fixed price) dominates; for large traffic the model tokens do.',
      'Send fewer chunks: going from 8 to 4 halves the input bill and often <b>improves</b> answers.',
      'Cache answers to frequent questions; many internal questions repeat.',
      'Ingestion is a one-off cost: 1 million chunks of 500 tokens is about 500 million tokens, roughly $10 with the small embedding model, plus Document Intelligence per page.',
      'Dev and test: use the Free or a shared Basic search service; delete test indexes.',
    ],
  },

  build: {
    intro: 'Build a small, secure RAG service: an AI Search index with vector, hybrid and semantic settings and a security field; an ingestion script; and a query function that filters by the user\'s groups and returns citations.',
    arch: 'Blob docs &rarr; Python ingestion (chunk + embed) &rarr; index <code>kb-index</code> on <code>srch-shop-prod</code> &rarr; query API (managed identity) &rarr; chat deployment <code>chat</code> and embedding deployment <code>embed</code> on the same OpenAI resource.',
    steps: [
      { t: 'Create the search service with identity-only access', d: 'Basic tier to start; use two replicas on Standard for production. Roles for apps: <i>Search Index Data Reader</i> (query) and <i>Search Index Data Contributor</i> (ingestion).',
        cli: 'az search service create -g rg-ai-prod -n srch-shop-prod --sku basic \\\n  --partition-count 1 --replica-count 1 --disable-local-auth true \\\n  --auth-options aadOrApiKey\n\nSRCH_ID=$(az search service show -g rg-ai-prod -n srch-shop-prod --query id -o tsv)\naz role assignment create --assignee <query-app-principal-id> \\\n  --role "Search Index Data Reader" --scope $SRCH_ID\naz role assignment create --assignee <ingest-job-principal-id> \\\n  --role "Search Index Data Contributor" --scope $SRCH_ID',
        bicep: "resource srch 'Microsoft.Search/searchServices@2023-11-01' = {\n  name: 'srch-shop-prod'\n  location: resourceGroup().location\n  sku: { name: 'basic' }\n  properties: {\n    replicaCount: 1\n    partitionCount: 1\n    disableLocalAuth: true\n    publicNetworkAccess: 'disabled'   // add a private endpoint for production\n    semanticSearch: 'free'\n  }\n}" },
      { t: 'Define the index', d: 'Text, vector, metadata and a filterable group field. Create it with the Python SDK (the index definition is the same JSON as the REST API).',
        code: "# pip install azure-search-documents azure-identity\nfrom azure.identity import DefaultAzureCredential\nfrom azure.search.documents.indexes import SearchIndexClient\nfrom azure.search.documents.indexes.models import (SearchIndex, SimpleField, SearchableField, SearchField,\n    SearchFieldDataType, VectorSearch, HnswAlgorithmConfiguration, VectorSearchProfile,\n    SemanticConfiguration, SemanticPrioritizedFields, SemanticField, SemanticSearch)\n\nENDPOINT = 'https://srch-shop-prod.search.windows.net'\ncred = DefaultAzureCredential()\nidx = SearchIndexClient(ENDPOINT, cred)\n\nfields = [\n  SimpleField(name='id', type=SearchFieldDataType.String, key=True),\n  SimpleField(name='doc_id', type=SearchFieldDataType.String, filterable=True),\n  SearchableField(name='title', type=SearchFieldDataType.String),\n  SearchableField(name='content', type=SearchFieldDataType.String),\n  SimpleField(name='source', type=SearchFieldDataType.String),\n  SearchField(name='group_ids', type=SearchFieldDataType.Collection(SearchFieldDataType.String), filterable=True),\n  SearchField(name='contentVector', type=SearchFieldDataType.Collection(SearchFieldDataType.Single),\n              searchable=True, vector_search_dimensions=1536, vector_search_profile_name='vp'),\n]\nindex = SearchIndex(name='kb-index', fields=fields,\n  vector_search=VectorSearch(algorithms=[HnswAlgorithmConfiguration(name='hnsw')],\n                             profiles=[VectorSearchProfile(name='vp', algorithm_configuration_name='hnsw')]),\n  semantic_search=SemanticSearch(configurations=[SemanticConfiguration(name='sem',\n      prioritized_fields=SemanticPrioritizedFields(title_field=SemanticField(field_name='title'),\n                                                   content_fields=[SemanticField(field_name='content')]))]))\nidx.create_or_update_index(index)" },
      { t: 'Ingest: chunk, embed, upload', d: 'Batch the embedding calls, use stable chunk IDs, and store the groups that may read the document.',
        code: "# pip install openai azure-search-documents azure-identity\nimport hashlib, time\nfrom openai import AzureOpenAI, RateLimitError\nfrom azure.identity import DefaultAzureCredential, get_bearer_token_provider\nfrom azure.search.documents import SearchClient\n\ncred = DefaultAzureCredential()\naoai = AzureOpenAI(azure_endpoint='https://oai-shop-a.openai.azure.com', api_version='2024-10-21',\n    azure_ad_token_provider=get_bearer_token_provider(cred, 'https://cognitiveservices.azure.com/.default'))\nsearch = SearchClient('https://srch-shop-prod.search.windows.net', 'kb-index', cred)\n\ndef chunk(text, size=1800, overlap=300):          # characters, about 450 tokens; split on headings in real life\n    i = 0\n    while i < len(text):\n        yield text[i:i + size]\n        i += size - overlap\n\ndef embed(batch):\n    for attempt in range(5):\n        try:\n            r = aoai.embeddings.create(model='embed', input=batch)\n            return [d.embedding for d in r.data]\n        except RateLimitError as e:\n            time.sleep(min(float(e.response.headers.get('retry-after', 2 ** attempt)), 30))\n    raise RuntimeError('embedding throttled')\n\ndef ingest(doc_id, title, text, source, groups):\n    parts = list(chunk(text))\n    docs = []\n    for n in range(0, len(parts), 16):\n        vecs = embed([title + '\\n' + p for p in parts[n:n + 16]])\n        for j, v in enumerate(vecs):\n            docs.append({'id': hashlib.sha1((doc_id + str(n + j)).encode()).hexdigest(), 'doc_id': doc_id,\n                         'title': title, 'content': parts[n + j], 'source': source,\n                         'group_ids': groups, 'contentVector': v})\n    search.merge_or_upload_documents(docs)" },
      { t: 'Query: hybrid + semantic + security filter + grounded prompt', d: 'The filter is part of the search request, so unauthorised chunks never reach the model.',
        code: "from azure.search.documents.models import VectorizedQuery\n\nSYSTEM = ('You are the Contoso HR assistant. Answer ONLY from the SOURCES. '\n          'If the answer is not in them, say: I could not find this in the policy documents. '\n          'Cite each claim like [1]. Be brief.')\n\ndef answer(question, user_groups):\n    qvec = aoai.embeddings.create(model='embed', input=[question]).data[0].embedding\n    flt = \"group_ids/any(g: search.in(g, '\" + ','.join(user_groups) + \"'))\"\n    hits = list(search.search(search_text=question,\n        vector_queries=[VectorizedQuery(vector=qvec, k_nearest_neighbors=50, fields='contentVector')],\n        query_type='semantic', semantic_configuration_name='sem',\n        filter=flt, top=5, select=['title', 'content', 'source']))\n    if not hits:\n        return {'answer': 'I could not find this in the policy documents.', 'sources': []}\n    sources = '\\n'.join('[%d] %s: %s' % (i + 1, h['title'], h['content']) for i, h in enumerate(hits))\n    r = aoai.chat.completions.create(model='chat', temperature=0.1, max_tokens=400, messages=[\n        {'role': 'system', 'content': SYSTEM},\n        {'role': 'user', 'content': 'SOURCES:\\n' + sources + '\\n\\nQUESTION: ' + question}])\n    return {'answer': r.choices[0].message.content,\n            'sources': [{'n': i + 1, 'title': h['title'], 'url': h['source']} for i, h in enumerate(hits)]}" },
      { t: 'Evaluate with a golden set', d: 'Measure retrieval first, then groundedness. Run in CI on every prompt or index change.',
        code: "# retrieval hit rate: is the expected document in the top 5?\ngolden = [  # (question, expected doc_id, groups of a test user)\n  ('How many casual leave days do I get?', 'hr-leave-policy', ['grp-all-staff']),\n  ('What is the travel hotel limit in Mumbai?', 'travel-policy', ['grp-all-staff']),\n]\nhits = 0\nfor q, doc, groups in golden:\n    qvec = aoai.embeddings.create(model='embed', input=[q]).data[0].embedding\n    flt = \"group_ids/any(g: search.in(g, '\" + ','.join(groups) + \"'))\"\n    res = search.search(search_text=q, vector_queries=[VectorizedQuery(vector=qvec, k_nearest_neighbors=50, fields='contentVector')],\n                        query_type='semantic', semantic_configuration_name='sem', filter=flt, top=5, select=['doc_id'])\n    hits += any(r['doc_id'] == doc for r in res)\nprint('hit rate @5:', hits / len(golden))\n\n# groundedness with the Foundry evaluator (model-as-judge); check the package docs for the current signature\n# from azure.ai.evaluation import GroundednessEvaluator\n# ev = GroundednessEvaluator(model_config)\n# score = ev(query=q, context=sources, response=answer_text)" },
    ],
    verify: [
      'A user in group A asks about a document only group B may read: it never appears in sources or answers.',
      'A question with no relevant document returns "I could not find this" without calling the chat model.',
      'Hit rate at 5 on your golden set is above your target (for example 90%) before go-live.',
      'Token usage per question is within the budget; metrics and logs show chunk IDs per answer.',
      'Keys are disabled: calls work only with managed identity.',
    ],
  },

  pitfalls: [
    { t: 'Bad chunks, bad answers', symptom: 'The right document exists but is never retrieved.', cause: 'Chunks cut mid-table or mid-sentence, titles missing.', fix: 'Layout-aware parsing, heading-based chunking with overlap, prepend titles, measure hit rate.' },
    { t: 'Different embedding models for index and query', symptom: 'Results look random.', cause: 'Index built with one model, queries use another (or another dimension).', fix: 'One embedding model per index; store model name in metadata; re-embed everything when you change.' },
    { t: 'Security done in the prompt', symptom: 'Users see snippets of documents they should not.', cause: 'All chunks retrieved, model "asked" to hide some.', fix: 'Filter in the search query using group IDs; test with two users.' },
    { t: 'Stale or deleted content still answers', symptom: 'The assistant quotes a withdrawn policy.', cause: 'Chunks not removed on document delete or update.', fix: 'Stable <code>doc_id</code>, delete-by-filter on change, scheduled indexer with deletion detection.' },
    { t: 'Too many chunks in the prompt', symptom: 'High cost, vague answers, lost-in-the-middle.', cause: 'top=20 "to be safe".', fix: 'Use 3-6 re-ranked chunks; add a relevance threshold.' },
    { t: 'No evaluation', symptom: 'Every change is judged by gut feeling; quality drifts.', cause: 'No test set.', fix: 'Golden questions, automated metrics in CI, a feedback button in production.' },
    { t: 'Index too small for vectors', symptom: 'Indexing fails with quota errors.', cause: 'Vector storage per tier exceeded (1536 floats x chunks adds up).', fix: 'Pick the tier by vector index size, reduce dimensions, use quantisation, or add partitions.' },
    { t: 'Ingestion starves the chatbot', symptom: 'User questions get 429 during a bulk load.', cause: 'Shared embedding/chat deployment quota.', fix: 'Separate deployments for ingestion and queries; schedule bulk loads off-hours; use Batch where possible.' },
  ],
  checklist: [
    'Ingestion: layout-aware parsing, chunking with overlap, titles and metadata, stable chunk IDs, delete handling.',
    'One embedding model per index; ingestion and query use separate deployments or quota.',
    'Hybrid search with semantic ranker; top 3-6 chunks; a relevance threshold and a "not found" path.',
    'Grounding prompt with numbered sources and citations returned to the UI.',
    'Security trimming by group IDs enforced in the search filter; tested with two users.',
    'Managed identities, disabled keys, private endpoints for Search, OpenAI and Storage.',
    'Search service sized (2+ replicas for production) and monitored (latency, throttling, storage).',
    'Golden question set with retrieval and groundedness metrics run on every change.',
    'Token and cost budget per question with alerts; agent steps and tools capped.',
  ],
  quiz: [
    { q: 'What is the main reason to use hybrid search instead of vector-only?', a: ['It is free', 'It finds both meaning and exact terms such as codes', 'It needs no embeddings', 'It removes the need for chunking'], c: 1, why: 'Keyword search catches identifiers; vector search catches paraphrases; together they perform best.' },
    { q: 'Where should access control be enforced in RAG?', a: ['In the system prompt', 'In the search query filter before the model sees data', 'In the UI only', 'By fine-tuning'], c: 1, why: 'Filtered chunks never reach the model, so they cannot leak.' },
    { q: 'You change the embedding model. What must you do?', a: ['Nothing', 'Re-embed and re-index all documents', 'Only change the query code', 'Restart the search service'], c: 1, why: 'Vectors from different models are not comparable.' },
    { q: 'Answers are poor although the model is strong. What do you check first?', a: ['Temperature', 'Retrieval: are the right chunks in the top results?', 'The logo', 'The region'], c: 1, why: 'Most bad RAG answers are retrieval failures.' },
    { q: 'What does the semantic ranker do?', a: ['Creates embeddings', 'Re-ranks top results with a language model for relevance', 'Stores documents', 'Encrypts the index'], c: 1, why: 'It improves ordering of the first-pass results.' },
    { q: 'Embedding calls return 429 during a bulk load. Best approach?', a: ['Retry instantly', 'Queue chunks, back off per Retry-After, use separate quota or Batch', 'Drop the documents', 'Switch off the index'], c: 1, why: 'A queue and back-off protect the pipeline, and separate quota protects users.' },
  ],
});










