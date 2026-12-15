# Azure Living Book — chapter authoring guide

The book lives in `C:\Users\Dev\TechPulse\site\book\azure\` (React book: `site\book\react\`). The shared engine is `site\book\engine.js` and styles `site\book\book.css`. It is an offline web book shown inside the
TechPulse mobile app (a PWA on phones). `engine.js` renders everything; chapters are plain data files in
`chapters/` that call `BOOK.add({...})`. **Read `chapters/07-messaging.js` first — it is the reference
chapter. Match its depth, tone and structure.**

## Hard rules

1. **Public site, no private names.** Never mention any real company, customer, employee, internal app,
   resource name, subscription id, IP or URL from anyone's environment. Use generic names: Contoso, Fabrikam,
   "dealer app", "ERP", `rg-shop-prod`, `sb-orders-prod-01`, region `centralindia` (Indian audience).
2. **Accuracy over volume.** Only state Azure facts you are confident are current (2025–2026). If unsure of a
   limit or price, say "about" or leave it out. Azure CLI commands and Bicep must be real and runnable
   (real `az` sub-commands/flags, real resource types and API versions such as
   `Microsoft.Web/sites@2023-12-01`, `Microsoft.Network/virtualNetworks@2023-11-01`,
   `Microsoft.Storage/storageAccounts@2023-05-01`, `Microsoft.KeyVault/vaults@2023-07-01`).
   Use Microsoft Learn links that exist (`https://learn.microsoft.com/azure/...`).
3. **Plain, simple English.** Short sentences. Explain every term the first time. Real-life analogy per chapter.
   Practical: "what you will actually do on Monday", not marketing.
4. **JS validity.** Each file must be valid JavaScript. Use single-quoted strings or template literals.
   Inside template literals never write `${` (no interpolation) and escape backticks. Inside single-quoted
   strings escape `'` as `\'`. HTML is allowed in text fields (b, i, code, ul/li, ol, table/tr/th/td, p, br,
   `<p class="note">`). Use `&lt;` `&gt;` for literal angle brackets.
5. **Only edit your own files.** Do not touch engine.js, book.css, index.html, other chapter files.

## File layout

One file per part, e.g. `chapters/05-compute.js`. A file may (and for big parts should) contain **several
chapters**, each its own `BOOK.add({...})` call with the same `part` and increasing `order`.
Write large files in pieces (Write the first chapter, then append further `BOOK.add` calls with Edit).

Parts: 1 Foundations · 2 Identity & access · 3 Networking · 4 Entry points & APIs · 5 Compute ·
6 Integration · 7 Messaging & events (done) · 8 Data & storage · 9 Security · 10 Observability ·
11 Reliability · 12 Scale & performance · 13 Cost & FinOps · 14 DevOps & IaC · 15 Governance & landing zones ·
16 AI on Azure · 17 Case studies.

Chapter ids are short kebab-case and globally unique (e.g. `app-service`, `functions`, `vnet`).
Node `info.see` may point to another chapter id — known ids so far: `messaging`, and the ids listed in your
brief for other parts (only link to ids that exist in the brief list).

## Chapter object

```js
BOOK.add({
  id: 'functions', part: 5, order: 2, icon: 'ƒ', minutes: 30,
  title: 'Azure Functions',
  tagline: 'One line shown on the contents card.',
  summary: 'HTML. 2–3 sentences: what it is and why it matters.',
  analogy: 'HTML. Real-life analogy.',
  points: ['HTML key idea', ...],                 // 5–8
  read: [{ h: 'Heading', p: `HTML body` }, ...],  // 5–9 sections, deep and practical; tables welcome
  terms: [['Term', 'HTML definition'], ...],      // 8–16, feeds the glossary
  links: [['Title', 'https://learn.microsoft.com/...'], ...],
  arch: [ diagram, ... ],                          // 1–3 moving diagrams
  flows: [ flow, ... ],                            // 1–2 step-by-step flows
  options: { intro, cols, rows, best },            // comparison table + "pick this when"
  decide: { title, start, nodes },                 // decision tree
  cost: { intro, inputs, plans, tips },            // calculator (skip only if truly meaningless)
  build: { intro, arch, steps, verify },           // Portal / CLI / Bicep / code
  pitfalls: [{ t, symptom, cause, fix }, ...],     // 5–9, real-world failures
  checklist: ['HTML', ...],                        // 6–10 production checks
  quiz: [{ q, a: ['..', '..'], c: 1, why }, ...],  // 5–8, c = index of the right answer
});
```

### Diagram (`arch[]`) — this is the "moving" part

```js
{
  id: 'web', title: 'Short title', vb: [360, 560],   // portrait, width ALWAYS 360; height 380–640
  desc: 'HTML shown above the diagram',
  normal: 'Text for the default "Normal day" scenario',
  zones: [{ label: 'VNet 10.0.0.0/16', x, y, w, h, tone: 'net'|'onprem'|'ext'|'sec' }],
  nodes: [ node, ... ],
  links: [ link, ... ],
  scenarios: [ scenario, ... ],  // 2–5 "what if" scenarios
}
```

**Node**: `{ id, label, sub, icon, x, y, kind, ...simulation, info }`
- `x, y` = CENTRE. Default box 100×44 (override `w`, `h`). Keep boxes fully inside the viewBox and at least
  8 px apart. Good column centres: 2 columns → x 90 / 270; 3 columns → x 65 / 180 / 295 (then use `w: 96`
  or less). Rows ~70–80 px apart (y 40, 115, 190, …).
- `label` ≤ 14 characters, `sub` ≤ 20 characters (they are not wrapped). `icon` = one emoji.
- `kind`: `source` (traffic origin), `proc` (default: compute/app), `queue` (buffer), `store` (DB/storage, usually end),
  `ext` (external/on-prem/3rd party), `sec` (security component), `dlq` (dead-letter / parking).
- Simulation fields:
  - `rate` — sources only, items per second at load 1× (use 0.6–3).
  - `queue: true` — buffers items and shows a fill bar; it only hands an item to its consumer when the consumer
    has a free slot (so backlog grows visibly). `qmax` = what counts as "full" for the bar (20–80).
    `maxDelivery` (default 10) and `lock` (seconds before redelivery) for retry-to-DLQ behaviour.
  - `fanout: true` — copies each item to EVERY outgoing non-fail link (topics, load-balancer-to-all is wrong:
    a load balancer is NOT fanout; it picks one — use link weights `w`).
  - `conc` — parallel slots (default 2). `cap` — items per second it can finish (default 4).
    Make the bottleneck obvious: e.g. source 1/s, worker cap 1.5/s → normal is fine, load ×3 creates backlog.
  - `maxWait` — non-queue nodes: if this many items are already waiting, new arrivals are rejected
    (throttling, HTTP 429/503) and bounce back to the caller.
  - `retries`, `retryDelay` — how many times this node re-sends a failed call before giving up.
- `info`: `{ what: 'HTML', how: ['HTML', ...], cost: 'HTML', breaks: ['HTML', ...], see: 'chapterId' }` — shown
  when the user taps the box. Fill `what` for every node; `how`/`cost`/`breaks` for the important ones.

**Link**: `{ from, to, label, at, sync, fail, w, bend, via, dash }`
- `label` short (≤ 16 chars), optional; `at` 0..1 places it along the line (default 0.5).
- `sync: true` — caller waits for the answer (HTTP/RFC/SQL call): its slot stays busy until the chain answers,
  so a slow or down target backs up the caller. Use for request/response calls.
- `fail: true` — only used when something fails (to a DLQ, fallback, poison queue). Drawn dashed red.
- `w` — weight when a node has several normal outgoing links and picks one (load balancing, 80/20 split).
- `bend: 30` curves the line; `via: [[x,y], ...]` routes it with corners (use to avoid crossing boxes).
- `dash: true` — dashed (e.g. control-plane or async notification).

How failure moves: when an item reaches a node that is **down** (or throttled), it travels back to the caller.
The caller retries if it has `retries`; else follows its `fail` link; else, if the item came from a queue, it goes
back to that queue (delivery count +1, after `maxDelivery` to the queue's `fail` link → DLQ); else the failure
travels further upstream; if nothing can handle it, the item is **lost** (red ✕). Design diagrams so the
scenarios show something meaningful: backlog growing, retries, dead-lettering, failover, isolation.

**Scenario**: `{ id, label (≤ 18 chars), desc: 'HTML: what is happening and what to look at', load: 3, down: ['nodeId'], slow: { nodeId: 0.2 } }`
- `load` multiplies all source rates; `down` makes nodes fail; `slow` multiplies a node's `cap`.
- Every diagram must show real delivered traffic in "Normal day" (the validator checks this).

### Flow (`flows[]`) — step-by-step player over a diagram

```js
{ title, diagram: 'diagramId', desc, steps: [
  { t: 'Step title', links: ['a>b', 'b>c'], nodes: ['x'], d: 'HTML explanation', tip: 'HTML', warn: 'HTML' }, ...] }
```
`links` must exist in that diagram (either direction is fine). 5–10 steps, each explaining what really happens
on the wire / in the service (headers, tokens, DNS, ports, retries...).

### Options, decide

`options.cols` = header row (first cell ''), `rows` = arrays (first cell is the row label), `best` = `[{ name, when }]`.
`decide.nodes`: question nodes `{ q, a: [['Answer', 'nextId'], ...] }`, result nodes `{ r: 'Recommendation', why }`.

### Cost

```js
cost: {
  intro: 'HTML',
  inputs: [{ id: 'req', label: 'Requests per month', min: 1e5, max: 1e9, val: 5e6, log: true, unit: '/month' }],
  plans: [{ name: 'Consumption', note: '…', noBest: false, items: [
    { label: 'Executions above free grant', note: 'optional', unit: 'million', price: 0.20,
      qty: v => Math.max(0, v.req / 1e6 - 1) } ] }],
  tips: ['HTML', ...],
}
```
- `price` is an approximate **USD pay-as-you-go list price** per `unit`; `qty(v)` returns how many units per month.
  Monthly hours = 730. Users can edit every price, so be roughly right and say "about" in notes when unsure.
- Compare 2–4 realistic alternatives so the "best value" badge is meaningful. `noBest: true` for a plan that is
  only for comparison (e.g. not functionally equivalent).

### Build

```js
build: { intro, arch: 'HTML what you will build', verify: ['HTML', ...], steps: [
  { t: 'Step title', d: 'HTML', portal: '1. Click…\n2. …', cli: 'az …', bicep: 'resource …', code: '…' } ] }
```
Any subset of portal/cli/bicep/code per step (at least one). 4–7 steps, production-minded (identity, private
networking, diagnostics, alerts). Use `\n` for new lines inside single-quoted strings, or template literals.

## Check your work (required)

A local web server is running on port 8790. Validate your file(s) with headless Edge:

```powershell
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$tmp = "$env:TEMP\azbook-<yourname>"
Start-Process -FilePath $edge -ArgumentList '--headless=new','--disable-gpu',"--user-data-dir=$tmp",'--virtual-time-budget=60000','--dump-dom','http://127.0.0.1:8790/book-tools/validate.html?book=azure&only=05-compute' -RedirectStandardOutput "$tmp.html" -Wait -WindowStyle Hidden
$d = Get-Content "$tmp.html" -Raw; if ($d -match '(?s)<pre id="out">(.*?)</pre>') { [System.Net.WebUtility]::HtmlDecode($matches[1]) }
```
(`book=` is azure or react; `only=` takes comma-separated file names without `.js`.) Fix every `ERR` line; fix warnings where sensible.
The `sim` lines show sent / delivered / waiting / retries / dead-letter / lost per scenario — check each
scenario really shows what its description promises (e.g. "backlog grows" → waiting > 0). If you see
`running` or nothing, your file has a syntax error: look for an unescaped quote or `${`.

Optional visual check of one tab at phone size (then Read the PNG):
```powershell
$u = [uri]::EscapeDataString('/site/book/azure/index.html?theme=light#/c/<chapterId>/arch')
Start-Process -FilePath $edge -ArgumentList '--headless=new','--disable-gpu',"--user-data-dir=$tmp-s",'--window-size=390,1500','--hide-scrollbars','--virtual-time-budget=7000',"--screenshot=$tmp.png","http://127.0.0.1:8790/book-tools/phone.html#$u" -Wait -WindowStyle Hidden
```

## Catalog tab (complete reference lists)

Any chapter can carry a searchable, filterable catalog — use it whenever "complete detail" means a list
(every connector, every hook, every policy, every service):

```js
catalog: {
  intro: 'HTML',
  groupBy: 'cat',                       // optional: field used for group headings
  filters: ['cat', 'type'],             // fields shown as filter chips (values must be short)
  filterLabels: { cat: 'Category', type: 'Type' },
  fields: [['purpose', 'What it is for'], ['triggers', 'Triggers'], ['actions', 'Key actions'], ['tips', 'Tips & limits']],
  note: 'HTML disclaimer (e.g. "Connector availability changes; check the official list")',
  items: [{ name: 'SharePoint', short: 'one-line summary shown collapsed', cat: 'Microsoft 365', type: 'Managed – Standard',
            purpose: 'HTML', triggers: ['HTML', ...], actions: ['HTML', ...], tips: 'HTML',
            code: 'optional code sample', see: 'chapterId (optional)', link: 'https://learn.microsoft.com/…' }, ...],
}
```
Array fields render as bullet lists. `short` is the collapsed one-liner; the card expands to all `fields`.
A chapter may be "reference only": summary + a few read sections + catalog (+ terms/quiz optional).

`related: ['chapterId', ...]` on a chapter shows "Go deeper" cards at the end of Read.
`BOOK.extend('existingId', { related: ['newId'] })` (in your own file) adds fields to someone else's chapter
without editing their file — arrays are appended.

Valid build-step kinds: `portal`, `steps` (numbered list, one line per step), `shell`, `cli`, `bicep`, `code`,
`test`, `config`.

Cost calculators can measure non-money things: `cost.measure = { suffix: ' ms', per: ' per page load', unit: 'ms' }`
(then `price` is "value per unit"), plus `cost.note` and `cost.tipsTitle` overrides.