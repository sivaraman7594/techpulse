BOOK.add({
  id: 'finops', part: 13, order: 1, icon: '💰', minutes: 35,
  title: 'FinOps & Cost Management',
  tagline: 'How Azure bills you, how to see it, and how to pay less for the same work.',
  summary: 'Azure charges for <b>meters</b>: tiny counters (VM hours, GB stored, requests, GB sent out) that tick while resources exist. <b>FinOps</b> is the habit of making that spend <b>visible, owned and optimised</b>. Tools: Cost Management (analysis, budgets, anomaly alerts, exports), tags, commitment discounts (Reservations, Savings Plans), Azure Hybrid Benefit and Advisor.',
  analogy: 'Azure is like an electricity meter on every appliance in a big house. Nobody notices a lamp left on, but at month end the bill arrives. FinOps is putting a smart meter on each room (tags), a budget alarm on the main switch (budgets), switching off what nobody uses (rightsizing, schedules) and signing a bulk-purchase contract for the appliances that always run (reservations).',
  points: [
    'You pay per <b>meter</b>, not per resource: a VM has meters for compute hours, disk, IP, bandwidth and licence. A stopped (deallocated) VM stops the compute meter, <b>not</b> the disk meter.',
    '<b>Billing scope</b> decides who sees and pays: EA / MCA (billing account &rarr; profile &rarr; invoice section) or CSP (partner bills you). Subscriptions and resource groups are the <b>cost scopes</b> inside it.',
    '<b>Cost Management</b> is free for Azure resources: cost analysis, budgets, anomaly alerts, exports. Data is delayed by hours, so it is not a real-time kill switch.',
    '<b>Tags</b> (<code>cost-center</code>, <code>owner</code>, <code>env</code>) turn one big bill into per-team showback or chargeback. Untagged spend has no owner, so nobody fixes it.',
    'Steady workloads: commit with <b>Reservations</b> (biggest discount, fixed SKU/region) or <b>Savings Plan</b> (smaller discount, flexible). Interruptible workloads: <b>Spot</b>. Own Windows/SQL licences: <b>Hybrid Benefit</b>.',
    'FinOps is a loop: <b>Inform</b> (see and allocate) &rarr; <b>Optimise</b> (fix waste, commit) &rarr; <b>Operate</b> (budgets, reviews, automation). Repeat monthly.',
  ],
  read: [
    { h: 'How Azure billing really works', p: `
      <p>Every resource emits <b>usage records</b>. Each record is tied to a <b>meter</b> (for example "D4s v5 VM, Central India, 1 hour") with a unit price. Usage x price = cost. Prices vary by region, tier and currency. Many services have <b>several meters</b> at once:</p>
      <table><tr><th>Resource</th><th>Meters that tick</th><th>Stops when you...</th></tr>
      <tr><td>Virtual machine</td><td>Compute hours, OS disk, data disks, public IP, egress, Windows/SQL licence</td><td>Deallocate (compute stops; disks and IPs keep billing)</td></tr>
      <tr><td>App Service plan</td><td>Instance hours of the plan (apps inside are free)</td><td>Delete the plan (stopping an app does not help)</td></tr>
      <tr><td>Storage account</td><td>GB stored per tier, operations, retrieval, egress</td><td>Delete data or move to a cooler tier</td></tr>
      <tr><td>Azure SQL (provisioned)</td><td>vCores or DTUs per hour, storage, backup over free size</td><td>Delete or pause (serverless auto-pauses)</td></tr>
      <tr><td>Log Analytics</td><td>GB ingested, retention beyond free, queries on some tiers</td><td>Stop sending logs</td></tr></table>
      <p><b>Pay-as-you-go</b> (PAYG) is list price with no commitment. <b>Free</b> items exist (a resource group, a VNet, Entra ID Free, many Policy features) but a free feature often sits next to a paid one (NAT gateway, firewall, private endpoint, public IP).</p>
      <p class="note">Egress is asymmetric: data <b>into</b> Azure is free; data <b>out</b> to the internet is charged per GB after the first 100 GB a month. Traffic between regions is charged too.</p>` },
    { h: 'Billing accounts, scopes and who pays', p: `
      <p>Three commercial models are common in India:</p>
      <table><tr><th>Model</th><th>What it is</th><th>Who you talk to</th></tr>
      <tr><td><b>EA</b> (Enterprise Agreement)</td><td>Large-organisation contract: enrollment &rarr; departments &rarr; accounts &rarr; subscriptions. Annual commitment, negotiated discount.</td><td>Microsoft or its licensing partner</td></tr>
      <tr><td><b>MCA</b> (Microsoft Customer Agreement)</td><td>Modern agreement bought online or via sales: billing account &rarr; billing profile (invoice and payment method) &rarr; invoice sections.</td><td>Microsoft</td></tr>
      <tr><td><b>CSP</b> (Cloud Solution Provider)</td><td>A partner resells Azure and sends you their invoice, often with support and INR billing. You still see cost in the portal; some tools differ.</td><td>The partner</td></tr></table>
      <p>Inside the billing account you manage costs at these <b>scopes</b>: billing account, billing profile, invoice section, <b>management group</b>, <b>subscription</b>, <b>resource group</b>. Budgets and cost analysis work at all of them. A common design: <b>one subscription per environment per workload</b>, so the invoice already separates prod from dev.</p>
      <p>Access to see cost is its own RBAC: <i>Cost Management Reader</i> / <i>Contributor</i> at the scope, plus billing roles on the account. Give app owners Reader on their own subscription; they can then see their spend without portal access to the whole invoice.</p>` },
    { h: 'Cost Management: analysis, budgets, anomalies, exports', p: `
      <ul>
        <li><b>Cost analysis</b> – group by resource group, service, tag, location. Use the <i>Accumulated</i> view to see the monthly curve and the forecast. Save views per team.</li>
        <li><b>Budgets</b> – a monthly/quarterly amount at a scope with alert thresholds on <b>actual</b> or <b>forecast</b> spend (for example 50%, 80%, 100%). A budget <b>does not stop anything</b>. It sends an email or calls an <b>action group</b>, which can run a Logic App, Function or webhook that scales down or shuts dev resources.</li>
        <li><b>Anomaly alerts</b> – detect an unusual jump in daily cost for a subscription and email people. Zero configuration beyond the recipients.</li>
        <li><b>Exports</b> – scheduled CSV/Parquet files (actual or amortised cost, optionally in the FOCUS open format) written to a storage account. Feed Power BI, Fabric or a notebook for chargeback.</li>
        <li><b>Amortised cost</b> – spreads a reservation's upfront payment across the term, so teams see steady monthly cost instead of a spike.</li>
      </ul>
      <p class="note">Cost data arrives with a delay of several hours up to about a day. A budget is a <b>smoke detector</b>, not a circuit breaker. For hard limits use quotas, policy (allowed SKUs, denied regions) and automation.</p>` },
    { h: 'Tagging for showback and chargeback', p: `
      <p><b>Showback</b> = show each team what it spends. <b>Chargeback</b> = actually bill it internally. Both need <b>allocation</b>: every rupee mapped to an owner.</p>
      <ul>
        <li>A small, mandatory set: <code>cost-center</code>, <code>owner</code> (email), <code>env</code> (prod/test/dev), <code>app</code>. Resist 20 tags.</li>
        <li>Enforce with <b>Azure Policy</b>: <i>Require a tag on resource groups</i> (deny), plus <i>Inherit a tag from the resource group</i> (modify) so resources get it for free.</li>
        <li><b>Tag inheritance</b> setting in Cost Management can copy subscription and resource-group tags onto usage records without touching resources.</li>
        <li>Some spend cannot be tagged: shared networking, firewall, support plan, reservations. Allocate it by a rule (equal split, by usage share) in your reports.</li>
        <li>Tags are not retroactive in Cost Management: a tag applied today appears on usage from today. Fix tags early.</li>
      </ul>` },
    { h: 'Reservations vs Savings Plan vs Spot vs Hybrid Benefit vs dev/test', p: `
      <table><tr><th>Option</th><th>Typical saving*</th><th>You commit to</th><th>Best for</th></tr>
      <tr><td>Pay-as-you-go</td><td>0%</td><td>Nothing</td><td>Unknown or short-lived workloads</td></tr>
      <tr><td><b>Reservation</b> (1 or 3 yr)</td><td>about 35-45% (1 yr), 55-65% (3 yr) on VMs</td><td>A SKU family and region (size-flexible within a family)</td><td>Stable VMs, SQL, Cosmos DB, storage, many PaaS</td></tr>
      <tr><td><b>Savings Plan for compute</b> (1 or 3 yr)</td><td>about 15-30% (1 yr), 35-50% (3 yr)</td><td>A fixed <b>$ per hour</b> of compute, any region/size</td><td>Compute that moves around: VMs, App Service Premium, Functions Premium, Container Instances</td></tr>
      <tr><td><b>Spot VMs</b></td><td>up to about 90%</td><td>Nothing, but the VM can be evicted with 30 s notice</td><td>Batch, CI agents, stateless workers</td></tr>
      <tr><td><b>Azure Hybrid Benefit</b></td><td>Windows Server / SQL licence part removed (often 40%+ of a Windows VM bill); Linux subscriptions too</td><td>Licences with active Software Assurance or subscriptions</td><td>Moving existing Windows/SQL estates</td></tr>
      <tr><td><b>Dev/Test pricing</b></td><td>No Windows licence charge on VMs and reduced rates on several services</td><td>A dev/test subscription (needs Visual Studio subscribers or an Enterprise Dev/Test offer)</td><td>Non-production subscriptions only</td></tr></table>
      <p>*Rough ranges; they change by SKU and region. Always read the live price in the Azure pricing calculator.</p>
      <p><b>How they stack:</b> Hybrid Benefit and Reservation combine (licence removed, compute discounted). A reservation or savings plan <b>applies automatically</b> to matching usage each hour; unused hours are lost. Start by committing to the <b>baseline you are sure about</b> (for example 70% of last quarter's minimum), not the peak.</p>
      <p><b>Reservation vs Savings Plan:</b> reservations give more discount but lock you to a family and region; savings plans are flexible. Many teams use reservations for databases and long-lived VMs, a small savings plan for everything else. Exchanges and cancellations of reservations have rules and limits, so check the current policy before buying 3 years.</p>` },
    { h: 'Advisor and the FinOps lifecycle', p: `
      <p><b>Azure Advisor</b> (Cost tab) lists safe wins: shut down or resize underused VMs, buy reservations, delete unattached disks, use SQL elastic pools, switch App Service plans. Each item has estimated monthly savings. Export it weekly; assign owners.</p>
      <ol>
        <li><b>Inform</b> – enable tags, exports, saved views, a monthly cost review with each owner. You cannot optimise what you cannot see.</li>
        <li><b>Optimise</b> – delete waste, rightsize, schedule dev/test off, tier storage, then commit (RI/SP/Hybrid Benefit). Order matters: <b>optimise first, commit second</b>, or you reserve capacity you should have deleted.</li>
        <li><b>Operate</b> – budgets and anomaly alerts, policy guardrails, IaC-defined SKUs, a quarterly review of commitment coverage (target 70-90% of steady compute) and utilisation (target above 95%).</li>
      </ol>
      <p>Two numbers to track: <b>commitment coverage</b> (share of eligible usage covered by commitments) and <b>commitment utilisation</b> (share of the commitment you actually used).</p>` },
  ],
  terms: [
    ['Meter', 'The unit Azure counts and prices, e.g. "1 hour of D4s v5 in Central India" or "1 GB egress". Bills are sums of meter usage.'],
    ['Pay-as-you-go (PAYG)', 'List price with no commitment, billed after use.'],
    ['EA / MCA / CSP', 'Three commercial models: Enterprise Agreement, Microsoft Customer Agreement, Cloud Solution Provider (partner-billed).'],
    ['Cost scope', 'Where you view and budget cost: management group, subscription or resource group (plus billing scopes).'],
    ['Budget', 'An amount with alert thresholds (actual or forecast) at a scope. Alerts only; it does not stop spend.'],
    ['Anomaly alert', 'Automatic email when daily cost of a subscription deviates from its normal pattern.'],
    ['Export', 'Scheduled file of cost data written to Blob storage for reports and chargeback.'],
    ['Showback / chargeback', 'Showing teams their spend / billing them for it internally.'],
    ['Tag', 'A name/value label on a resource or resource group, used to allocate cost.'],
    ['Reservation (RI)', 'A 1- or 3-year commitment to a resource (VM family, SQL, etc.) in a region for a large discount.'],
    ['Savings Plan', 'A commitment to spend a fixed $ per hour on compute for 1 or 3 years; applies flexibly across sizes and regions.'],
    ['Spot VM', 'Spare capacity sold at a deep discount; Azure may evict it when it needs the capacity back.'],
    ['Azure Hybrid Benefit', 'Use existing Windows Server, SQL Server or Linux subscriptions on Azure to avoid paying the licence part again.'],
    ['Amortised cost', 'Cost view that spreads the upfront commitment cost evenly over its term.'],
    ['Commitment coverage / utilisation', 'How much of your usage the commitment covers / how much of the commitment you used.'],
    ['FOCUS', 'FinOps Open Cost and Usage Specification: a vendor-neutral column format for cost data.'],
  ],
  links: [
    ['Cost Management overview', 'https://learn.microsoft.com/azure/cost-management-billing/costs/overview-cost-management'],
    ['Create and manage budgets', 'https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets'],
    ['Azure reservations', 'https://learn.microsoft.com/azure/cost-management-billing/reservations/save-compute-costs-reservations'],
    ['Savings plan for compute', 'https://learn.microsoft.com/azure/cost-management-billing/savings-plan/savings-plan-compute-overview'],
    ['Azure Hybrid Benefit', 'https://learn.microsoft.com/azure/azure-sql/azure-hybrid-benefit'],
    ['Group and allocate costs using tag inheritance', 'https://learn.microsoft.com/azure/cost-management-billing/costs/enable-tag-inheritance'],
    ['Azure pricing calculator', 'https://azure.microsoft.com/pricing/calculator/'],
  ],

  arch: [
    {
      id: 'flow', title: 'From usage to action', vb: [360, 500],
      desc: 'Resources emit usage. Meters price it. Cost Management stores it and feeds a budget (which alerts through an action group to the owner) and tag-based allocation (showback). Run the scenarios to see where the loop breaks.',
      normal: 'Normal day: usage flows, budget alerts reach the owner, every cost lands on a team.',
      zones: [{ label: 'Azure billing & cost', x: 8, y: 80, w: 344, h: 410, tone: 'net' }],
      nodes: [
        { id: 'res', label: 'Resources', sub: 'VMs, plans, storage', icon: '🧱', x: 180, y: 40, kind: 'source', rate: 2,
          info: { what: 'Everything you deploy. Each resource emits usage records every hour.', how: ['Usage is tied to a meter and a resource ID', 'Tags on the resource are copied onto the usage record'], breaks: ['A forgotten resource keeps emitting usage for months'], see: 'cost-architecture' } },
        { id: 'meter', label: 'Meters', sub: 'usage x unit price', icon: '⏱️', x: 180, y: 115, conc: 10, cap: 20,
          info: { what: 'Azure prices each usage record with the unit price of your agreement, region and tier.', cost: 'Meters are the bill. Check the price in the calculator before you deploy.' } },
        { id: 'cm', label: 'Cost Mgmt', sub: 'analysis + forecast', icon: '📈', x: 180, y: 195, kind: 'queue', queue: true, fanout: true, cap: 5, qmax: 30,
          info: { what: 'Collects priced usage, shows it in cost analysis and forecasts the month. Data lands with a delay of hours.', how: ['Views, budgets, anomalies, exports', 'Free for Azure resources'], breaks: ['A sudden spike appears hours late, so damage is done before you see it'] } },
        { id: 'budget', label: 'Budget', sub: '80% / 100% alerts', icon: '🎯', x: 90, y: 280, conc: 4, cap: 6, retries: 2, retryDelay: 1,
          info: { what: 'Compares actual and forecast cost with the amount you set and triggers notifications at thresholds.', how: ['Scope: subscription or RG', 'Contact emails and/or action group'], breaks: ['No budget on the subscription that hurts'] } },
        { id: 'tags', label: 'Tag rules', sub: 'inherit + allocate', icon: '🏷️', x: 270, y: 280, conc: 4, cap: 6,
          info: { what: 'Maps each cost line to an owner by tag (cost-center, app, env).', how: ['Policy requires and inherits tags', 'Tag inheritance in Cost Management'], breaks: ['Missing tags = unallocated cost'] } },
        { id: 'ag', label: 'Action group', sub: 'mail · Teams · hook', icon: '🔔', x: 90, y: 360, conc: 4, cap: 6,
          info: { what: 'The list of receivers for alerts: email, SMS, Teams webhook, Logic App, Function.', how: ['Test it monthly with <b>Test action group</b>', 'Use a shared mailbox, not one person'], breaks: ['Stale email address, disabled webhook, expired secret'], see: 'monitor-insights' } },
        { id: 'show', label: 'Showback', sub: 'cost per team', icon: '📊', x: 270, y: 360, kind: 'store', conc: 10, cap: 20,
          info: { what: 'Monthly report per team from exports or cost analysis views.' } },
        { id: 'owner', label: 'Owner acts', sub: 'resize / stop / delete', icon: '🧑‍🔧', x: 90, y: 440, kind: 'ext', conc: 10, cap: 20,
          info: { what: 'The named person who can change the resource. Alerts without an owner are noise.', how: ['Runbook: what to do on each alert', 'Auto-action for dev: stop VMs'] } },
        { id: 'unal', label: 'Unallocated', sub: 'no owner tag', icon: '❓', x: 270, y: 440, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Cost with no usable tag. It grows quietly and nobody feels responsible.', how: ['Review weekly; target under 5%'] } },
      ],
      links: [
        { from: 'res', to: 'meter', label: 'usage' },
        { from: 'meter', to: 'cm', label: 'priced' },
        { from: 'cm', to: 'budget' },
        { from: 'cm', to: 'tags' },
        { from: 'budget', to: 'ag', label: 'threshold', sync: true },
        { from: 'ag', to: 'owner', label: 'notify' },
        { from: 'tags', to: 'show', label: 'by tag' },
        { from: 'cm', to: 'unal', fail: true, label: 'no tag', via: [[345, 195], [345, 440]] },
      ],
      scenarios: [
        { id: 'runaway', label: 'Runaway resource', load: 6, desc: '<b>A misconfigured job floods usage ×6</b> (a scale-out loop, a chatty log). Cost Management cannot keep up in real time: its <b>backlog grows</b>, which is the billing-data delay you see in real life. The alert fires hours late, so also use quotas and policy.' },
        { id: 'agdown', label: 'Alert path down', down: ['ag'], desc: '<b>The action group is broken</b> (old mailbox, dead webhook). The budget triggers and retries (watch the amber <b>retry counter</b> climb) but nothing reaches the owner: the alert is bounced back again and again. Test action groups monthly.' },
        { id: 'notags', label: 'Missing tags', down: ['tags'], desc: '<b>Resources have no tags.</b> Allocation fails and cost piles up in <b>Unallocated</b>. Budgets still work, but nobody owns the money. Enforce tags with Policy.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A month in the life of a cost alert', diagram: 'flow',
      steps: [
        { t: 'Resources run and emit usage', links: ['res>meter'], d: '<p>Each hour every resource reports usage (hours, GB, requests). The record carries the resource ID and its tags at that moment.</p>' },
        { t: 'Meters turn usage into money', links: ['meter>cm'], d: '<p>Usage is multiplied by your agreement price. Reservations and savings plans are applied here, hour by hour, to matching usage.</p>', tip: 'Switch cost analysis to <b>Amortised</b> to see reservation effects spread out.' },
        { t: 'Cost Management stores and forecasts', links: ['meter>cm'], nodes: ['cm'], d: '<p>Data is visible in cost analysis after a delay. The forecast extends the current trend to month end.</p>', warn: 'Do not expect minute-level data. For real-time limits use quotas and automation on metrics.' },
        { t: 'The budget compares', links: ['cm>budget'], d: '<p>At each evaluation, actual and forecast cost are compared with thresholds (e.g. 50%, 80%, 100% actual, 100% forecast).</p>' },
        { t: 'The action group notifies', links: ['budget>ag', 'ag>owner'], d: '<p>A budget alert triggers the action group: email to a shared mailbox, a Teams webhook, or a Logic App that scales or stops dev resources.</p>', tip: 'Make dev subscriptions self-healing: a Logic App stops tagged VMs at 100%.' },
        { t: 'Tags allocate the cost', links: ['cm>tags', 'tags>show'], d: '<p>Cost lines with <code>cost-center</code> and <code>owner</code> tags land in each team report. Without tags they fall into Unallocated.</p>' },
        { t: 'Owner acts, loop restarts', links: ['ag>owner'], nodes: ['owner'], d: '<p>The owner resizes, deletes or commits. Next month the numbers show whether it worked. This is the Inform &rarr; Optimise &rarr; Operate loop.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Five ways to lower compute cost. They are not exclusive: <b>optimise first, then commit, then add Hybrid Benefit and Spot where they fit</b>.',
    cols: ['', 'Pay-as-you-go', 'Reservation', 'Savings Plan', 'Spot', 'Hybrid Benefit'],
    rows: [
      ['Typical saving', '0%', '35-65%', '15-50%', 'up to ~90%', 'Licence part only'],
      ['Commitment', 'None', '1 or 3 years, fixed SKU family + region', '1 or 3 years, fixed $/hour', 'None', 'Licence ownership'],
      ['Flexibility', 'Full', 'Low (limited exchange)', 'High (any size, region)', 'Can be evicted', 'n/a'],
      ['Risk', 'Highest cost', 'Unused hours wasted', 'Unused $ wasted', 'Workload interrupted', 'Licence compliance'],
      ['Applies to', 'Everything', 'VMs, SQL, Cosmos DB, storage, many more', 'VMs, App Service Premium v3, Functions Premium, ACI', 'VMs, scale sets, AKS node pools', 'Windows Server, SQL, RHEL/SUSE'],
      ['Start when', 'Always at first', '3+ months of stable usage', 'Usage moves between sizes/regions', 'Job can restart', 'You own SA licences'],
    ],
    best: [
      { name: 'Reservation', when: 'The VM, SQL database or Cosmos DB will run for a year or more in the same region.' },
      { name: 'Savings Plan', when: 'You use several compute services or move between sizes and regions, and want a discount without lock-in to a SKU.' },
      { name: 'Spot', when: 'Batch, CI/CD agents and stateless workers that can restart anywhere.' },
      { name: 'Hybrid Benefit', when: 'You are migrating Windows Server or SQL Server with Software Assurance. Switch it on first; it is free money.' },
      { name: 'Dev/Test pricing', when: 'Non-production subscriptions with eligible subscribers. Combine with auto-shutdown schedules.' },
    ],
  },
  decide: {
    title: 'How should I pay for this compute?', start: 'q1',
    nodes: {
      q1: { q: 'Is it production-critical and always on?', a: [['Yes, runs 24x7', 'q2'], ['No, it can be interrupted/restarted', 'q4']] },
      q2: { q: 'Have you already rightsized it and run it for at least 3 months?', a: [['Yes', 'q3'], ['No', 'rOpt']] },
      q3: { q: 'Will the SKU family and region stay the same for the term?', a: [['Yes, very likely', 'rRI'], ['No, it may change', 'rSP']] },
      q4: { q: 'Is it batch or stateless and can it survive eviction?', a: [['Yes', 'rSpot'], ['No, it is dev/test used in office hours', 'rDev']] },
      rOpt: { r: 'Optimise first, stay on PAYG', why: 'Rightsize and remove waste for a month, then commit. Reserving a oversized VM locks in the waste.' },
      rRI: { r: 'Reservation (3 yr if sure, else 1 yr)', why: 'Largest discount for stable workloads. Add Hybrid Benefit on top if you own licences.' },
      rSP: { r: 'Savings Plan for compute', why: 'Commit a $/hour baseline; it follows your usage across sizes and regions.' },
      rSpot: { r: 'Spot VMs (with a PAYG fallback pool)', why: 'Deep discount; design for 30-second eviction notice and checkpoint your work.' },
      rDev: { r: 'Dev/Test pricing + auto-shutdown', why: 'Stop outside office hours (about 70% fewer hours) and drop the Windows licence charge.' },
    },
  },

  cost: {
    intro: 'A fleet of general-purpose VMs (about 4 vCPU / 16 GB, Linux) under different payment options. Prices are approximate USD list prices for Central India; edit them to your quote. Reservations bill every hour whether you run the VM or not, so low utilisation hurts them.',
    inputs: [
      { id: 'vms', label: 'Number of VMs', min: 1, max: 200, val: 20, unit: 'VMs' },
      { id: 'util', label: 'Share of the month the VMs run', min: 10, max: 100, val: 100, unit: '%' },
    ],
    plans: [
      { name: 'Pay-as-you-go', note: 'no commitment, pay only hours used', items: [
        { label: 'VM hours', note: 'about $0.19 per hour', unit: 'VM-hour', price: 0.19, qty: v => v.vms * 730 * v.util / 100 },
      ] },
      { name: '1-year reservation', note: 'about 38% off, billed for all 730 h', items: [
        { label: 'Reserved VM hours', note: 'about $0.118 effective per hour', unit: 'VM-hour', price: 0.118, qty: v => v.vms * 730 },
      ] },
      { name: '3-year reservation', note: 'about 60% off, billed for all 730 h', items: [
        { label: 'Reserved VM hours', note: 'about $0.076 effective per hour', unit: 'VM-hour', price: 0.076, qty: v => v.vms * 730 },
      ] },
      { name: '1-year savings plan', note: 'about 28% off, flexible; commit the baseline', items: [
        { label: 'Covered hours (commit)', note: 'about $0.137 per hour at plan rate', unit: 'VM-hour', price: 0.137, qty: v => v.vms * 730 * Math.min(1, v.util / 100 + 0.0) },
      ] },
    ],
    tips: [
      'Run the VMs only half the month (set the slider to 50%) and PAYG beats a reservation: <b>commit only to what runs all the time</b>.',
      'Rightsize before you reserve. Many VMs average under 20% CPU; one size down halves the price.',
      'A savings plan is billed per hour of commitment, so choose a $/hour you will always use. Anything above it is charged at PAYG.',
      'Add Azure Hybrid Benefit for Windows/SQL on top: it is not in the table above, but often removes 40% or more of a Windows VM bill.',
      'Do not forget non-compute lines: disks, backup, egress, Log Analytics. They are often 30-40% of the total.',
    ],
  },

  build: {
    intro: 'Put the Inform and Operate parts of FinOps in place for a subscription: mandatory tags, a budget with alerts through an action group, a daily cost export, and a weekly look at Advisor.',
    arch: 'Policy requires <code>cost-center</code> on resource groups &rarr; budget <code>bud-shop-prod</code> alerts at 80% actual and 100% forecast through an action group &rarr; daily export to a storage account &rarr; Advisor cost recommendations list.',
    steps: [
      { t: 'Require tags with Azure Policy', d: 'Deny creation of resource groups that have no <code>cost-center</code> tag. This is a built-in definition, assigned at subscription scope.',
        portal: '1. Portal → <b>Policy → Definitions</b> → search <i>Require a tag on resource groups</i> → <b>Assign</b>.\n2. Scope: your subscription. Parameter <b>Tag Name</b> = <code>cost-center</code>.\n3. Create. Repeat for <code>owner</code>.',
        cli: 'az policy assignment create --name req-tag-costcenter \\\n  --display-name "Require cost-center tag on resource groups" \\\n  --policy 96670d01-0a4d-4649-9c89-2d3abc0a5025 \\\n  --params \'{"tagName":{"value":"cost-center"}}\'',
        bicep: "targetScope = 'subscription'\n\nresource reqTag 'Microsoft.Authorization/policyAssignments@2022-06-01' = {\n  name: 'req-tag-costcenter'\n  properties: {\n    displayName: 'Require cost-center tag on resource groups'\n    policyDefinitionId: tenantResourceId('Microsoft.Authorization/policyDefinitions', '96670d01-0a4d-4649-9c89-2d3abc0a5025')\n    parameters: { tagName: { value: 'cost-center' } }\n  }\n}" },
      { t: 'Create an action group', d: 'Use a shared mailbox (or a Teams webhook), never one person\'s address.',
        portal: '1. <b>Monitor → Alerts → Action groups → Create</b>.\n2. Name <code>ag-finops</code>, short name <code>finops</code>.\n3. Notifications → Email → <code>finops@contoso.example</code>.\n4. Create, then use <b>Test action group</b>.',
        cli: 'az monitor action-group create -g rg-ops -n ag-finops --short-name finops \\\n  --action email finops-mail finops@contoso.example' },
      { t: 'Create a monthly budget with alerts', d: 'Alert on 80% of actual spend and 100% of forecast, so you hear about a bad month while there is time to act.',
        portal: '1. Subscription → <b>Cost Management → Budgets → Add</b>.\n2. Name <code>bud-shop-prod</code>, reset period <b>Monthly</b>, amount e.g. 100000 (your currency).\n3. Alert conditions: 80% Actual, 100% Forecast. Action group: <code>ag-finops</code>.',
        bicep: "targetScope = 'subscription'\nparam startDate string = '2026-12-01'\nparam actionGroupId string\n\nresource budget 'Microsoft.Consumption/budgets@2023-05-01' = {\n  name: 'bud-shop-prod'\n  properties: {\n    category: 'Cost'\n    amount: 1200\n    timeGrain: 'Monthly'\n    timePeriod: { startDate: startDate }\n    notifications: {\n      actual80: {\n        enabled: true, operator: 'GreaterThan', threshold: 80\n        thresholdType: 'Actual'\n        contactEmails: [ 'finops@contoso.example' ]\n        contactGroups: [ actionGroupId ]\n      }\n      forecast100: {\n        enabled: true, operator: 'GreaterThan', threshold: 100\n        thresholdType: 'Forecasted'\n        contactEmails: [ 'finops@contoso.example' ]\n        contactGroups: [ actionGroupId ]\n      }\n    }\n  }\n}" },
      { t: 'Export cost data every day', d: 'Raw data lets you build per-team reports and keep history. Needs a storage account the export can write to.',
        portal: '1. Cost Management → <b>Exports → Add</b>.\n2. Type <b>Actual cost</b> (or Amortised), schedule <b>Daily export of month-to-date costs</b>.\n3. Pick the storage account and container <code>costexports</code>.',
        cli: 'SCOPE=/subscriptions/<subscription-id>\naz costmanagement export create --name exp-daily-actual --scope $SCOPE \\\n  --type ActualCost --timeframe MonthToDate \\\n  --storage-account-id <storage-account-resource-id> \\\n  --storage-container costexports --storage-directory shop \\\n  --recurrence Daily \\\n  --recurrence-period from="2026-12-12T00:00:00Z" to="2027-12-31T00:00:00Z" \\\n  --schedule-status Active' },
      { t: 'Turn on anomaly alerts and read Advisor', d: 'Anomaly alerts are set in the portal. Advisor can be scripted, so put it in a weekly job.',
        portal: '1. Cost Management → <b>Cost alerts → Add → Anomaly</b>. Choose the subscription and recipients.\n2. <b>Advisor → Cost</b>: sort by savings, assign owners.',
        cli: '# top cost recommendations in the current subscription\naz advisor recommendation list --category Cost \\\n  --query "[].{impact:impact, resource:resourceMetadata.resourceId, problem:shortDescription.problem}" -o table' },
      { t: 'Ask Cost Management for a breakdown by tag', d: 'The same data as cost analysis, from code (useful for a weekly Teams post).',
        cli: 'az rest --method post \\\n  --url "https://management.azure.com/subscriptions/<subscription-id>/providers/Microsoft.CostManagement/query?api-version=2023-11-01" \\\n  --body \'{"type":"ActualCost","timeframe":"MonthToDate","dataset":{"granularity":"None","aggregation":{"totalCost":{"name":"Cost","function":"Sum"}},"grouping":[{"type":"TagKey","name":"cost-center"}]}}\'' },
    ],
    verify: [
      'Try to create a resource group without the tag: the policy denies it.',
      '<b>Test action group</b> sends a mail to the shared mailbox.',
      'The next day, a CSV/Parquet export appears in the <code>costexports</code> container.',
      'Cost analysis grouped by tag <code>cost-center</code> shows an "untagged" slice: make it shrink every week.',
    ],
  },

  pitfalls: [
    { t: 'Believing a budget stops spending', symptom: 'The budget hit 100% and the bill kept growing.', cause: 'Budgets only notify. Data is also hours late.', fix: 'Add an action group that runs automation for dev (stop VMs), and use quotas, policy and allowed SKUs as hard limits.' },
    { t: 'Reserving before rightsizing', symptom: 'A 3-year reservation for VMs that average 10% CPU.', cause: 'Commitment bought from the first Advisor email.', fix: 'Optimise for a month, then commit to the stable baseline; start with 1 year and a part of the fleet.' },
    { t: 'Stopped, not deallocated', symptom: 'VM shows "Stopped" but compute cost continues.', cause: 'Shut down from inside the OS; Azure still holds the hardware.', fix: 'Use <b>Stop</b> in the portal/CLI so the state is <i>Deallocated</i>, or use auto-shutdown and automation.' },
    { t: 'Untagged shared spend', symptom: '30% of cost is "unallocated".', cause: 'Tags optional, not inherited, not enforced.', fix: 'Policy to require tags, inherit from resource group, tag inheritance in Cost Management, and a weekly untagged review.' },
    { t: 'Alerts to a leaver\'s mailbox', symptom: 'A spike was found only on the invoice.', cause: 'Action group contains a personal address that was deleted.', fix: 'Shared mailbox or Teams channel; test the action group monthly.' },
    { t: 'Paying for idle plans and disks', symptom: 'Cost does not fall after deleting apps.', cause: 'The App Service plan, managed disks and IPs still exist.', fix: 'Delete the plan; run a monthly "orphans" query (see the cost architecture chapter).' },
    { t: 'Dev/test on production pricing', symptom: 'Windows VMs in dev billed with licence.', cause: 'Dev work in a normal subscription.', fix: 'Separate dev/test subscriptions on dev/test offers with schedules that stop VMs after hours.' },
  ],
  checklist: [
    'Subscriptions per workload and environment; management group hierarchy matches reporting needs.',
    'Mandatory tags (cost-center, owner, env, app) enforced and inherited by Policy.',
    'A budget on every subscription with actual 80% and forecast 100% alerts.',
    'Anomaly alerts on, action group tested and using a shared mailbox.',
    'Daily cost export to storage; a monthly review with each owner.',
    'Advisor cost recommendations reviewed weekly with named owners.',
    'Commitments sized to baseline; coverage and utilisation tracked quarterly.',
    'Hybrid Benefit applied wherever licences allow; dev/test subscriptions use dev/test pricing and shutdown schedules.',
  ],
  quiz: [
    { q: 'A VM is deallocated. Which meter stops?', a: ['All of them', 'Compute hours only', 'Only the public IP', 'Nothing'], c: 1, why: 'Deallocation releases compute; managed disks (and static public IPs) keep billing.' },
    { q: 'Does a budget stop resources when it hits 100%?', a: ['Yes, it deletes the resource group', 'Yes, it deallocates VMs', 'No, it only notifies; you add automation yourself', 'Only on EA'], c: 2, why: 'Budgets send alerts. An action group can trigger automation.' },
    { q: 'Which gives more discount but less flexibility?', a: ['Savings Plan', 'Reservation', 'Pay-as-you-go', 'Dev/test'], c: 1, why: 'Reservations tie you to a SKU family and region for a deeper discount; savings plans are flexible with a smaller discount.' },
    { q: 'VMs only run 40% of the month. Best choice for them?', a: ['3-year reservation', '1-year reservation', 'Pay-as-you-go with schedules (or a small savings plan)', 'Buy more VMs'], c: 2, why: 'Commitments bill all hours; low utilisation makes them more expensive than PAYG.' },
    { q: 'What is the correct order?', a: ['Commit, then rightsize', 'Rightsize and clean up, then commit', 'Tag after the invoice arrives', 'Buy reservations first'], c: 1, why: 'Optimise first so you do not lock in waste.' },
    { q: 'Why enforce tags with Policy?', a: ['They make resources faster', 'To allocate cost to owners (showback/chargeback)', 'They reduce price', 'Azure requires it'], c: 1, why: 'Untagged cost has no owner and does not get fixed.' },
  ],
});

BOOK.add({
  id: 'cost-architecture', part: 13, order: 2, icon: '🪙', minutes: 35,
  title: 'Cheap-by-design architecture',
  tagline: 'Serverless vs always-on, scale to zero, tiering, logging, egress and the fixed costs that surprise you.',
  summary: 'Most Azure waste is decided on day one by the <b>shape of the design</b>, not by discounts later. Pay per use for spiky work, always-on for steady work, keep data in the cheapest tier that fits, control log volume, avoid cross-region traffic, and know which "small" components (NAT, firewall, private endpoints, Front Door) carry a <b>fixed monthly fee</b>.',
  analogy: 'Taxi versus owning a car. If you travel twice a week, a taxi (serverless, pay per ride) is cheaper. If you drive every day, owning (a reserved always-on instance) wins. The break-even point is a number you can calculate. Parking fees (idle disks, IPs) and a fancy garage you never use (a Premium firewall in dev) are the leaks.',
  points: [
    '<b>Break-even</b>: serverless wins at low or spiky load; always-on wins when a plan is busy most of the day. Calculate it, do not guess.',
    '<b>Scale to zero</b> (Functions Consumption, Container Apps, serverless SQL, Cosmos DB serverless) makes idle time free.',
    '<b>Right-size</b> from metrics, not from fear. One SKU down is half the price; most are over-provisioned.',
    '<b>Logs are data you pay for twice</b> (ingest and retain). Filter, sample, use Basic logs and short retention.',
    '<b>Egress and cross-region traffic</b> are charged per GB. Keep chatty components in the same region and zone group.',
    '<b>Fixed-fee components</b> (Azure Firewall, NAT gateway, App Gateway, Front Door, Premium tiers) bill 24x7 even with zero traffic. Share them across workloads.',
  ],
  read: [
    { h: 'Serverless vs always-on: find the break-even', p: `
      <p>Serverless bills per execution and per GB-second. Always-on bills per hour of an instance whether busy or idle. Compare them with your numbers:</p>
      <table><tr><th>Model</th><th>Cost shape</th><th>Good when</th></tr>
      <tr><td>Functions Consumption / Flex Consumption</td><td>Free grant, then about $0.20 per million runs + GB-seconds. Idle = $0.</td><td>Spiky or low-volume APIs, timers, queue workers</td></tr>
      <tr><td>Container Apps (Consumption)</td><td>vCPU-seconds and GiB-seconds while active, free monthly grant, can scale to zero</td><td>Microservices with idle periods</td></tr>
      <tr><td>App Service plan (Basic/Standard/Premium v3)</td><td>Fixed per instance-hour; many apps share one plan</td><td>Steady traffic, several apps on one plan</td></tr>
      <tr><td>Azure SQL serverless</td><td>Per vCore-second while active, auto-pause after idle, storage always billed</td><td>Dev/test and intermittent databases</td></tr>
      <tr><td>Azure SQL provisioned</td><td>Fixed per vCore-hour</td><td>Busy 24x7 databases (then reserve)</td></tr></table>
      <p><b>Rule of thumb:</b> a small always-on web app costs about $13-75 a month. A Function doing 3 million 300 ms requests costs a few dollars. Above tens of millions of long requests per month an always-on plan usually wins. The calculator in this chapter lets you test your own numbers.</p>` },
    { h: 'Scale to zero, right-size and schedules', p: `
      <ul>
        <li><b>Scale to zero</b>: Container Apps and KEDA scale on queue length or HTTP and can drop to 0 replicas. Trade-off: a <b>cold start</b> of a second or more on the first request. Keep <code>minReplicas: 1</code> for latency-sensitive APIs.</li>
        <li><b>Right-sizing</b>: look at 30 days of CPU, memory and I/O in Azure Monitor. If peak CPU is under 40%, move down a size. Advisor shows candidates.</li>
        <li><b>Dev/test schedules</b>: VMs auto-shutdown at night; AKS node pools scale to 0; App Service plans scaled to Free/Basic after hours by automation; SQL serverless auto-pause. Office hours (10 h x 5 days) are about 30% of the month.</li>
        <li><b>Consolidate plans</b>: five small apps on five B1 plans cost five times one S1/P1v3 plan with five apps. An App Service plan is the unit you pay for, not the app.</li>
        <li><b>Autoscale both ways</b>: scale-in rules matter as much as scale-out rules. Set a sensible minimum and a maximum so a bug cannot create 30 instances.</li>
      </ul>` },
    { h: 'Storage and data tiering', p: `
      <table><tr><th>Blob tier</th><th>Storage price (about, per GB-month)</th><th>Access price</th><th>Use for</th></tr>
      <tr><td>Hot</td><td>$0.02</td><td>Low</td><td>Data used daily</td></tr>
      <tr><td>Cool (30 days min)</td><td>$0.011</td><td>Higher</td><td>Backups, monthly reports</td></tr>
      <tr><td>Cold (90 days min)</td><td>$0.0045</td><td>Higher</td><td>Rarely read data</td></tr>
      <tr><td>Archive (180 days min)</td><td>$0.002</td><td>Rehydrate hours + fee</td><td>Compliance copies</td></tr></table>
      <p>Use a <b>lifecycle management policy</b> to move blobs down automatically (for example Hot &rarr; Cool after 30 days, Cold after 90, delete after 7 years). Mind early-deletion fees. Other levers: LRS instead of GRS for non-critical data, <b>standard SSD</b> instead of premium disks for dev, delete old snapshots, and set Cosmos DB / SQL backup retention to what you actually need.</p>` },
    { h: 'Logging: the silent budget eater', p: `
      <p>Log Analytics charges per GB <b>ingested</b> (about $2.8 per GB on Pay-as-you-go; commitment tiers from 100 GB/day lower it) plus retention beyond 31 days (90 days for Sentinel and some tables). A chatty app at 5 GB a day is roughly $420 a month for logs alone, often more than the compute.</p>
      <ul>
        <li>Lower log level in production (<code>Warning</code>, not <code>Debug</code>); sample Application Insights telemetry (adaptive sampling is default for the SDK).</li>
        <li>Use <b>Data Collection Rules</b> to filter columns and rows at ingestion (drop heartbeat and health probes).</li>
        <li>Put high-volume, rarely queried tables on the <b>Basic</b> or <b>Auxiliary</b> plan (cheap ingestion, limited queries).</li>
        <li>Set a <b>daily cap</b> on dev workspaces only. On prod a cap makes you blind exactly when something happens; use an alert on ingestion volume instead.</li>
        <li>Keep 30 days interactive; archive the rest to Blob via export or long-term retention.</li>
        <li>Turn on diagnostic settings only for the categories you will use. "AllLogs" on every resource is the classic leak.</li>
      </ul>` },
    { h: 'Network cost: egress, cross-region, NAT, private endpoints, firewall', p: `
      <ul>
        <li><b>Egress to the internet</b>: first 100 GB per month free, then about $0.08-0.09 per GB. Use a CDN / Front Door for static content (cached traffic is cheaper), and compress responses.</li>
        <li><b>Cross-region and cross-zone</b>: traffic between regions is charged per GB (about $0.02-0.08 depending on regions). Do not put the app in Central India and the database in South India "for DR" without budgeting for replication traffic.</li>
        <li><b>NAT gateway</b>: about $0.045 per hour (about $33 a month) + about $0.045 per GB processed. Good for fixed outbound IPs; costly if every dev VNet has one.</li>
        <li><b>Private endpoint</b>: about $0.01 per hour (about $7 a month) + about $0.01 per GB each way. Ten services x three environments = 30 endpoints = about $220 a month before traffic. Worth it for production data; share one endpoint per service per VNet.</li>
        <li><b>Azure Firewall</b>: Basic about $290, Standard about $900, Premium about $1,280 per month fixed (+ per GB). One firewall in the hub shared by all spokes; do not deploy Premium in dev.</li>
        <li><b>Application Gateway v2 / Front Door Standard</b>: fixed monthly base (about $35 for Front Door Standard) plus usage. Share one gateway across many apps using multi-site listeners.</li>
        <li><b>Public IPs</b>: Standard IPv4 about $3.65 a month each. Orphaned ones are pure waste.</li>
      </ul>` },
    { h: 'Top 15 cost leaks seen in real estates', p: `
      <table><tr><th>#</th><th>Leak</th><th>Fix</th></tr>
      <tr><td>1</td><td>Idle App Service plans (empty or one tiny app)</td><td>Delete or consolidate onto one plan</td></tr>
      <tr><td>2</td><td>Premium v3 / Premium tiers "by default" in dev</td><td>Basic/Standard or Free for non-prod</td></tr>
      <tr><td>3</td><td>Orphaned managed disks and snapshots</td><td>Monthly query for <code>diskState == Unattached</code></td></tr>
      <tr><td>4</td><td>Unused public IPs and NICs</td><td>Delete; use one front door instead</td></tr>
      <tr><td>5</td><td>Over-provisioned Azure SQL (8 vCores at 5% CPU)</td><td>Scale down, serverless, elastic pool</td></tr>
      <tr><td>6</td><td>Chatty logging and AllLogs diagnostics</td><td>Filter, sample, Basic tables</td></tr>
      <tr><td>7</td><td>Dev/test VMs running 24x7</td><td>Auto-shutdown, schedules, Bastion only when needed</td></tr>
      <tr><td>8</td><td>Azure Firewall or NAT per environment</td><td>One shared hub</td></tr>
      <tr><td>9</td><td>Private endpoints duplicated everywhere</td><td>One per service per VNet; DNS zone shared</td></tr>
      <tr><td>10</td><td>GRS/RA-GRS storage for temp data</td><td>LRS or ZRS</td></tr>
      <tr><td>11</td><td>Hot tier for old blobs and backups</td><td>Lifecycle policy</td></tr>
      <tr><td>12</td><td>Service Bus / Event Hubs Premium where Standard fits</td><td>Move down unless you need isolation</td></tr>
      <tr><td>13</td><td>Reservations bought and not used (low utilisation)</td><td>Exchange or fix usage; track utilisation</td></tr>
      <tr><td>14</td><td>Cross-region chatter and unneeded geo-replication</td><td>Co-locate; replicate only what DR needs</td></tr>
      <tr><td>15</td><td>Abandoned PoCs and resource groups with no owner</td><td>Owner tag + expiry date tag + monthly sweep</td></tr></table>` },
    { h: 'Find the leaks with Resource Graph', p: `
      <p>Azure Resource Graph answers "what do we have?" across subscriptions in seconds. Run these monthly (portal: Resource Graph Explorer, or <code>az graph query</code>):</p>
      <ul>
        <li>Unattached disks: <code>resources | where type =~ 'microsoft.compute/disks' | where properties.diskState == 'Unattached'</code></li>
        <li>Unassociated public IPs: <code>resources | where type =~ 'microsoft.network/publicipaddresses' | where isnull(properties.ipConfiguration)</code></li>
        <li>Empty App Service plans: <code>resources | where type =~ 'microsoft.web/serverfarms' | where properties.numberOfSites == 0</code></li>
      </ul>
      <p class="note">Add a calendar rule: every first Monday, someone reviews the three lists, deletes with owner approval, and posts the saving.</p>` },
  ],
  terms: [
    ['Break-even', 'The usage level where two pricing models cost the same. Below it serverless is cheaper; above it always-on is.'],
    ['Scale to zero', 'Running no instances when idle, so idle time costs nothing. First request after idle has a cold start.'],
    ['Cold start', 'Extra delay on the first request while a new instance starts.'],
    ['Right-sizing', 'Choosing the smallest SKU that meets measured peak load with headroom.'],
    ['Egress', 'Data leaving Azure (to the internet or another region). Charged per GB; ingress is free.'],
    ['Lifecycle management policy', 'Rules on a storage account that move blobs to cooler tiers or delete them by age.'],
    ['Archive tier', 'Cheapest blob tier; data is offline and must be rehydrated (hours) before reading.'],
    ['Data Collection Rule (DCR)', 'Config that decides which logs and columns are ingested into Log Analytics, and can filter them out.'],
    ['Basic / Auxiliary logs', 'Cheaper Log Analytics table plans with limited query features, for high-volume low-value logs.'],
    ['Daily cap', 'A Log Analytics limit on GB ingested per day; stops ingestion when reached.'],
    ['NAT gateway', 'Managed outbound internet for a subnet with fixed public IPs. Hourly fee plus per-GB.'],
    ['Private endpoint', 'A private IP in your VNet for a PaaS service. Hourly fee plus per-GB.'],
    ['Resource Graph', 'Fast cross-subscription query service over resource properties (KQL-like).'],
    ['Elastic pool', 'A shared pool of SQL resources for many small databases with different peak times.'],
    ['Spot VM', 'Discounted evictable VM, good for batch work.'],
  ],
  links: [
    ['Azure Well-Architected: Cost Optimization', 'https://learn.microsoft.com/azure/well-architected/cost-optimization/'],
    ['Blob lifecycle management', 'https://learn.microsoft.com/azure/storage/blobs/lifecycle-management-overview'],
    ['Log Analytics cost optimization', 'https://learn.microsoft.com/azure/azure-monitor/logs/cost-logs'],
    ['Azure bandwidth pricing', 'https://azure.microsoft.com/pricing/details/bandwidth/'],
    ['Azure Resource Graph queries', 'https://learn.microsoft.com/azure/governance/resource-graph/samples/starter'],
    ['Container Apps billing', 'https://learn.microsoft.com/azure/container-apps/billing'],
  ],

  arch: [
    {
      id: 'path', title: 'A request path with its price tag', vb: [360, 440],
      desc: 'Every box shows what drives its bill. Users hit Front Door, a Function does the work and writes to the database, logs and a partner API through a NAT gateway. Change traffic or logging and see which component grows.',
      normal: 'Normal day: all components keep up; cost is dominated by the fixed fees (Front Door base, NAT) and logs.',
      zones: [{ label: 'Azure (one region)', x: 8, y: 80, w: 344, h: 350, tone: 'net' }],
      nodes: [
        { id: 'users', label: 'Users', sub: '2M requests/day', icon: '👥', x: 180, y: 36, kind: 'source', rate: 2,
          info: { what: 'Traffic. Every request multiplies per-request costs: execution, logs, egress.' } },
        { id: 'fd', label: 'Front Door', sub: '~$35/mo + GB', icon: '🚪', x: 180, y: 115, conc: 20, cap: 40,
          info: { what: 'Global entry with WAF and caching.', cost: 'Standard: about $35 a month base + per GB out + per 10k requests. Premium base is about $330. Cached responses save origin cost.', breaks: ['Premium chosen where Standard is enough'], see: 'front-door-appgw' } },
        { id: 'fn', label: 'API Function', sub: 'pay per run', icon: 'ƒ', x: 180, y: 195, fanout: true, conc: 4, cap: 5.5, maxWait: 12,
          info: { what: 'Business logic. Writes to the database, emits logs, calls a partner.', cost: 'Consumption: free 1M runs + 400k GB-s monthly, then about $0.20 per million and $0.000016 per GB-s.', breaks: ['Long-running synchronous calls inflate GB-seconds', 'Always-ready instances (Premium) bill when idle'], see: 'functions' } },
        { id: 'db', label: 'SQL serverless', sub: 'per vCore-second', icon: '🗄️', x: 65, y: 290, kind: 'store', conc: 6, cap: 8,
          info: { what: 'Database that auto-pauses when idle.', cost: 'Serverless: about $0.15 per vCore-hour while active + storage about $0.12 per GB-month. Provisioned 2 vCores is about $370 a month.', breaks: ['Auto-pause disabled; connections from a monitoring probe keep it awake'], see: 'sql' } },
        { id: 'log', label: 'Log Analytics', sub: '~$2.8 per GB in', icon: '📜', x: 180, y: 290, kind: 'queue', queue: true, cap: 3, qmax: 30,
          info: { what: 'Receives logs and traces from the Function and Front Door.', cost: 'About $2.8 per GB ingested (PAYG), 31 days retention included.', how: ['DCR filters drop noise', 'Basic tier for debug tables'], breaks: ['Debug level in production', 'AllLogs diagnostics on every resource'], see: 'monitor-insights' } },
        { id: 'nat', label: 'NAT gateway', sub: '~$33/mo + GB', icon: '🔀', x: 295, y: 290, conc: 3, cap: 8, maxWait: 6, retries: 2, retryDelay: 1,
          info: { what: 'Fixed outbound IP so the partner can allow-list us.', cost: 'About $0.045 per hour + about $0.045 per GB processed.', breaks: ['One NAT per environment, idle in dev'], see: 'vnet' } },
        { id: 'arc', label: 'Log archive', sub: 'Blob cool/cold', icon: '🪣', x: 180, y: 380, kind: 'store', conc: 10, cap: 20,
          info: { what: 'Long-term copy of logs in cheap tiers.', cost: 'Cool about $0.011, Cold about $0.0045 per GB-month.' } },
        { id: 'partner', label: 'Partner API', sub: 'internet egress', icon: '🌐', x: 295, y: 380, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'External service. Responses are free (ingress); what you send out is egress.', cost: 'Egress about $0.085 per GB after 100 GB free.' } },
      ],
      links: [
        { from: 'users', to: 'fd', label: 'HTTPS' },
        { from: 'fd', to: 'fn', label: 'origin' },
        { from: 'fn', to: 'db', label: 'SQL' },
        { from: 'fn', to: 'log', label: 'logs' },
        { from: 'fn', to: 'nat', label: 'outbound' },
        { from: 'log', to: 'arc', label: 'export' },
        { from: 'nat', to: 'partner', label: 'egress', sync: true },
      ],
      scenarios: [
        { id: 'x5', label: 'Traffic x5', load: 5, desc: '<b>A campaign sends 5x traffic.</b> Per-request costs (executions, logs, egress) grow 5x. The Function becomes the bottleneck: its queue fills, the <b>log backlog grows</b> and the excess requests are <b>rejected (lost, red)</b>. With autoscale you pay for extra instances instead of losing requests. Check the fixed fees stay flat: they do not grow with traffic.' },
        { id: 'verbose', label: 'Verbose logging', slow: { log: 0.25 }, desc: '<b>Someone sets log level to Debug.</b> Logs per request jump, so the ingestion path (Log Analytics) falls behind and its <b>backlog grows</b> while traffic is unchanged. In billing terms the log GB multiply and can exceed compute cost.' },
        { id: 'partnerslow', label: 'Partner slow', slow: { partner: 0.03 }, desc: '<b>The partner API answers slowly.</b> The NAT slots stay busy waiting, so new outbound calls are <b>rejected (lost, red)</b>. In real life callers retry, and retry storms here cost twice: more egress GB and more execution time. Add timeouts and circuit breakers.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Where each rupee goes on one request', diagram: 'path',
      steps: [
        { t: 'Front Door receives the request', links: ['users>fd'], d: '<p>You pay the fixed base fee plus per-request and per-GB charges. A cache hit never reaches your origin, so it also saves function runs and database work.</p>', tip: 'Cache static files and idempotent GETs for even 30 seconds.' },
        { t: 'The Function runs', links: ['fd>fn'], d: '<p>Cost = executions + (memory x duration). A 200 ms call at 512 MB is 0.1 GB-s. Cutting duration cuts cost directly.</p>' },
        { t: 'The database is queried', links: ['fn>db'], d: '<p>Serverless SQL bills vCore-seconds while active, then pauses. Cheap for light use; if it never pauses, compare with a provisioned tier.</p>' },
        { t: 'Logs are written', links: ['fn>log'], d: '<p>Each line is bytes ingested. 1 KB per request at 2M requests per day is about 2 GB per day, or about $170 a month. Ten lines per request is ten times that.</p>', warn: 'Log volume grows silently with traffic and log level.' },
        { t: 'Outbound call through NAT', links: ['fn>nat', 'nat>partner'], d: '<p>NAT adds an hourly fee and per-GB processing on top of egress. It buys a stable public IP.</p>' },
        { t: 'Logs are archived cheaply', links: ['log>arc'], d: '<p>Keep 30 days in the workspace for queries, then export to Blob and let lifecycle rules move the data to Cool and Cold.</p>' },
      ],
    },
  ],

  options: {
    intro: 'The same small integration app (HTTP in, validate, write a record, call a partner) built three ways. Pick by traffic shape.',
    cols: ['', 'Functions Consumption', 'Container Apps (consumption)', 'App Service plan (always-on)'],
    rows: [
      ['Idle cost', 'About $0', 'About $0 when scaled to zero', 'Full instance price'],
      ['Cold start', 'Yes (about 1-3 s on first call)', 'Yes if min replicas = 0', 'No'],
      ['Best traffic shape', 'Spiky, low-to-medium', 'Bursty, containers, several microservices', 'Steady, high, many apps on one plan'],
      ['Cost at 1M light requests', 'Free grant', 'Free grant', 'Plan price (about $13-75)'],
      ['Cost at 100M x 300 ms', 'High (hundreds of USD)', 'High (hundreds of USD)', 'Often cheaper (2-3 instances)'],
      ['Ops effort', 'Lowest', 'Low-medium (containers)', 'Low'],
      ['Networking features', 'VNet integration in Premium/Flex', 'VNet, environments', 'VNet integration, private endpoints in Basic+'],
    ],
    best: [
      { name: 'Functions Consumption', when: 'Event-driven jobs and APIs with idle gaps, up to a few tens of millions of runs a month.' },
      { name: 'Container Apps', when: 'You already ship containers, need scale to zero or KEDA scaling on queues, and run several small services.' },
      { name: 'App Service plan', when: 'Predictable, steady traffic or many apps that can share one plan; no cold start tolerance.' },
    ],
  },
  decide: {
    title: 'Serverless or always-on?', start: 'q1',
    nodes: {
      q1: { q: 'Is the app idle for large parts of the day or month?', a: [['Yes', 'q2'], ['No, busy most hours', 'q3']] },
      q2: { q: 'Is a 1-3 second cold start acceptable for the first request?', a: [['Yes', 'q4'], ['No', 'rMin']] },
      q3: { q: 'Is it one app or several apps that could share a plan?', a: [['Several', 'rPlan'], ['One big steady app', 'rRes']] },
      q4: { q: 'Is it packaged as a container with several services?', a: [['Yes', 'rACA'], ['No, plain code', 'rFn']] },
      rMin: { r: 'Container Apps minReplicas 1 or Functions Premium', why: 'Keep one warm instance. You pay a small fixed amount to avoid cold starts.' },
      rPlan: { r: 'One shared App Service plan', why: 'Put apps together; right-size the plan and add autoscale.' },
      rRes: { r: 'Always-on instance with a reservation', why: 'Steady load plus a 1-year reservation or savings plan is cheapest.' },
      rACA: { r: 'Container Apps consumption', why: 'Scale to zero and pay per active second.' },
      rFn: { r: 'Azure Functions Consumption / Flex Consumption', why: 'Lowest cost and effort for sporadic work.' },
    },
  },

  cost: {
    intro: 'Same small integration app, three hosting models. Container Apps assumes 0.25 vCPU and 0.5 GiB per active request. Prices are approximate USD list prices; edit them.',
    inputs: [
      { id: 'req', label: 'Requests per month', min: 1e5, max: 2e8, val: 3e6, log: true, unit: '/month' },
      { id: 'ms', label: 'Average duration', min: 50, max: 3000, val: 300, unit: 'ms' },
      { id: 'mem', label: 'Memory used (Functions)', min: 0.125, max: 2, val: 0.5, unit: 'GB' },
    ],
    plans: [
      { name: 'Functions Consumption', note: 'pay per run', items: [
        { label: 'Executions above 1M free', unit: 'million', price: 0.20, qty: v => Math.max(0, v.req / 1e6 - 1) },
        { label: 'GB-seconds above 400k free', unit: 'GB-s', price: 0.000016, qty: v => Math.max(0, v.req * v.ms / 1000 * v.mem - 4e5) },
      ] },
      { name: 'Container Apps (consumption)', note: 'scale to zero, active seconds only', items: [
        { label: 'vCPU-seconds above 180k free', unit: 'vCPU-s', price: 0.000024, qty: v => Math.max(0, v.req * v.ms / 1000 * 0.25 - 1.8e5) },
        { label: 'GiB-seconds above 360k free', unit: 'GiB-s', price: 0.000003, qty: v => Math.max(0, v.req * v.ms / 1000 * 0.5 - 3.6e5) },
        { label: 'Requests above 2M free', unit: 'million', price: 0.40, qty: v => Math.max(0, v.req / 1e6 - 2) },
      ] },
      { name: 'App Service P1v3 (always-on)', note: 'about $0.10 per hour Linux; instances grow with load', items: [
        { label: 'Instance hours', note: 'one instance per ~25M light requests', unit: 'instance-hour', price: 0.10, qty: v => 730 * Math.max(1, Math.ceil(v.req * v.ms / 300 / 2.5e7)) },
      ] },
      { name: 'App Service B1 (small)', note: 'about $0.018 per hour; fine only for light load', noBest: true, items: [
        { label: 'Instance hours', unit: 'instance-hour', price: 0.018, qty: v => 730 * Math.max(1, Math.ceil(v.req * v.ms / 300 / 5e6)) },
      ] },
    ],
    tips: [
      'At 3 million requests a month serverless costs a few dollars; an always-on plan costs more simply for being switched on.',
      'Push the slider to 100M+ and the fixed plan catches up. This is the break-even.',
      'Duration is a lever: halving average duration halves the serverless bill. Reuse connections, avoid cold dependencies, cache.',
      'These numbers exclude logs, database and networking, which usually exceed the compute for small apps.',
    ],
  },

  build: {
    intro: 'Apply cheap-by-design controls to a storage account and a Log Analytics workspace: a lifecycle policy, a log-volume alert, a dev schedule, and an orphan hunt.',
    arch: 'Blob lifecycle (Hot &rarr; Cool 30 d &rarr; Cold 90 d &rarr; delete 2555 d) on <code>stshopprod01</code>; workspace with daily-cap in dev and ingestion alert in prod; auto-shutdown on dev VMs; monthly Resource Graph sweep.',
    steps: [
      { t: 'Lifecycle policy for blobs', d: 'Move old data to cheaper tiers automatically.',
        portal: '1. Storage account → <b>Data management → Lifecycle management → Add rule</b>.\n2. Scope: all blobs. Conditions: last modified more than 30 days &rarr; <b>Cool</b>; 90 days &rarr; <b>Cold</b>; 2555 days &rarr; <b>Delete</b>.',
        bicep: "param saName string = 'stshopprod01'\n\nresource sa 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {\n  name: saName\n}\n\nresource lc 'Microsoft.Storage/storageAccounts/managementPolicies@2023-05-01' = {\n  parent: sa\n  name: 'default'\n  properties: {\n    policy: {\n      rules: [\n        {\n          name: 'tier-down'\n          enabled: true\n          type: 'Lifecycle'\n          definition: {\n            filters: { blobTypes: [ 'blockBlob' ] }\n            actions: {\n              baseBlob: {\n                tierToCool: { daysAfterModificationGreaterThan: 30 }\n                tierToCold: { daysAfterModificationGreaterThan: 90 }\n                delete: { daysAfterModificationGreaterThan: 2555 }\n              }\n            }\n          }\n        }\n      ]\n    }\n  }\n}" },
      { t: 'Cap log cost in dev, alert in prod', d: 'Dev: a daily cap of 1 GB. Prod: keep ingesting but alert when daily volume jumps.',
        cli: '# dev workspace: 1 GB/day cap, 30 days retention\naz monitor log-analytics workspace create -g rg-shop-dev -n log-shop-dev \\\n  -l centralindia --quota 1 --retention-time 30\n\n# prod: alert when the Usage table shows more than 5 GB in a day (scheduled query)\naz monitor scheduled-query create -g rg-ops -n alert-log-volume \\\n  --scopes <workspace-resource-id> --condition "count > 0" \\\n  --condition-query "Usage | where TimeGenerated > ago(1d) | summarize GB=sum(Quantity)/1000 | where GB > 5" \\\n  --evaluation-frequency 1h --window-size 1d --severity 3 --action-groups <action-group-id>' },
      { t: 'Schedule dev VMs off', d: 'Auto-shutdown at 20:00 IST is a single resource in Bicep (no start; start with automation or manually).',
        portal: '1. VM → <b>Operations → Auto-shutdown</b>.\n2. Enabled, time 20:00, time zone <i>India Standard Time</i>, optional email notification.',
        bicep: "param vmName string = 'vm-dev-01'\nparam location string = resourceGroup().location\n\nresource vm 'Microsoft.Compute/virtualMachines@2024-03-01' existing = {\n  name: vmName\n}\n\nresource shutdown 'Microsoft.DevTestLab/schedules@2018-09-15' = {\n  name: 'shutdown-computevm-vm-dev-01'\n  location: location\n  properties: {\n    status: 'Enabled'\n    taskType: 'ComputeVmShutdownTask'\n    dailyRecurrence: { time: '2000' }\n    timeZoneId: 'India Standard Time'\n    notificationSettings: { status: 'Disabled' }\n    targetResourceId: vm.id\n  }\n}" },
      { t: 'Hunt the orphans', d: 'Three Resource Graph queries; delete after owner confirmation.',
        cli: 'az graph query -q "resources | where type =~ \'microsoft.compute/disks\' | where properties.diskState == \'Unattached\' | project name, resourceGroup, sku=sku.name, sizeGB=properties.diskSizeGB"\n\naz graph query -q "resources | where type =~ \'microsoft.network/publicipaddresses\' | where isnull(properties.ipConfiguration) | project name, resourceGroup"\n\naz graph query -q "resources | where type =~ \'microsoft.web/serverfarms\' | where properties.numberOfSites == 0 | project name, resourceGroup, sku=sku.name"' },
      { t: 'Shrink what is over-provisioned', d: 'Look at metrics first, then change SKU. Example: move a SQL database from provisioned to serverless.',
        cli: '# check 14-day max CPU of a database before resizing\naz monitor metrics list --resource <sql-database-resource-id> --metric cpu_percent \\\n  --interval PT1H --aggregation Maximum --offset 14d -o table\n\n# move to serverless GP, 0.5-2 vCores, auto-pause after 60 minutes\naz sql db update -g rg-shop-dev -s sql-shop-dev -n appdb \\\n  --edition GeneralPurpose --compute-model Serverless --family Gen5 \\\n  --min-capacity 0.5 --capacity 2 --auto-pause-delay 60' },
    ],
    verify: [
      'Upload a test blob with an old last-modified date (or wait a day): tier changes in the portal.',
      'The dev workspace shows <i>Daily cap</i> status; the prod alert rule exists and evaluates.',
      'VM shows an auto-shutdown schedule; next day it is <i>Deallocated</i> at 20:00.',
      'The three graph queries return the list you will review monthly.',
    ],
  },

  pitfalls: [
    { t: 'Premium everywhere "to be safe"', symptom: 'Dev uses the same Premium SKUs as production.', cause: 'IaC copied from prod without parameters per environment.', fix: 'Parameter files per environment with smaller SKUs; policy to deny expensive SKUs in dev.' },
    { t: 'Daily cap on production logs', symptom: 'No logs during an incident after midday.', cause: 'Cap reached, ingestion stopped.', fix: 'Cap only dev; on prod alert on volume and filter at source.' },
    { t: 'Cold start surprises', symptom: 'First request after quiet period takes 5+ seconds.', cause: 'Scale to zero or Consumption plan.', fix: 'Min replicas 1 / always-ready instance for user-facing APIs, keep zero for batch.' },
    { t: 'Private endpoints multiplied', symptom: 'Network cost line larger than the apps.', cause: 'A private endpoint per app per environment plus DNS sprawl.', fix: 'Share endpoints per VNet where design allows; keep private access for production data stores.' },
    { t: 'Geo-redundancy by default', symptom: 'Storage and databases doubled in cost with no DR plan using them.', cause: 'GRS or geo-replicas chosen from a template.', fix: 'Choose redundancy from RTO/RPO; LRS/ZRS for rebuildable data.' },
    { t: 'App Service plan per app', symptom: 'Twenty plans, each at 5% CPU.', cause: 'One plan created for each new app.', fix: 'Consolidate; plans are the billed unit. Keep noisy apps separate.' },
    { t: 'Retry storms', symptom: 'Cost spikes when a partner is down.', cause: 'Clients and functions retry aggressively, repeating egress and execution.', fix: 'Exponential back-off, circuit breaker, queue and retry later.' },
  ],
  checklist: [
    'Each workload has a documented break-even: serverless vs always-on.',
    'Non-production uses smaller SKUs and schedules; production uses reservations on the steady part.',
    'Blob lifecycle rules and sensible redundancy (LRS/ZRS/GRS) per data class.',
    'Log levels, sampling and DCR filters set; diagnostic categories chosen deliberately.',
    'Hub shares Firewall, NAT and gateways; private endpoints deliberate.',
    'Autoscale with a maximum; alerts on instance count and ingestion volume.',
    'Resource Graph orphan sweep monthly with an owner.',
    'Every resource group has an owner tag and an expiry for experiments.',
  ],
  quiz: [
    { q: 'Which cost does NOT grow when traffic grows 5x?', a: ['Function executions', 'Log ingestion', 'Front Door base fee', 'Egress GB'], c: 2, why: 'Base and fixed fees (Front Door, NAT, firewall) are charged per hour or month regardless of traffic.' },
    { q: 'You have 10 tiny apps with steady low traffic. Cheapest hosting?', a: ['10 App Service plans', 'One shared plan with 10 apps', '10 Premium plans', '10 VMs'], c: 1, why: 'You pay per plan instance, not per app.' },
    { q: 'Why not set a daily cap on production Log Analytics?', a: ['It costs more', 'Ingestion stops when reached and you go blind in an incident', 'It deletes data', 'It is not supported'], c: 1, why: 'Use ingestion alerts and filtering instead.' },
    { q: 'Where should 2-year-old backups sit?', a: ['Hot', 'Cool or Cold/Archive by lifecycle rules', 'Premium disks', 'Event Hubs'], c: 1, why: 'Colder tiers are far cheaper per GB; watch minimum retention fees.' },
    { q: 'What is a cold start?', a: ['A VM that is powered off', 'Extra delay on the first request after scale-to-zero', 'A database restore', 'A cache miss'], c: 1, why: 'A new instance has to start before it can serve.' },
    { q: 'Which is billed even if idle?', a: ['Functions Consumption executions', 'NAT gateway', 'Event Grid events', 'Cosmos DB serverless'], c: 1, why: 'NAT gateway has an hourly fee.' },
  ],
});








