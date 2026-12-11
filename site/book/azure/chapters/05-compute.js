BOOK.add({
  id: 'compute-choices', part: 5, order: 1, icon: '🧮', minutes: 30,
  title: 'Choosing compute',
  tagline: 'VMs, App Service, Functions, Container Apps, AKS: how much control do you want to carry?',
  summary: 'Azure has five main ways to run your code. They sit on one line: on the left you control everything and patch everything (<b>VMs</b>), on the right you only bring code and Azure runs the rest (<b>Functions</b>). The right choice is usually <b>the most managed option that still fits your app</b>, because every layer you manage is a layer you must patch, monitor and pay people to look after.',
  analogy: 'Think of getting to work. A <b>VM</b> is owning a car: total freedom, but you buy fuel, insurance, service and parking. <b>App Service</b> is a company shuttle: fixed route, someone else drives, you just sit in. <b>Functions</b> is a taxi: you pay only for the ride, but there may be a short wait when none is nearby (cold start). <b>Container Apps</b> is a car-share: your own vehicle (container) with someone else handling the garage. <b>AKS</b> is running your own fleet: powerful, and you now employ the mechanics.',
  points: [
    '<b>Start from the right</b> (Functions, Container Apps, App Service) and move left only when something forces you: a licence, a legacy install, a special driver, full OS control.',
    '<b>App Service</b> is the best default for a normal web app or API: always on, slots, autoscale, simple to run.',
    '<b>Functions</b> is best for event-driven glue (a queue message, a timer, a webhook) where load is spiky and you want to pay per use.',
    '<b>Container Apps</b> gives you containers, scale-to-zero and queue-based scaling without running Kubernetes.',
    '<b>AKS</b> is for teams that truly need the Kubernetes API (operators, service mesh, custom networking). It is powerful and costs people-time, not just money.',
    'The real cost is <b>ops effort</b>: patching, upgrades, capacity planning, on-call. Compare that, not just the monthly bill.',
    'Cold start, maximum run time and per-instance memory are the three limits that most often push a workload off Functions.',
  ],
  read: [
    { h: 'The control-versus-convenience line', p: `
      <p>Every compute service answers one question differently: <b>who looks after what?</b></p>
      <table><tr><th>Layer</th><th>VM</th><th>AKS</th><th>Container Apps</th><th>App Service</th><th>Functions</th></tr>
      <tr><td>Your code</td><td>You</td><td>You</td><td>You</td><td>You</td><td>You</td></tr>
      <tr><td>Runtime / container image</td><td>You</td><td>You</td><td>You</td><td>Azure (or your image)</td><td>Azure</td></tr>
      <tr><td>Orchestrator (Kubernetes)</td><td>n/a</td><td>You configure, Azure runs control plane</td><td>Azure</td><td>Azure</td><td>Azure</td></tr>
      <tr><td>Guest OS patching</td><td>You</td><td>You (node images, upgrade)</td><td>Azure</td><td>Azure</td><td>Azure</td></tr>
      <tr><td>Scaling</td><td>You (VMSS rules)</td><td>You (HPA + autoscaler)</td><td>Rules (KEDA), automatic</td><td>Autoscale rules</td><td>Automatic</td></tr></table>
      <p>Moving right removes work but also removes <b>knobs</b>: you cannot install a kernel driver on App Service, and you cannot run a 3-hour job on a Consumption function.</p>` },
    { h: 'The five main services in one paragraph each', p: `
      <ul>
        <li><b>Virtual Machines</b> – a full server (Windows or Linux) that you rent by the second. You choose size, disks, network, and you patch it. Right for legacy software, special licences and lift-and-shift.</li>
        <li><b>App Service</b> – managed web hosting. You pay for a <i>plan</i> (a set of VMs Azure runs for you) and put one or more apps on it. Always on, easy deployments, slots for zero-downtime releases.</li>
        <li><b>Azure Functions</b> – small pieces of code started by a <b>trigger</b> (HTTP call, queue message, timer, blob). Scales automatically, can scale to zero, billed by executions and memory-time on Consumption/Flex.</li>
        <li><b>Azure Container Apps (ACA)</b> – run containers with HTTP or event-based scaling (KEDA), revisions with traffic splitting, Dapr, jobs, scale-to-zero. Kubernetes underneath, hidden from you.</li>
        <li><b>Azure Kubernetes Service (AKS)</b> – managed Kubernetes. Azure runs the control plane; you own node pools, upgrades, ingress, policies and everything inside the cluster.</li>
      </ul>
      <p>Two more you should know exist: <b>Static Web Apps</b> (host a front-end such as React/Angular with free SSL, global CDN and an optional managed API; Free tier and about $9/month Standard) and <b>Azure Batch</b> (run thousands of short compute jobs on a pool of VMs that appear and vanish; you pay only for the VMs while they run).</p>` },
    { h: 'Scaling models compared', p: `
      <table><tr><th>Service</th><th>What scales</th><th>How fast</th><th>Scale to zero?</th></tr>
      <tr><td>VM scale set</td><td>Whole VMs</td><td>Minutes (boot + app start)</td><td>Yes (0 instances), but boot time is long</td></tr>
      <tr><td>App Service</td><td>Instances of the plan (all apps on it)</td><td>Minutes; autoscale checks every minute or so</td><td>No (Free/Shared aside). Plan always has at least 1 instance</td></tr>
      <tr><td>Functions (Consumption / Flex)</td><td>Function instances, managed by the scale controller</td><td>Seconds</td><td>Yes</td></tr>
      <tr><td>Functions Premium</td><td>Instances, with pre-warmed ones</td><td>Seconds, no cold start for pre-warmed</td><td>No (min 1 instance)</td></tr>
      <tr><td>Container Apps</td><td>Replicas per revision, via KEDA rules</td><td>Seconds</td><td>Yes (min replicas = 0)</td></tr>
      <tr><td>AKS</td><td>Pods (HPA/KEDA), then nodes (cluster autoscaler)</td><td>Pods seconds, new nodes minutes</td><td>Node pools can reach 0 (user pools), the control plane stays</td></tr></table>` },
    { h: 'Cold start: what it is and who suffers', p: `
      <p>A <b>cold start</b> is the delay when a request arrives and no instance is running: Azure must allocate a host, start the runtime and load your code. Typical numbers: well under a second to a few seconds for Functions (language and package size matter; Java and large .NET apps are slower), a few seconds for a Container Apps replica (plus image pull on a new node), nothing at all for App Service with Always On, because the app is already running.</p>
      <p>Cold start matters for <b>user-facing synchronous calls</b> (a person waiting) and hardly matters for queue workers and timers. Fixes: keep a minimum instance (ACA <code>minReplicas: 1</code>, Flex "always ready", Premium pre-warmed), make the app start faster (trim dependencies, ReadyToRun/AOT for .NET), or pick a host that is always on.</p>` },
    { h: 'Cost models: three different ways to be charged', p: `
      <ul>
        <li><b>Pay for capacity (VM, App Service, AKS nodes, Premium Functions):</b> you pay for the machine whether it is busy or idle. Cheap per request when busy, wasteful when idle. Reservations and savings plans cut this by up to about 40–70%.</li>
        <li><b>Pay per use (Functions Consumption, Flex on-demand, Container Apps active time):</b> you pay for executions and GB-seconds or vCPU-seconds. Wonderful for low or spiky traffic, can exceed a fixed plan at constant high load.</li>
        <li><b>Pay a flat management fee plus nodes (AKS):</b> free control plane (no SLA) or about $73/month Standard tier with an uptime SLA, plus the VMs in node pools.</li>
      </ul>
      <p class="note"><b>Break-even rule of thumb:</b> if an app is busy more than about 30–40% of the time around the clock, a fixed-capacity option (App Service plan, reserved VM) usually beats pay-per-use. If it is idle most of the day, pay-per-use wins by a wide margin. Use the calculator tab with your own numbers.</p>` },
    { h: 'Ops effort: the cost nobody puts on the invoice', p: `
      <p>A VM needs OS patching, antivirus, backup, disk monitoring and a rebuild plan. An AKS cluster needs a Kubernetes upgrade at least about every 12 months (versions go out of support), node image updates, ingress and certificate handling, network policies and cluster monitoring. A realistic estimate for a small team: VM ≈ a few hours per month per server, AKS ≈ one person partly dedicated, App Service / ACA / Functions ≈ close to zero platform effort.</p>
      <p>This is why "we want Kubernetes because everyone uses it" is rarely a good reason. The <b>question to ask is: which Kubernetes feature do we need that Container Apps does not give us?</b> If you cannot name one, you do not need AKS yet.</p>` },
    { h: 'Mixing is normal', p: `
      <p>Real systems use several. A typical Indian enterprise integration: a <b>Static Web App</b> front-end, an <b>App Service</b> API, <b>Functions</b> for queue workers and timers, one legacy <b>VM</b> for a vendor product that only installs on Windows Server, and <b>Container Apps</b> for a new microservice. Pick per workload, not per company.</p>` },
  ],
  terms: [
    ['IaaS / PaaS / FaaS', 'Infrastructure (VM), Platform (App Service, Container Apps) and Function as a Service (Functions): more letters on the left means you manage more.'],
    ['Cold start', 'Delay for the first request when no running instance exists and the platform must start one.'],
    ['Scale to zero', 'Running no instances at all when idle, so you pay nothing for compute. The first request then pays the cold start.'],
    ['Scale up / scale out', 'Up = bigger machine (more CPU/RAM). Out = more machines. Out is cheaper and more resilient, but the app must be stateless.'],
    ['Stateless', 'The app keeps no important data in memory or local disk between requests, so any instance can serve any request.'],
    ['Consumption pricing', 'Pay per execution and per GB-second (or vCPU-second) actually used. No charge while idle.'],
    ['Reserved Instance', 'A 1- or 3-year commitment to VM or plan capacity in exchange for a large discount.'],
    ['Savings plan for compute', 'Commit to a fixed $ per hour of compute for 1 or 3 years; the discount applies flexibly across VMs, App Service, Functions Premium and Container Apps dedicated.'],
    ['KEDA', 'Kubernetes Event-Driven Autoscaling: scales workloads on queue length, HTTP load, cron and many other signals. Built into Container Apps.'],
    ['Container image', 'A packaged filesystem plus start command for your app. Runs the same everywhere a container runtime exists.'],
    ['Orchestrator', 'Software that starts, restarts and scales containers across machines. Kubernetes is the main one.'],
    ['SLA', 'Uptime promise from Microsoft, expressed as a percentage per month. It depends on configuration (zones, 2+ instances).'],
  ],
  links: [
    ['Choose an Azure compute service', 'https://learn.microsoft.com/azure/architecture/guide/technology-choices/compute-decision-tree'],
    ['Compare Container Apps with other Azure container options', 'https://learn.microsoft.com/azure/container-apps/compare-options'],
    ['App Service overview', 'https://learn.microsoft.com/azure/app-service/overview'],
    ['Azure Functions scale and hosting', 'https://learn.microsoft.com/azure/azure-functions/functions-scale'],
    ['Azure pricing calculator', 'https://azure.microsoft.com/pricing/calculator/'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'sameload', title: 'Same traffic, three hosts', vb: [360, 400],
      desc: 'The same request stream is sent to a single VM, to a Function app and to a Container App (the splitter copies each request to all three, only so you can compare). All three write to the same database. Try the scenarios to see how each reacts.',
      normal: 'Normal day: all three keep up with about 3 requests per second.',
      zones: [{ label: 'Azure', x: 8, y: 84, w: 344, h: 308, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Users', sub: 'web / mobile', icon: '👥', x: 180, y: 38, kind: 'source', rate: 3,
          info: { what: 'Clients calling the same API. Traffic is normally uneven: quiet at night, a peak at 11 am, a spike after a campaign.' } },
        { id: 'mirror', label: 'Same traffic', sub: 'copy to all three', icon: '🪞', x: 180, y: 120, fanout: true, conc: 40, cap: 80,
          info: { what: 'Not a real Azure service. It copies each request so you can compare the three hosts under identical load. In real life you would pick one.' } },
        { id: 'vm', label: 'Single VM', sub: 'fixed 4 workers', icon: '🖥️', x: 65, y: 220, w: 96, conc: 4, cap: 5, maxWait: 6,
          info: { what: 'One D2s v5 VM running the app. Fixed capacity: you pay the same at 3 AM and at noon.', how: ['Add a VM Scale Set + load balancer to scale out', 'You patch the OS'], cost: 'About $70/month Linux, $140+ Windows (pay-as-you-go), cheaper reserved.', breaks: ['Reboot or crash = full outage (single instance)', 'Spike beyond capacity: requests rejected or time out'], see: 'vms' } },
        { id: 'fn', label: 'Functions', sub: 'scales out itself', icon: 'ƒ', x: 180, y: 220, w: 96, conc: 12, cap: 12, maxWait: 20,
          info: { what: 'HTTP-triggered functions on Flex Consumption. The platform adds instances as requests arrive.', how: ['Per-function scaling', 'Optional always-ready instances avoid cold start'], cost: 'Pay per execution and GB-second. About zero at idle.', breaks: ['Cold start after idle', 'Downstream database limits connections when 100 instances start together'], see: 'functions' } },
        { id: 'aca', label: 'Container App', sub: 'KEDA http scaler', icon: '📦', x: 295, y: 220, w: 96, conc: 8, cap: 9, maxWait: 12,
          info: { what: 'A container with an HTTP scale rule (for example, 50 concurrent requests per replica), min 0 or 1, max 10 replicas.', cost: 'Per vCPU-second and GiB-second while active; lower "idle" rate if you keep a minimum replica.', breaks: ['Replica start plus image pull after scale from zero'], see: 'containers' } },
        { id: 'db', label: 'Database', sub: 'Azure SQL', icon: '🗄️', x: 180, y: 322, kind: 'store', conc: 20, cap: 40,
          info: { what: 'The shared dependency. Whatever compute you choose, the database is usually the real limit.', see: 'sql' } },
      ],
      links: [
        { from: 'src', to: 'mirror', label: 'HTTPS' },
        { from: 'mirror', to: 'vm' }, { from: 'mirror', to: 'fn' }, { from: 'mirror', to: 'aca' },
        { from: 'vm', to: 'db' }, { from: 'fn', to: 'db' }, { from: 'aca', to: 'db' },
      ],
      scenarios: [
        { id: 'spike', label: 'Campaign spike ×5', load: 5, desc: '<b>Traffic jumps 5×.</b> The single VM saturates first: its queue fills and extra requests are <b>rejected</b> (red). Functions and Container Apps absorb it by adding instances. Lesson: fixed capacity needs autoscale or headroom.' },
        { id: 'cold', label: 'Cold start', slow: { fn: 0.12, aca: 0.3 }, desc: '<b>Everything was idle, so instances start from zero.</b> Both serverless hosts answer slowly at first (Functions most), so requests wait or time out. The VM is unaffected because it was always on. This is the price of scale-to-zero.' },
        { id: 'vmdown', label: 'VM rebooting', down: ['vm'], desc: '<b>The single VM is being patched.</b> Every request to it fails; the other two hosts are unaffected because the platform keeps several instances. A lone VM has no redundancy.' },
        { id: 'dbslow', label: 'Database slow', slow: { db: 0.02 }, desc: '<b>The database becomes about 50× slower.</b> All three hosts back up and all pass the delay on to users. Choosing a different compute service does not fix a slow dependency.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when traffic spikes', diagram: 'sameload',
      steps: [
        { t: 'Requests arrive', links: ['src>mirror', 'mirror>vm', 'mirror>fn', 'mirror>aca'], d: '<p>All three hosts get the same requests. We watch how each handles a jump in load.</p>' },
        { t: 'The VM has fixed capacity', nodes: ['vm'], d: '<p>A single VM has a fixed number of worker threads. When they are all busy, new requests queue and then time out. To fix it you must add another VM (a VM Scale Set can do this automatically, but a new VM takes several minutes to boot and warm up).</p>', warn: 'Autoscale on VMs reacts in minutes, spikes arrive in seconds. Keep headroom.' },
        { t: 'Functions scale controller adds instances', nodes: ['fn'], d: '<p>The scale controller watches the incoming request rate and starts more instances. Each new instance may pay a cold start, but capacity grows in seconds without any rule from you.</p>' },
        { t: 'Container Apps replicas via KEDA', nodes: ['aca'], d: '<p>The HTTP scaler counts concurrent requests per replica. If you set 50 per replica and 400 are in flight, it asks for 8 replicas (up to your maximum).</p>' },
        { t: 'The database absorbs the sum', links: ['vm>db', 'fn>db', 'aca>db'], d: '<p>More compute instances means more connections to the database. Set a maximum instance count so a burst cannot open thousands of connections and bring the database down.</p>', tip: 'Cap scale-out to what the database can handle: Functions <code>WEBSITE_MAX_DYNAMIC_APPLICATION_SCALE_OUT</code> or Flex maximum instances; ACA <code>maxReplicas</code>.' },
      ],
    },
  ],

  options: {
    intro: 'Same destination, five roads. Rows show what you give up or gain on each.',
    cols: ['', 'VM', 'App Service', 'Functions', 'Container Apps', 'AKS'],
    rows: [
      ['You manage', 'OS, runtime, app, patching, scaling', 'App only', 'Function code only', 'Container image and app', 'Cluster, nodes, upgrades, app'],
      ['Scaling', 'VMSS rules (minutes)', 'Autoscale rules (minutes)', 'Automatic (seconds)', 'KEDA rules (seconds)', 'HPA + node autoscaler'],
      ['Scale to zero', 'Possible, slow', 'No', 'Yes (Consumption/Flex)', 'Yes', 'Pods yes, control plane no'],
      ['Cold start', 'None while running', 'None (Always On)', 'Yes (mitigable)', 'Yes if min = 0', 'None if pods run'],
      ['Max run time per request/job', 'Unlimited', 'Long (HTTP idle timeout about 230 s)', 'Consumption 10 min, Flex/Premium longer', 'Unlimited for apps, jobs configurable', 'Unlimited'],
      ['Cost model', 'Per VM hour', 'Per plan (instance) hour', 'Per execution + GB-s (or Premium instance hour)', 'Per vCPU-s / GiB-s active', 'Nodes + optional control-plane fee'],
      ['Ops effort', 'High', 'Low', 'Very low', 'Low', 'High'],
      ['Best at', 'Legacy, licences, custom OS', 'Web apps and APIs', 'Events, glue, spiky load', 'Microservices, workers, event-driven containers', 'Kubernetes-native platforms'],
    ],
    best: [
      { name: 'App Service', when: 'A normal web app or API in .NET, Java, Node, Python or PHP, steady traffic, small team. The default for line-of-business web.' },
      { name: 'Functions', when: 'Reacting to events (queue, timer, blob, Event Grid), short jobs, spiky or low traffic, and you want pay-per-use.' },
      { name: 'Container Apps', when: 'You already have containers, need background workers scaling on queue length, microservices, or scale-to-zero without Kubernetes.' },
      { name: 'AKS', when: 'You need the Kubernetes API itself (operators, custom schedulers, service mesh, GPUs at scale) and have a team to run it.' },
      { name: 'VM', when: 'Legacy installer, specific licence, kernel/driver access, vendor appliance, or lift-and-shift first and modernise later.' },
      { name: 'Static Web Apps / Batch', when: 'Static front-ends (SWA); large parallel offline compute (Batch).' },
    ],
  },
  decide: {
    title: 'Which compute service?', start: 'q1',
    nodes: {
      q1: { q: 'Is it purely a static front-end (HTML/JS from a build) with maybe a small API?', a: [['Yes', 'rSwa'], ['No', 'q2']] },
      q2: { q: 'Does the software need a full OS: a Windows installer, a kernel driver, a vendor licence tied to a VM, or an unsupported runtime?', a: [['Yes', 'rVm'], ['No', 'q3']] },
      q3: { q: 'Is it a batch of many independent compute jobs (rendering, simulation) you can run in parallel?', a: [['Yes', 'rBatch'], ['No', 'q4']] },
      q4: { q: 'Is it triggered by events (queue message, timer, blob) and each run finishes in minutes?', a: [['Yes', 'q5'], ['No — it is a long-running web app or API', 'q6']] },
      q5: { q: 'Does it need more than the Functions limits (very long runs, custom binaries, GPU) or already ship as a container?', a: [['Yes', 'rAca'], ['No', 'rFn']] },
      q6: { q: 'Is it already a container, or many small services that scale differently?', a: [['No, one or two web apps', 'rApp'], ['Yes', 'q7']] },
      q7: { q: 'Do you need Kubernetes-only features (operators, custom CRDs, service mesh, node-level control) and have people to run a cluster?', a: [['Yes', 'rAks'], ['No', 'rAca']] },
      rSwa: { r: 'Static Web Apps', why: 'Global hosting, free SSL, GitHub/Azure DevOps deploys, optional managed Functions API. Free or about $9/month.' },
      rVm: { r: 'Virtual Machines', why: 'Full control. Use a scale set or at least 2 VMs in different zones, Bastion for access, Update Manager for patching.' },
      rBatch: { r: 'Azure Batch', why: 'Pools of VMs that appear for the job. Use Spot VMs for big savings if jobs can restart.' },
      rFn: { r: 'Azure Functions', why: 'Pay per use, auto scale, triggers and bindings. Use Flex Consumption for new apps; Premium if you need constant warmth or very long runs.' },
      rApp: { r: 'App Service', why: 'Managed web hosting with slots, autoscale and Always On. Start with Premium v3 (or Basic/Standard for small apps).' },
      rAca: { r: 'Azure Container Apps', why: 'Containers, KEDA scaling, scale to zero, revisions and Dapr without running Kubernetes.' },
      rAks: { r: 'Azure Kubernetes Service', why: 'Full Kubernetes. Consider AKS Automatic mode to reduce node and upgrade work.' },
    },
  },

  cost: {
    intro: 'Rough monthly bill for the <b>same HTTP API</b> hosted five ways. Each request runs for the chosen time on a small container/instance. Prices are approximate pay-as-you-go list prices for a Linux workload (about, region-dependent); edit them to match your quote.',
    inputs: [
      { id: 'req', label: 'Requests per month', min: 1e5, max: 1e9, val: 5e6, log: true, unit: '/month' },
      { id: 'ms', label: 'Average duration per request', min: 20, max: 3000, val: 200, unit: 'ms' },
      { id: 'inst', label: 'Instances needed for fixed-capacity options', min: 1, max: 10, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Functions Flex Consumption', note: 'pay per use, 2 GB instance size', items: [
        { label: 'Executions above 250k free', unit: 'million', price: 0.40, qty: v => Math.max(0, v.req / 1e6 - 0.25) },
        { label: 'GB-seconds above 100k free (2 GB x duration)', unit: 'GB-s', price: 0.000026, qty: v => Math.max(0, v.req * v.ms / 1000 * 2 - 1e5) },
      ] },
      { name: 'Container Apps (consumption)', note: '0.5 vCPU / 1 GiB, 10 concurrent requests per replica', items: [
        { label: 'vCPU-seconds above 180k free', unit: 'vCPU-s', price: 0.000024, qty: v => Math.max(0, v.req * v.ms / 1000 / 10 * 0.5 - 180000) },
        { label: 'GiB-seconds above 360k free', unit: 'GiB-s', price: 0.000003, qty: v => Math.max(0, v.req * v.ms / 1000 / 10 * 1 - 360000) },
        { label: 'Requests above 2M free', unit: 'million', price: 0.40, qty: v => Math.max(0, v.req / 1e6 - 2) },
      ] },
      { name: 'App Service P0v3 / P1v3', note: 'always on; Premium v3 about $62 (P0v3) to $125 (P1v3) Linux', items: [
        { label: 'Plan instances (P1v3, Linux)', unit: 'instance-month', price: 125, qty: v => v.inst },
      ] },
      { name: 'Virtual Machines (D2s v5)', note: 'you patch and load-balance', items: [
        { label: 'VMs (Linux, pay-as-you-go)', unit: 'VM-month', price: 70, qty: v => v.inst },
        { label: 'OS disks (128 GB Premium SSD)', unit: 'disk-month', price: 19, qty: v => v.inst },
        { label: 'Standard Load Balancer (rules + data)', unit: 'month', price: 20, qty: v => v.inst > 1 ? 1 : 0 },
      ] },
      { name: 'AKS (3 small nodes)', noBest: true, note: 'for comparison: minimum sensible cluster, free control plane tier', items: [
        { label: 'Nodes (D2s v5)', unit: 'node-month', price: 70, qty: v => Math.max(3, v.inst) },
        { label: 'Load balancer + disks', unit: 'month', price: 60, qty: v => 1 },
      ] },
    ],
    tips: [
      'At low volume (under about 5–10 million short requests a month) pay-per-use hosting is almost free; a fixed plan pays for idle time.',
      'At constant high volume, a 1-year reserved or savings-plan price on a plan or VM often beats pay-per-use.',
      'Dev/test: use Free/Basic App Service, B-series VMs, and stop VMs outside working hours. India office hours (10 hours x 22 days) cut a VM bill by about 70%.',
      'Add the costs the calculator does not show: monitoring (Log Analytics ingestion), egress traffic, NAT gateway or Firewall for private networking, backup, and the engineer hours for patching.',
      'Rightsize every few months: look at average CPU and memory in Azure Monitor; many VMs and plans run under 15% CPU.',
    ],
  },

  build: {
    intro: 'Build a compact "same API, serverless first" setup: a resource group, a Log Analytics workspace, and a Flex Consumption function app with identity and diagnostics. Then see in the portal how the same app compares if you chose a plan.',
    arch: 'Resource group → storage (for the Functions runtime) → Flex Consumption function app with managed identity → Application Insights.',
    steps: [
      { t: 'Create a resource group and monitoring', d: 'Always create monitoring first so every later resource can log to it.',
        portal: '1. Portal → Resource groups → <b>Create</b>: <code>rg-compute-dev</code>, region <b>Central India</b>.\n2. Create a <b>Log Analytics workspace</b> <code>log-compute-dev</code> in the same group.',
        cli: 'az group create -n rg-compute-dev -l centralindia\naz monitor log-analytics workspace create -g rg-compute-dev -n log-compute-dev -l centralindia' },
      { t: 'Create storage and Application Insights', d: 'Functions needs a storage account for its runtime state. Application Insights is workspace-based.',
        cli: 'az storage account create -g rg-compute-dev -n stcomputedev01 -l centralindia \\\n  --sku Standard_LRS --allow-blob-public-access false --min-tls-version TLS1_2\n\naz monitor app-insights component create -g rg-compute-dev -a appi-compute-dev -l centralindia \\\n  --workspace log-compute-dev',
        bicep: "resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {\n  name: 'stcomputedev01'\n  location: resourceGroup().location\n  sku: { name: 'Standard_LRS' }\n  kind: 'StorageV2'\n  properties: {\n    allowBlobPublicAccess: false\n    minimumTlsVersion: 'TLS1_2'\n  }\n}" },
      { t: 'Create the Flex Consumption function app', d: 'Flex Consumption is the recommended serverless plan for new apps. Pick the runtime and the instance memory (2048 MB is the default).',
        portal: '1. Create a resource → <b>Function App</b> → hosting option <b>Flex Consumption</b>.\n2. Name <code>func-api-dev-01</code>, region Central India, runtime <b>Python 3.11</b> (or your language), instance size <b>2048 MB</b>.\n3. Storage: the account from step 2. Enable Application Insights.',
        cli: 'az functionapp create -g rg-compute-dev -n func-api-dev-01 \\\n  --flexconsumption-location centralindia \\\n  --runtime python --runtime-version 3.11 \\\n  --storage-account stcomputedev01 \\\n  --instance-memory 2048 --maximum-instance-count 20' },
      { t: 'Turn on a managed identity', d: 'Use the identity to reach SQL, Key Vault or Service Bus instead of keys.',
        cli: 'az functionapp identity assign -g rg-compute-dev -n func-api-dev-01',
        portal: '1. Function app → <b>Identity → System assigned → On</b>.\n2. Grant it only the roles it needs on the target resources.' },
      { t: 'Write and deploy a tiny HTTP function', d: 'Prove the pipeline, then measure cold start and cost with real traffic.',
        code: "# function_app.py (Python v2 model)\nimport azure.functions as func\n\napp = func.FunctionApp(http_auth_level=func.AuthLevel.FUNCTION)\n\n@app.route(route='ping')\ndef ping(req: func.HttpRequest) -> func.HttpResponse:\n    return func.HttpResponse('ok', status_code=200)\n\n# deploy from the project folder:\n# func azure functionapp publish func-api-dev-01" },
    ],
    verify: [
      'Open <code>https://func-api-dev-01.azurewebsites.net/api/ping?code=&lt;key&gt;</code>: you get <code>ok</code>. The first call after idle is slower (cold start); later calls are fast.',
      'Application Insights → Live Metrics shows requests while you call the endpoint.',
      'Cost Management shows a few cents, not dollars, for a test week.',
    ],
  },

  pitfalls: [
    { t: 'Picking AKS because it is fashionable', symptom: 'A small team spends weeks on ingress, upgrades and node problems for two simple APIs.', cause: 'Kubernetes features were not actually needed.', fix: 'Start on App Service or Container Apps. Move to AKS only when you can name the missing feature.' },
    { t: 'Serverless for a constant heavy load', symptom: 'Consumption bill larger than a fixed plan would cost.', cause: 'Always-busy workloads pay the per-execution premium all day.', fix: 'Use the calculator. For steady load choose App Service, Premium Functions or a reserved VM.' },
    { t: 'Cold start in a user-facing API', symptom: 'First click of the morning takes 5–10 seconds.', cause: 'Scale to zero plus a heavy runtime start.', fix: 'Always-ready / pre-warmed / <code>minReplicas: 1</code>, or move to App Service with Always On.' },
    { t: 'Lone VM treated as production', symptom: 'Patch reboot or host maintenance takes the app down.', cause: 'One instance, no availability set or zones.', fix: 'At least two VMs across zones behind a load balancer, or move to a managed service.' },
    { t: 'Unlimited scale-out kills the database', symptom: 'During a spike the SQL database reports connection or DTU/CPU exhaustion.', cause: 'Functions or ACA scaled to dozens of instances, each opening connections.', fix: 'Set maximum instances/replicas, use connection pooling and a queue to flatten the peak.' },
    { t: 'Forgetting non-compute costs', symptom: 'Bill is higher than the compute estimate.', cause: 'Log ingestion, egress, NAT/Firewall, public IPs and backups were ignored.', fix: 'Review the whole resource group in Cost Analysis; set a budget alert.' },
    { t: 'Choosing on price alone', symptom: 'The cheapest plan has no slots, no autoscale or no VNet integration, and the team works around it.', cause: 'Basic or Free tier used for production.', fix: 'Compare features (slots, autoscale, SLA) per tier before comparing prices.' },
  ],

  checklist: [
    'Chosen service named with a one-line reason (what makes it the most managed option that fits).',
    'Workload is stateless or state is in an external store (SQL, Redis, Storage).',
    'At least two instances (or zones) for anything business critical.',
    'Maximum scale-out set so the database and other dependencies are protected.',
    'Cold start measured and acceptable, or a warm instance configured.',
    'Cost estimated with real traffic, including monitoring and egress; budget alert set.',
    'Managed identity used for access to other Azure services (no keys in settings).',
    'Patching/upgrade owner and schedule written down (VM, AKS) or not needed (PaaS).',
  ],
  quiz: [
    { q: 'You have one small internal web API with steady traffic and a team of two. Best default?', a: ['AKS', 'A single VM', 'App Service', 'Azure Batch'], c: 2, why: 'App Service gives always-on hosting, slots and autoscale with almost no platform work.' },
    { q: 'Which option can scale to zero and is billed per use?', a: ['App Service Premium v3', 'Functions Flex Consumption', 'A VM scale set with fixed instances', 'AKS control plane'], c: 1, why: 'Consumption and Flex Consumption (and Container Apps) charge nothing for compute while idle.' },
    { q: 'A vendor product only installs with an MSI on Windows Server and needs a licence bound to the machine. Where does it go?', a: ['Functions', 'Container Apps', 'A VM', 'Static Web Apps'], c: 2, why: 'A full OS is needed, so a VM (ideally two, across zones).' },
    { q: 'What most often pushes a workload off Consumption Functions?', a: ['Using HTTP triggers', 'Runs longer than the timeout, cold start sensitivity, or high constant load', 'Using Python', 'Needing a database'], c: 1, why: 'Run-time limits, cold start and constant load (where fixed capacity is cheaper) are the typical reasons.' },
    { q: 'Which service lets you split traffic 80/20 between two versions of a container without running Kubernetes yourself?', a: ['Container Apps', 'Azure Batch', 'A single VM', 'Static Web Apps'], c: 0, why: 'Container Apps revisions support percentage traffic splitting.' },
    { q: 'Which cost is easiest to forget when comparing VMs to PaaS?', a: ['The CPU price', 'People time for patching and on-call', 'The region', 'The OS'], c: 1, why: 'The ops effort for patching, upgrades and monitoring is real money even if not on the Azure invoice.' },
  ],
});

BOOK.add({
  id: 'app-service', part: 5, order: 2, icon: '🌐', minutes: 35,
  title: 'App Service',
  tagline: 'Managed web hosting: plans, scaling, slots, health checks and private access.',
  summary: 'App Service runs your web apps and APIs on virtual machines that Azure patches and monitors. You do not buy "an app", you buy an <b>App Service plan</b> (the VMs) and put one or more apps on it. Knowing that one sentence explains most of its pricing, scaling and "why is my other app slow" surprises.',
  analogy: 'An App Service plan is a <b>co-working floor</b>. You rent desks (instances) of a certain size. Several teams (apps) can sit on the same floor and share the desks, power and Wi-Fi. Rent more desks (scale out) or bigger desks (scale up) and all teams benefit. But if one team runs a noisy machine all day, everyone on that floor feels it.',
  points: [
    '<b>Plan = VMs</b>. All apps on a plan share its CPU and memory; scaling the plan scales every app on it.',
    'Tiers: <b>Free/Shared</b> (testing), <b>Basic</b> (no slots or autoscale), <b>Standard</b> (slots, autoscale), <b>Premium v3</b> (faster, more slots, zones), <b>Isolated v2</b> (dedicated environment in your VNet).',
    '<b>Scale up</b> = bigger VM (restart-free but brief). <b>Scale out</b> = more instances; needs a stateless app. Use <b>autoscale rules</b> for out.',
    '<b>Deployment slots</b> let you deploy to "staging", warm it up, then <b>swap</b> into production with no downtime and an instant rollback.',
    'Turn on <b>Always On</b> and a <b>health check</b> path for production; otherwise idle apps unload and unhealthy instances keep getting traffic.',
    'Use <b>managed identity</b> and <b>Key Vault references</b> in app settings instead of passwords. Use <b>VNet integration</b> (outbound) and <b>private endpoint</b> (inbound) for private access.',
    'Do not mix a critical app with a noisy batch app on one plan. Separate plans cost a little and save outages.',
  ],
  read: [
    { h: 'App Service plans and tiers', p: `
      <p>The plan decides region, operating system (Windows or Linux), VM size, number of instances and features. Prices below are approximate pay-as-you-go list prices per instance per month for Linux; Windows is higher (roughly 1.3–2× for small sizes).</p>
      <table><tr><th>Tier</th><th>Good for</th><th>Notable features</th><th>About / month</th></tr>
      <tr><td>Free F1 / Shared D1</td><td>Learning</td><td>Shared CPU quota (F1 about 60 CPU minutes/day), no SLA, no custom domain SSL on F1</td><td>$0 / about $10</td></tr>
      <tr><td>Basic B1–B3</td><td>Dev/test, small internal apps</td><td>Dedicated VM, Always On, manual scale to 3 instances, custom domains, VNet integration. <b>No slots, no autoscale</b></td><td>$13 / $26 / $52</td></tr>
      <tr><td>Standard S1–S3</td><td>Production for small apps</td><td>Autoscale (to 10 instances), <b>5 slots</b>, backups, daily traffic routing</td><td>about $70 (S1)</td></tr>
      <tr><td>Premium v3 P0v3–P3v3 (and memory-optimised P1mv3…)</td><td>Most production apps</td><td>Faster CPU, up to 30 instances, <b>20 slots</b>, availability zones, reservations/savings plans</td><td>about $62 (P0v3), $125 (P1v3)</td></tr>
      <tr><td>Isolated v2 I1v2…</td><td>Strict isolation, very large scale, internal-only apps</td><td>Dedicated App Service Environment v3 in your VNet, up to 100 instances</td><td>from several hundred dollars</td></tr></table>
      <p class="note">Start production on <b>Premium v3</b> (or Standard for small, cost-sensitive apps). Premium v3 can be cheaper than Standard per unit of performance and supports zone redundancy and 1-/3-year reservations.</p>` },
    { h: 'Scale up, scale out and autoscale', p: `
      <ul>
        <li><b>Scale up</b>: change the plan to a larger SKU (B1 → P1v3). Takes a minute or two; the app moves to new VMs. Use it when one instance is simply too small (memory pressure).</li>
        <li><b>Scale out</b>: more instances of the same size. Requests are spread by the front-end load balancer. Your app must be stateless: no sessions in memory, no files kept on local disk.</li>
        <li><b>Autoscale</b> (Standard and above) adds or removes instances by rules, for example "CPU average over 10 minutes &gt; 70% → add 1; CPU &lt; 30% for 10 minutes → remove 1", with a minimum, a maximum and a cool-down. Schedule-based profiles (more instances on weekdays 9–18 IST) work well for office apps. <b>Rule-based scaling is slow</b> (a few minutes), so keep a minimum that covers normal peaks.</li>
        <li><b>Automatic scaling</b> (Premium v3) is a newer, simpler mode where the platform scales on HTTP load with pre-warmed instances; you set only the maximum burst.</li>
      </ul>
      <p>With <b>zone redundancy</b> (Premium v3) the plan spreads at least 2–3 instances over availability zones. A zone outage then removes one instance, not the whole app.</p>` },
    { h: 'Deployment slots and swap', p: `
      <p>A <b>slot</b> is a live copy of your app with its own host name (<code>myapp-staging.azurewebsites.net</code>) running on the <b>same plan</b>. Typical flow: deploy to staging → smoke test → <b>swap</b> staging with production.</p>
      <ul>
        <li>A swap first <b>warms up</b> every staging instance by calling the root (or custom paths), then switches the routing. Users see no cold start and no downtime.</li>
        <li>After a swap the old production code sits in staging, so a rollback is another swap.</li>
        <li>Mark settings that must not move (for example a connection string to the staging database) as <b>slot settings</b> ("deployment slot setting" checkbox). Unmarked settings travel with the code.</li>
        <li><b>Swap with preview</b> applies production settings to the staging slot first so you can test with real configuration, then completes.</li>
        <li>Traffic routing can send a percentage (say 10%) to a slot for a canary release.</li>
      </ul>
      <p>Slots share the plan's CPU and memory. A staging slot that runs load tests will slow production.</p>` },
    { h: 'Always On, health check and warm-up', p: `
      <ul>
        <li><b>Always On</b> (Basic and above) pings the app every few minutes so it is never unloaded after idle. Without it, the first request after about 20 minutes idle waits for a cold start and timer-like background work (WebJobs) stops. Turn it on for every production app.</li>
        <li><b>Health check</b>: give a path such as <code>/health</code> that returns 200 only when the app can serve (it can check the database too, but keep it quick). When an instance fails the check repeatedly (set the failure count, 2–10 pings), the load balancer <b>stops sending it traffic</b>. If it stays unhealthy for about an hour, the platform replaces it. It needs <b>2 or more instances</b> to be useful: with one instance there is nowhere else to send traffic.</li>
        <li><b>Warm-up</b>: set <code>WEBSITE_WARMUP_PATH</code> or the slot-swap warm-up settings so new instances load caches before receiving users.</li>
        <li><b>ARR affinity</b> ("sticky sessions" cookie) pins a user to one instance. Switch it off for stateless apps; it causes uneven load after scale out.</li>
      </ul>` },
    { h: 'Private access: VNet integration and private endpoints', p: `
      <table><tr><th></th><th>VNet integration</th><th>Private endpoint</th></tr>
      <tr><td>Direction</td><td><b>Outbound</b>: the app reaches private resources (SQL private IP, on-prem over VPN/ExpressRoute)</td><td><b>Inbound</b>: clients reach the app on a private IP in your VNet</td></tr>
      <tr><td>Needs</td><td>A delegated subnet (<code>Microsoft.Web/serverFarms</code>), /26 recommended; Basic+ tiers</td><td>A subnet plus a private DNS zone <code>privatelink.azurewebsites.net</code></td></tr>
      <tr><td>Common mistake</td><td>Thinking it makes the app private. It does not: the public URL still works</td><td>Forgetting to disable public access or to link the DNS zone</td></tr></table>
      <p>For a fully private app use both: private endpoint for users, VNet integration for the database. Put Application Gateway or Front Door in front for internet users and restrict the app to them (access restrictions or private link).</p>` },
    { h: 'Settings, secrets and identity', p: `
      <p><b>App settings</b> become environment variables. Keep secrets out of code and out of repositories:</p>
      <ul>
        <li>Turn on the app's <b>system-assigned managed identity</b>, grant it <i>Key Vault Secrets User</i> on the vault.</li>
        <li>In app settings use a <b>Key Vault reference</b>: <code>@Microsoft.KeyVault(SecretUri=https://kv-shop-prod.vault.azure.net/secrets/SqlPassword/)</code>. App Service fetches the value at start and refreshes it; the value never appears in the portal. A green "resolved" tick shows in the portal if it works.</li>
        <li>Better still: connect to Azure SQL, Storage and Service Bus <b>with the identity itself</b> (no password at all).</li>
      </ul>` },
    { h: 'Linux vs Windows, and the noisy neighbour', p: `
      <p><b>Linux</b> is cheaper, starts faster and is the default for Node, Python, Java, PHP and modern .NET. Choose <b>Windows</b> for classic .NET Framework (4.x), certain Windows-only dependencies or IIS features. Apps of both types cannot share a plan: a plan is one OS.</p>
      <p><b>Noisy neighbour:</b> all apps on a plan share the same instances. A report-generating app that hits 100% CPU every hour slows the customer API next to it. Look at the plan's CPU/Memory metrics (not the app's) and use <b>Diagnose and solve problems</b>. Rules of thumb: separate plans per criticality and per workload type, avoid more than a handful of busy apps per plan, and never put dev/test apps on a production plan.</p>
      <p>Other practical notes: local disk is temporary, use Storage or Azure Files for files; use <code>WEBSITE_RUN_FROM_PACKAGE=1</code> for atomic deploys; HTTP requests time out after about 230 seconds at the front end, so long jobs belong in a queue plus worker.</p>` },
  ],
  terms: [
    ['App Service plan', 'The set of VMs (region, OS, size, instance count) that runs one or more apps and defines the price.'],
    ['Instance', 'One VM of the plan. Scale out adds instances; each runs all apps on the plan.'],
    ['Deployment slot', 'A live copy of an app with its own URL on the same plan, used for staging and zero-downtime swaps.'],
    ['Swap', 'Exchanging two slots after warming the source, so staging becomes production instantly.'],
    ['Slot setting', 'An app setting marked "sticky" to a slot so it does not move on swap.'],
    ['Always On', 'Keeps the app loaded and warm even without traffic. Needs Basic or higher.'],
    ['Health check', 'A path the platform pings; instances failing it are taken out of the load balancer rotation.'],
    ['Autoscale', 'Azure Monitor rules that add or remove plan instances based on metrics or a schedule.'],
    ['ARR affinity', 'A cookie that keeps a user on the same instance (sticky session). Usually disable it.'],
    ['VNet integration', 'Lets the app make outbound calls into a delegated subnet of your VNet.'],
    ['Private endpoint', 'A private IP in your VNet for inbound access to the app, using Private Link.'],
    ['Key Vault reference', 'An app setting value of the form <code>@Microsoft.KeyVault(...)</code> that App Service resolves from Key Vault using the app identity.'],
    ['Kudu (SCM)', 'The management site <code>myapp.scm.azurewebsites.net</code> for deployments, logs and a console.'],
    ['App Service Environment (ASE v3)', 'A single-tenant App Service in your VNet, used with Isolated v2 plans.'],
  ],
  links: [
    ['App Service plans overview', 'https://learn.microsoft.com/azure/app-service/overview-hosting-plans'],
    ['Set up staging environments (slots)', 'https://learn.microsoft.com/azure/app-service/deploy-staging-slots'],
    ['Monitor App Service instances using health check', 'https://learn.microsoft.com/azure/app-service/monitor-instances-health-check'],
    ['Autoscale in App Service', 'https://learn.microsoft.com/azure/app-service/manage-automatic-scaling'],
    ['Key Vault references for App Service', 'https://learn.microsoft.com/azure/app-service/app-service-key-vault-references'],
    ['App Service networking features', 'https://learn.microsoft.com/azure/app-service/networking-features'],
  ],

  arch: [
    {
      id: 'plan', title: 'Web app on a plan with 3 instances', vb: [360, 390],
      desc: 'Users reach the app through the App Service front-end load balancer, which spreads requests over the <b>instances of the plan</b>. Each instance reads from Redis first (about 70% hit) and falls back to SQL. Try the scenarios.',
      normal: 'Normal day: requests spread evenly, nothing waits.',
      zones: [{ label: 'App Service plan P1v3 · 3 instances', x: 8, y: 150, w: 344, h: 104, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Users', sub: 'browsers / apps', icon: '👥', x: 180, y: 36, kind: 'source', rate: 2.4,
          info: { what: 'Employees or customers calling the web app. Peaks follow office hours in IST.' } },
        { id: 'lb', label: 'Front-end LB', sub: 'App Service', icon: '⚖️', x: 180, y: 108, conc: 30, cap: 60, retries: 3, retryDelay: 0.4,
          info: { what: 'Azure-managed load balancer in front of the plan. It picks an instance per request (or sticks to one with ARR affinity).', how: ['Removes instances that fail the health check', 'Does TLS termination for your custom domain'], breaks: ['Health check off: a sick instance keeps getting its share and users see random errors'] } },
        { id: 'i1', label: 'Instance 1', sub: 'all apps run here', icon: '🖥️', x: 65, y: 204, w: 96, conc: 4, cap: 3.2, maxWait: 6,
          info: { what: 'One VM of the plan running your app (and every other app on the plan).', how: ['Same code and settings on every instance', 'Local disk is temporary'], cost: 'You pay per instance-hour, not per app.', breaks: ['CPU at 100%: requests queue, latency grows', 'Memory leak: worker process recycles'], see: 'scaling' } },
        { id: 'i2', label: 'Instance 2', sub: 'all apps run here', icon: '🖥️', x: 180, y: 204, w: 96, conc: 4, cap: 3.2, maxWait: 6,
          info: { what: 'Second instance. With zone redundancy it sits in a different availability zone.' } },
        { id: 'i3', label: 'Instance 3', sub: 'all apps run here', icon: '🖥️', x: 295, y: 204, w: 96, conc: 4, cap: 3.2, maxWait: 6,
          info: { what: 'Third instance, added by autoscale or set manually as the minimum.' } },
        { id: 'redis', label: 'Redis cache', sub: 'sessions / lookups', icon: '⚡', x: 95, y: 320, kind: 'store', conc: 30, cap: 80,
          info: { what: 'Azure Cache for Redis holds shared session state and hot lookups, so instances stay stateless.', cost: 'Basic C0 about $16/month, Standard C1 about $100/month.', breaks: ['Cache down: everything goes to SQL, which may not cope'], see: 'scaling' } },
        { id: 'sql', label: 'Azure SQL', sub: 'orders DB', icon: '🗄️', x: 265, y: 320, kind: 'store', conc: 6, cap: 6,
          info: { what: 'The system of record. Reached over a private endpoint from the VNet-integrated app.', see: 'sql', breaks: ['Slow queries hold request threads on every instance'] } },
      ],
      links: [
        { from: 'src', to: 'lb', label: 'HTTPS' },
        { from: 'lb', to: 'i1' }, { from: 'lb', to: 'i2' }, { from: 'lb', to: 'i3' },
        { from: 'i1', to: 'redis', w: 7, label: 'hit' }, { from: 'i1', to: 'sql', w: 3, sync: true },
        { from: 'i2', to: 'redis', w: 7 }, { from: 'i2', to: 'sql', w: 3, sync: true },
        { from: 'i3', to: 'redis', w: 7 }, { from: 'i3', to: 'sql', w: 3, sync: true },
      ],
      scenarios: [
        { id: 'unhealthy', label: 'Instance unhealthy', down: ['i2'], desc: '<b>Instance 2 hangs.</b> The load balancer\'s retry (amber) sends the failed request to another instance. With a <b>health check</b> configured it stops routing to instance 2 completely after a few failed pings, and later replaces it. Two other instances carry the load, so users barely notice. With only one instance you would have an outage.' },
        { id: 'cpu', label: 'CPU 100% on plan', slow: { i1: 0.2, i2: 0.2, i3: 0.2 }, desc: '<b>A noisy app on the same plan eats the CPU.</b> Every instance slows down (cap drops to a fifth), requests queue and some are rejected (red). This is the noisy-neighbour problem: other apps on the plan suffer. Fix: move the heavy app to its own plan.' },
        { id: 'spike', label: 'Spike ×5 (before autoscale)', load: 5, desc: '<b>A campaign sends 5× traffic.</b> Three instances cannot keep up: requests wait and the overflow is rejected. Autoscale would add instances, but only after a few minutes of high CPU, so the first minutes look like this. Keep a higher minimum before known events.' },
        { id: 'sqlslow', label: 'SQL slow', slow: { sql: 0.1 }, desc: '<b>Database slows down.</b> The calls are synchronous, so each instance\'s request threads are held waiting. Throughput falls on all instances even though their CPU may look idle.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A request, and how health check protects it', diagram: 'plan',
      steps: [
        { t: 'The request reaches the front end', links: ['src>lb'], d: '<p>DNS for your app (or custom domain) points to App Service. The shared front-end terminates TLS and chooses an instance of your plan.</p>' },
        { t: 'Load balancer picks an instance', links: ['lb>i1', 'lb>i2', 'lb>i3'], d: '<p>Round-robin across healthy instances. With <b>ARR affinity</b> on, a cookie pins each user to one instance, which can unbalance the load.</p>', tip: 'Disable ARR affinity for stateless apps.' },
        { t: 'The instance checks the cache first', links: ['i1>redis'], d: '<p>Reading from Redis takes about a millisecond. Most requests end here, which is why a cache protects the database.</p>' },
        { t: 'Cache miss: query SQL', links: ['i1>sql'], d: '<p>The app opens a pooled connection over the VNet (private endpoint) and runs the query. The thread is held until SQL answers.</p>', warn: 'A slow database holds threads on every instance: watch average response time, not only CPU.' },
        { t: 'An instance goes bad', nodes: ['i2'], d: '<p>The platform pings <code>/health</code> on every instance about once a minute. After the configured number of failures (for example 5), that instance leaves the load balancer rotation. If it stays unhealthy for about an hour, it is replaced by a new instance.</p>', tip: 'Make <code>/health</code> cheap and honest: check critical dependencies but never take 10 seconds.' },
        { t: 'Autoscale adds capacity', nodes: ['i1', 'i2', 'i3'], d: '<p>Azure Monitor autoscale evaluates metrics (CPU, memory, HTTP queue length) every minute and adds an instance when your rule holds for the window (say 10 minutes). The new instance warms up, then joins the pool.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Pick the plan tier by the features you must have, then by size.',
    cols: ['', 'Free / Shared', 'Basic', 'Standard', 'Premium v3', 'Isolated v2'],
    rows: [
      ['Dedicated VM', 'No (shared)', 'Yes', 'Yes', 'Yes (faster)', 'Yes, single-tenant'],
      ['Always On', 'No', 'Yes', 'Yes', 'Yes', 'Yes'],
      ['Autoscale', 'No', 'No (manual to 3)', 'Yes, up to 10', 'Yes, up to 30', 'Yes, up to 100'],
      ['Deployment slots', '0', '0', '5', '20', '20'],
      ['Availability zones', 'No', 'No', 'No', 'Yes', 'Yes'],
      ['VNet integration / private endpoint', 'No', 'Yes', 'Yes', 'Yes', 'Built into the environment'],
      ['SLA', 'None', '99.95%', '99.95%', '99.95% (99.99% with zones)', '99.95%'],
      ['Reservations / savings plan', 'No', 'No', 'No', 'Yes', 'Yes'],
      ['Typical use', 'Learning', 'Dev/test, tiny internal apps', 'Small production', 'Default production', 'Compliance, isolation, huge scale'],
    ],
    best: [
      { name: 'Basic B1', when: 'Dev/test or a very small internal tool where slots and autoscale are not needed.' },
      { name: 'Standard S1', when: 'A small production app that needs slots and basic autoscale and budget is tight.' },
      { name: 'Premium v3 (P0v3/P1v3)', when: 'Most production workloads: better price/performance, zones, more slots, reservations.' },
      { name: 'Isolated v2 (ASE)', when: 'You must run in a single-tenant environment inside your VNet or need more than 30 instances.' },
    ],
  },
  decide: {
    title: 'Which App Service tier?', start: 'q1',
    nodes: {
      q1: { q: 'Is this production (users depend on it)?', a: [['No, dev / test / demo', 'q2'], ['Yes', 'q3']] },
      q2: { q: 'Do you need to test custom domains, VNet integration or Always On?', a: [['Yes', 'rBasic'], ['No, just try it', 'rFree']] },
      q3: { q: 'Must the app run in a single-tenant environment inside your VNet, or exceed 30 instances?', a: [['Yes', 'rIso'], ['No', 'q4']] },
      q4: { q: 'Do you need availability zones, more than 5 slots, or the best price/performance?', a: [['Yes', 'rPrem'], ['No, small app and tight budget', 'rStd']] },
      rFree: { r: 'Free F1', why: 'No cost, 60 CPU minutes per day, no SLA. Learning only.' },
      rBasic: { r: 'Basic B1', why: 'Dedicated VM, Always On, VNet integration. No slots or autoscale: do not use for production.' },
      rStd: { r: 'Standard S1', why: 'Autoscale and 5 slots at a modest price. Plan to move to Premium v3 as it grows.' },
      rPrem: { r: 'Premium v3 (P1v3, 2+ instances)', why: 'Zone-redundant option, 20 slots, reservations. Use 2 or 3 instances so health check and zones can help.' },
      rIso: { r: 'Isolated v2 (App Service Environment v3)', why: 'Dedicated environment in your VNet. Costs more; justified by compliance or huge scale.' },
    },
  },

  cost: {
    intro: 'Plans are billed per instance-hour whether apps are busy or not, so the cost levers are <b>tier</b>, <b>instance count</b> and <b>how many apps share a plan</b>. Approximate Linux list prices; Windows costs more.',
    inputs: [
      { id: 'inst', label: 'Instances per plan', min: 1, max: 10, val: 2, unit: '' },
      { id: 'apps', label: 'Number of apps', min: 1, max: 12, val: 4, unit: 'apps' },
    ],
    plans: [
      { name: 'All apps on one P1v3 plan', note: 'cheapest, but noisy neighbours', items: [
        { label: 'P1v3 instances', unit: 'instance-month', price: 125, qty: v => v.inst },
      ] },
      { name: 'One P1v3 plan per app', note: 'best isolation, highest cost', items: [
        { label: 'P1v3 instances', unit: 'instance-month', price: 125, qty: v => v.inst * v.apps },
      ] },
      { name: 'All apps on one S1 plan', note: 'slower CPU, 5 slots, no zones', items: [
        { label: 'S1 instances', unit: 'instance-month', price: 69, qty: v => v.inst },
      ] },
      { name: 'P1v3 shared, 1-year reservation', note: 'about 35% off list for a 1-year commitment (approximate)', items: [
        { label: 'P1v3 instances reserved', unit: 'instance-month', price: 81, qty: v => v.inst },
      ] },
    ],
    tips: [
      'Group apps by criticality and workload on plans; do not create one plan per tiny app, but never share a plan between production and test.',
      'Reserve the steady baseline (1 or 3 years) and let autoscale add pay-as-you-go instances for peaks.',
      'Use schedule-based scale-in for office apps: 1–2 instances at night and weekends in IST.',
      'Stop paying for idle plans: an empty plan still bills. Delete or scale it to the lowest tier.',
      'Staging slots do not cost extra, but they use the plan\'s capacity. Stop the slot when not needed.',
    ],
  },

  build: {
    intro: 'Build a production-style web app: Premium v3 Linux plan with 2 instances, a staging slot, health check, Always On, managed identity, a Key Vault reference and autoscale.',
    arch: 'Plan <code>asp-shop-prod</code> (P1v3 x2) → web app <code>app-shop-prod-01</code> + slot <code>staging</code> → Key Vault reference for the database secret → autoscale 2–6 on CPU.',
    steps: [
      { t: 'Create the plan and the web app', d: 'Linux, Premium v3, two instances so a health check has somewhere to route.',
        portal: '1. Create a resource → <b>Web App</b>. Resource group <code>rg-shop-prod</code>, name <code>app-shop-prod-01</code>.\n2. Publish: Code, runtime stack <b>Python 3.11</b> (or .NET 8), OS <b>Linux</b>, region Central India.\n3. Pricing plan: <b>Premium v3 P1v3</b>. After creation: <b>Scale out</b> → instance count 2.',
        cli: 'az group create -n rg-shop-prod -l centralindia\naz appservice plan create -g rg-shop-prod -n asp-shop-prod --is-linux --sku P1V3 --number-of-workers 2\naz webapp create -g rg-shop-prod -p asp-shop-prod -n app-shop-prod-01 --runtime "PYTHON:3.11"',
        bicep: "param location string = resourceGroup().location\n\nresource plan 'Microsoft.Web/serverfarms@2023-12-01' = {\n  name: 'asp-shop-prod'\n  location: location\n  kind: 'linux'\n  sku: { name: 'P1v3', tier: 'PremiumV3', capacity: 2 }\n  properties: { reserved: true }\n}\n\nresource app 'Microsoft.Web/sites@2023-12-01' = {\n  name: 'app-shop-prod-01'\n  location: location\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    serverFarmId: plan.id\n    httpsOnly: true\n    siteConfig: {\n      linuxFxVersion: 'PYTHON|3.11'\n      alwaysOn: true\n      healthCheckPath: '/health'\n      ftpsState: 'Disabled'\n      minTlsVersion: '1.2'\n    }\n  }\n}" },
      { t: 'Turn on Always On, health check and a staging slot', d: 'Health check path must return 200 quickly. The slot lets you swap releases with no downtime.',
        portal: '1. Web app → <b>Configuration → General settings</b>: <b>Always on = On</b>.\n2. <b>Monitoring → Health check</b>: path <code>/health</code>, load balancing threshold 5.\n3. <b>Deployment slots → Add slot</b>: name <code>staging</code>, clone settings from production.',
        cli: 'az webapp config set -g rg-shop-prod -n app-shop-prod-01 --always-on true --generic-configurations "{\\"healthCheckPath\\": \\"/health\\"}"\naz webapp deployment slot create -g rg-shop-prod -n app-shop-prod-01 --slot staging --configuration-source app-shop-prod-01',
        bicep: "resource staging 'Microsoft.Web/sites/slots@2023-12-01' = {\n  parent: app\n  name: 'staging'\n  location: location\n  properties: {\n    serverFarmId: plan.id\n    httpsOnly: true\n    siteConfig: { linuxFxVersion: 'PYTHON|3.11', alwaysOn: true, healthCheckPath: '/health' }\n  }\n}" },
      { t: 'Use Key Vault and managed identity', d: 'The app identity reads the secret; the setting only holds a reference.',
        portal: '1. Web app → <b>Identity → System assigned → On</b>.\n2. Key Vault <code>kv-shop-prod</code> → <b>Access control (IAM)</b> → role <i>Key Vault Secrets User</i> → the web app identity.\n3. Web app → <b>Environment variables → App settings → Add</b>: <code>DB_PASSWORD</code> = <code>@Microsoft.KeyVault(VaultName=kv-shop-prod;SecretName=DbPassword)</code>. Tick <b>Deployment slot setting</b> if it differs per slot.',
        cli: 'PID=$(az webapp identity assign -g rg-shop-prod -n app-shop-prod-01 --query principalId -o tsv)\nKV=$(az keyvault show -n kv-shop-prod --query id -o tsv)\naz role assignment create --assignee-object-id $PID --assignee-principal-type ServicePrincipal \\\n  --role "Key Vault Secrets User" --scope $KV\naz webapp config appsettings set -g rg-shop-prod -n app-shop-prod-01 \\\n  --settings "DB_PASSWORD=@Microsoft.KeyVault(VaultName=kv-shop-prod;SecretName=DbPassword)"' },
      { t: 'Private networking', d: 'VNet integration for outbound database calls; private endpoint for inbound. Delegate a /26 subnet to Microsoft.Web/serverFarms.',
        cli: 'az webapp vnet-integration add -g rg-shop-prod -n app-shop-prod-01 --vnet vnet-shop-prod --subnet snet-appsvc\naz webapp config set -g rg-shop-prod -n app-shop-prod-01 --vnet-route-all-enabled true\n\nAPP_ID=$(az webapp show -g rg-shop-prod -n app-shop-prod-01 --query id -o tsv)\naz network private-endpoint create -g rg-shop-prod -n pe-app-shop --vnet-name vnet-shop-prod \\\n  --subnet snet-pe --private-connection-resource-id $APP_ID --group-id sites --connection-name pec-app-shop',
        portal: '1. Web app → <b>Networking → Outbound traffic → Virtual network integration</b> → pick VNet and the delegated subnet.\n2. <b>Inbound traffic → Private endpoints → Add</b>, link the private DNS zone <code>privatelink.azurewebsites.net</code>.\n3. Disable public network access once everything works.' },
      { t: 'Autoscale 2 to 6 instances', d: 'Scale out on CPU, scale in more slowly. Always keep the minimum at your normal peak need.',
        cli: 'PLAN_ID=$(az appservice plan show -g rg-shop-prod -n asp-shop-prod --query id -o tsv)\naz monitor autoscale create -g rg-shop-prod --resource $PLAN_ID --resource-type Microsoft.Web/serverfarms \\\n  -n as-shop-prod --min-count 2 --max-count 6 --count 2\naz monitor autoscale rule create -g rg-shop-prod --autoscale-name as-shop-prod \\\n  --condition "CpuPercentage > 70 avg 10m" --scale out 1 --cooldown 5\naz monitor autoscale rule create -g rg-shop-prod --autoscale-name as-shop-prod \\\n  --condition "CpuPercentage < 30 avg 15m" --scale in 1 --cooldown 10' },
      { t: 'Release with a swap', d: 'Deploy to staging, test, then swap. Roll back by swapping again.',
        cli: 'az webapp deploy -g rg-shop-prod -n app-shop-prod-01 --slot staging --src-path app.zip --type zip\ncurl -i https://app-shop-prod-01-staging.azurewebsites.net/health\naz webapp deployment slot swap -g rg-shop-prod -n app-shop-prod-01 --slot staging --target-slot production' },
    ],
    verify: [
      'Plan shows 2 instances; stopping one in Kudu or recycling it does not cause user-visible errors.',
      '<b>Diagnose and solve problems → Health Check</b> shows both instances healthy.',
      'The Key Vault reference shows a green "Resolved" status.',
      'A load test pushes CPU above 70% and the instance count rises to 3 within about 10 minutes, then falls back.',
    ],
  },

  pitfalls: [
    { t: 'No Always On', symptom: 'First request after quiet periods takes 10–30 s; WebJobs stop.', cause: 'Always On is off (default on a new app in some tools) so the app unloads after idle.', fix: 'Enable Always On (Basic and up) and set a warm-up path.' },
    { t: 'Health check with a single instance', symptom: 'Health check is on but the app still goes down.', cause: 'With one instance there is no other instance to route to.', fix: 'Run at least 2 instances; make the health endpoint fast and meaningful.' },
    { t: 'Health check that depends on everything', symptom: 'All instances are removed from rotation when a minor dependency blips.', cause: '<code>/health</code> fails if any optional service fails.', fix: 'Check only what the app cannot work without; keep optional checks out of the path used by the platform.' },
    { t: 'Noisy neighbour on a shared plan', symptom: 'API slow every hour on the hour; CPU 100% on the plan.', cause: 'A report or batch app shares the plan.', fix: 'Move the heavy app to its own plan, or move batch work to Functions/WebJob on another plan.' },
    { t: 'Secrets travel with the swap', symptom: 'After a swap production points to the staging database.', cause: 'Connection string not marked as a slot setting.', fix: 'Tick "Deployment slot setting" for environment-specific values and use swap with preview.' },
    { t: 'Thinking VNet integration makes the app private', symptom: 'App is still reachable from the internet.', cause: 'VNet integration only controls outbound traffic.', fix: 'Add a private endpoint or access restrictions and disable public network access.' },
    { t: 'Stateful app scaled out', symptom: 'Users get logged out randomly; uploaded files vanish.', cause: 'Sessions or files kept in instance memory or local disk.', fix: 'Use Redis for sessions, Blob/Azure Files for files, and disable ARR affinity.' },
    { t: 'Autoscale too slow for a known event', symptom: 'Errors during the first minutes of a campaign.', cause: 'Rules wait for a 10-minute average, then instances need time to warm.', fix: 'Pre-scale or use a schedule profile before the event; lower the scale-out window.' },
  ],

  checklist: [
    'Premium v3 (or Standard) tier, at least 2 instances, zone redundancy for critical apps.',
    'Always On enabled; health check path set and tested.',
    'Staging slot with swap; environment-specific settings marked as slot settings.',
    'Autoscale rules with sensible minimum, maximum and cool-down; scale-in slower than scale-out.',
    'Managed identity and Key Vault references; no passwords in app settings or code.',
    'VNet integration for outbound private calls and private endpoint (or access restrictions) for inbound.',
    'HTTPS only, TLS 1.2+, FTP disabled; diagnostics sent to Log Analytics.',
    'Heavy or batch apps on a separate plan from user-facing APIs.',
    'Alerts on plan CPU, memory and HTTP 5xx; budget alert on the resource group.',
  ],
  quiz: [
    { q: 'What is an App Service plan?', a: ['A billing report', 'The set of VMs that run your apps and set the price', 'A deployment slot', 'A type of load balancer'], c: 1, why: 'The plan defines region, OS, size and instance count; apps run on it.' },
    { q: 'Which tier is the first to include deployment slots and autoscale?', a: ['Free', 'Basic', 'Standard', 'Isolated'], c: 2, why: 'Basic has neither; Standard adds autoscale and 5 slots.' },
    { q: 'An app on a shared plan goes slow every hour when another app generates reports. Best fix?', a: ['Restart the plan', 'Move the heavy app to its own plan', 'Disable Always On', 'Switch to Free tier'], c: 1, why: 'Apps on one plan share CPU and memory. Isolate the noisy app.' },
    { q: 'What does health check do when an instance fails it repeatedly?', a: ['Deletes the app', 'Removes the instance from load-balancer rotation (and later replaces it)', 'Scales up the plan', 'Restarts every instance'], c: 1, why: 'It needs 2+ instances to be effective.' },
    { q: 'You swap staging to production and production now uses the staging database. Why?', a: ['Swap is broken', 'The connection string was not a slot setting', 'Always On was off', 'The plan was too small'], c: 1, why: 'Slot settings stay with the slot; unmarked settings move with the code.' },
    { q: 'VNet integration is enabled. Can users still reach the app on its public URL?', a: ['No, it is private now', 'Yes, VNet integration is outbound only', 'Only from Azure', 'Only with a VPN'], c: 1, why: 'Use private endpoints or access restrictions for inbound privacy.' },
  ],
});


BOOK.add({
  id: 'functions', part: 5, order: 3, icon: 'ƒ', minutes: 40,
  title: 'Functions fundamentals',
  tagline: 'Programming models, project files, triggers and bindings, local development.',
  summary: 'Azure Functions runs small pieces of code when <b>something happens</b>: an HTTP call, a queue message, a timer tick, a new blob. A function is <b>one trigger + optional bindings + your code</b>. This chapter covers the language models, the files in a project, every common trigger, and how to develop and test locally. Hosting, Durable workflows and production operations have their own chapters.',
  analogy: 'A function is a <b>doorbell with a helper</b>. The doorbell (trigger) decides when the helper wakes up. Bindings are the helper\'s tool belt: "when you wake, take the parcel from this shelf (input), and put the answer in that box (output)". The helper only does the job; the building (host) handles waking, queuing and replacing the helper.',
  points: [
    'Each function has <b>exactly one trigger</b>. <b>Bindings</b> are optional, declarative inputs and outputs that save you SDK boilerplate.',
    'For .NET use the <b>isolated worker model</b>. The in-process model <b>left support on 10 November 2026</b>; migrate any remaining apps.',
    'Python uses the <b>v2 decorator model</b>, Node the <b>v4 model</b>, Java annotations; PowerShell and custom handlers (Go, Rust) are also supported. Old models use a <code>function.json</code> per function.',
    '<code>host.json</code> configures the host (timeouts, concurrency, retry, logging) and is <b>deployed</b>. <code>local.settings.json</code> holds local secrets and is <b>never deployed or committed</b>.',
    'Prefer the <b>Event Grid</b> source for blob triggers: it is fast and cheap, and it is the only mode on Flex Consumption. The classic polling blob trigger can be minutes late.',
    'A <b>timer</b> trigger with <code>runOnStartup: true</code> runs on every host start. A timer runs on <b>one instance only</b> (a storage lease is the singleton lock).',
    'Develop locally with <b>Azure Functions Core Tools</b> and the <b>Azurite</b> storage emulator; use identity-based connections in Azure.',
  ],
  read: [
    { h: 'Programming models by language', p: `
      <table><tr><th>Language</th><th>Current model</th><th>Notes</th></tr>
      <tr><td>.NET (C#, F#)</td><td><b>Isolated worker</b>: your app is a normal console app with <code>Program.cs</code>, dependency injection and middleware</td><td>Supports current .NET and .NET Framework. In-process model: support ended 10 Nov 2026</td></tr>
      <tr><td>Python</td><td><b>v2 programming model</b>: decorators in <code>function_app.py</code></td><td>No <code>function.json</code> needed. v1 (folders with function.json) still runs but is legacy</td></tr>
      <tr><td>Node.js / TypeScript</td><td><b>v4 model</b>: <code>app.http('name', {...})</code> in code</td><td>v3 used function.json</td></tr>
      <tr><td>Java</td><td>Annotations such as <code>@FunctionName</code>, <code>@HttpTrigger</code></td><td>Maven/Gradle plugins build and deploy</td></tr>
      <tr><td>PowerShell</td><td>One folder per function with <code>function.json</code> and <code>run.ps1</code></td><td>Managed dependencies for modules</td></tr>
      <tr><td>Custom handler</td><td>Any language that can run an HTTP server (Go, Rust…)</td><td>The host forwards each event as an HTTP request to your process</td></tr></table>
      <p>Whatever the language, each supported runtime version has an <b>end-of-support date</b> on the Microsoft Learn "supported languages" page. Check it every year and upgrade before it passes.</p>` },
    { h: 'What is in a project', p: `
      <ul>
        <li><code>host.json</code> – global host settings: <code>functionTimeout</code>, <code>extensions</code> (per trigger concurrency), <code>retry</code>, <code>logging</code>, <code>extensionBundle</code>. Deployed with the app.</li>
        <li><code>local.settings.json</code> – only for your PC: <code>FUNCTIONS_WORKER_RUNTIME</code>, <code>AzureWebJobsStorage</code> (<code>UseDevelopmentStorage=true</code> for Azurite) and your own settings. In Azure these become <b>app settings</b>. Add it to <code>.gitignore</code>.</li>
        <li><code>function.json</code> – (old models) the trigger and bindings of one function. In new models the code decorators generate it.</li>
        <li><code>function_app.py</code> / <code>index.ts</code> / <code>Program.cs</code> – your entry point.</li>
        <li><code>requirements.txt</code> / <code>package.json</code> / <code>.csproj</code> – dependencies.</li>
      </ul>
      <p><b>Extension bundles</b>: for non-.NET languages, <code>host.json</code> has <code>"extensionBundle": { "id": "Microsoft.Azure.Functions.ExtensionBundle", "version": "[4.*, 5.0.0)" }</code>. The host then downloads the binding extensions (Service Bus, Cosmos DB…) for you. .NET apps add NuGet packages instead.</p>` },
    { h: 'HTTP and timer triggers', p: `
      <p><b>HTTP</b>: a URL like <code>https://func-api.azurewebsites.net/api/orders</code>. The <code>authLevel</code> can be <code>anonymous</code>, <code>function</code> (needs a function key in <code>x-functions-key</code> or <code>?code=</code>) or <code>admin</code> (host key). Keys are shared secrets; real user authentication uses Entra ID ("Easy Auth"), see the operations chapter. HTTP responses must start within about <b>230 seconds</b>; for longer work return <code>202</code>.</p>
      <p><b>Timer</b>: schedule in <b>NCRONTAB with six fields</b> (second minute hour day month day-of-week). <code>0 30 9 * * 1-5</code> = 09:30 on weekdays. Default time zone is UTC; set <code>WEBSITE_TIME_ZONE</code> (<code>Asia/Kolkata</code> on Linux, <code>India Standard Time</code> on Windows) or convert.</p>
      <ul>
        <li><b>Singleton lock</b>: when the app runs on several instances, a blob lease ensures only one instance fires each tick.</li>
        <li><b>runOnStartup trap</b>: <code>runOnStartup: true</code> runs the function whenever the host starts – deploys, restarts, scale-out, even Consumption cold starts. Use for local debugging only.</li>
        <li><b>Past due</b>: after downtime the trigger may fire immediately for the missed run (<code>IsPastDue</code>). Make the job idempotent.</li>
        <li>On plans that scale to zero a timer can be late or missed if the app was stopped; critical schedules belong on Premium/Dedicated with Always On, or on Logic Apps / Durable timers.</li>
      </ul>` },
    { h: 'Messaging triggers: Service Bus, Storage Queue, Event Hubs, Event Grid', p: `
      <table><tr><th>Trigger</th><th>Delivery behaviour</th><th>Failure handling</th></tr>
      <tr><td><b>Service Bus</b> (queue or topic subscription)</td><td>Peek-lock. Auto-complete on success; lock renewed automatically up to <code>maxAutoLockRenewalDuration</code>. Sessions supported</td><td>Throw → abandon → redelivery up to MaxDeliveryCount → dead-letter queue</td></tr>
      <tr><td><b>Storage Queue</b></td><td>Batch of up to 16 (<code>batchSize</code>), visibility timeout 10 s default for new messages after failure</td><td>After <code>maxDequeueCount</code> (5) → <code>&lt;queue&gt;-poison</code></td></tr>
      <tr><td><b>Event Hubs</b></td><td>Receives batches from a partition; one instance owns a partition per consumer group; checkpoints in the storage account</td><td>No DLQ. An unhandled exception skips or retries per retry policy; you decide. Use the <code>retry</code> setting and write bad events somewhere yourself</td></tr>
      <tr><td><b>Event Grid</b> (function as event handler)</td><td>Event Grid pushes HTTP/CloudEvents to the function; 2xx = delivered</td><td>Event Grid retries up to 24 h, then dead-letters to blob if configured</td></tr></table>
      <p>All of these are <b>at-least-once</b>. Make your function idempotent. See the Messaging chapter for the service side.</p>` },
    { h: 'Blob, Cosmos DB and SQL triggers', p: `
      <ul>
        <li><b>Blob trigger, polling</b> (classic): the host scans the container and keeps receipts. On Consumption it can lag by up to about 10 minutes; at large container sizes it is slow. Not available on Flex Consumption.</li>
        <li><b>Blob trigger, Event Grid source</b> (<code>source: 'EventGrid'</code>): Event Grid tells the function a blob was created within seconds. Needs an Event Grid subscription to the storage account system topic. Recommended for everything new and the only mode on Flex Consumption.</li>
        <li><b>Cosmos DB trigger</b> reads the <b>change feed</b>: inserts and updates (not deletes) in order per partition. It stores progress in a <b>leases</b> container (create it up front, or let the trigger do it). It is at-least-once; handle duplicates.</li>
        <li><b>SQL trigger</b> (Azure SQL, SQL Server): uses <b>change tracking</b>. Enable it on the database and table; the function receives changed rows (insert, update, delete) with polling, internally batched, and stores state in a <code>az_func</code> schema.</li>
      </ul>
      <p class="note">Rule of thumb: for blobs use Event Grid; for DB change reactions use Cosmos change feed or SQL trigger; for business messages that must not be lost use Service Bus.</p>` },
    { h: 'Input and output bindings', p: `
      <p>A binding replaces a few lines of SDK code with a declaration. Examples:</p>
      <ul>
        <li><b>Input</b>: <code>blob_input</code> (read a blob by path), <code>cosmos_db_input</code> (read a document by id), <code>sql_input</code> (run a query).</li>
        <li><b>Output</b>: <code>queue_output</code>, <code>service_bus_queue_output</code>, <code>blob_output</code>, <code>cosmos_db_output</code>, <code>sql_output</code> (upsert rows), <code>event_hub_output</code>, <code>http</code> response.</li>
        <li>Names of connections are <b>app setting prefixes</b>. With identity: <code>MyConn__fullyQualifiedNamespace</code> (Service Bus, Event Hubs), <code>MyConn__serviceUri</code> / <code>__queueServiceUri</code> / <code>__blobServiceUri</code> (Storage), <code>MyConn__accountEndpoint</code> (Cosmos).</li>
        <li>Bindings are convenient but hide behaviour. Complex control (conditional send, batching, custom properties) is often clearer with the SDK client.</li>
      </ul>` },
    { h: 'Local development: Core Tools and Azurite', p: `
      <ol>
        <li>Install <b>Azure Functions Core Tools v4</b> and the language SDK. VS Code (Azure Functions extension) or Visual Studio both wrap it.</li>
        <li><code>func init MyApp --worker-runtime python --model V2</code>, then <code>func new --template "HTTP trigger" --name hello</code>.</li>
        <li>Run <b>Azurite</b> (<code>npm i -g azurite</code> then <code>azurite --silent</code>, or the VS Code extension) so <code>UseDevelopmentStorage=true</code> works for queues, blobs and timers.</li>
        <li><code>func start</code> hosts the app at <code>http://localhost:7071</code> with the same host as Azure.</li>
        <li>For cloud triggers (Service Bus, Event Hubs) point <code>local.settings.json</code> at a dev namespace using your own Entra login (<code>DefaultAzureCredential</code> picks up Azure CLI / VS sign-in) rather than a key.</li>
        <li>Deploy: <code>func azure functionapp publish &lt;app&gt;</code>, or CI/CD (see operations chapter).</li>
      </ol>
      <p>Test timers by invoking the admin endpoint: <code>POST http://localhost:7071/admin/functions/&lt;name&gt;</code> with <code>{}</code> and header <code>Content-Type: application/json</code>.</p>` },
  ],
  terms: [
    ['Trigger', 'What starts a function execution and provides its input (HTTP request, queue message, timer tick).'],
    ['Binding', 'A declarative input or output connection to another service, configured instead of coded.'],
    ['Function app', 'The deployment and hosting unit: functions sharing a plan, settings and scale.'],
    ['host.json', 'Host-wide settings file: timeouts, concurrency, retry policy, logging, extension bundle.'],
    ['local.settings.json', 'Local-only settings (becomes app settings in Azure). Not deployed. Never commit it.'],
    ['function.json', 'Per-function trigger/binding definition used by older programming models.'],
    ['Extension bundle', 'A versioned set of binding extensions downloaded by the host for non-.NET apps.'],
    ['Isolated worker model', 'Running .NET function code in its own process with its own dependencies and startup.'],
    ['Core Tools', 'Command line (<code>func</code>) to create, run and publish Functions locally.'],
    ['Azurite', 'Local emulator for Blob, Queue and Table storage.'],
    ['NCRONTAB', 'Six-field cron syntax for timer triggers, includes seconds.'],
    ['Change feed', 'Ordered log of inserts and updates in a Cosmos DB container.'],
    ['Change tracking', 'SQL Server/Azure SQL feature that records which rows changed; used by the SQL trigger.'],
    ['Idempotent', 'Running the same work twice has the same result as once.'],
  ],
  links: [
    ['Azure Functions developer guide', 'https://learn.microsoft.com/azure/azure-functions/functions-reference'],
    ['Triggers and bindings concepts', 'https://learn.microsoft.com/azure/azure-functions/functions-triggers-bindings'],
    ['Python v2 developer guide', 'https://learn.microsoft.com/azure/azure-functions/functions-reference-python'],
    ['Isolated worker model guide (.NET)', 'https://learn.microsoft.com/azure/azure-functions/dotnet-isolated-process-guide'],
    ['Timer trigger', 'https://learn.microsoft.com/azure/azure-functions/functions-bindings-timer'],
    ['Blob trigger with Event Grid source', 'https://learn.microsoft.com/azure/azure-functions/functions-event-grid-blob-trigger'],
    ['Work with Core Tools', 'https://learn.microsoft.com/azure/azure-functions/functions-run-local'],
  ],

  arch: [
    {
      id: 'triggers', title: 'Four triggers, four functions', vb: [360, 400],
      desc: 'One function app reacts to <b>four kinds of events</b>: an HTTP call, a timer, a blob upload (via Event Grid) and a Service Bus message. Outputs go to a queue and to SQL. A failing Service Bus function sends its message to the dead-letter queue.',
      normal: 'Normal day: every trigger fires its function and results reach SQL.',
      zones: [{ label: 'Function app', x: 8, y: 150, w: 344, h: 84, tone: 'net' }],
      nodes: [
        { id: 'http', label: 'HTTP client', sub: 'POST /orders', icon: '🌐', x: 46, y: 36, w: 82, kind: 'source', rate: 1,
          info: { what: 'Browser, app or partner calling the function URL.' } },
        { id: 'timer', label: 'Timer', sub: 'every 5 min', icon: '⏰', x: 136, y: 36, w: 82, kind: 'source', rate: 0.4,
          info: { what: 'NCRONTAB schedule <code>0 */5 * * * *</code>. One instance runs each tick (singleton lock).' } },
        { id: 'blob', label: 'Blob', sub: 'via Event Grid', icon: '🪣', x: 226, y: 36, w: 82, kind: 'source', rate: 0.6,
          info: { what: 'A file lands in Blob Storage; Event Grid pushes the event within seconds.', see: 'messaging' } },
        { id: 'prod', label: 'Producer', sub: 'sends to Bus', icon: '📨', x: 314, y: 36, w: 82, kind: 'source', rate: 0.8,
          info: { what: 'Another app publishing messages to Service Bus.' } },
        { id: 'sbq', label: 'Service Bus', sub: 'queue invoices', icon: '📬', x: 314, y: 100, w: 82, kind: 'queue', queue: true, qmax: 30, cap: 20, maxDelivery: 5, lock: 0.3,
          info: { what: 'Holds invoices until the function takes one (peek-lock).', how: ['MaxDeliveryCount 5', 'Dead-letter after 5 failures'], see: 'messaging' } },
        { id: 'f1', label: 'HttpOrders', sub: 'http trigger', icon: 'ƒ', x: 46, y: 192, w: 82, conc: 4, cap: 8, info: { what: 'Validates the order and writes it to a queue (output binding), answers 202.' } },
        { id: 'f2', label: 'CleanupFn', sub: 'timer trigger', icon: 'ƒ', x: 136, y: 192, w: 82, conc: 1, cap: 2, info: { what: 'Housekeeping job. Needs to be idempotent because of past-due runs.', breaks: ['runOnStartup true: reruns on each restart'] } },
        { id: 'f3', label: 'BlobFn', sub: 'blob (EventGrid)', icon: 'ƒ', x: 226, y: 192, w: 82, conc: 4, cap: 5, info: { what: 'Reads the PDF via blob input binding and extracts fields.' } },
        { id: 'f4', label: 'SbWorker', sub: 'service bus trig.', icon: 'ƒ', x: 314, y: 192, w: 82, conc: 4, cap: 5, info: { what: 'Processes one message per slot; success completes it, an exception abandons it.' } },
        { id: 'outq', label: 'Order queue', sub: 'output binding', icon: '📬', x: 46, y: 290, w: 82, kind: 'store', conc: 10, cap: 30, info: { what: 'Created by the <code>queue_output</code> binding.' } },
        { id: 'sql', label: 'Azure SQL', sub: 'sql_output upsert', icon: '🗄️', x: 190, y: 330, w: 110, kind: 'store', conc: 6, cap: 12, info: { what: 'Final store. Output binding upserts by key.', see: 'sql' } },
        { id: 'tax', label: 'Tax API', sub: 'external', icon: '🌐', x: 318, y: 275, w: 70, kind: 'ext', conc: 4, cap: 6, info: { what: 'An external lookup the invoice worker must call. If it is down, every invoice fails.' } },
        { id: 'poison', label: 'DLQ', sub: 'invoices DLQ', icon: '☠️', x: 314, y: 360, w: 82, kind: 'dlq', queue: true, qmax: 20, info: { what: 'Messages that failed 5 times, with a reason.' } },
      ],
      links: [
        { from: 'http', to: 'f1', label: 'HTTP', at: 0.5 },
        { from: 'timer', to: 'f2' },
        { from: 'blob', to: 'f3', label: 'event' },
        { from: 'prod', to: 'sbq' },
        { from: 'sbq', to: 'f4', label: 'lock' },
        { from: 'f1', to: 'outq' },
        { from: 'f2', to: 'sql', via: [[136, 330]] },
        { from: 'f3', to: 'sql' },
        { from: 'f4', to: 'tax', sync: true },
        { from: 'tax', to: 'sql', via: [[318, 330]] },
        { from: 'sbq', to: 'poison', fail: true, label: '5 fails', via: [[274, 100], [274, 360]] },
      ],
      scenarios: [
        { id: 'burst', label: 'Upload burst ×4', load: 4, desc: '<b>Four times the events.</b> Event-driven triggers scale: the blob and HTTP functions keep up on their extra instances; the timer is unaffected (it is singleton). Watch which function shows waiting items first.' },
        { id: 'poison', label: 'Bad invoice msgs', down: ['tax'], desc: '<b>The function throws on every message</b> (the tax API it needs is down or the data is bad). Each message is redelivered (amber) and after 5 tries lands in the <b>dead-letter queue</b> (red). Other triggers are unaffected.' },
        { id: 'sqlslow', label: 'SQL slow', slow: { sql: 0.1 }, desc: '<b>All functions write to the same SQL database.</b> When it slows down, every trigger backs up; the shared dependency decides throughput, not the number of function instances.' },
        { id: 'cold', label: 'Cold HTTP start', slow: { f1: 0.1 }, desc: '<b>The HTTP function starts from zero instances.</b> The first requests wait for a new host (cold start). Queue and timer functions hide this because nobody waits for them.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From event to function result', diagram: 'triggers',
      steps: [
        { t: 'An event happens', links: ['blob>f3'], d: '<p>A file is uploaded. The storage account emits <code>BlobCreated</code> to Event Grid, which pushes it to the function endpoint. A polling blob trigger would instead find it on the next scan, possibly minutes later.</p>' },
        { t: 'The host picks the right function', nodes: ['f3'], d: '<p>The Functions host receives the event, matches it to the function with the matching trigger and starts an execution on an instance (a new instance if needed).</p>' },
        { t: 'Input bindings load data', nodes: ['f3'], d: '<p>Before your code runs, the host reads declared inputs (the blob content, a Cosmos document) and passes them as parameters.</p>' },
        { t: 'Your code runs', nodes: ['f3'], d: '<p>Keep it short and idempotent. Use a client timeout for every external call.</p>', tip: 'Initialise clients (HTTP, DB, Service Bus) once outside the function body so they are reused.' },
        { t: 'Output bindings write results', links: ['f3>sql'], d: '<p>The return value or output bindings write to SQL, a queue or a blob after your code returns. If your code throws, outputs are not written.</p>' },
        { t: 'Success or retry', links: ['sbq>f4', 'sbq>poison'], d: '<p>For a Service Bus trigger a normal return completes the message; an exception abandons it for redelivery and finally dead-letters it. For timer and Event Hubs triggers use a <code>retry</code> policy.</p>', warn: 'A caught-and-logged exception counts as success.' },
      ],
    },
  ],

  options: {
    intro: 'Pick the trigger by <b>what you are reacting to</b> and <b>what must happen on failure</b>.',
    cols: ['', 'HTTP', 'Timer', 'Service Bus', 'Storage Queue', 'Blob (Event Grid)', 'Event Hubs', 'Cosmos / SQL change'],
    rows: [
      ['Reacts to', 'A request', 'Clock', 'Business message', 'Simple job message', 'New or changed file', 'Stream of events', 'Row or document change'],
      ['Latency', 'Immediate', 'Schedule', 'Seconds', 'Seconds', 'Seconds', 'Seconds (batch)', 'Seconds'],
      ['Failure handling', 'Caller retries', 'Retry policy', 'Retry + DLQ', 'Retry + poison queue', 'Event Grid retry (24 h)', 'Retry policy, you decide', 'Retry policy (re-reads)'],
      ['Scales on', 'Request rate', 'Single instance', 'Queue length', 'Queue length', 'Event rate', 'Partitions', 'Partitions / leases'],
      ['Ordering', 'None', 'n/a', 'Sessions', 'None', 'None', 'Per partition', 'Per partition / key'],
      ['Extra cost', 'None', 'None', 'Namespace', 'Tiny', 'Event Grid ops', 'TUs/PUs', 'DB or lease container'],
    ],
    best: [
      { name: 'HTTP', when: 'APIs and webhooks where a caller waits for the answer. Keep under a few seconds.' },
      { name: 'Timer', when: 'Housekeeping, polling, reports. Not for must-not-miss jobs on scale-to-zero plans.' },
      { name: 'Service Bus', when: 'Business work that must not be lost: orders, invoices, bookings.' },
      { name: 'Storage Queue', when: 'Cheap internal jobs with small messages and no ordering.' },
      { name: 'Blob via Event Grid', when: 'Process files when they arrive.' },
      { name: 'Event Hubs', when: 'Telemetry or clickstream at high volume.' },
      { name: 'Cosmos / SQL trigger', when: 'Reacting to data changes without changing the writing app.' },
    ],
  },
  decide: {
    title: 'Which trigger?', start: 'q1',
    nodes: {
      q1: { q: 'Does a caller wait for the answer right now?', a: [['Yes', 'rHttp'], ['No', 'q2']] },
      q2: { q: 'Is it time-based ("every night at 2")?', a: [['Yes', 'rTimer'], ['No', 'q3']] },
      q3: { q: 'Is it a file arriving in Blob Storage?', a: [['Yes', 'rBlob'], ['No', 'q4']] },
      q4: { q: 'Is it a high-volume stream (thousands of events per second)?', a: [['Yes', 'rEh'], ['No', 'q5']] },
      q5: { q: 'Is it a change to a database row or document?', a: [['Yes', 'rDb'], ['No', 'q6']] },
      q6: { q: 'Does the message need DLQ, ordering, topics or transactions?', a: [['Yes', 'rSb'], ['No, simple and cheap', 'rQ']] },
      rHttp: { r: 'HTTP trigger', why: 'Use function or Entra auth; return 202 for long work.' },
      rTimer: { r: 'Timer trigger', why: 'Six-field cron in UTC; no runOnStartup in production; idempotent job.' },
      rBlob: { r: 'Blob trigger with Event Grid source', why: 'Seconds latency, works on Flex Consumption, cheap.' },
      rEh: { r: 'Event Hubs trigger', why: 'Batches per partition, checkpoints in storage, scale up to partition count.' },
      rDb: { r: 'Cosmos DB change feed or SQL trigger', why: 'Reacts to data changes; at-least-once, handle duplicates.' },
      rSb: { r: 'Service Bus trigger', why: 'Peek-lock, retries, dead-letter queue, sessions.' },
      rQ: { r: 'Storage Queue trigger', why: 'Cheapest; poison queue after 5 attempts.' },
    },
  },

  cost: {
    intro: 'The cheapest design for <b>"react to a new file"</b> is usually Event Grid, not polling. Compare the trigger overhead per month (excludes function executions, which are the same). Approximate prices; storage list operations about $0.05 per 10,000.',
    inputs: [
      { id: 'blobs', label: 'Files arriving per day', min: 10, max: 1000000, val: 5000, log: true, unit: '/day' },
      { id: 'cont', label: 'Containers watched', min: 1, max: 20, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Blob trigger, Event Grid source', note: 'event per blob, billed per million operations', items: [
        { label: 'Event Grid operations above 100k free', unit: 'million', price: 0.60, qty: v => Math.max(0, v.blobs * 30 / 1e6 - 0.1) },
      ] },
      { name: 'Blob trigger, polling', note: 'periodic scans plus a receipt blob per file (approximate)', items: [
        { label: 'Container scan list operations (about 1 per 10 s per container)', unit: '10k ops', price: 0.05, qty: v => v.cont * 8640 * 30 / 1e4 },
        { label: 'Receipt read/write per file (about 3 ops)', unit: '10k ops', price: 0.05, qty: v => v.blobs * 30 * 3 / 1e4 },
      ] },
      { name: 'Event Grid → Storage queue → queue trigger', note: 'more reliable retries; extra queue operations', items: [
        { label: 'Event Grid operations above 100k free', unit: 'million', price: 0.60, qty: v => Math.max(0, v.blobs * 30 / 1e6 - 0.1) },
        { label: 'Queue operations (put, get, delete)', unit: 'million', price: 0.40, qty: v => v.blobs * 30 * 3 / 1e6 },
      ] },
    ],
    tips: [
      'Trigger overhead is small money; the executions and downstream dominate. Choose by latency and reliability, not by these cents.',
      'Polling blob triggers get slower and costlier as a container grows to many thousands of blobs. Event Grid does not care.',
      'Event Hubs: you pay for throughput units, not for function polling.',
      'Local development is free: Azurite and Core Tools cost nothing.',
    ],
  },

  build: {
    intro: 'Build a Python v2 function app locally with three triggers (HTTP, timer, queue), run it against Azurite, then deploy it.',
    arch: 'Local: Core Tools + Azurite. Cloud: Flex Consumption function app with identity-based storage connection.',
    steps: [
      { t: 'Install tools and create the project', d: 'Core Tools v4, Python 3.11 and Azurite.',
        cli: 'npm install -g azure-functions-core-tools@4 azurite\nmkdir fn-triggers && cd fn-triggers\nfunc init . --worker-runtime python --model V2\nazurite --silent --location .azurite &' },
      { t: 'Write the functions', d: 'One file, three triggers. The timer has no runOnStartup.',
        code: "# function_app.py\nimport json, logging, azure.functions as func\napp = func.FunctionApp()\n\n@app.route(route='orders', methods=['POST'], auth_level=func.AuthLevel.FUNCTION)\n@app.queue_output(arg_name='out', queue_name='orders', connection='AzureWebJobsStorage')\ndef http_orders(req: func.HttpRequest, out: func.Out[str]) -> func.HttpResponse:\n    out.set(json.dumps(req.get_json()))\n    return func.HttpResponse(status_code=202)\n\n@app.schedule(schedule='0 */5 * * * *', arg_name='t', run_on_startup=False)\ndef cleanup(t: func.TimerRequest) -> None:\n    logging.info('cleanup, past due=%s', t.past_due)\n\n@app.queue_trigger(arg_name='msg', queue_name='orders', connection='AzureWebJobsStorage')\ndef worker(msg: func.QueueMessage) -> None:\n    order = json.loads(msg.get_body())\n    logging.info('processing %s', order.get('id'))   # raise on error, do not swallow" },
      { t: 'Configure local settings and host.json', d: 'local.settings.json stays on your machine.',
        code: "// local.settings.json  (never commit)\n{\n  \"IsEncrypted\": false,\n  \"Values\": {\n    \"FUNCTIONS_WORKER_RUNTIME\": \"python\",\n    \"AzureWebJobsStorage\": \"UseDevelopmentStorage=true\"\n  }\n}\n\n// host.json\n{\n  \"version\": \"2.0\",\n  \"extensionBundle\": { \"id\": \"Microsoft.Azure.Functions.ExtensionBundle\", \"version\": \"[4.*, 5.0.0)\" },\n  \"extensions\": { \"queues\": { \"batchSize\": 8, \"newBatchThreshold\": 4, \"maxDequeueCount\": 5 } }\n}" },
      { t: 'Run and test locally', d: 'Core Tools prints the URLs. Post an order and watch the worker log.',
        cli: 'func start\n# in another terminal:\ncurl -i -X POST http://localhost:7071/api/orders -H "Content-Type: application/json" -d \'{"id":"A-1"}\'' },
      { t: 'Create the cloud app and deploy', d: 'Flex Consumption, identity-based storage. Deploy with Core Tools or CI/CD.',
        cli: 'az group create -n rg-fn-dev -l centralindia\naz storage account create -g rg-fn-dev -n stfndev01 -l centralindia --sku Standard_LRS\naz functionapp create -g rg-fn-dev -n func-triggers-dev-01 --flexconsumption-location centralindia \\\n  --runtime python --runtime-version 3.11 --storage-account stfndev01\nfunc azure functionapp publish func-triggers-dev-01',
        bicep: "resource fnApp 'Microsoft.Web/sites@2023-12-01' existing = {\n  name: 'func-triggers-dev-01'\n}\n// deployment of the app and plan: see the Hosting chapter (Flex Consumption, FC1)" },
    ],
    verify: [
      'Locally, POST returns <code>202</code> and the worker log shows <code>processing A-1</code>.',
      'In Azure Portal → Function App → Functions you see <code>http_orders</code>, <code>cleanup</code> and <code>worker</code>.',
      'Monitor → Logs (Application Insights) shows the timer firing every 5 minutes.',
    ],
  },

  pitfalls: [
    { t: 'runOnStartup left on', symptom: 'A "daily" timer runs after every deployment or restart.', cause: '<code>runOnStartup: true</code> fires on every host start.', fix: 'Remove it from production code; use a date key to make the job idempotent.' },
    { t: 'local.settings.json committed', symptom: 'A secret scanner flags a connection string in the repository.', cause: 'The file was committed.', fix: 'Add it to <code>.gitignore</code>, rotate the key, use identity-based connections.' },
    { t: 'Polling blob trigger on a huge container', symptom: 'New files processed 10+ minutes late or twice.', cause: 'Polling scans and receipts do not scale.', fix: 'Use the Event Grid source (mandatory on Flex).' },
    { t: 'Missing extension bundle', symptom: 'Startup error "extension not found" for Service Bus or Cosmos triggers.', cause: '<code>extensionBundle</code> missing or too old in host.json (non-.NET), or NuGet package missing (.NET).', fix: 'Add the v4 bundle range or the extension package.' },
    { t: 'Heavy work in the HTTP trigger', symptom: 'Gateway timeouts after about 230 seconds.', cause: 'Long job runs inside the request.', fix: 'Return 202, enqueue, process in a queue function or Durable.' },
    { t: 'In-process .NET app still deployed', symptom: 'Deployment warnings, security updates stop, upgrade blocked.', cause: 'The in-process model is out of support.', fix: 'Migrate to the isolated worker model and a supported .NET version.' },
    { t: 'Creating clients inside the function body', symptom: 'Socket exhaustion, slow executions, throttling.', cause: 'New HttpClient/DB client per execution.', fix: 'Create clients once (static or DI) and reuse them.' },
  ],

  checklist: [
    'Programming model is current (isolated .NET, Python v2, Node v4); runtime inside its support window.',
    'host.json reviewed: timeout, concurrency, retry, logging sampling, extension bundle version.',
    'local.settings.json in .gitignore; settings in Azure come from app settings and Key Vault references.',
    'Every trigger has a failure plan: retry, poison/dead-letter, alert.',
    'Blob triggers use the Event Grid source; timers have no runOnStartup and are idempotent.',
    'HTTP functions answer within seconds; long work is queued.',
    'Clients are created once and reused; external calls have timeouts.',
    'Developers run Core Tools and Azurite; no shared dev storage keys.',
  ],
  quiz: [
    { q: 'How many triggers can one function have?', a: ['Exactly one', 'One or more', 'Up to three', 'None, bindings only'], c: 0, why: 'A function has one trigger and any number of input/output bindings.' },
    { q: 'Which blob trigger mode works on Flex Consumption?', a: ['Polling scan', 'Event Grid source', 'Both', 'Neither'], c: 1, why: 'Flex supports only the event-based blob trigger.' },
    { q: 'What does <code>runOnStartup: true</code> do?', a: ['Runs the timer when the host starts, on every restart or scale event', 'Runs the timer once at deployment only', 'Starts the app faster', 'Makes the timer singleton'], c: 0, why: 'It is a debugging aid and a trap in production.' },
    { q: 'Where do local secrets live?', a: ['host.json', 'local.settings.json (not committed, not deployed)', 'function.json', 'requirements.txt'], c: 1, why: 'In Azure the same values are app settings.' },
    { q: 'You run a timer on 5 instances. How often does each tick fire?', a: ['5 times', 'Once, on one instance', 'Randomly', 'Only on the first instance forever'], c: 1, why: 'A blob lease provides the singleton lock.' },
    { q: 'What is the status of the .NET in-process model?', a: ['Recommended', 'Preview', 'Out of support since November 2026', 'Only for Linux'], c: 2, why: 'Use the isolated worker model.' },
    { q: 'Which connection setting uses a managed identity for Service Bus?', a: ['<code>Conn__fullyQualifiedNamespace</code>', '<code>Conn__password</code>', '<code>Conn__sas</code>', '<code>Conn__key</code>'], c: 0, why: 'The prefix plus <code>__fullyQualifiedNamespace</code> triggers identity-based auth.' },
  ],
});


BOOK.add({
  id: 'functions-hosting', part: 5, order: 4, icon: '📈', minutes: 40,
  title: 'Functions hosting & scaling',
  tagline: 'Flex, Premium, Consumption, Dedicated, Container Apps: plans, scale controller, concurrency, cold start, cost.',
  summary: 'The hosting plan decides <b>how your function app scales, what it costs, how long a run may last, whether it can sit in a VNet and whether it has cold starts</b>. For new serverless apps the recommended plan is <b>Flex Consumption</b>. Premium keeps instances warm, Dedicated reuses an App Service plan, and Container Apps hosts Functions containers next to your other microservices.',
  analogy: 'Think of <b>taxis vs a company bus vs a driver on retainer</b>. Consumption/Flex is hailing a taxi per trip (pay per ride, sometimes a short wait). Premium is a driver on retainer who always waits at the door (you pay for the wait, no delay). Dedicated is using a bus you already own. The <b>scale controller</b> is the dispatcher who looks at the queue of passengers and sends more cars.',
  points: [
    '<b>Flex Consumption</b> is the recommended serverless plan for new apps: scale to zero, VNet support, per-function scaling, configurable instance size (512 MB, 2 GB, 4 GB), optional <b>always-ready</b> instances.',
    '<b>Linux Consumption</b> is being retired (announced for 2028); classic <b>Consumption</b> (Windows) is the older pay-per-use plan with a 5-minute default and 10-minute maximum timeout.',
    '<b>Premium (EP1–EP3)</b> has pre-warmed instances (no cold start), VNet, long runs and at least one always-running instance. You pay for capacity.',
    'A <b>scale controller</b> watches the trigger (queue length, request rate, partitions) and adds instances; <b>target-based scaling</b> makes this faster and more precise for queues and streams.',
    '<b>Total parallelism = instances x per-instance concurrency.</b> Set <code>maxConcurrentCalls</code>, <code>batchSize</code> and the maximum instance count to what your downstream can take.',
    'Every plan needs a <b>storage account</b> (<code>AzureWebJobsStorage</code>) for host state, leases, timers, queues and checkpoints. If it is unreachable, the app stops working. Use identity-based access.',
    'Cold start can be reduced (smaller packages, lazy init, always-ready or pre-warmed instances) but never fully removed on scale-to-zero.',
  ],
  read: [
    { h: 'Plans compared', p: `
      <table><tr><th>Plan</th><th>Scale to zero</th><th>Cold start</th><th>Timeout (default / max)</th><th>VNet</th><th>Billing</th></tr>
      <tr><td><b>Flex Consumption</b></td><td>Yes</td><td>Short; none with always-ready</td><td>30 min / very long (configurable)</td><td>Yes: VNet integration, private endpoints</td><td>Executions + GB-s (on demand); always-ready instances billed at a lower baseline + executions</td></tr>
      <tr><td><b>Premium EP1–EP3</b></td><td>No (1 instance minimum)</td><td>None on pre-warmed</td><td>30 min / unbounded (60 min guaranteed)</td><td>Yes</td><td>vCPU-seconds + GB-seconds of running instances</td></tr>
      <tr><td><b>Consumption</b> (Windows; Linux being retired)</td><td>Yes</td><td>Yes</td><td>5 min / 10 min</td><td>Windows: VNet integration limited, outbound only in some regions; no private-endpoint inbound</td><td>Executions + GB-s, 1M executions and 400,000 GB-s free</td></tr>
      <tr><td><b>Dedicated (App Service plan)</b></td><td>No</td><td>None (Always On)</td><td>30 min / unbounded</td><td>Yes</td><td>Plan instance hours (shared with other apps)</td></tr>
      <tr><td><b>Container Apps</b></td><td>Yes</td><td>Replica start</td><td>Container dependent</td><td>Environment VNet</td><td>ACA vCPU-s/GiB-s; you ship a Functions container</td></tr></table>
      <p>Pick Flex for new work, Premium for strict latency or very long/steady work, Dedicated only to reuse paid capacity, Container Apps if the rest of your estate lives there. Existing Consumption apps should be planned for migration to Flex.</p>` },
    { h: 'Flex Consumption in detail', p: `
      <ul>
        <li><b>Instance size</b>: 512 MB, 2,048 MB (default) or 4,096 MB per instance. Bigger instance = more memory and CPU but a higher GB-second cost per second.</li>
        <li><b>Per-instance concurrency</b>: how many executions one instance runs at once. HTTP default is 16 per instance; you can lower it (CPU heavy) or raise it (I/O bound). Other triggers use their own settings.</li>
        <li><b>Per-function scaling</b>: HTTP triggers, Durable triggers and Blob (Event Grid) triggers scale as groups; every other function scales independently, so a slow queue function does not starve a fast one.</li>
        <li><b>Always-ready instances</b>: you choose a number per trigger group (for example <code>http</code> = 1). They run continuously for a small baseline price and remove cold start for that group.</li>
        <li><b>Maximum instance count</b>: default 100, can be set from 40 to 1000 (subject to regional quota). Use it as a safety fuse.</li>
        <li><b>Networking</b>: VNet integration and private endpoints; deployment package sits in a blob container using the identity.</li>
        <li>Not supported: deployment slots (use separate apps or swap configurations in CI/CD), the polling blob trigger, Windows. Check the current limits page when planning.</li>
      </ul>` },
    { h: 'Scale controller and target-based scaling', p: `
      <p>On Consumption, Flex and Premium a <b>scale controller</b> monitors event sources and decides how many instances to run. It samples roughly every few seconds.</p>
      <ul>
        <li><b>HTTP</b>: scales on incoming concurrency; new instances are allocated at up to about one per second (Consumption) per function app group. Faster on Flex.</li>
        <li><b>Queues (Storage, Service Bus)</b>: scales on queue length and the age of the oldest message.</li>
        <li><b>Event Hubs, Cosmos DB</b>: one consumer per partition (or lease), so the maximum useful instances equals the number of partitions.</li>
        <li><b>Target-based scaling</b>: the controller computes <code>desired instances = events waiting / events per instance</code> and can add several instances in one step (up to four per cycle on Consumption/Premium, faster on Flex). Supported for Service Bus, Storage queues, Event Hubs, Cosmos DB and Kafka. Tune with <code>maxConcurrentCalls</code>, <code>batchSize</code> or <code>maxEventBatchSize</code> because "events per instance" comes from them.</li>
        <li>Scale in is slower than scale out (minutes) so you do not flap.</li>
      </ul>` },
    { h: 'Concurrency settings that protect your downstream', p: `
      <table><tr><th>Trigger</th><th>Setting in host.json</th><th>Default</th></tr>
      <tr><td>Service Bus</td><td><code>extensions.serviceBus.maxConcurrentCalls</code> (and <code>prefetchCount</code>)</td><td>16 per instance (sessions: <code>maxConcurrentSessions</code>)</td></tr>
      <tr><td>Storage queue</td><td><code>extensions.queues.batchSize</code> + <code>newBatchThreshold</code></td><td>16 + 8 = up to 24 parallel</td></tr>
      <tr><td>Event Hubs</td><td><code>extensions.eventHubs.maxEventBatchSize</code>, <code>prefetchCount</code>, <code>batchCheckpointFrequency</code></td><td>100 events per batch; one batch at a time per partition</td></tr>
      <tr><td>HTTP</td><td>Flex: per-instance concurrency setting; Consumption/Premium: <code>extensions.http.maxConcurrentRequests</code></td><td>Flex 16; others 100</td></tr></table>
      <p><b>Prefetch</b> pulls messages ahead into memory so the next one is ready; helpful for throughput, but prefetched messages are locked and can expire if your function is slow. Keep prefetch modest when processing is slow.</p>
      <p class="note"><b>Worked example.</b> A partner API allows 50 simultaneous calls. Set <code>maxConcurrentCalls: 5</code> and maximum instances 10 = 50 at worst. If you keep the default 16 x 100 instances you can send 1,600 calls and get throttled.</p>` },
    { h: 'Timeouts and cold start', p: `
      <ul>
        <li><b>functionTimeout</b> in host.json: Consumption default 5 min, max 10; Flex, Premium and Dedicated default 30 min and effectively unbounded on Premium/Dedicated (and configurable on Flex). The host kills an execution that exceeds it; the trigger then retries or poisons the message.</li>
        <li><b>HTTP</b>: regardless of plan the front end closes idle requests at about 230 seconds.</li>
        <li><b>Cold start</b> adds: allocate host, mount package, start worker, load dependencies, run your init. Typical: ~1–3 s Node/Python small apps, longer for big .NET/Java apps.</li>
      </ul>
      <p><b>How to reduce it:</b> (1) always-ready instances (Flex) or pre-warmed (Premium); (2) small packages and few imports; lazy-load heavy libraries; (3) run from package; (4) .NET ReadyToRun or Native AOT where supported; (5) keep startup free of network calls; (6) put user-facing HTTP on a plan with warm instances and workers on scale-to-zero.</p>` },
    { h: 'The storage account dependency', p: `
      <p><code>AzureWebJobsStorage</code> is used for: timer singleton locks, Event Hubs checkpoints, blob trigger receipts, Durable Functions state, queue poison messages, the host's own leases and key storage. Consequences:</p>
      <ul>
        <li><b>Storage down or blocked = functions stop</b> (host cannot get locks, triggers fail). Common causes: a firewall or private endpoint missing DNS, key rotation, deleted account.</li>
        <li>Use a <b>dedicated general-purpose v2 account</b> per function app (or per few), in the same region, with LRS/ZRS. Do not share it with busy application data.</li>
        <li><b>Identity-based</b>: set <code>AzureWebJobsStorage__accountName</code> (or <code>__blobServiceUri</code>, <code>__queueServiceUri</code>, <code>__tableServiceUri</code>) and give the app identity <i>Storage Blob Data Owner</i>, <i>Storage Queue Data Contributor</i>, and <i>Storage Table Data Contributor</i>. Then disable shared key access.</li>
        <li>Behind a VNet, add private endpoints for blob, queue and table (and file, if used on Premium/Dedicated with content share) and matching private DNS zones.</li>
      </ul>` },
    { h: 'Premium and Dedicated: when and how', p: `
      <ul>
        <li><b>Premium (Elastic Premium)</b>: sizes EP1 (1 vCPU, 3.5 GB), EP2 (2 vCPU, 7 GB), EP3 (4 vCPU, 14 GB). <b>Always-ready</b> instances (minimum) plus <b>pre-warmed</b> instances (default 1) that are already running to absorb the first burst. Plan can host many function apps. Supports deployment slots, VNet, private endpoints, long runs.</li>
        <li><b>Dedicated</b>: your function app is just another app on an App Service plan (Basic and up). Enable <b>Always On</b> or timers and queue triggers stop after idle. Scale by plan rules, not by events. Good when you already have spare capacity.</li>
        <li><b>Container Apps hosting</b>: deploy the Functions image (<code>mcr.microsoft.com/azure-functions/...</code> base) to a Container Apps environment; KEDA scales it, and you get Dapr, jobs and shared networking with other services. Use when the platform team standardises on Container Apps.</li>
      </ul>` },
  ],
  terms: [
    ['Flex Consumption', 'Serverless plan with per-function scaling, VNet support, choice of instance size and optional always-ready instances. Recommended for new apps.'],
    ['Premium plan (Elastic Premium)', 'Function plan with at least one always-running instance, pre-warmed instances, VNet and long timeouts; billed by instance resources.'],
    ['Consumption plan', 'Classic pay-per-execution plan; scales to zero; 5-minute default and 10-minute maximum timeout.'],
    ['Dedicated plan', 'Running Functions on an App Service plan; needs Always On; no event-based scaling.'],
    ['Scale controller', 'Service that watches triggers and decides how many instances to run.'],
    ['Target-based scaling', 'Scaling method that computes the needed instance count from events waiting and events per instance.'],
    ['Per-instance concurrency', 'How many executions one instance runs in parallel.'],
    ['Always-ready instance', 'Flex instance kept running to avoid cold start for a trigger group.'],
    ['Pre-warmed instance', 'Premium instance already started and idle, ready to take a burst.'],
    ['Prefetch', 'Messages fetched ahead of processing to reduce latency; they stay locked while waiting.'],
    ['AzureWebJobsStorage', 'App setting naming the storage account the host uses for state, locks and checkpoints.'],
    ['GB-second', 'Memory (GB) multiplied by execution time (seconds), the unit of Consumption/Flex billing.'],
    ['Maximum instance count', 'Cap on scale-out; protects downstream systems and your bill.'],
    ['Cold start', 'Extra delay when a new instance must be started for an execution.'],
  ],
  links: [
    ['Azure Functions hosting options', 'https://learn.microsoft.com/azure/azure-functions/functions-scale'],
    ['Flex Consumption plan hosting', 'https://learn.microsoft.com/azure/azure-functions/flex-consumption-plan'],
    ['Premium plan', 'https://learn.microsoft.com/azure/azure-functions/functions-premium-plan'],
    ['Event-driven scaling and target-based scaling', 'https://learn.microsoft.com/azure/azure-functions/functions-target-based-scaling'],
    ['Functions concurrency', 'https://learn.microsoft.com/azure/azure-functions/functions-concurrency'],
    ['Storage considerations for Functions', 'https://learn.microsoft.com/azure/azure-functions/storage-considerations'],
    ['Functions pricing', 'https://azure.microsoft.com/pricing/details/functions/'],
  ],

  arch: [
    {
      id: 'scaleout', title: 'Queue backlog and scale-out', vb: [360, 470],
      desc: 'An HTTP function enqueues orders; a queue function calls a partner API. The queue lives in the <b>function app\'s storage account</b>. Watch the backlog, the slots and what the partner does to throughput.',
      normal: 'Normal day: the queue stays almost empty and the partner API answers fast.',
      zones: [{ label: 'Function app (Flex Consumption)', x: 8, y: 76, w: 250, h: 252, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Clients', sub: 'web / partners', icon: '👥', x: 120, y: 36, kind: 'source', rate: 2,
          info: { what: 'Callers posting orders over HTTPS.' } },
        { id: 'http', label: 'HTTP function', sub: 'POST /orders', icon: 'ƒ', x: 120, y: 118, conc: 6, cap: 9,
          info: { what: 'Validates the order, enqueues it and answers <code>202</code> in milliseconds.', how: ['Flex: 16 concurrent requests per instance by default', 'Scales on request rate'], cost: 'Per execution and GB-second.', breaks: ['Cold start after idle', 'Returning 200 although the enqueue failed'] } },
        { id: 'q', label: 'Storage queue', sub: 'orders (host acct)', icon: '📬', x: 120, y: 200, kind: 'queue', queue: true, qmax: 40, cap: 30, maxDelivery: 5, lock: 1.2,
          info: { what: 'Buffer between the front door and the slow back office. Also the signal the scale controller reads.', how: ['visibilityTimeout 1 min', 'maxDequeueCount 5'], breaks: ['Storage firewall or DNS broken: enqueue and trigger both fail', 'Backlog grows when workers are slower than arrivals'], see: 'messaging' } },
        { id: 'worker', label: 'Queue function', sub: 'batch 16 / inst', icon: 'ƒ', x: 120, y: 282, conc: 6, cap: 4,
          info: { what: 'One execution per message. The scale controller adds instances when the queue is long or old; target-based scaling adds several at once.', how: ['<code>batchSize</code> 16, <code>newBatchThreshold</code> 8: up to about 24 parallel per instance', 'Lower these to protect the partner'], breaks: ['Swallowed exceptions lose orders', 'No client timeout: slots blocked until functionTimeout'] } },
        { id: 'partner', label: 'Partner API', sub: 'HTTPS, slow', icon: '🌐', x: 120, y: 364, kind: 'ext', conc: 4, cap: 4,
          info: { what: 'External or on-prem system. Often the real bottleneck and rate-limited.', breaks: ['429 throttling when too many instances call at once'] } },
        { id: 'done', label: 'Results', sub: 'Cosmos / SQL', icon: '🗄️', x: 120, y: 434, kind: 'store', conc: 10, cap: 20,
          info: { what: 'Stores the outcome by order ID (upsert).' } },
        { id: 'poison', label: 'Poison queue', sub: 'orders-poison', icon: '☠️', x: 300, y: 282, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Messages that failed 5 times. Alert on its length, fix, replay.', see: 'functions-ops' } },
      ],
      links: [
        { from: 'src', to: 'http', label: 'HTTPS' },
        { from: 'http', to: 'q', label: 'output binding' },
        { from: 'q', to: 'worker', label: 'trigger' },
        { from: 'worker', to: 'partner', sync: true, label: 'call' },
        { from: 'partner', to: 'done' },
        { from: 'q', to: 'poison', fail: true, label: 'after 5 fails', via: [[250, 200], [300, 200]] },
      ],
      scenarios: [
        { id: 'spike', label: 'Spike ×5', load: 5, desc: '<b>Traffic jumps 5×.</b> The HTTP function keeps accepting while the <b>queue fills</b>. In real life the scale controller notices the backlog and adds instances within seconds (target-based scaling), so the backlog drains; until then the queue is your buffer.' },
        { id: 'limit', label: 'Scale limit reached', load: 4, slow: { worker: 0.7 }, desc: '<b>Maximum instance count reached.</b> The worker side cannot grow any more (a fixed capacity here), so under sustained load the <b>backlog grows without end</b> and message age rises. Fix: raise the maximum if the partner can take it, otherwise accept a delay and tell users.' },
        { id: 'slow', label: 'Partner slow', slow: { partner: 0.15 }, desc: '<b>The partner API answers about 7× slower.</b> The calls are synchronous, so every slot waits; backlog builds even at normal load and runs risk hitting the timeout. Fix: client timeout, lower concurrency, circuit breaker.' },
        { id: 'storage', label: 'Storage unreachable', down: ['q'], desc: '<b>The host storage account is blocked</b> (firewall, DNS or key rotated). The HTTP function cannot enqueue (errors go back to callers) and the queue trigger cannot read. Timers, Event Hubs checkpoints and Durable state also stop. Check storage networking first.' },
      ],
    },
  ],

  flows: [
    {
      title: 'How the scale controller reacts', diagram: 'scaleout',
      steps: [
        { t: 'Work arrives', links: ['src>http', 'http>q'], d: '<p>Orders are accepted and enqueued. The queue length grows by the arrival rate minus the processing rate.</p>' },
        { t: 'The controller samples the queue', nodes: ['q'], d: '<p>Every few seconds the scale controller reads the queue length and the age of the oldest message. With <b>target-based scaling</b> it computes <code>desired = ceil(length / targetPerInstance)</code>, where target per instance comes from <code>batchSize</code> or <code>maxConcurrentCalls</code>.</p>' },
        { t: 'Instances are added', nodes: ['worker'], d: '<p>New hosts are allocated, the package is mounted, and each starts pulling messages. Each takes seconds. The number is capped by the <b>maximum instance count</b> and by regional quota.</p>' },
        { t: 'Parallelism multiplies', links: ['worker>partner'], d: '<p>Instances x per-instance concurrency decides how many calls hit the partner. If it is above what the partner allows, you get 429s and retries.</p>', warn: 'Always compute the worst case: max instances x concurrency.' },
        { t: 'Backlog drains, then scale in', nodes: ['q'], d: '<p>When the queue is empty for a while the controller removes instances (slower than scale out). On Flex/Consumption it can reach zero; the next message pays a cold start.</p>' },
        { t: 'Failures and poison', links: ['q>poison'], d: '<p>Messages that fail <code>maxDequeueCount</code> times go to the poison queue. Alert on that queue.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Hosting plans compared on the things that decide the choice.',
    cols: ['', 'Flex Consumption', 'Premium EP', 'Consumption', 'Dedicated', 'Container Apps'],
    rows: [
      ['Scale to zero', 'Yes', 'No', 'Yes', 'No', 'Yes'],
      ['Cold start', 'Low; none with always-ready', 'None (pre-warmed)', 'Yes', 'None', 'If min = 0'],
      ['Timeout default / max', '30 min / long', '30 min / unbounded', '5 / 10 min', '30 min / unbounded', 'Container'],
      ['Instance memory', '512 MB, 2 GB, 4 GB', '3.5 / 7 / 14 GB', 'Up to about 1.5 GB', 'Plan size', 'Container size'],
      ['VNet and private endpoints', 'Yes', 'Yes', 'Limited', 'Yes', 'Yes'],
      ['Deployment slots', 'No', 'Yes', 'Yes (Windows, few)', 'Yes', 'Revisions'],
      ['Max instances', '100 default, up to 1000', 'Up to 100', 'Windows 200, Linux 100', 'Up to 30', 'Rules, up to 1000'],
      ['Scaling driver', 'Scale controller, per function', 'Scale controller', 'Scale controller', 'Plan autoscale rules', 'KEDA'],
      ['Billing', 'Per use + always-ready baseline', 'Per instance resource-seconds', 'Per use', 'Per plan instance', 'Per vCPU-s / GiB-s'],
    ],
    best: [
      { name: 'Flex Consumption', when: 'New event-driven apps and APIs: VNet needed, spiky load, want to pay per use.' },
      { name: 'Premium', when: 'Constant load, strict latency, runs over 30 minutes, 14 GB memory, slots needed.' },
      { name: 'Consumption', when: 'Old, tiny, low-risk apps; migrate when you next touch them.' },
      { name: 'Dedicated', when: 'Already paying for an App Service plan with spare capacity.' },
      { name: 'Container Apps', when: 'Standardised container platform; need Dapr or sidecars.' },
    ],
  },
  decide: {
    title: 'Which hosting plan?', start: 'q1',
    nodes: {
      q1: { q: 'Do you already pay for an App Service plan with spare room and steady load?', a: [['Yes', 'rDed'], ['No', 'q2']] },
      q2: { q: 'Is your estate standardised on Container Apps and you ship containers?', a: [['Yes', 'rAca'], ['No', 'q3']] },
      q3: { q: 'Do runs exceed 30–60 minutes, need more than 4 GB per instance, or deployment slots?', a: [['Yes', 'rPrem'], ['No', 'q4']] },
      q4: { q: 'Must the first request never wait for a cold start (e.g. user-facing API at all hours)?', a: [['Yes', 'q5'], ['No', 'rFlex']] },
      q5: { q: 'Is traffic steady enough that one running instance is cheaper than pay-per-use?', a: [['Yes', 'rPrem'], ['No, spiky or low', 'rFlexAR']] },
      rDed: { r: 'Dedicated (App Service plan)', why: 'No extra cost; turn on Always On; scale with plan rules.' },
      rAca: { r: 'Functions on Container Apps', why: 'Same environment as your other services; KEDA scaling.' },
      rPrem: { r: 'Premium (EP1–EP3)', why: 'Pre-warmed instances, slots, VNet, long runs. At least one instance always billed.' },
      rFlex: { r: 'Flex Consumption', why: 'Pay per use, fast scaling, VNet. Default for new apps.' },
      rFlexAR: { r: 'Flex Consumption with always-ready instances', why: 'Warm HTTP path; everything else scales to zero.' },
    },
  },

  cost: {
    intro: 'Same workload on each plan. Consumption and Flex are <b>pay per use</b>; Premium and Dedicated are <b>pay for capacity</b>. Prices are approximate USD list prices; edit them. Flex assumes 2 GB instances and one execution per instance at a time (pessimistic for I/O work).',
    inputs: [
      { id: 'exec', label: 'Executions per month', min: 1e5, max: 5e8, val: 5e6, log: true, unit: '/month' },
      { id: 'ms', label: 'Average duration', min: 50, max: 30000, val: 500, log: true, unit: 'ms' },
      { id: 'mem', label: 'Memory used (Consumption)', min: 128, max: 1536, val: 256, unit: 'MB' },
      { id: 'ar', label: 'Always-ready instances (Flex)', min: 0, max: 5, val: 1, unit: '' },
    ],
    plans: [
      { name: 'Consumption', note: '1M executions + 400,000 GB-s free per month', items: [
        { label: 'Executions above 1M free', unit: 'million', price: 0.20, qty: v => Math.max(0, v.exec / 1e6 - 1) },
        { label: 'GB-seconds above 400,000 free', unit: 'GB-s', price: 0.000016, qty: v => Math.max(0, v.exec * v.ms / 1000 * v.mem / 1024 - 4e5) },
      ] },
      { name: 'Flex Consumption (on demand)', note: '250k executions + 100,000 GB-s free', items: [
        { label: 'Executions above 250k free', unit: 'million', price: 0.40, qty: v => Math.max(0, v.exec / 1e6 - 0.25) },
        { label: 'GB-seconds (2 GB instance)', unit: 'GB-s', price: 0.000026, qty: v => Math.max(0, v.exec * v.ms / 1000 * 2 - 1e5) },
      ] },
      { name: 'Flex with always-ready instances', note: 'warm instances cost a baseline; executions on them cost less per GB-s', items: [
        { label: 'Executions above 250k free', unit: 'million', price: 0.40, qty: v => Math.max(0, v.exec / 1e6 - 0.25) },
        { label: 'Always-ready baseline (2 GB x 730 h x count)', unit: 'GB-s', price: 0.000004, qty: v => v.ar * 2 * 730 * 3600 },
        { label: 'Execution GB-s (always-ready rate)', unit: 'GB-s', price: 0.000010, qty: v => v.exec * v.ms / 1000 * 2 },
      ] },
      { name: 'Premium EP1', note: 'about $0.22 per instance-hour; at least one running', items: [
        { label: 'EP1 instances', unit: 'instance-month', price: 160, qty: v => 1 + Math.floor(v.exec * v.ms / 1000 / (730 * 3600 * 8)) },
      ] },
      { name: 'Dedicated P1v3 (Linux)', note: 'about $125 per instance; free if capacity is already paid for', items: [
        { label: 'P1v3 instance', unit: 'instance-month', price: 125, qty: v => 1 },
      ] },
    ],
    tips: [
      'Below roughly 5M short executions a month the serverless plans cost cents; Premium never does.',
      'Slow code is expensive code on pay-per-use plans: GB-seconds scale with duration, including time spent waiting on a downstream call.',
      'Premium has a break-even: when the app is busy most of the day, a reserved or savings-plan Premium instance often beats on-demand execution charges.',
      'Always-ready instances cost a baseline but cut cold start for HTTP; use 1 for user-facing paths only.',
      'Also budget Application Insights ingestion and the host storage account; they often exceed the compute for small apps.',
      'Set a maximum instance count and a budget alert: a retry storm can otherwise scale to the limit and bill you.',
    ],
  },

  build: {
    intro: 'Create a Flex Consumption function app the production way: dedicated storage with identity access, an always-ready HTTP instance, a maximum instance count, concurrency limits and diagnostic settings.',
    arch: 'Storage (shared key off) → Flex plan FC1 → function app with system identity → host.json limits → autoscale cap and alert.',
    steps: [
      { t: 'Create the storage account and deployment container', d: 'Dedicated account; shared-key access disabled so only identities connect.',
        cli: 'az group create -n rg-fn-prod -l centralindia\naz storage account create -g rg-fn-prod -n stfnprod01 -l centralindia --sku Standard_ZRS \\\n  --allow-shared-key-access false --allow-blob-public-access false --min-tls-version TLS1_2\naz storage container create --account-name stfnprod01 -n app-package --auth-mode login',
        bicep: "resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {\n  name: 'stfnprod01'\n  location: resourceGroup().location\n  sku: { name: 'Standard_ZRS' }\n  kind: 'StorageV2'\n  properties: {\n    allowSharedKeyAccess: false\n    allowBlobPublicAccess: false\n    minimumTlsVersion: 'TLS1_2'\n  }\n}\n\nresource blob 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {\n  parent: st\n  name: 'default'\n}\n\nresource pkg 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {\n  parent: blob\n  name: 'app-package'\n}" },
      { t: 'Create the Flex Consumption app', d: 'Choose instance memory and a maximum instance count that your downstream can handle.',
        cli: 'az functionapp create -g rg-fn-prod -n func-orders-prod-01 \\\n  --flexconsumption-location centralindia --runtime python --runtime-version 3.11 \\\n  --storage-account stfnprod01 --instance-memory 2048 --maximum-instance-count 40\naz functionapp identity assign -g rg-fn-prod -n func-orders-prod-01',
        bicep: "resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {\n  name: 'asp-orders-flex'\n  location: resourceGroup().location\n  kind: 'functionapp'\n  sku: { name: 'FC1', tier: 'FlexConsumption' }\n  properties: { reserved: true }\n}\n\nresource fn 'Microsoft.Web/sites@2023-12-01' = {\n  name: 'func-orders-prod-01'\n  location: resourceGroup().location\n  kind: 'functionapp,linux'\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    serverFarmId: plan.id\n    httpsOnly: true\n    functionAppConfig: {\n      deployment: { storage: {\n        type: 'blobContainer'\n        value: '${st.properties.primaryEndpoints.blob}app-package'\n        authentication: { type: 'SystemAssignedIdentity' }\n      } }\n      scaleAndConcurrency: {\n        maximumInstanceCount: 40\n        instanceMemoryMB: 2048\n        alwaysReady: [ { name: 'http', instanceCount: 1 } ]\n      }\n      runtime: { name: 'python', version: '3.11' }\n    }\n  }\n}" },
      { t: 'Grant the identity storage roles and set identity-based connections', d: 'Host storage and your queue use the same pattern.',
        cli: 'PID=$(az functionapp identity show -g rg-fn-prod -n func-orders-prod-01 --query principalId -o tsv)\nST=$(az storage account show -g rg-fn-prod -n stfnprod01 --query id -o tsv)\nfor R in "Storage Blob Data Owner" "Storage Queue Data Contributor" "Storage Table Data Contributor"; do\n  az role assignment create --assignee-object-id $PID --assignee-principal-type ServicePrincipal --role "$R" --scope $ST\ndone\naz functionapp config appsettings set -g rg-fn-prod -n func-orders-prod-01 --settings \\\n  AzureWebJobsStorage__accountName=stfnprod01 OrdersStorage__queueServiceUri=https://stfnprod01.queue.core.windows.net' },
      { t: 'Tune concurrency in host.json', d: 'Match total parallelism to the partner API limit (here 40 x 8 = 320 worst case; lower if needed).',
        code: "{\n  \"version\": \"2.0\",\n  \"functionTimeout\": \"00:10:00\",\n  \"extensions\": {\n    \"queues\": { \"batchSize\": 8, \"newBatchThreshold\": 0, \"maxDequeueCount\": 5, \"visibilityTimeout\": \"00:01:00\" },\n    \"serviceBus\": { \"maxConcurrentCalls\": 8, \"prefetchCount\": 0 }\n  },\n  \"logging\": { \"applicationInsights\": { \"samplingSettings\": { \"isEnabled\": true, \"excludedTypes\": \"Request;Exception\" } } }\n}\n// newBatchThreshold 0 = a new batch only when the previous batch has finished: exactly 8 in parallel." },
      { t: 'Change scale settings later without redeploying', d: 'Adjust max instances and always-ready from the CLI as you learn.',
        cli: 'az functionapp scale config set -g rg-fn-prod -n func-orders-prod-01 --maximum-instance-count 60\naz functionapp scale config always-ready set -g rg-fn-prod -n func-orders-prod-01 --settings http=1\naz functionapp scale config show -g rg-fn-prod -n func-orders-prod-01' },
      { t: 'Alert on backlog and failures', d: 'Queue length (age), failed executions and the poison queue.',
        portal: '1. Application Insights → <b>Alerts → Create</b>: metric <b>Failed requests</b> or custom query on <code>exceptions</code>.\n2. Storage account (queue service) → alert on <b>Queue Message Count</b> &gt; your normal backlog for 15 minutes.\n3. Add an action group (mail / Teams / SMS).' },
    ],
    verify: [
      '<code>az functionapp scale config show</code> prints maximum instances 40 and always-ready <code>http: 1</code>.',
      'Send 5,000 messages: Live Metrics shows instances rising, then falling to zero after the queue drains.',
      'Blocking the storage account firewall makes the app fail visibly: you know what the symptom looks like before production does.',
      'No key appears in app settings: only account names and URIs.',
    ],
  },

  pitfalls: [
    { t: 'Scale-out overwhelms the downstream', symptom: 'Database or partner API returns 429/timeouts during a spike.', cause: 'Many instances x default concurrency = a few thousand simultaneous calls.', fix: 'Lower batchSize/maxConcurrentCalls and maximum instance count; retries with back-off.' },
    { t: 'Storage account firewall blocks the host', symptom: 'App shows 503 or "Function host is not running"; no timers or queues fire.', cause: 'Storage network rules or private endpoint DNS incomplete, or a rotated key.', fix: 'Allow the app\'s VNet, create blob/queue/table private endpoints with DNS zones, use identity-based connection.' },
    { t: 'Timeout kills long runs', symptom: 'Executions end at 5 or 10 minutes on Consumption; work repeats.', cause: 'Plan timeout limit, then queue redelivery.', fix: 'Move to Flex/Premium, split the work, or use Durable Functions.' },
    { t: 'Cold start surprises users', symptom: 'First request in the morning takes seconds.', cause: 'Scaled to zero.', fix: 'Always-ready (Flex) or pre-warmed (Premium); trim startup; keep heavy imports lazy.' },
    { t: 'Premium instance forgotten', symptom: 'Monthly bill of about $160 or more for a barely used app.', cause: 'Premium bills at least one instance continuously.', fix: 'Use Flex for light apps; delete unused Premium plans.' },
    { t: 'Dedicated plan without Always On', symptom: 'Timers and queue triggers stop after idle.', cause: 'App unloaded.', fix: 'Turn on Always On.' },
    { t: 'Shared storage account', symptom: 'Throttling and weird leases when many apps share one account.', cause: 'Several busy function apps and app data in the same account.', fix: 'One storage account per function app (or small group), separate from application data.' },
    { t: 'Prefetch with slow processing', symptom: 'MessageLockLost, duplicates.', cause: 'Many messages prefetched and locked while earlier ones are processed slowly.', fix: 'Lower prefetch, raise lock duration or enable lock renewal.' },
  ],

  checklist: [
    'Plan chosen with the cost calculator and written down (Flex by default).',
    'Maximum instance count set, with worst-case parallelism calculated against each downstream limit.',
    'Concurrency settings in host.json explicitly set, not left at defaults.',
    'Always-ready or pre-warmed instances only where cold start hurts users.',
    'Dedicated storage account, identity-based <code>AzureWebJobsStorage__*</code>, shared-key access disabled.',
    'Private endpoints and DNS for blob, queue and table if the storage account is locked down.',
    'Timeouts reviewed: functionTimeout, client timeouts, queue lock/visibility.',
    'Budget alert and Application Insights sampling configured.',
    'Plan for migrating remaining Consumption (especially Linux) apps to Flex.',
  ],
  quiz: [
    { q: 'Which plan is recommended for a new serverless app that needs VNet integration?', a: ['Linux Consumption', 'Flex Consumption', 'Free App Service', 'Classic Windows Consumption'], c: 1, why: 'Flex Consumption supports VNet and private endpoints and scales to zero.' },
    { q: 'What happens to Functions when the host storage account is unreachable?', a: ['Nothing, it is optional', 'The host cannot run triggers, timers and checkpoints properly: the app fails', 'Only logging stops', 'Only HTTP stops'], c: 1, why: 'AzureWebJobsStorage holds locks, checkpoints and queues.' },
    { q: 'Max instances 50, maxConcurrentCalls 16, partner allows 100 calls. Risk?', a: ['None', '800 parallel calls could exceed the limit', 'Too few calls', 'Storage throttling only'], c: 1, why: 'Total parallelism = instances x concurrency.' },
    { q: 'Consumption plan timeout maximum?', a: ['1 minute', '10 minutes', '30 minutes', 'Unlimited'], c: 1, why: 'Default 5, maximum 10 minutes.' },
    { q: 'How do you remove cold start for an HTTP function on Flex?', a: ['Raise memory', 'Configure always-ready instances', 'Switch to Free', 'Turn on slots'], c: 1, why: 'Always-ready instances run continuously for that trigger group.' },
    { q: 'What does target-based scaling use to decide the instance count?', a: ['CPU only', 'Events waiting divided by events per instance', 'A fixed schedule', 'The number of apps'], c: 1, why: 'It uses the backlog and your concurrency/batch settings.' },
    { q: 'Dedicated plan, timers stop after a quiet hour. Fix?', a: ['Move to Free', 'Enable Always On', 'Disable the storage account', 'Increase prefetch'], c: 1, why: 'Without Always On the app unloads.' },
  ],
});


BOOK.add({
  id: 'durable-functions', part: 5, order: 5, icon: '🎼', minutes: 40,
  title: 'Durable Functions',
  tagline: 'Workflows in code: orchestrators, activities, entities, patterns, replay and versioning.',
  summary: 'Durable Functions lets you write a <b>long-running, reliable workflow as ordinary code</b>. The framework saves every step in a store, so the workflow survives restarts, can wait days for a human, runs thousands of tasks in parallel, and retries failures. The price is a few strict rules: orchestrator code must be <b>deterministic</b> because it is replayed.',
  analogy: 'An orchestration is a <b>project manager with a perfect notebook</b>. The manager never does the work; they write "ask Ravi to check stock, then ask Meera to pack" and hand tasks (activities) to staff. After every answer they write it in the notebook. If the manager is sent home mid-project, a new manager reads the notebook from page one (replay), skips everything already done and carries on exactly where things stopped.',
  points: [
    'Three function types: <b>orchestrator</b> (the plan, deterministic), <b>activity</b> (the real work, any code), <b>entity</b> (a small named piece of state with operations, like a counter or a shopping cart).',
    'Core patterns: <b>chaining</b>, <b>fan-out/fan-in</b>, <b>async HTTP API</b> (202 + status URL), <b>monitor</b> (poll until done), <b>human interaction</b> (wait for an external event with a timeout), <b>eternal orchestration</b> (loop forever with <code>continue_as_new</code>).',
    'Orchestrators are <b>replayed from history</b>: no random numbers, current time, direct I/O, threads or non-durable timers in orchestrator code. Put those in activities.',
    'State lives in a <b>task hub</b> in a <b>storage provider</b>: Azure Storage (default), Netherite (high throughput), MSSQL (SQL), or the managed <b>Durable Task Scheduler</b>.',
    '<b>Retry policies</b> belong on activity and sub-orchestrator calls; <b>timeouts</b> are built with a durable timer racing the task.',
    'Changing orchestrator code while instances are running can break them: use <b>versioning</b> or side-by-side deployments.',
    'Keep activities <b>coarse enough</b>: every step costs storage transactions and adds latency of tens of milliseconds.',
  ],
  read: [
    { h: 'Why Durable instead of a queue and some state?', p: `
      <p>Plain functions are stateless and short. A real business process (approval, order fulfilment, onboarding) needs: several steps in order, waiting for people or callbacks, parallel branches, retries with delays and a record of progress. Hand-building that with queues and a state table works but is easy to get wrong. Durable Functions gives you the same guarantees as code you can read top to bottom.</p>
      <p>Alternatives: <b>Logic Apps</b> (visual workflows with hundreds of connectors) when the flow is mostly "call SaaS connectors"; <b>Service Bus</b> + sagas when you need cross-team messaging; Durable when the logic is real code with loops, conditions and parallelism.</p>` },
    { h: 'The three function types', p: `
      <ul>
        <li><b>Client function</b>: any normal trigger (HTTP, queue) that starts, queries, signals or terminates orchestrations through a durable client binding.</li>
        <li><b>Orchestrator function</b>: describes the workflow with <code>call_activity</code>, <code>call_sub_orchestrator</code>, <code>create_timer</code>, <code>wait_for_external_event</code>. It <b>unloads</b> while waiting, so waiting costs nothing, even for days.</li>
        <li><b>Activity function</b>: performs one unit of work. Input and output must be serialisable (JSON). Activities are at-least-once: make them idempotent.</li>
        <li><b>Entity function</b>: stateful object identified by name and key (for example <code>counter@store-42</code>). Operations are processed one at a time per entity, so no locks needed. Good for counters, rate limiters, aggregators, device state.</li>
      </ul>` },
    { h: 'Application patterns', p: `
      <table><tr><th>Pattern</th><th>Shape</th><th>Use for</th></tr>
      <tr><td>Function chaining</td><td>A → B → C, output of one is input of next</td><td>Order steps: validate, reserve, charge, notify</td></tr>
      <tr><td>Fan-out / fan-in</td><td>Start N tasks in parallel, <code>task_all</code>, aggregate</td><td>Process 500 files, query many APIs</td></tr>
      <tr><td>Async HTTP API</td><td>Start returns <code>202</code> + status URLs (<code>statusQueryGetUri</code>, <code>sendEventPostUri</code>, <code>terminatePostUri</code>)</td><td>Any HTTP call that takes longer than the 230 s limit</td></tr>
      <tr><td>Monitor</td><td>Loop: check condition, sleep with a durable timer, repeat until done or deadline</td><td>Wait until a vendor job finishes; flexible polling</td></tr>
      <tr><td>Human interaction</td><td>Send an approval request, then race <code>wait_for_external_event</code> against a timer; escalate on timeout</td><td>Approvals, KYC review, manual verification</td></tr>
      <tr><td>Eternal orchestration</td><td>Do work, wait, then <code>continue_as_new</code> to restart with fresh history</td><td>Periodic cleanup, long-lived subscriptions, aggregators</td></tr></table>` },
    { h: 'Replay and the determinism rules', p: `
      <p>Each time the orchestrator wakes up, the framework <b>runs your function from the top</b> and feeds it the saved results of completed steps. When the code reaches a step that is not yet in the history, it schedules it and stops. So the same code must always make the same decisions.</p>
      <ul>
        <li><b>Do not</b> use <code>datetime.now()</code>/<code>DateTime.UtcNow</code> (use <code>context.current_utc_datetime</code>), <code>uuid4</code>/<code>Guid.NewGuid</code> (use <code>context.new_uuid()</code>), random numbers, environment variables that can change, or read files, databases, queues or HTTP.</li>
        <li><b>Do not</b> use <code>sleep</code>, threads, <code>asyncio</code> I/O or raw <code>Task.Delay</code>. Use <code>create_timer</code>.</li>
        <li><b>Do</b> put all I/O in activities; branch only on data returned by activities or inputs.</li>
        <li><b>Logging</b> in orchestrators would repeat on every replay. Use the replay-safe logger or check <code>is_replaying</code>.</li>
        <li><b>History size</b>: each step adds events. Orchestrations with tens of thousands of steps get slow to replay; use sub-orchestrations or <code>continue_as_new</code>.</li>
      </ul>` },
    { h: 'Task hubs and storage providers', p: `
      <p>A <b>task hub</b> is the set of queues, tables/blobs (or SQL schema) holding the state of one app's orchestrations. Two apps must use different hub names (<code>hubName</code> in <code>host.json</code>) or they will steal each other's work.</p>
      <table><tr><th>Provider</th><th>What it is</th><th>Choose when</th></tr>
      <tr><td><b>Azure Storage</b> (default)</td><td>Queues (control + work-item), Tables (history, instances), Blobs (leases)</td><td>Most apps; simple and cheap; moderate throughput</td></tr>
      <tr><td><b>Netherite</b></td><td>Event Hubs + page blobs; very high throughput, low latency</td><td>Thousands of orchestrations per second</td></tr>
      <tr><td><b>MSSQL</b></td><td>Azure SQL / SQL Server schema</td><td>You already run SQL, want portability, backup and querying with SQL, or run outside Azure</td></tr>
      <tr><td><b>Durable Task Scheduler</b></td><td>Fully managed, purpose-built backend with a dashboard, built-in retention and higher throughput</td><td>You want the least operations and good tooling; check current regions and pricing</td></tr></table>
      <p>Clean up old instances: <code>purge</code> history after completion (retention policy), otherwise storage keeps growing.</p>` },
    { h: 'Retries, timeouts and error handling', p: `
      <ul>
        <li><b>Retry policy</b>: <code>call_activity_with_retry(name, retry_options, input)</code> with first retry interval, back-off coefficient, maximum interval and maximum attempts. Retries happen without re-running earlier steps.</li>
        <li><b>Exceptions</b> from an activity arrive in the orchestrator as a <code>TaskFailedError</code> / <code>TaskFailedException</code> you can catch and handle (compensate, notify, mark failed).</li>
        <li><b>Timeouts</b>: create a durable timer and use <code>task_any([activity_task, timer_task])</code>. If the timer wins, cancel it, then handle the timeout. Always cancel the unused timer or the orchestration waits for it.</li>
        <li><b>Compensation (saga)</b>: on failure of step 3, call undo activities for steps 2 and 1.</li>
        <li><b>Function timeout</b> still applies to each activity and each orchestrator replay (short); the orchestration as a whole can run for months.</li>
        <li><b>Concurrency</b>: <code>durableTask.maxConcurrentActivityFunctions</code> and <code>maxConcurrentOrchestratorFunctions</code> in host.json limit parallelism per instance.</li>
      </ul>` },
    { h: 'Versioning and deploying safely', p: `
      <p>If you change the orchestrator code (add, remove or reorder steps) while instances are mid-flight, the replay no longer matches the history and instances fail with non-deterministic errors. Options:</p>
      <ol>
        <li><b>Drain</b>: stop starting new instances, wait until old ones finish, then deploy. Fine for short orchestrations.</li>
        <li><b>Side-by-side</b>: deploy the new code as a new function app (or a new task hub name) and route new starts to it; the old app finishes the old instances.</li>
        <li><b>Built-in versioning</b>: set a version when starting an instance and branch on <code>context.version</code> in the orchestrator (supported in current Durable extension versions; check the docs for your language).</li>
        <li>Activities can change freely, as long as their input/output stay compatible with running orchestrations.</li>
      </ol>
      <p class="note">Never use Premium/Dedicated deployment slots and swap with running orchestrations unless the old and new slots use different task hubs. Both slots would process the same queues.</p>` },
  ],
  terms: [
    ['Orchestrator function', 'Deterministic function that describes a workflow and is replayed from history.'],
    ['Activity function', 'Function that performs one real unit of work called by an orchestrator.'],
    ['Entity function', 'Function that holds named, durable state and processes operations on it one at a time.'],
    ['Durable client', 'Binding that starts, queries, signals or terminates orchestration instances.'],
    ['Instance ID', 'Unique ID of an orchestration instance. Use a business key to make starts idempotent.'],
    ['Replay', 'Re-running orchestrator code from the top using stored results, to rebuild its state.'],
    ['Determinism', 'Orchestrator code making the same decisions every replay: no clocks, random, I/O.'],
    ['Task hub', 'The named storage (queues, tables, blobs or SQL schema) that holds the state of an app\'s orchestrations.'],
    ['Storage provider', 'The backend for the task hub: Azure Storage, Netherite, MSSQL or Durable Task Scheduler.'],
    ['Fan-out / fan-in', 'Run many activities in parallel and then aggregate their results.'],
    ['Durable timer', 'A timer stored in history; waiting costs nothing and survives restarts.'],
    ['External event', 'A named message sent to a waiting orchestration (for example "Approved").'],
    ['continue_as_new', 'Restarts an orchestration with new input and empty history; used for eternal workflows.'],
    ['Sub-orchestration', 'An orchestration started by another; useful to split big workflows and limit history size.'],
    ['Purge', 'Deleting the history of completed instances to control storage.'],
  ],
  links: [
    ['Durable Functions overview', 'https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-overview'],
    ['Orchestrator code constraints', 'https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-code-constraints'],
    ['Durable Functions storage providers', 'https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-storage-providers'],
    ['Error handling and compensation', 'https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-error-handling'],
    ['Orchestration versioning', 'https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-versioning'],
    ['Human interaction pattern', 'https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-phone-verification'],
    ['Durable Task Scheduler', 'https://learn.microsoft.com/azure/azure-functions/durable/durable-task-scheduler/durable-task-scheduler'],
  ],

  arch: [
    {
      id: 'orchestration', title: 'An orchestration and its activities', vb: [360, 520],
      desc: 'A client starts an orchestration. Messages move through the <b>control queue</b> and the <b>work-item queue</b> of the task hub. The orchestrator schedules an activity, which calls a partner API (with a retry policy) and stores the result.',
      normal: 'Normal day: instances start, activities run, results are stored.',
      zones: [{ label: 'Task hub (queues + history in Storage)', x: 8, y: 76, w: 240, h: 206, tone: 'net' }],
      nodes: [
        { id: 'start', label: 'HTTP starter', sub: 'start_new()', icon: '🚀', x: 128, y: 38, kind: 'source', rate: 0.8,
          info: { what: 'A normal function. It creates the orchestration with a business key as instance ID and returns <code>202</code> with a status URL.', how: ['<code>client.start_new(name, instance_id, input)</code>'], breaks: ['Random instance IDs allow duplicate runs when the caller retries'] } },
        { id: 'ctrl', label: 'Control queue', sub: 'orchestrator msgs', icon: '📬', x: 128, y: 114, kind: 'queue', queue: true, qmax: 30, cap: 30,
          info: { what: 'Holds messages for orchestrators: start, activity completed, timer fired, event raised. They are durable, so a restart loses nothing.', see: 'messaging' } },
        { id: 'orch', label: 'Orchestrator', sub: 'replayed', icon: '🎼', x: 128, y: 186, conc: 6, cap: 10,
          info: { what: 'Loads history, replays, schedules the next step, then unloads.', how: ['Deterministic code only', 'Uses <code>call_activity_with_retry</code>'], breaks: ['Non-deterministic code → replay fails after a deploy or restart'] } },
        { id: 'work', label: 'Work-item queue', sub: 'activity requests', icon: '📬', x: 128, y: 252, kind: 'queue', queue: true, qmax: 30, cap: 20,
          info: { what: 'Activity requests wait here for any available worker instance. Its length drives scale-out.' } },
        { id: 'act', label: 'Activity', sub: 'retry 3x', icon: 'ƒ', x: 128, y: 336, conc: 4, cap: 4, retries: 3, retryDelay: 0.8,
          info: { what: 'Real work: call an API, write a file. At-least-once, so idempotent.', how: ['Retry policy: first interval 5 s, back-off 2, max 3 attempts'], breaks: ['Timeout longer than functionTimeout', 'Non-idempotent side effects (double charge) when retried'] } },
        { id: 'api', label: 'Partner API', sub: 'external', icon: '🌐', x: 128, y: 410, kind: 'ext', conc: 4, cap: 4,
          info: { what: 'Slow or flaky dependency.' } },
        { id: 'store', label: 'Result store', sub: 'SQL / Blob', icon: '🗄️', x: 128, y: 480, kind: 'store', conc: 10, cap: 20,
          info: { what: 'Output of the activity. The orchestration status and output also live in the instances table.' } },
      ],
      links: [
        { from: 'start', to: 'ctrl', label: 'create' },
        { from: 'ctrl', to: 'orch' },
        { from: 'orch', to: 'work', label: 'schedule' },
        { from: 'work', to: 'act' },
        { from: 'act', to: 'api', sync: true, label: 'call' },
        { from: 'api', to: 'store' },
      ],
      scenarios: [
        { id: 'retry', label: 'Activity fails', down: ['api'], desc: '<b>The partner API is down.</b> The activity throws; the retry policy re-runs it (amber) after back-off, <b>without re-running earlier steps</b>. If every attempt fails the orchestrator receives the exception (red) and can compensate or mark the instance Failed.' },
        { id: 'restart', label: 'Worker restarts', down: ['orch'], desc: '<b>The host running the orchestrator restarts.</b> New starts wait in the <b>control queue</b> (durable). When a worker returns it reads the history, <b>replays</b> to the last completed step and continues. No progress is lost, nothing runs twice.' },
        { id: 'slow', label: 'Partner slow', slow: { api: 0.1 }, desc: '<b>Partner 10× slower.</b> Activities hold their slots; the work-item queue grows and the scale controller adds instances. Cap instances so the partner is not flooded.' },
        { id: 'burst', label: 'Many starts ×4', load: 4, desc: '<b>Four times more instances start.</b> The queues absorb the burst; orchestrators and activities scale out. Watch the work-item queue (activities are the slow part).' },
      ],
    },
  ],

  flows: [
    {
      title: 'One orchestration step by step (with replay)', diagram: 'orchestration',
      steps: [
        { t: 'Client starts an instance', links: ['start>ctrl'], d: '<p>The starter calls <code>start_new</code> with an instance ID such as the order number. A message and an "ExecutionStarted" event are written to the task hub. The caller immediately gets <code>202</code> and URLs for status, events and terminate.</p>', tip: 'Use a business key as instance ID: a second start with the same ID is detected.' },
        { t: 'Orchestrator runs until it needs a result', links: ['ctrl>orch'], d: '<p>The orchestrator function is triggered from the control queue, runs your code and reaches <code>call_activity</code>. It records "TaskScheduled" in history and returns. It is now unloaded and costs nothing.</p>' },
        { t: 'Activity request is queued', links: ['orch>work'], d: '<p>A message goes to the work-item queue. Any instance of the app can pick it up.</p>' },
        { t: 'Activity runs, calls the API', links: ['work>act', 'act>api'], d: '<p>The activity runs ordinary code. On exception, the result of the attempt is "TaskFailed" and the retry policy (if any) schedules a new attempt after the delay.</p>', warn: 'Retries may repeat side effects: use idempotency keys when calling external systems.' },
        { t: 'Result goes back as a message', links: ['api>store'], d: '<p>On success, a "TaskCompleted" event with the result is appended to history and a message is placed on the control queue.</p>' },
        { t: 'Replay: the orchestrator wakes again', links: ['ctrl>orch'], d: '<p>The orchestrator is triggered, loads history and <b>re-executes from the first line</b>. Completed calls return their saved results instantly (they are not run again). The code continues to the next step.</p>', tip: 'This is why orchestrator code must be deterministic.' },
        { t: 'Completion', nodes: ['orch'], d: '<p>The orchestrator returns a value. The instance becomes <b>Completed</b>, the output is saved and stays queryable until purged.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Durable Functions competes with other workflow tools. Pick on <b>who writes the flow</b> and <b>what it connects to</b>.',
    cols: ['', 'Durable Functions', 'Logic Apps Standard', 'Service Bus + plain functions', 'Azure Data Factory'],
    rows: [
      ['Authoring', 'Code (C#, Python, JS, Java, PowerShell)', 'Visual designer + code', 'Code and message design', 'Visual pipelines'],
      ['Best at', 'Complex logic, loops, parallelism, long waits', 'Connectors, B2B, quick integrations', 'Simple decoupled steps', 'Moving and transforming data'],
      ['State', 'Event-sourced history in task hub', 'Managed run history', 'You build it', 'Run history'],
      ['Human wait', 'External events + timers', 'Webhook / approval actions', 'You build it', 'Limited'],
      ['Cost shape', 'Functions + storage transactions', 'Per action (Consumption) or plan (Standard)', 'Per message + functions', 'Per activity run / DIU-hour'],
      ['Versioning pain', 'Real (determinism)', 'Low (versions of workflow)', 'Message contracts', 'Low'],
    ],
    best: [
      { name: 'Durable Functions', when: 'Developers own the process; logic has loops, parallel branches, long waits, compensation.' },
      { name: 'Logic Apps', when: 'Mostly connecting SaaS/ERP via connectors, with ops or analysts maintaining the flow.' },
      { name: 'Service Bus + functions', when: 'Two or three simple steps, each independently retried.' },
      { name: 'Data Factory', when: 'Bulk data copy and transformation on a schedule.' },
    ],
  },
  decide: {
    title: 'Do I need Durable Functions?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a single short step triggered by one event?', a: [['Yes', 'rPlain'], ['No, several steps, waits or parallel work', 'q2']] },
      q2: { q: 'Is the flow mostly calling connectors (Office 365, Salesforce, SAP) and maintained by non-developers?', a: [['Yes', 'rLogic'], ['No', 'q3']] },
      q3: { q: 'Does it need parallel fan-out, loops, human approval with timeout, or runs longer than a few minutes?', a: [['Yes', 'q4'], ['No, simple two steps', 'rSb']] },
      q4: { q: 'Do you need throughput of thousands of instances per second?', a: [['Yes', 'rNeth'], ['No', 'q5']] },
      q5: { q: 'Do you want a managed backend with a dashboard and minimal operations (and accept a newer service)?', a: [['Yes', 'rDts'], ['No', 'rDur']] },
      rPlain: { r: 'A plain function', why: 'No orchestration needed. Keep it simple.' },
      rLogic: { r: 'Logic Apps', why: 'Connectors and a designer; see the Logic Apps chapters.' },
      rSb: { r: 'Service Bus queues + functions', why: 'One queue per step with retries and DLQs.' },
      rNeth: { r: 'Durable Functions with Netherite', why: 'Event Hubs + page blobs for high throughput.' },
      rDts: { r: 'Durable Functions with Durable Task Scheduler', why: 'Managed backend, dashboard, less storage tuning.' },
      rDur: { r: 'Durable Functions with Azure Storage (default)', why: 'Simple, cheap, well understood. Start here.' },
    },
  },

  cost: {
    intro: 'Durable adds <b>state storage cost</b> on top of normal execution costs. With the Azure Storage provider every step costs a handful of queue, table and blob transactions. Compare backends (execution cost excluded, it is the same). Approximate prices; storage transactions about $0.40 per million for queues/tables on standard accounts.',
    inputs: [
      { id: 'orch', label: 'Orchestrations per day', min: 10, max: 1000000, val: 2000, log: true, unit: '/day' },
      { id: 'acts', label: 'Activities per orchestration', min: 1, max: 200, val: 8, unit: '' },
    ],
    plans: [
      { name: 'Azure Storage provider', note: 'about 10 transactions per orchestration + 8 per activity (approximate)', items: [
        { label: 'Storage transactions', unit: 'million', price: 0.40, qty: v => v.orch * 30 * (10 + 8 * v.acts) / 1e6 },
        { label: 'History storage (small)', unit: 'GB-month', price: 0.05, qty: v => Math.max(1, v.orch * 30 * (2 + v.acts) * 1e-6) },
      ] },
      { name: 'MSSQL provider (Azure SQL)', note: 'serverless/DTU database you may already have', items: [
        { label: 'Azure SQL S0 / small serverless', unit: 'month', price: 15, qty: v => 1 },
        { label: 'Larger tier when above 200k orchestrations/day', unit: 'month', price: 150, qty: v => v.orch > 200000 ? 1 : 0 },
      ] },
      { name: 'Netherite (Event Hubs + storage)', note: 'for very high throughput', items: [
        { label: 'Event Hubs Standard 1 TU', unit: 'month', price: 22, qty: v => 1 },
        { label: 'Storage page blobs and tables (small)', unit: 'month', price: 8, qty: v => 1 },
      ] },
    ],
    tips: [
      'Merge tiny activities. 50 activities that each do 20 ms of work cost far more in storage and latency than 5 coarser ones.',
      'Fan-out of 10,000 tiny items: batch them (100 items per activity) to keep history small and cost low.',
      'Purge history of completed instances after 30–90 days; storage and queries stay cheap.',
      'Use a dedicated storage account for the task hub, not the one holding your business data.',
      'Durable Task Scheduler is a managed, separately priced service. Check current pricing and compare for your volume.',
    ],
  },

  build: {
    intro: 'Build an order approval flow: validate, wait for human approval with a timeout, then fan out to ship items, with retries. Python v2 model.',
    arch: 'HTTP starter → orchestrator → activities (validate, ship per item) with retry → external event <code>Approved</code> raced against a 24-hour timer.',
    steps: [
      { t: 'Configure host.json for the task hub', d: 'A unique hub name per app and sane concurrency.',
        code: "{\n  \"version\": \"2.0\",\n  \"extensionBundle\": { \"id\": \"Microsoft.Azure.Functions.ExtensionBundle\", \"version\": \"[4.*, 5.0.0)\" },\n  \"extensions\": {\n    \"durableTask\": {\n      \"hubName\": \"OrdersHub\",\n      \"maxConcurrentActivityFunctions\": 10,\n      \"maxConcurrentOrchestratorFunctions\": 10\n    }\n  }\n}\n// MSSQL provider instead (needs the Durable SQL extension):\n// \"durableTask\": { \"storageProvider\": { \"type\": \"mssql\", \"connectionStringName\": \"SQLDB_Connection\" } }" },
      { t: 'Write the orchestrator and activities', d: 'Deterministic orchestrator; all I/O in activities; retry; approval with timeout; fan-out.',
        code: "# function_app.py\nimport json, logging, datetime\nimport azure.functions as func\nimport azure.durable_functions as df\n\napp = df.DFApp(http_auth_level=func.AuthLevel.FUNCTION)\n\n@app.route(route='orders/{id}/start', methods=['POST'])\n@app.durable_client_input(client_name='client')\nasync def start(req: func.HttpRequest, client):\n    order = req.get_json()\n    order['id'] = req.route_params['id']\n    iid = await client.start_new('order_orchestrator', instance_id=order['id'], client_input=order)\n    return client.create_check_status_response(req, iid)      # 202 + status URLs\n\n@app.orchestration_trigger(context_name='ctx')\ndef order_orchestrator(ctx: df.DurableOrchestrationContext):\n    order = ctx.get_input()\n    retry = df.RetryOptions(first_retry_interval_in_milliseconds=5000, max_number_of_attempts=3)\n    ok = yield ctx.call_activity_with_retry('validate', retry, order)\n    if not ok:\n        return 'rejected'\n    deadline = ctx.current_utc_datetime + datetime.timedelta(hours=24)   # never datetime.now()\n    approval = ctx.wait_for_external_event('Approved')\n    timeout = ctx.create_timer(deadline)\n    winner = yield ctx.task_any([approval, timeout])\n    if winner == timeout:\n        return 'expired'\n    timeout.cancel()                                           # always cancel the unused timer\n    tasks = [ctx.call_activity_with_retry('ship_item', retry, i) for i in order['items']]\n    results = yield ctx.task_all(tasks)                        # fan-in\n    return {'shipped': len(results)}\n\n@app.activity_trigger(input_name='order')\ndef validate(order: dict) -> bool:\n    return bool(order.get('items'))\n\n@app.activity_trigger(input_name='item')\ndef ship_item(item: dict) -> str:\n    logging.info('shipping %s', item)       # call the carrier API here; idempotent\n    return item['sku']" },
      { t: 'Start, query and approve', d: 'The status URL from the 202 response lets any caller poll. The approval comes in as an external event.',
        cli: 'curl -X POST "https://func-orders-dev-01.azurewebsites.net/api/orders/A-100/start?code=<key>" \\\n  -H "Content-Type: application/json" -d \'{"items":[{"sku":"X1"},{"sku":"X2"}]}\'\n# response contains statusQueryGetUri and sendEventPostUri\ncurl "<statusQueryGetUri>"\ncurl -X POST "<sendEventPostUri with {eventName} = Approved>" -H "Content-Type: application/json" -d "true"' },
      { t: 'Raise the approval from another function', d: 'A manager clicks "approve" in a web page; an HTTP function raises the event.',
        code: "@app.route(route='orders/{id}/approve', methods=['POST'])\n@app.durable_client_input(client_name='client')\nasync def approve(req: func.HttpRequest, client):\n    await client.raise_event(req.route_params['id'], 'Approved', True)\n    return func.HttpResponse(status_code=202)" },
      { t: 'Control the history and plan the deploy', d: 'Purge old data, and decide how you will deploy changes safely.',
        cli: '# Core Tools / REST (needs the system key): purge completed instances older than 90 days\ncurl -X DELETE "https://func-orders-dev-01.azurewebsites.net/runtime/webhooks/durabletask/instances?createdTimeFrom=2026-01-01T00:00:00Z&createdTimeTo=2026-09-01T00:00:00Z&runtimeStatus=Completed&code=<systemkey>"\n# Deploy rule: when orchestrator code changes shape, deploy a new app/hub name or drain first.' },
    ],
    verify: [
      'Start returns <code>202</code>; status shows <code>Running</code> while waiting for approval (no CPU cost while waiting).',
      'Raising <code>Approved</code> completes the run; shipping fans out and status becomes <code>Completed</code> with <code>shipped: 2</code>.',
      'Restart the function app mid-run: the instance continues after restart, no duplicate shipping.',
      'No approval within 24 h: status ends with <code>expired</code>.',
    ],
  },

  pitfalls: [
    { t: 'Non-deterministic orchestrator', symptom: 'Instances fail with "non-deterministic workflow detected".', cause: '<code>datetime.now()</code>, random, GUIDs, I/O or logging side effects in orchestrator code, or code changed under running instances.', fix: 'Use context APIs, move I/O to activities, version or drain before changes.' },
    { t: 'Activities too fine-grained', symptom: 'Huge storage bill and slow completion for large fan-outs.', cause: 'Thousands of tiny activities, each with queue and table operations.', fix: 'Batch items per activity; consider sub-orchestrators; consider Netherite or MSSQL for high volume.' },
    { t: 'Unbounded history', symptom: 'Replay gets slower each loop; orchestrator times out.', cause: 'A long loop or eternal workflow that never calls <code>continue_as_new</code>.', fix: 'Call <code>continue_as_new</code> periodically; split into sub-orchestrations.' },
    { t: 'Two apps share a task hub', symptom: 'Orchestrations run in the wrong app or throw missing-function errors.', cause: 'Same <code>hubName</code> and storage account.', fix: 'Unique hub name per app (and per slot or environment).' },
    { t: 'Timer never cancelled', symptom: 'Approved quickly, but the instance stays Running for 24 hours.', cause: 'The unused durable timer is still pending.', fix: '<code>timeout.cancel()</code> after the race.' },
    { t: 'Retries repeat side effects', symptom: 'Customers are charged or e-mailed twice.', cause: 'Activity is at-least-once and not idempotent.', fix: 'Idempotency key from instance ID + step; check before acting.' },
    { t: 'Blocking calls in the orchestrator', symptom: 'Orchestrator hangs or fails after waiting.', cause: '<code>time.sleep</code>, HTTP calls or database reads in orchestrator code.', fix: 'Use <code>create_timer</code> and activities.' },
    { t: 'History never purged', symptom: 'Storage grows; instance queries get slower.', cause: 'No retention process for completed instances.', fix: 'Scheduled purge function or provider retention settings.' },
  ],

  checklist: [
    'Orchestrator code reviewed against the determinism rules; unit tests replay it.',
    'All I/O is in activities, which are idempotent and have timeouts.',
    'Retry policies on activities that call external systems; compensation defined for partial failure.',
    'Business key used as instance ID; start endpoints return 202 with status URL.',
    'Unique <code>hubName</code> per app and environment; dedicated storage account.',
    'Purge/retention job for completed instances.',
    'Versioning strategy decided (drain, side-by-side, or built-in versioning).',
    'Concurrency limits set so activities do not flood downstream systems.',
    'Alerts on failed orchestrations and on stuck Running instances older than expected.',
  ],
  quiz: [
    { q: 'Why must orchestrator code be deterministic?', a: ['For speed', 'Because it is replayed from history and must make the same decisions', 'Because activities need it', 'Because of billing'], c: 1, why: 'On each wake-up the code re-runs; decisions must match the stored history.' },
    { q: 'Where do you call an HTTP API in a Durable workflow?', a: ['In the orchestrator', 'In an activity function', 'In host.json', 'In the starter only'], c: 1, why: 'Orchestrators must not perform I/O; activities do.' },
    { q: 'Which pattern gives a 202 response with a status URL?', a: ['Chaining', 'Async HTTP API', 'Entity', 'Eternal'], c: 1, why: 'The starter returns the check-status response so the caller can poll.' },
    { q: 'How do you wait for human approval with a deadline?', a: ['time.sleep(86400)', 'Race wait_for_external_event against a durable timer with task_any', 'A while loop calling the DB', 'A cron'], c: 1, why: 'Timers and external events are durable; sleep is not allowed.' },
    { q: 'What is continue_as_new for?', a: ['Retrying a failed activity', 'Restarting an orchestration with a clean history (eternal workflows)', 'Creating a new storage account', 'Migrating versions'], c: 1, why: 'It resets history so long loops do not grow without bound.' },
    { q: 'Two function apps use the same storage account and the default hub name. What happens?', a: ['Nothing', 'They may steal each other\'s work', 'Faster scaling', 'Automatic merge'], c: 1, why: 'Use a unique hubName per app.' },
    { q: 'You changed the order of activity calls in the orchestrator and deployed. Running instances fail. Why?', a: ['Storage full', 'The new code does not match history during replay', 'Timeouts', 'Cold start'], c: 1, why: 'Use versioning or drain before changing orchestrator shape.' },
  ],
});


BOOK.add({
  id: 'functions-ops', part: 5, order: 6, icon: '🛠️', minutes: 40,
  title: 'Functions in production',
  tagline: 'Security, private networking, monitoring, deployment, reliability and a failure runbook.',
  summary: 'Getting a function to run is the easy part. Production needs <b>real authentication</b> (not just a shared key), <b>identity-based access</b> to every dependency, <b>private networking</b> where the data is sensitive, <b>telemetry you can afford and read</b>, a <b>repeatable keyless deployment</b>, and a clear <b>runbook</b> for the ten failures that happen to everyone.',
  analogy: 'A function app in production is a <b>shop that opens every day</b>. Security is the lock and the staff ID badges (Entra auth, managed identity). Networking is the back door only staff may use (private endpoints, VNet). Monitoring is the CCTV and the till report (Application Insights). Deployment is the delivery truck that always follows the same route (CI/CD). Reliability is what you do when a delivery arrives damaged (retries, poison queue).',
  points: [
    '<b>Function keys are shared secrets, not user authentication.</b> For users and services use <b>Entra ID (Easy Auth)</b>; keep keys only for simple machine-to-machine webhooks.',
    'Use the <b>managed identity</b> for every dependency. App settings like <code>Conn__fullyQualifiedNamespace</code> or <code>Conn__serviceUri</code> make triggers and bindings identity-based. Secrets that must exist go in Key Vault references.',
    '<b>VNet integration</b> controls outbound traffic, a <b>private endpoint</b> controls inbound. A <b>NAT gateway</b> gives a fixed outbound IP for partners who allow-list.',
    'Set <b>log levels and sampling</b> in <code>host.json</code>. Unsampled Information logs on a busy app can cost more than the compute.',
    'Deploy with <b>zip deploy / run from package</b>, from <b>GitHub Actions with OIDC</b> (no secrets), and define the app in <b>Bicep</b>. Slots exist on Premium and Dedicated, not on Flex.',
    'Reliability = <b>retry + poison handling + idempotency + never swallow exceptions</b>.',
    'Know the troubleshooting order: <b>Diagnose and solve problems</b> → <b>Live Metrics / Log stream</b> → <b>Kudu</b> → <b>KQL in Application Insights</b>.',
  ],
  read: [
    { h: 'Authentication and authorisation', p: `
      <table><tr><th></th><th>Function / host keys</th><th>Entra ID (Easy Auth)</th></tr>
      <tr><td>What it is</td><td>Static shared secret in <code>x-functions-key</code> or <code>?code=</code></td><td>Platform-level authentication: validates a JWT before your code runs</td></tr>
      <tr><td>Identity of caller</td><td>None: anyone with the key</td><td>User or app identity, claims (roles, scopes) in headers <code>X-MS-CLIENT-PRINCIPAL</code></td></tr>
      <tr><td>Rotation</td><td>Manual</td><td>Tokens expire automatically</td></tr>
      <tr><td>Use for</td><td>Simple webhook where the caller cannot do OAuth; dev/test</td><td>APIs called by users, SPAs, other Azure services with managed identity</td></tr></table>
      <ul>
        <li>Enable <b>Authentication</b> on the function app with the Microsoft identity provider, set <b>Return 401</b> for unauthenticated requests (APIs should not redirect to a login page), restrict allowed <b>audiences</b> and optionally allowed client apps.</li>
        <li>Then set function <code>authLevel</code> to <code>anonymous</code>: the platform already authenticated the caller. Do authorisation in code (check roles/scopes) or with an API Management policy.</li>
        <li>Keep <b>keys</b> secret in Key Vault, rotate on a schedule, never put the master/host key in front-end code.</li>
        <li>Put <b>API Management</b> or <b>Front Door/Application Gateway with WAF</b> in front of public APIs for throttling, validation and WAF rules.</li>
      </ul>` },
    { h: 'Managed identity and identity-based connections', p: `
      <p>Turn on the <b>system-assigned</b> identity (or attach a <b>user-assigned</b> one shared by several apps or slots). Grant least-privilege data roles on each resource. Then set app settings using the connection-name prefix:</p>
      <table><tr><th>Service</th><th>Setting</th><th>Role</th></tr>
      <tr><td>Host storage</td><td><code>AzureWebJobsStorage__accountName</code></td><td>Storage Blob Data Owner, Queue Data Contributor, Table Data Contributor</td></tr>
      <tr><td>Storage queue / blob</td><td><code>Conn__queueServiceUri</code>, <code>Conn__blobServiceUri</code> (or <code>__serviceUri</code> for some SDKs)</td><td>Storage Queue Data Contributor / Blob Data Contributor</td></tr>
      <tr><td>Service Bus</td><td><code>Conn__fullyQualifiedNamespace</code></td><td>Azure Service Bus Data Receiver / Sender</td></tr>
      <tr><td>Event Hubs</td><td><code>Conn__fullyQualifiedNamespace</code></td><td>Azure Event Hubs Data Receiver / Sender</td></tr>
      <tr><td>Cosmos DB</td><td><code>Conn__accountEndpoint</code></td><td>Cosmos DB data-plane role (SQL role assignment, not Azure RBAC)</td></tr>
      <tr><td>Azure SQL</td><td>Connection string with <code>Authentication=Active Directory Managed Identity</code></td><td>Contained database user for the identity</td></tr></table>
      <p>For secrets you cannot avoid (partner API key), use a <b>Key Vault reference</b>: <code>@Microsoft.KeyVault(SecretUri=https://kv-orders-prod.vault.azure.net/secrets/PartnerKey/)</code>, with the identity granted <i>Key Vault Secrets User</i>. Rotated secrets are picked up automatically after the refresh interval.</p>` },
    { h: 'Networking: inbound, outbound and fixed IP', p: `
      <ul>
        <li><b>Inbound</b>: <b>access restrictions</b> (allow lists of IPs, service tags or subnets) for simple cases; <b>private endpoint</b> (group <code>sites</code>) plus <code>privatelink.azurewebsites.net</code> DNS for fully private APIs; then turn off public network access. Premium, Dedicated and Flex support private endpoints.</li>
        <li><b>Outbound</b>: <b>VNet integration</b> into a delegated subnet. Flex Consumption: delegate to <code>Microsoft.App/environments</code>. Premium/Dedicated: <code>Microsoft.Web/serverFarms</code>. Route all traffic (<code>vnetRouteAllEnabled</code>) so private DNS and firewall rules apply.</li>
        <li><b>Fixed outbound IP</b>: attach a <b>NAT gateway</b> (with a public IP or prefix) to the integration subnet. All outbound internet calls leave from those IPs, which partners can allow-list. Without it, outbound IPs are a shared pool that can change.</li>
        <li><b>Dependencies</b>: create private endpoints and private DNS zones for Storage (blob, queue, table, file), Key Vault, SQL, Service Bus. Missing DNS zone link = "host not running" or name-resolution errors, the number one networking failure.</li>
      </ul>
      <p class="note">Private networking is not free: each private endpoint is about $7 per month plus data, and a NAT gateway about $32 per month plus data. Use it where the data demands it.</p>` },
    { h: 'Monitoring with Application Insights', p: `
      <ul>
        <li><b>Workspace-based Application Insights</b> connected to the function app (<code>APPLICATIONINSIGHTS_CONNECTION_STRING</code>). Telemetry lands in Log Analytics tables <code>requests</code>, <code>traces</code>, <code>exceptions</code>, <code>dependencies</code>.</li>
        <li><b>Sampling</b>: the host samples by default (about 20 items per second per instance). Exclude <code>Exception</code> and <code>Request</code> from sampling if you must see every failure; use <code>samplingSettings.excludedTypes</code>.</li>
        <li><b>Log levels</b> in host.json <code>logging.logLevel</code>: <code>default</code> Warning in production, <code>Function</code> Information, <code>Host.Results</code> Information (per-execution result), <code>Host.Aggregator</code> Trace (summary counts), and noisy libraries at Warning.</li>
        <li><b>Custom dimensions</b>: use structured logging, e.g. <code>logging.info('order processed', extra={'orderId': id})</code> (Python) or <code>logger.LogInformation("Order {OrderId}", id)</code> (.NET). Then query <code>customDimensions.prop__orderId</code> or <code>customDimensions['prop__OrderId']</code>.</li>
        <li><b>Correlation</b>: every trigger gets an <code>operation_Id</code>. Dependencies and traces in that execution share it; with distributed tracing you can follow a message across functions and services.</li>
        <li><b>Alerts</b>: failed requests, exceptions count, queue backlog age, poison queue length, Durable instances stuck, availability test on <code>/api/health</code>.</li>
      </ul>` },
    { h: 'Deployment', p: `
      <ul>
        <li><b>Zip deploy with run from package</b>: the app runs from a read-only package; deployments are atomic. Flex uses a blob container with identity authentication for the package.</li>
        <li><b>GitHub Actions with OIDC</b>: create an Entra app registration (or user-assigned identity) with a <b>federated credential</b> for your repo and branch; the workflow uses <code>azure/login@v2</code> with client, tenant and subscription IDs and <code>permissions: id-token: write</code>. No stored secrets. Then <code>Azure/functions-action@v1</code> deploys the package. Give the identity <i>Website Contributor</i> (or a custom role) on the function app only.</li>
        <li><b>Slots</b> (Premium and Dedicated): deploy to staging, check, swap. Slot settings for environment-specific values. With Durable Functions use different task hubs per slot. Flex has no slots: use blue/green apps or traffic management at Front Door.</li>
        <li><b>Configuration as code</b>: Bicep or Terraform for the plan, app, storage, identity, role assignments, private endpoints and app settings; code deployment separate from infrastructure.</li>
        <li>Build in CI (restore, test, package), deploy the <b>same artefact</b> to dev, test, prod.</li>
      </ul>` },
    { h: 'Reliability: retries, poison, idempotency', p: `
      <ul>
        <li><b>Let exceptions escape</b> for queue and Service Bus triggers. Never <code>catch</code> and return normally unless you intentionally dead-letter with a reason.</li>
        <li><b>Retry policy</b> in host.json for triggers without built-in retry (timer, Event Hubs, Cosmos): <code>"retry": {"strategy": "exponentialBackoff", "maxRetryCount": 5, "minimumInterval": "00:00:05", "maximumInterval": "00:15:00"}</code>. HTTP triggers do not retry: the caller does.</li>
        <li><b>Poison messages</b>: Storage queue → <code>-poison</code>; Service Bus → DLQ. Alert, inspect, fix, replay. Event Hubs has none: write bad events to a "dead-letter" blob yourself.</li>
        <li><b>Idempotency</b>: derive a key from the message (order ID), upsert, or record processed IDs. Needed because everything is at-least-once.</li>
        <li><b>Downstream protection</b>: timeouts, circuit breaker (Polly / pybreaker), bulkhead via concurrency limits, back-off with jitter.</li>
      </ul>` },
    { h: 'Health checks and runtime upgrades', p: `
      <ul>
        <li><b>Health check feature</b> (Premium and Dedicated): set a path; unhealthy instances leave rotation and are replaced. On Flex/Consumption, add a simple <code>/api/health</code> HTTP function and an <b>availability test</b> in Application Insights, because there is nothing to reroute at zero instances.</li>
        <li>The host version is <code>FUNCTIONS_EXTENSION_VERSION = ~4</code>. Earlier host versions (1.x–3.x) are retired; stay on v4 and let the platform apply minor updates. <b>Pin</b> the language version (for example Python 3.11) and upgrade deliberately.</li>
        <li><b>Language end-of-support</b>: each Node/Python/Java/.NET/PowerShell version has a date on the supported-languages page. Put the date in your backlog 6 months ahead; upgrade in a test app or slot first; run tests; promote.</li>
        <li>Review extension bundle ranges (<code>[4.*, 5.0.0)</code>) and package updates monthly.</li>
      </ul>` },
    { h: 'Troubleshooting flow and common failures', p: `
      <p><b>Order of attack:</b> (1) Portal → Function App → <b>Diagnose and solve problems</b> → "Function App Down or Reporting Errors" (it already checks storage, config, deployments). (2) <b>Log stream</b> / <b>Live Metrics</b> for what is happening now. (3) Invocations/Monitor tab per function. (4) <b>Kudu</b> (<code>https://&lt;app&gt;.scm.azurewebsites.net</code>): files, <code>/home/LogFiles</code>, environment variables, console. (5) KQL in Application Insights for history.</p>
      <table><tr><th>Symptom</th><th>Likely cause</th><th>Action</th></tr>
      <tr><td>"Function host is not running" / 503</td><td>Storage unreachable, bad setting, failed startup</td><td>Check <code>AzureWebJobsStorage</code>, firewall/DNS, identity roles, log stream</td></tr>
      <tr><td>Timer did not fire</td><td>App stopped / scaled to zero / UTC confusion / lease problem</td><td>Check Invocations, time zone, Always On / always-ready</td></tr>
      <tr><td>Queue backlog grows</td><td>Max instances reached, slow downstream, concurrency too low, host stopped</td><td>Look at instance count, dependency duration, <code>maxConcurrentCalls</code></td></tr>
      <tr><td>401 / 403 from the function</td><td>Easy Auth audience/issuer mismatch; missing role; key missing</td><td>Decode the token (<code>aud</code>, <code>iss</code>, <code>roles</code>) and compare with auth settings</td></tr>
      <tr><td>Cannot reach SQL/Key Vault/Storage after adding private endpoints</td><td>DNS zone not linked, route-all off, NSG/firewall</td><td><code>nslookup</code> from Kudu console; link private DNS zone to the VNet</td></tr>
      <tr><td>Key Vault reference shows red</td><td>No permission, firewall, wrong URI/identity</td><td>Fix role/identity; use <code>keyVaultReferenceIdentity</code> for user-assigned</td></tr>
      <tr><td>Deployment succeeded but old code runs</td><td>Run-from-package not updated, wrong slot, cached app</td><td>Restart, check package URL/settings, check slot</td></tr>
      <tr><td>Cost spike</td><td>Retry storm, telemetry volume, infinite loop trigger</td><td>Cap instances, sample logs, fix poison loop</td></tr></table>` },
  ],
  terms: [
    ['Easy Auth', 'App Service / Functions built-in authentication (Entra ID and others) that validates tokens before your code runs.'],
    ['Function key / host key', 'Shared secret authorising HTTP calls to one function or the whole app.'],
    ['Identity-based connection', 'Trigger/binding connection configured with a name prefix and an endpoint, authenticated by managed identity instead of a key.'],
    ['Key Vault reference', 'App setting resolved from Key Vault at runtime using the app\'s identity.'],
    ['VNet integration', 'Outbound connectivity from the app into a delegated subnet.'],
    ['Private endpoint', 'A private IP for inbound access to the app (or to a dependency) via Private Link.'],
    ['NAT gateway', 'Gives a subnet fixed outbound public IP addresses.'],
    ['Access restriction', 'Allow/deny rules by IP, service tag or subnet for inbound traffic.'],
    ['Application Insights sampling', 'Keeping only a percentage of telemetry to control volume and cost.'],
    ['operation_Id', 'Correlation ID shared by all telemetry of one execution or request chain.'],
    ['Run from package', 'Mounting a deployment zip read-only so deployments are atomic.'],
    ['OIDC federation', 'CI system exchanges its own short-lived token for an Azure token; no stored secret.'],
    ['Kudu (SCM)', 'Management site for logs, files, console and deployments.'],
    ['Poison message', 'A message that always fails and is parked after the maximum attempts.'],
    ['Availability test', 'Synthetic probe in Application Insights that calls a URL from several regions.'],
  ],
  links: [
    ['Secure Azure Functions', 'https://learn.microsoft.com/azure/azure-functions/security-concepts'],
    ['Authentication in App Service and Functions', 'https://learn.microsoft.com/azure/app-service/overview-authentication-authorization'],
    ['Identity-based connections', 'https://learn.microsoft.com/azure/azure-functions/functions-reference#configure-an-identity-based-connection'],
    ['Functions networking options', 'https://learn.microsoft.com/azure/azure-functions/functions-networking-options'],
    ['Monitor Azure Functions', 'https://learn.microsoft.com/azure/azure-functions/functions-monitoring'],
    ['Continuous delivery with GitHub Actions', 'https://learn.microsoft.com/azure/azure-functions/functions-how-to-github-actions'],
    ['Error handling and retries', 'https://learn.microsoft.com/azure/azure-functions/functions-bindings-error-pages'],
    ['Diagnose and solve problems', 'https://learn.microsoft.com/azure/app-service/overview-diagnostics'],
  ],

  arch: [
    {
      id: 'secure', title: 'Secure request path', vb: [360, 480],
      desc: 'A client calls the API through <b>Application Gateway with WAF</b>. <b>Easy Auth</b> validates the Entra token. The function reaches SQL through a <b>private endpoint</b> and an external partner through a <b>NAT gateway</b> with a fixed IP.',
      normal: 'Normal day: requests are authenticated and reach SQL or the partner.',
      zones: [{ label: 'VNet · function app integrated', x: 8, y: 214, w: 344, h: 148, tone: 'net' }],
      nodes: [
        { id: 'client', label: 'Client', sub: 'SPA / service', icon: '👥', x: 180, y: 36, kind: 'source', rate: 1.5,
          info: { what: 'A browser app or another service. It obtains an Entra access token and calls the API with <code>Authorization: Bearer</code>.', see: 'entra-id' } },
        { id: 'agw', label: 'App Gateway', sub: 'WAF', icon: '🛡️', x: 180, y: 104, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Public entry with web application firewall, TLS and routing. Sends to the function app over the private path.', see: 'front-door-appgw', breaks: ['Backend health probe failing: 502 for everyone', 'WAF rule false positive blocks valid calls'] } },
        { id: 'auth', label: 'Easy Auth', sub: 'validate token', icon: '🔑', x: 180, y: 172, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Platform middleware on the function app. Validates issuer, audience and signature, then forwards the call with identity headers.', how: ['Unauthenticated: 401', 'Wrong audience: 401', 'Role check in code or APIM'], breaks: ['Audience mismatch after changing the app registration', 'Identity provider outage: no new tokens validated'], see: 'entra-id' } },
        { id: 'fn', label: 'Function app', sub: 'private endpoint in', icon: 'ƒ', x: 180, y: 246, conc: 8, cap: 8, w: 110,
          info: { what: 'Runs your code. Inbound is a private endpoint; outbound goes through VNet integration with route-all on.', how: ['Managed identity for SQL, Key Vault, Service Bus', 'Application Insights for traces'], breaks: ['App setting still points to a public host name'], see: 'vnet' } },
        { id: 'pe', label: 'SQL private EP', sub: 'privatelink DNS', icon: '🔒', x: 90, y: 322, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Private IP in the VNet for Azure SQL. Name resolution must return the private IP through the private DNS zone.', breaks: ['Private DNS zone not linked to the VNet: name resolves to public IP and is blocked'], see: 'private-access' } },
        { id: 'nat', label: 'NAT gateway', sub: 'fixed out IP', icon: '🌍', x: 270, y: 322, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Gives all internet-bound traffic from the integration subnet the same public IP(s). The partner allow-lists them.', cost: 'About $32 per month plus about $0.045 per GB processed.', breaks: ['Public IP replaced: partner allow-list breaks'] } },
        { id: 'sql', label: 'Azure SQL', sub: 'orders', icon: '🗄️', x: 90, y: 410, kind: 'store', conc: 6, cap: 8,
          info: { what: 'Database reached by managed identity, public access disabled.', see: 'sql' } },
        { id: 'partner', label: 'Partner API', sub: 'allow-listed IP', icon: '🌐', x: 270, y: 410, kind: 'ext', conc: 4, cap: 5,
          info: { what: 'External system accepting calls only from the NAT gateway IP.' } },
      ],
      links: [
        { from: 'client', to: 'agw', label: 'HTTPS + JWT' },
        { from: 'agw', to: 'auth', label: 'private' },
        { from: 'auth', to: 'fn', label: 'identity' },
        { from: 'fn', to: 'pe', w: 6, sync: true, label: 'SQL', at: 0.5 },
        { from: 'fn', to: 'nat', w: 4, sync: true, label: 'HTTPS', at: 0.5 },
        { from: 'pe', to: 'sql', sync: true },
        { from: 'nat', to: 'partner', sync: true },
      ],
      scenarios: [
        { id: 'auth', label: 'Auth broken', down: ['auth'], desc: '<b>Token validation fails</b> (audience changed, identity provider problem). Every call is rejected with 401 before the function code runs (red). Look at the token claims and the Authentication settings, not at the code.' },
        { id: 'dns', label: 'Private DNS wrong', down: ['pe'], desc: '<b>The private DNS zone is not linked.</b> SQL resolves to its public IP, which is firewalled, so every database call fails. Calls to the partner still work. Fix the zone link and flush DNS.' },
        { id: 'nat', label: 'Partner blocks IP', down: ['partner'], desc: '<b>The partner no longer accepts our IP</b> (allow-list lost or NAT IP changed). Partner calls fail while SQL calls still succeed. Keep the NAT public IP as a fixed resource and tell the partner before any change.' },
        { id: 'burst', label: 'Traffic ×4', load: 4, desc: '<b>Four times the calls.</b> Security components are fast; the function and SQL are the bottleneck. Cap instances to protect SQL; return 429 early rather than queueing forever.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A secured call, hop by hop', diagram: 'secure',
      steps: [
        { t: 'The client gets a token', links: ['client>agw'], d: '<p>The client signs in (or uses its managed identity or client credentials) and obtains an access token whose <code>aud</code> is the API\'s application ID URI. It calls the public Application Gateway with the token.</p>' },
        { t: 'WAF and routing', links: ['agw>auth'], d: '<p>The gateway terminates TLS, applies WAF rules and forwards to the function app over a private endpoint, with a backend health probe on <code>/api/health</code>.</p>' },
        { t: 'Easy Auth validates the token', links: ['auth>fn'], d: '<p>Before your code runs, the platform checks signature, issuer, audience, expiry. Invalid → <b>401</b>. Valid → your function receives <code>X-MS-CLIENT-PRINCIPAL</code> headers.</p>', tip: 'Authorisation (roles, scopes) is still your job.' },
        { t: 'Function uses its managed identity for SQL', links: ['fn>pe', 'pe>sql'], d: '<p>The function acquires a token for Azure SQL with its identity. DNS resolves the SQL name to a private IP via the private DNS zone; traffic stays on the VNet.</p>' },
        { t: 'Outbound internet via NAT gateway', links: ['fn>nat', 'nat>partner'], d: '<p>Calls to the partner leave through the NAT gateway so they always come from the same public IP.</p>' },
        { t: 'Everything is traced', nodes: ['fn'], d: '<p>Request, dependency calls and logs share an <code>operation_Id</code> in Application Insights. A failed SQL call shows as a dependency with duration and result code.</p>' },
      ],
    },
  ],

  options: {
    intro: 'How to protect a function endpoint, from simplest to strongest.',
    cols: ['', 'Function key', 'Access restrictions (IP)', 'Easy Auth (Entra)', 'APIM in front', 'Private endpoint + WAF'],
    rows: [
      ['Who can call', 'Anyone with the key', 'Listed IPs/subnets', 'Authenticated identities', 'Subscribed clients with policies', 'Only inside the network or via gateway'],
      ['Identity known', 'No', 'No', 'Yes (claims)', 'Yes', 'Depends on other layers'],
      ['Rotation / upkeep', 'Manual keys', 'IP lists change', 'Tokens expire', 'Policies, keys', 'DNS and network design'],
      ['Extra cost', 'None', 'None', 'None', 'APIM tier', 'Gateway + private endpoints'],
      ['Good for', 'Dev, simple webhooks', 'Partner with a fixed IP', 'Users and service APIs', 'Public APIs needing throttling', 'Regulated or internal data'],
    ],
    best: [
      { name: 'Easy Auth', when: 'Default for user and service APIs. No code and no shared secret.' },
      { name: 'Function key', when: 'Webhooks from tools that cannot do OAuth; combine with IP restrictions.' },
      { name: 'Access restrictions', when: 'Cheap extra layer; partner calls from known IP ranges.' },
      { name: 'APIM', when: 'Public API with products, quotas, versions and transformation.' },
      { name: 'Private endpoint + WAF', when: 'Internal or regulated workloads; defence in depth.' },
    ],
  },
  decide: {
    title: 'How should this function be secured?', start: 'q1',
    nodes: {
      q1: { q: 'Is the endpoint called from the public internet?', a: [['Yes', 'q2'], ['No, only from inside our network', 'q5']] },
      q2: { q: 'Can the caller get an Entra ID token (user sign-in or app / managed identity)?', a: [['Yes', 'q3'], ['No, a legacy tool sends a webhook', 'rKeyIp']] },
      q3: { q: 'Do you need quotas, products, versioning or request transformation for many consumers?', a: [['Yes', 'rApim'], ['No', 'rEasy']] },
      q5: { q: 'Is the data regulated or must never leave the private network?', a: [['Yes', 'rPrivate'], ['No', 'rEasyIp']] },
      rKeyIp: { r: 'Function key + IP access restrictions (+ WAF)', why: 'Treat the key as a secret in Key Vault; restrict to the sender IPs; rotate.' },
      rApim: { r: 'API Management in front + Easy Auth', why: 'Throttling, subscription keys or JWT validation, observability.' },
      rEasy: { r: 'Easy Auth with Entra ID', why: 'Return 401, check audience, authorise in code. No shared secrets.' },
      rPrivate: { r: 'Private endpoint, public access off, Easy Auth, WAF at the edge if any', why: 'Defence in depth; make DNS part of the design.' },
      rEasyIp: { r: 'Easy Auth + access restrictions to the VNet/office ranges', why: 'Simple and effective for internal tools.' },
    },
  },

  cost: {
    intro: 'The surprise on many bills is <b>telemetry</b>, not compute. Compare Application Insights / Log Analytics ingestion with different settings. About $2.30–2.76 per GB ingested after the first 5 GB free per month (region and tier vary).',
    inputs: [
      { id: 'exec', label: 'Executions per month', min: 1e5, max: 5e8, val: 20e6, log: true, unit: '/month' },
      { id: 'kb', label: 'Telemetry per execution (unsampled, Information)', min: 1, max: 20, val: 4, unit: 'KB' },
    ],
    plans: [
      { name: 'Defaults: Information logs, default sampling', note: 'about 40% of telemetry survives sampling at moderate load (approximate)', items: [
        { label: 'Ingested GB above 5 GB free', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.exec * v.kb * 0.4 / 1048576 - 5) },
      ] },
      { name: 'No sampling, Information logs', note: 'every request, trace and dependency', items: [
        { label: 'Ingested GB above 5 GB free', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.exec * v.kb / 1048576 - 5) },
      ] },
      { name: 'Tuned: Warning default, 10% sampling', note: 'keep exceptions and failed requests unsampled', items: [
        { label: 'Ingested GB above 5 GB free', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.exec * v.kb * 0.12 / 1048576 - 5) },
      ] },
      { name: 'Tuned + basic logs / 30-day retention', noBest: true, note: 'extra: keep detail in cheaper Basic Logs tier (about $0.65/GB)', items: [
        { label: 'Analytics tier (important 5%)', unit: 'GB', price: 2.30, qty: v => Math.max(0, v.exec * v.kb * 0.05 / 1048576 - 5) },
        { label: 'Basic logs tier (detail 25%)', unit: 'GB', price: 0.65, qty: v => v.exec * v.kb * 0.25 / 1048576 },
      ] },
    ],
    tips: [
      'Private endpoints cost about $7.30 per month each plus data; a NAT gateway about $32 per month plus data. Plan them as part of the design.',
      'Set <code>logLevel.default</code> to Warning and raise only <code>Function</code> and your own categories to Information.',
      'Exclude Exceptions from sampling; sample away successful requests and dependencies.',
      'Use a daily cap on the Log Analytics workspace as a safety net, plus a budget alert.',
      'Fewer, richer log lines beat many chatty ones: one line per execution with custom dimensions.',
    ],
  },

  build: {
    intro: 'Harden a function app: Easy Auth, identity-based storage, VNet integration with a NAT gateway, tuned host.json logging, and keyless GitHub Actions deployment.',
    arch: 'Entra app registration → Easy Auth (401) → function app with identity → private endpoint (inbound) + VNet integration + NAT (outbound) → OIDC pipeline.',
    steps: [
      { t: 'Turn on Easy Auth with Entra ID', d: 'Create an app registration for the API, then require authentication and return 401 for anonymous calls.',
        portal: '1. Function app → <b>Settings → Authentication → Add identity provider → Microsoft</b>.\n2. Create a new registration, supported accounts: current tenant.\n3. <b>Restrict access: Require authentication</b>; unauthenticated requests: <b>HTTP 401</b>.\n4. In the registration, expose an API and set <b>Application ID URI</b>; add allowed client apps.',
        bicep: "resource auth 'Microsoft.Web/sites/config@2023-12-01' = {\n  parent: fn\n  name: 'authsettingsV2'\n  properties: {\n    platform: { enabled: true }\n    globalValidation: {\n      requireAuthentication: true\n      unauthenticatedClientAction: 'Return401'\n    }\n    identityProviders: {\n      azureActiveDirectory: {\n        enabled: true\n        registration: {\n          openIdIssuer: 'https://login.microsoftonline.com/<tenant-id>/v2.0'\n          clientId: '<api-app-client-id>'\n        }\n        validation: { allowedAudiences: [ 'api://<api-app-client-id>' ] }\n      }\n    }\n  }\n}" },
      { t: 'Use identity-based settings and Key Vault references', d: 'Remove every key and connection string.',
        cli: 'az functionapp config appsettings set -g rg-orders-prod -n func-orders-prod-01 --settings \\\n  AzureWebJobsStorage__accountName=stordersprod01 \\\n  ServiceBusConn__fullyQualifiedNamespace=sb-orders-prod-01.servicebus.windows.net \\\n  "PartnerKey=@Microsoft.KeyVault(SecretUri=https://kv-orders-prod.vault.azure.net/secrets/PartnerKey/)"\naz functionapp config appsettings delete -g rg-orders-prod -n func-orders-prod-01 --setting-names AzureWebJobsStorage' },
      { t: 'VNet integration, private endpoint and NAT gateway', d: 'Flex integration subnet is delegated to Microsoft.App/environments; Premium and Dedicated use Microsoft.Web/serverFarms.',
        cli: 'az network public-ip create -g rg-orders-prod -n pip-nat-orders --sku Standard --allocation-method Static\naz network nat gateway create -g rg-orders-prod -n nat-orders --public-ip-addresses pip-nat-orders --idle-timeout 10\naz network vnet subnet update -g rg-orders-prod --vnet-name vnet-orders-prod -n snet-func \\\n  --delegations Microsoft.App/environments --nat-gateway nat-orders\naz functionapp vnet-integration add -g rg-orders-prod -n func-orders-prod-01 --vnet vnet-orders-prod --subnet snet-func\n\nFN_ID=$(az functionapp show -g rg-orders-prod -n func-orders-prod-01 --query id -o tsv)\naz network private-endpoint create -g rg-orders-prod -n pe-func-orders --vnet-name vnet-orders-prod \\\n  --subnet snet-pe --private-connection-resource-id $FN_ID --group-id sites --connection-name pec-func\n# then: private DNS zone privatelink.azurewebsites.net linked to the VNet; disable public network access.',
        bicep: "resource nat 'Microsoft.Network/natGateways@2023-11-01' = {\n  name: 'nat-orders'\n  location: resourceGroup().location\n  sku: { name: 'Standard' }\n  properties: {\n    idleTimeoutInMinutes: 10\n    publicIpAddresses: [ { id: pip.id } ]\n  }\n}" },
      { t: 'Tune host.json logging', d: 'Warning by default, keep function results and exceptions, sample the rest.',
        code: "{\n  \"version\": \"2.0\",\n  \"logging\": {\n    \"logLevel\": {\n      \"default\": \"Warning\",\n      \"Function\": \"Information\",\n      \"Host.Results\": \"Information\",\n      \"Host.Aggregator\": \"Trace\"\n    },\n    \"applicationInsights\": {\n      \"samplingSettings\": { \"isEnabled\": true, \"maxTelemetryItemsPerSecond\": 5, \"excludedTypes\": \"Exception;Request\" }\n    }\n  },\n  \"retry\": { \"strategy\": \"exponentialBackoff\", \"maxRetryCount\": 5, \"minimumInterval\": \"00:00:05\", \"maximumInterval\": \"00:15:00\" }\n}" },
      { t: 'Keyless deployment with GitHub Actions and OIDC', d: 'Create a federated credential; the workflow logs in without any stored secret.',
        cli: 'APP_ID=$(az ad app create --display-name gh-deploy-orders --query appId -o tsv)\naz ad sp create --id $APP_ID\naz ad app federated-credential create --id $APP_ID --parameters \'{"name":"gh-main","issuer":"https://token.actions.githubusercontent.com","subject":"repo:contoso/orders-func:ref:refs/heads/main","audiences":["api://AzureADTokenExchange"]}\'\naz role assignment create --assignee $APP_ID --role "Website Contributor" \\\n  --scope $(az functionapp show -g rg-orders-prod -n func-orders-prod-01 --query id -o tsv)',
        code: "# .github/workflows/deploy.yml\nname: deploy\non: { push: { branches: [ main ] } }\npermissions: { id-token: write, contents: read }\njobs:\n  deploy:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n        with: { python-version: '3.11' }\n      - run: pip install -r requirements.txt --target=.python_packages/lib/site-packages\n      - uses: azure/login@v2\n        with:\n          client-id: ${{ secrets.AZURE_CLIENT_ID }}\n          tenant-id: ${{ secrets.AZURE_TENANT_ID }}\n          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}\n      - uses: Azure/functions-action@v1\n        with:\n          app-name: func-orders-prod-01\n          package: .\n# (the three IDs are not secrets in the cryptographic sense: there is no password to leak)" },
      { t: 'Useful KQL for operations', d: 'Failures, slow dependencies and one execution from end to end.',
        code: "// failed executions in the last day, by function\nrequests | where timestamp > ago(1d) and success == false\n| summarize failures = count() by operation_Name, resultCode | order by failures desc\n\n// slow dependencies\ndependencies | where timestamp > ago(1h)\n| summarize p95 = percentile(duration, 95), n = count() by target, type | order by p95 desc\n\n// follow one execution\nunion requests, dependencies, traces, exceptions\n| where operation_Id == '<paste operation id>' | order by timestamp asc" },
    ],
    verify: [
      'A call without a token returns <code>401</code>; with a valid token it returns <code>200</code>.',
      'From the Kudu console <code>nslookup sql-orders-prod.database.windows.net</code> returns a private IP.',
      'The partner sees all calls from the NAT public IP only.',
      'No connection string or key appears in the app settings list; Key Vault references show "Resolved".',
      'A push to main deploys without any stored Azure secret.',
    ],
  },

  pitfalls: [
    { t: 'Function key treated as authentication', symptom: 'Key leaks in a front-end bundle or log and anyone can call the API.', cause: 'Shared secret used for user-facing calls.', fix: 'Use Easy Auth with Entra ID; keys only for simple webhooks, from Key Vault, rotated.' },
    { t: 'Private DNS not linked', symptom: 'After adding private endpoints, storage/SQL calls fail or host is "not running".', cause: 'Zone missing or not linked to the integrated VNet; route-all off.', fix: 'Create privatelink zones, link them, enable route-all, test with <code>nslookup</code> from Kudu.' },
    { t: 'Audience mismatch', symptom: '401 even with a "valid" token.', cause: 'Token <code>aud</code> does not match allowed audiences after an app registration change.', fix: 'Decode the token; align Application ID URI, allowed audiences and client request scope.' },
    { t: 'Outbound IP not fixed', symptom: 'Partner calls fail after a platform change; allow-list outdated.', cause: 'Used the app\'s shared outbound IP list.', fix: 'NAT gateway with a static public IP; tell the partner.' },
    { t: 'Telemetry bill shock', symptom: 'Application Insights costs exceed compute.', cause: 'Information logging everywhere, no sampling, noisy libraries.', fix: 'Warning default, sampling, exclude noisy categories, daily cap.' },
    { t: 'Errors swallowed in code', symptom: 'No exceptions in telemetry but data is missing.', cause: 'Catch-and-log without rethrow.', fix: 'Rethrow or dead-letter explicitly; alert on exception counts.' },
    { t: 'Secrets in repository or pipeline', symptom: 'Publish profile or storage key stored in GitHub secrets.', cause: 'Classic deployment credentials.', fix: 'OIDC federated credential with minimal role on the function app.' },
    { t: 'Swap on Durable app without separate hub', symptom: 'Both slots run the same orchestrations; odd duplicates.', cause: 'Slots share a task hub.', fix: 'Separate <code>hubName</code> per slot, or deploy with drain.' },
    { t: 'Old runtime version', symptom: 'Portal banner about end of support; extension bundle warnings.', cause: 'Language or host version past support.', fix: 'Calendar the end-of-support dates; upgrade in a test slot or app.' },
  ],

  checklist: [
    'Easy Auth (Entra ID) on every user- or service-facing HTTP function; Return 401; audiences restricted.',
    'Function and host keys stored in Key Vault, rotated; never in client code.',
    'Managed identity with least-privilege roles for storage, Service Bus, Cosmos, SQL, Key Vault; no connection strings.',
    'Private endpoints and DNS zones for sensitive dependencies; public network access off where possible.',
    'Fixed outbound IP (NAT gateway) if partners allow-list.',
    'host.json logging and sampling tuned; exceptions and failed requests always kept; daily cap on workspace.',
    'Alerts: failures, backlog age, poison queue, instance-count ceiling, availability test.',
    'CI/CD with OIDC; same artefact promoted; infrastructure in Bicep/Terraform.',
    'Retry, poison handling and idempotency designed and tested; no swallowed exceptions.',
    'Runbook written (host not running, backlog, 401, DNS) and runtime end-of-support dates in the backlog.',
  ],
  quiz: [
    { q: 'What does a function key prove about the caller?', a: ['Their identity', 'That they know a shared secret', 'That they are in your tenant', 'That they passed MFA'], c: 1, why: 'Keys are shared secrets; use Entra ID for identity.' },
    { q: 'You want to avoid storing the Service Bus connection string. Which app setting do you add?', a: ['<code>Conn__fullyQualifiedNamespace</code> plus a role assignment for the identity', '<code>Conn__key</code>', '<code>Conn__password</code>', 'Nothing is needed'], c: 0, why: 'Identity-based connections use the endpoint-style setting and RBAC roles.' },
    { q: 'A partner must allow-list your outbound IP. What do you use?', a: ['Function keys', 'A NAT gateway with a static public IP on the integration subnet', 'Private endpoint', 'Deployment slot'], c: 1, why: 'NAT gateway gives fixed outbound addresses.' },
    { q: 'After adding a private endpoint for SQL, connection fails with a firewall error. Most likely cause?', a: ['The CPU is too low', 'Private DNS zone not linked, so the name resolves to the public IP', 'Key rotation', 'Wrong region'], c: 1, why: 'Name resolution must return the private IP.' },
    { q: 'How do you reduce Application Insights cost without losing failures?', a: ['Disable it', 'Warning default level, sampling, exclude exceptions/requests from sampling', 'Add more instances', 'Use function keys'], c: 1, why: 'Keep failures, sample the successes.' },
    { q: 'What authentication does the recommended GitHub Actions pipeline use?', a: ['Publish profile in secrets', 'OIDC federated credential', 'Storage key', 'Basic auth'], c: 1, why: 'No long-lived secret is stored.' },
    { q: 'First place to look when the app shows "Function host is not running"?', a: ['The code editor', 'Diagnose and solve problems, then storage/connectivity settings and log stream', 'The billing blade', 'Application Gateway only'], c: 1, why: 'Host start failures are most often storage access or configuration.' },
  ],
});


BOOK.add({
  id: 'containers', part: 5, order: 7, icon: '📦', minutes: 40,
  title: 'Containers: ACR, Container Apps and AKS',
  tagline: 'Images and registries, Container Apps (revisions, KEDA, jobs), AKS, and when each is enough.',
  summary: 'A container packages your app and everything it needs into one image that runs the same everywhere. Azure gives you three main places to run it: <b>Container Apps</b> (serverless containers with scale-to-zero and revisions), <b>AKS</b> (full managed Kubernetes) and <b>App Service / Functions</b> (containers behind a simpler platform). For most teams <b>Container Apps is enough</b>, and AKS is chosen only when the Kubernetes API itself is needed.',
  analogy: 'A container is a <b>sealed lunch box</b>: the same food and cutlery wherever you open it. A registry (ACR) is the <b>kitchen shelf</b> where lunch boxes are stored. Container Apps is a <b>tiffin service</b>: you hand over the box, they deliver, heat and collect it, and add more riders when orders rise. AKS is <b>running your own canteen</b>: total freedom over the menu and kitchen, but you hire the staff and fix the stoves.',
  points: [
    'An <b>image</b> is a read-only package; a <b>container</b> is a running copy. Build once, tag with a version (<code>v1.4.2</code> or a commit SHA, <b>never rely on <code>latest</code></b>), store in <b>ACR</b>.',
    'Give the app an <b>identity with the AcrPull role</b> on the registry instead of admin passwords.',
    '<b>Container Apps</b>: environment (shared network and logs), apps, <b>revisions</b> (immutable versions with traffic split), <b>KEDA scale rules</b> (HTTP, queue length, cron), <b>scale to zero</b>, Dapr, <b>jobs</b>, and <b>workload profiles</b> for dedicated or GPU hardware.',
    '<b>AKS</b>: Azure runs the control plane; you run node pools, upgrades, ingress, policies and monitoring. Kubernetes versions go out of support about every 12 months, so upgrades are a permanent chore.',
    'Choose <b>Container Apps</b> for web APIs, workers and microservices; choose <b>AKS</b> for custom operators, service mesh, complex networking, many teams on one cluster or portability needs.',
    'Containers should be <b>stateless</b>, log to stdout, read config from environment variables and secrets from Key Vault, and handle SIGTERM gracefully.',
  ],
  read: [
    { h: 'Container basics in five minutes', p: `
      <ul>
        <li><b>Dockerfile</b>: recipe for the image. Start from a small base (<code>python:3.12-slim</code>, <code>mcr.microsoft.com/dotnet/aspnet:8.0</code>), copy the app, set the start command. Use multi-stage builds so the final image has only runtime files.</li>
        <li><b>Image</b>: layers stored in a <b>registry</b>. Name format: <code>myregistry.azurecr.io/shop/api:1.4.2</code>.</li>
        <li><b>Container</b>: a process in an isolated filesystem; starts in seconds; has no persistent disk unless you mount storage.</li>
        <li><b>Rules of thumb</b>: one process per container; run as non-root; set CPU/memory requests and limits; add a health endpoint; log to stdout/stderr; never bake secrets into the image.</li>
      </ul>` },
    { h: 'Azure Container Registry (ACR)', p: `
      <table><tr><th>SKU</th><th>About / month</th><th>Notes</th></tr>
      <tr><td>Basic</td><td>$5</td><td>10 GB included, dev/test, small apps</td></tr>
      <tr><td>Standard</td><td>$20</td><td>100 GB, more throughput; most production</td></tr>
      <tr><td>Premium</td><td>$50</td><td>500 GB, <b>private endpoints</b>, geo-replication, zone redundancy, content trust, customer-managed keys</td></tr></table>
      <ul>
        <li>Build in the cloud with <code>az acr build</code> (no local Docker needed) or in your CI pipeline.</li>
        <li>Pull with managed identity: assign <b>AcrPull</b> to the Container App / AKS kubelet identity. Disable the <b>admin user</b>.</li>
        <li>Housekeeping: retention policy for untagged manifests, vulnerability scanning with Defender for Containers, and avoid deleting images that running revisions still need.</li>
      </ul>` },
    { h: 'Azure Container Apps: the building blocks', p: `
      <ul>
        <li><b>Environment</b>: the secure boundary. Apps in it share a VNet, a Log Analytics workspace and internal DNS. Two types: <b>Consumption only</b> and <b>Workload profiles</b> (recommended: lets you add Dedicated D/E-series or GPU profiles and supports user-defined routes).</li>
        <li><b>Container app</b>: one or more containers (plus init and sidecar containers) with ingress, secrets, scale rules and identity.</li>
        <li><b>Revision</b>: an immutable snapshot created when you change the template (image, env var, scale rule). <b>Single revision mode</b> (default) replaces the old one; <b>multiple revision mode</b> keeps several active so you can <b>split traffic</b> (80/20), run blue/green or canary, and roll back instantly by moving traffic.</li>
        <li><b>Ingress</b>: external (public) or internal (environment only), HTTP/HTTPS or TCP, built-in TLS, optional IP restrictions and custom domains with managed certificates.</li>
        <li><b>Secrets and identity</b>: app secrets (or Key Vault references), system or user-assigned managed identity.</li>
        <li><b>Dapr</b>: optional sidecar giving service invocation, pub/sub and state APIs; use only if you actually need these building blocks.</li>
        <li><b>Jobs</b>: containers that run to completion: <b>manual</b>, <b>schedule</b> (cron) or <b>event-driven</b> (KEDA). Billed only while running.</li>
      </ul>` },
    { h: 'Scaling in Container Apps: KEDA rules', p: `
      <p>Scaling is declared per app with <b>min replicas</b> (0 allowed), <b>max replicas</b> (default 10, up to 1000) and <b>rules</b>. Rules use <b>KEDA</b> scalers:</p>
      <table><tr><th>Rule</th><th>Scales on</th><th>Example</th></tr>
      <tr><td>HTTP</td><td>Concurrent requests per replica</td><td>50 concurrent requests per replica</td></tr>
      <tr><td>Service Bus / Storage queue</td><td>Messages waiting</td><td><code>messageCount: 20</code> = one replica per 20 waiting messages</td></tr>
      <tr><td>Event Hubs / Kafka</td><td>Lag per partition</td><td>Up to the partition count</td></tr>
      <tr><td>Cron</td><td>Time windows</td><td>5 replicas 09:00–18:00 IST on weekdays</td></tr>
      <tr><td>CPU / memory</td><td>Utilisation (cannot scale to zero)</td><td>70% CPU</td></tr></table>
      <p><b>Scale to zero</b>: with min 0 and no events, replicas go to zero after a cool-down (about 5 minutes) and cost nothing. The next request or message wakes one up (a few seconds). HTTP apps keep serving while the first replica starts; set <code>minReplicas: 1</code> for latency-sensitive APIs. Idle replicas (min 1) are billed at a lower <b>idle rate</b>.</p>` },
    { h: 'Workload profiles and pricing', p: `
      <ul>
        <li><b>Consumption profile</b>: pay per vCPU-second and GiB-second while replicas are active (about $0.000024 and $0.000003), a smaller idle rate when kept warm, and about $0.40 per million requests, with monthly free grants (180,000 vCPU-s, 360,000 GiB-s, 2 million requests per subscription). Replica sizes up to 4 vCPU / 8 GiB.</li>
        <li><b>Dedicated profiles</b> (D4, D8, D16, E-series memory optimised, GPU): you pay for the VMs (per instance-hour) plus a small management fee per environment (about $0.10 per hour). Several apps share the profile; good for steady heavy loads and bigger replicas.</li>
        <li>Always check current prices and savings plans; the calculator tab lets you edit all numbers.</li>
      </ul>` },
    { h: 'AKS in practice', p: `
      <ul>
        <li><b>Control plane</b>: API server, scheduler, etcd. Free tier (no SLA, for dev), <b>Standard tier</b> (about $73/month per cluster, financially backed SLA, recommended for production), Premium (long-term support, about $0.60/hour). Azure operates it.</li>
        <li><b>Node pools</b>: groups of VMs. A <b>system pool</b> (at least 2–3 nodes, tainted for system pods) and one or more <b>user pools</b> (different sizes, Spot, GPU, Windows). You pay for the VMs.</li>
        <li><b>Pods and Deployments</b>: pods are the smallest unit; a Deployment keeps N replicas; a Service gives a stable address; <b>Ingress</b> or Gateway API exposes HTTP. The managed <b>app routing add-on</b> (NGINX) or <b>Application Gateway for Containers</b> are the Azure options; check current guidance because the community ingress-nginx project was retired in 2026, so prefer Gateway API based solutions for new clusters.</li>
        <li><b>Scaling</b>: <b>HPA</b> adds pods on CPU/custom metrics; <b>KEDA</b> add-on scales on events; the <b>cluster autoscaler</b> (or Karpenter-based <b>node auto provisioning</b>) adds nodes when pods cannot be scheduled.</li>
        <li><b>Upgrade burden</b>: new Kubernetes minor versions arrive roughly every 4 months; each is supported about 12 months (AKS LTS gives 2 years on Premium). You must upgrade the control plane and node pools, and fix deprecated APIs in your manifests. Plan upgrades as a recurring quarterly task; use <b>auto-upgrade channels</b> and planned maintenance windows.</li>
        <li><b>AKS Automatic</b>: opinionated mode with managed node provisioning, autoscaling, networking, security and monitoring defaults, to cut the operations load.</li>
        <li><b>Identity</b>: use <b>workload identity</b> (federated service account tokens) so pods access Key Vault or Storage without secrets.</li>
      </ul>` },
    { h: 'When Container Apps is enough, and when it is not', p: `
      <table><tr><th>Choose Container Apps when…</th><th>Choose AKS when…</th></tr>
      <tr><td>You run web APIs, background workers, schedulers and event processors</td><td>You need custom resource definitions (CRDs) and operators, or Helm charts for third-party platforms</td></tr>
      <tr><td>You want scale to zero and event-based scaling without YAML</td><td>You need a service mesh with full control, custom CNI, node-level tuning or DaemonSets</td></tr>
      <tr><td>The team has no dedicated platform engineers</td><td>You have a platform team serving many product teams with policy and multi-tenancy</td></tr>
      <tr><td>Traffic splitting and revisions are your release model</td><td>You need Kubernetes portability to other clouds or on-premises (Arc)</td></tr>
      <tr><td>Workload fits in up to 4 vCPU / 8 GiB replicas (or dedicated profiles)</td><td>You need GPUs at scale, huge pods or special hardware scheduling</td></tr></table>
      <p>If in doubt start on Container Apps. Because both run containers, moving to AKS later is a manageable migration, whereas the reverse (leaving a cluster you have customised) is harder.</p>` },
  ],
  terms: [
    ['Image', 'Read-only package of an app and its dependencies, built from a Dockerfile and stored in a registry.'],
    ['Container', 'A running instance of an image, isolated from others on the same host.'],
    ['ACR', 'Azure Container Registry: private registry for images and Helm charts.'],
    ['Container Apps environment', 'Boundary for a group of container apps sharing network, logging and DNS.'],
    ['Revision', 'An immutable snapshot of a container app\'s template; the unit for traffic splitting.'],
    ['Traffic weight', 'Percentage of requests sent to a revision in multiple-revision mode.'],
    ['KEDA', 'Event-driven autoscaler used by Container Apps and available in AKS.'],
    ['Scale to zero', 'Running no replicas when there is no work; zero compute cost.'],
    ['Workload profile', 'Hardware type in a Container Apps environment: Consumption, Dedicated D/E, or GPU.'],
    ['Dapr', 'Distributed application runtime sidecar offering service invocation, pub/sub, state and bindings.'],
    ['Container Apps job', 'A container that runs to completion on a trigger: manual, scheduled or event-driven.'],
    ['Node pool', 'A set of identical VMs in an AKS cluster.'],
    ['Pod', 'Smallest deployable unit in Kubernetes: one or more containers sharing network and storage.'],
    ['HPA', 'Horizontal Pod Autoscaler: changes the number of pod replicas based on metrics.'],
    ['Cluster autoscaler', 'Adds or removes nodes in a pool when pods cannot be scheduled or nodes are idle.'],
    ['Ingress / Gateway API', 'Kubernetes objects that route external HTTP traffic to services.'],
  ],
  links: [
    ['Azure Container Apps overview', 'https://learn.microsoft.com/azure/container-apps/overview'],
    ['Container Apps scaling rules', 'https://learn.microsoft.com/azure/container-apps/scale-app'],
    ['Revisions and traffic splitting', 'https://learn.microsoft.com/azure/container-apps/revisions'],
    ['Container Apps jobs', 'https://learn.microsoft.com/azure/container-apps/jobs'],
    ['Compare Container Apps with other options', 'https://learn.microsoft.com/azure/container-apps/compare-options'],
    ['Azure Kubernetes Service overview', 'https://learn.microsoft.com/azure/aks/what-is-aks'],
    ['AKS cluster upgrades', 'https://learn.microsoft.com/azure/aks/upgrade-cluster'],
    ['Azure Container Registry tiers', 'https://learn.microsoft.com/azure/container-registry/container-registry-skus'],
  ],

  arch: [
    {
      id: 'revisions', title: 'Container App revisions and traffic split', vb: [360, 400],
      desc: 'Ingress sends <b>80%</b> of requests to the stable revision <code>v1</code> and <b>20%</b> to a new revision <code>v2</code> (canary). Both call the same backend. Use the scenarios to see what a bad revision does and how to contain it.',
      normal: 'Normal day: 80% of traffic lands on v1, 20% on v2, all succeed.',
      zones: [{ label: 'Container Apps environment', x: 8, y: 76, w: 344, h: 300, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Users', sub: 'web / mobile', icon: '👥', x: 180, y: 38, kind: 'source', rate: 2,
          info: { what: 'Clients calling the public ingress FQDN or your custom domain.' } },
        { id: 'ing', label: 'Ingress', sub: 'Envoy · split 80/20', icon: '🚪', x: 180, y: 118, conc: 30, cap: 60, retries: 2, retryDelay: 0.4,
          info: { what: 'Managed Envoy proxy: terminates TLS and splits traffic by revision weight.', how: ['Multiple revision mode', '<code>az containerapp ingress traffic set --revision-weight a--v1=80 a--v2=20</code>', 'Optional revision labels for direct testing'], breaks: ['Weights not summing to 100', 'Single revision mode: no split possible'] } },
        { id: 'v1', label: 'Revision v1', sub: 'stable · 80%', icon: '📦', x: 100, y: 214, w: 110, conc: 6, cap: 6, maxWait: 8,
          info: { what: 'The proven version. Replicas scale on HTTP concurrency.', how: ['min 1, max 10 replicas', 'HTTP rule: 50 concurrent requests per replica'], cost: 'Per vCPU-s / GiB-s while active.' } },
        { id: 'v2', label: 'Revision v2', sub: 'canary · 20%', icon: '📦', x: 260, y: 214, w: 110, conc: 4, cap: 4, maxWait: 6,
          info: { what: 'New version receiving a small share of traffic to prove itself.', breaks: ['Crash loop or failing health probes: the revision is unhealthy, requests fail'] } },
        { id: 'api', label: 'Orders DB', sub: 'Azure SQL', icon: '🗄️', x: 180, y: 318, kind: 'store', conc: 10, cap: 16,
          info: { what: 'Shared backend. Both revisions use it, so database schema changes must be backward compatible.', see: 'sql' } },
      ],
      links: [
        { from: 'src', to: 'ing', label: 'HTTPS' },
        { from: 'ing', to: 'v1', w: 8, label: '80%' },
        { from: 'ing', to: 'v2', w: 2, label: '20%' },
        { from: 'v1', to: 'api', sync: true },
        { from: 'v2', to: 'api', sync: true },
      ],
      scenarios: [
        { id: 'badrev', label: 'Bad new revision', down: ['v2'], desc: '<b>v2 is broken</b> (crash loop, bad config). About 20% of requests would fail; here the ingress retries (amber) onto v1, but the retry only hides part of the problem. Fix in seconds: set v2 traffic to 0% (or <code>az containerapp revision deactivate</code>). That is the benefit of revisions.' },
        { id: 'spike', label: 'Spike ×5', load: 5, desc: '<b>Traffic jumps 5×.</b> More replicas are added by the HTTP scaler (not drawn). Until they start the revision with fewer slots (v2) saturates first and requests are rejected (red). Set a sensible <code>minReplicas</code> before known events.' },
        { id: 'dbslow', label: 'Database slow', slow: { api: 0.1 }, desc: '<b>The shared database slows down.</b> Both revisions back up, because their calls are synchronous. Scaling replicas out would make it worse: more connections to the slow database. Limit max replicas.' },
      ],
    },
    {
      id: 'keda', title: 'KEDA scaling on a queue backlog', vb: [360, 410],
      desc: 'A worker Container App pulls messages from a Service Bus queue and calls an ERP. A <b>KEDA rule</b> adds replicas as the queue grows and removes them (to zero) when it is empty. The simulation shows <b>fixed</b> capacity so you can see the backlog that KEDA reacts to.',
      normal: 'Normal day: the queue is almost empty; one or two replicas are enough.',
      zones: [{ label: 'Container Apps environment', x: 8, y: 150, w: 344, h: 160, tone: 'net' }],
      nodes: [
        { id: 'prod', label: 'Producers', sub: 'API / batch', icon: '📨', x: 180, y: 38, kind: 'source', rate: 1.5,
          info: { what: 'Apps and imports that send orders.' } },
        { id: 'q', label: 'Service Bus', sub: 'queue: orders', icon: '📬', x: 180, y: 108, kind: 'queue', queue: true, qmax: 60, cap: 40,
          info: { what: 'Holds work. The KEDA scaler reads <code>messageCount</code> and decides how many replicas to run.', how: ['Rule: azure-servicebus, <code>messageCount: 20</code>', 'Auth: managed identity (Data Receiver role)'], see: 'messaging' } },
        { id: 'w', label: 'Worker replicas', sub: 'min 0 · max 10', icon: '📦', x: 180, y: 204, w: 120, conc: 6, cap: 3.5,
          info: { what: 'One replica per 20 waiting messages, between min and max. Each replica processes several messages in parallel.', how: ['Scale to zero when the queue is empty', 'Graceful shutdown: finish the message on SIGTERM (terminationGracePeriod)'], breaks: ['max replicas too high: floods the ERP', 'Slow startup: backlog builds during scale-from-zero'], cost: 'Active vCPU-s and GiB-s only while running.' } },
        { id: 'erp', label: 'ERP / API', sub: 'rate limited', icon: '🏭', x: 180, y: 282, kind: 'ext', conc: 5, cap: 6,
          info: { what: 'Downstream system. Its capacity, not the number of replicas, decides throughput.' } },
        { id: 'done', label: 'Results', sub: 'status store', icon: '🗄️', x: 180, y: 356, kind: 'store', conc: 10, cap: 20,
          info: { what: 'Per-order outcome written by upsert.' } },
      ],
      links: [
        { from: 'prod', to: 'q', label: 'send' },
        { from: 'q', to: 'w', label: 'receive' },
        { from: 'w', to: 'erp', sync: true },
        { from: 'erp', to: 'done' },
      ],
      scenarios: [
        { id: 'backlog', label: 'Backlog ×4', load: 4, desc: '<b>Four times the messages.</b> The queue length climbs, which is exactly the signal KEDA watches. It would add a replica per 20 messages up to max (not drawn); here capacity is fixed, so you see the backlog that triggers scaling.' },
        { id: 'zero', label: 'Scale from zero', slow: { w: 0.2 }, desc: '<b>Everything was idle, replicas at zero.</b> The first messages wait while a replica starts (image pull, app start): the workers are slow at first and the queue grows briefly. Acceptable for batch work; use min 1 for latency-critical workers.' },
        { id: 'erpslow', label: 'ERP slow', slow: { erp: 0.15 }, desc: '<b>The ERP is much slower.</b> Replicas wait on synchronous calls and the queue grows. More replicas make no difference (or make it worse). Lower max replicas, add timeouts and use scheduled retry.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Safe release with traffic split', diagram: 'revisions',
      steps: [
        { t: 'Push the image', nodes: ['v1'], d: '<p>CI builds the image, tags it (for example the Git SHA) and pushes it to ACR. The Container App pulls with its managed identity (<i>AcrPull</i>).</p>' },
        { t: 'Create revision v2 with 0% traffic', nodes: ['v2'], d: '<p>In multiple revision mode, <code>az containerapp update --revision-suffix v2 --image ...</code> creates the new revision. Give it a <b>label</b> (<code>canary</code>) so testers can call it directly at <code>app---canary.&lt;env&gt;.azurecontainerapps.io</code> while users still use v1.</p>' },
        { t: 'Send 20% of traffic to v2', links: ['ing>v1', 'ing>v2'], d: '<p>Set weights v1=80, v2=20. The Envoy ingress splits each new request by weight. Watch error rate and latency per revision in Log Analytics.</p>', tip: 'Roll out in steps: 5, 20, 50, 100.' },
        { t: 'Detect a problem', nodes: ['v2'], d: '<p>If v2 fails health probes or errors rise, move all traffic back to v1 (one command). The bad revision can stay for debugging or be deactivated.</p>', warn: 'Database changes must be backward compatible so v1 and v2 can run together.' },
        { t: 'Promote and clean up', links: ['v2>api'], d: '<p>At 100% on v2, deactivate v1 (keep it for a day for fast rollback). Inactive revisions cost nothing.</p>' },
      ],
    },
    {
      title: 'How KEDA scales a queue worker', diagram: 'keda',
      steps: [
        { t: 'Messages arrive', links: ['prod>q'], d: '<p>Producers add messages. The queue length starts to rise above what the current replicas can process.</p>' },
        { t: 'The scaler polls the queue', nodes: ['q'], d: '<p>KEDA checks the queue about every 30 seconds (<code>pollingInterval</code>). It authenticates with the app identity, reads the active message count.</p>' },
        { t: 'It computes the replica count', nodes: ['w'], d: '<p><code>replicas = ceil(messages / messageCount)</code> capped between min and max. 200 waiting messages with <code>messageCount: 20</code> = 10 replicas.</p>' },
        { t: 'Replicas start and pull work', links: ['q>w', 'w>erp'], d: '<p>New replicas start (seconds), connect and process messages in parallel. Parallelism per replica is in your code (max concurrent calls).</p>', warn: 'Compute the worst case: max replicas x concurrency against the ERP limit.' },
        { t: 'Drain and scale in', nodes: ['q'], d: '<p>When the queue is empty KEDA waits for the <code>cooldownPeriod</code> (default 300 s) and then scales to min (zero). Replicas receive SIGTERM and have time to finish current messages.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Five ways to run a container on Azure.',
    cols: ['', 'Container Instances (ACI)', 'Container Apps', 'AKS', 'App Service (container)', 'Functions on Container Apps'],
    rows: [
      ['Best for', 'Quick one-off containers, build agents, tests', 'APIs, workers, microservices, jobs', 'Kubernetes platforms, operators, mesh', 'Existing web app already containerised', 'Event-driven functions next to other containers'],
      ['Scale to zero', 'Start/stop yourself', 'Yes', 'Pods yes, nodes need autoscaler', 'No', 'Yes'],
      ['Event scaling (KEDA)', 'No', 'Built in', 'Add-on', 'No (autoscale on metrics)', 'Built in'],
      ['Traffic split / revisions', 'No', 'Yes', 'With ingress/mesh configuration', 'Slots (swap)', 'Revisions'],
      ['Ops effort', 'Low', 'Low', 'High', 'Low', 'Low'],
      ['Networking', 'VNet possible', 'VNet, internal envs, private endpoints', 'Full control', 'VNet integration + PE', 'Environment VNet'],
      ['Pricing', 'Per vCPU-s / GB-s while running', 'Per vCPU-s / GiB-s or dedicated VMs', 'VMs (+ optional tier fee)', 'Per plan', 'ACA'],
      ['Limit to watch', 'No autoscale, limited features', 'No Kubernetes API access', 'Upgrades, skills, cost', 'Plan shared by apps', 'Function limits'],
    ],
    best: [
      { name: 'Container Apps', when: 'Default for new containerised services: simple, scale to zero, revisions, jobs.' },
      { name: 'AKS', when: 'You need Kubernetes itself and have platform engineers, or must run Helm/operator-based stacks.' },
      { name: 'App Service (container)', when: 'A single containerised web app and a team already using App Service.' },
      { name: 'ACI', when: 'Short-lived tasks, quick tests, burst jobs from Batch or pipelines.' },
      { name: 'Functions on ACA', when: 'Your estate is on Container Apps and you want triggers/bindings.' },
    ],
  },
  decide: {
    title: 'Container Apps or AKS?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a short one-off container task (test, build step, a single run)?', a: [['Yes', 'rAci'], ['No, a service or worker', 'q2']] },
      q2: { q: 'Is it a single containerised web app that you want to manage like a normal App Service app?', a: [['Yes', 'rApp'], ['No', 'q3']] },
      q3: { q: 'Do you need Kubernetes-only features: custom operators or CRDs, service mesh control, DaemonSets, node tuning, or Helm-packaged third-party platforms?', a: [['Yes', 'q4'], ['No', 'rAca']] },
      q4: { q: 'Do you have (or will you hire) people to run clusters: upgrades, ingress, policies, monitoring?', a: [['Yes', 'rAks'], ['No', 'rAutomatic']] },
      rAci: { r: 'Azure Container Instances', why: 'Pay per second, nothing to manage. Not for scaled services.' },
      rApp: { r: 'App Service with a container', why: 'Slots, autoscale and Always On with a custom image.' },
      rAca: { r: 'Azure Container Apps', why: 'Revisions, KEDA, scale to zero, jobs and Dapr without Kubernetes operations.' },
      rAks: { r: 'AKS (Standard tier, zones, autoscaler)', why: 'Full Kubernetes. Budget time for upgrades and platform engineering.' },
      rAutomatic: { r: 'AKS Automatic (or rethink Container Apps)', why: 'Automatic mode reduces node and upgrade work. Still needs Kubernetes skills.' },
    },
  },

  cost: {
    intro: 'Rough monthly cost of the <b>same service</b> on four container options. Busy % is the share of the month in which replicas actually process requests. Approximate list prices; Container Apps consumption includes the monthly free grants.',
    inputs: [
      { id: 'repl', label: 'Average replicas when busy', min: 1, max: 20, val: 3, unit: '' },
      { id: 'cpu', label: 'vCPU per replica', min: 0.25, max: 4, val: 0.5, unit: 'vCPU' },
      { id: 'mem', label: 'Memory per replica', min: 0.5, max: 8, val: 1, unit: 'GiB' },
      { id: 'busy', label: 'Share of month busy', min: 1, max: 100, val: 25, unit: '%' },
    ],
    plans: [
      { name: 'Container Apps, scale to zero', note: 'min replicas 0; pay only while active', items: [
        { label: 'Active vCPU-seconds above 180k free', unit: 'vCPU-s', price: 0.000024, qty: v => Math.max(0, v.repl * v.cpu * 730 * 3600 * v.busy / 100 - 180000) },
        { label: 'Active GiB-seconds above 360k free', unit: 'GiB-s', price: 0.000003, qty: v => Math.max(0, v.repl * v.mem * 730 * 3600 * v.busy / 100 - 360000) },
      ] },
      { name: 'Container Apps, min 1 replica kept warm', note: 'one replica idle the rest of the time (idle rate)', items: [
        { label: 'Active vCPU-seconds above 180k free', unit: 'vCPU-s', price: 0.000024, qty: v => Math.max(0, v.repl * v.cpu * 730 * 3600 * v.busy / 100 - 180000) },
        { label: 'Active GiB-seconds above 360k free', unit: 'GiB-s', price: 0.000003, qty: v => Math.max(0, v.repl * v.mem * 730 * 3600 * v.busy / 100 - 360000) },
        { label: 'Idle vCPU-seconds (1 replica)', unit: 'vCPU-s', price: 0.000003, qty: v => v.cpu * 730 * 3600 * (1 - v.busy / 100) },
        { label: 'Idle GiB-seconds (1 replica)', unit: 'GiB-s', price: 0.000003, qty: v => v.mem * 730 * 3600 * (1 - v.busy / 100) },
      ] },
      { name: 'Container Apps, dedicated D4 profile', note: 'steady heavy load; VMs + environment fee', items: [
        { label: 'D4 instances (about $0.19/hour)', unit: 'instance-month', price: 140, qty: v => Math.max(1, Math.ceil(v.repl * v.cpu / 3.5)) },
        { label: 'Workload profile management fee', unit: 'month', price: 73, qty: v => 1 },
      ] },
      { name: 'AKS Standard tier', note: 'min 3 nodes D2s v5 (2 vCPU), Standard control plane', items: [
        { label: 'Nodes (D2s v5, about $70)', unit: 'node-month', price: 70, qty: v => Math.max(3, Math.ceil(v.repl * v.cpu / 1.5)) },
        { label: 'Control plane, Standard tier', unit: 'month', price: 73, qty: v => 1 },
        { label: 'Load balancer, disks, monitoring (rough)', unit: 'month', price: 60, qty: v => 1 },
      ] },
    ],
    tips: [
      'Mostly idle service: scale-to-zero Container Apps is usually the cheapest, often inside the free grant.',
      'AKS rarely wins for one small service: the cluster minimum (3 nodes, control plane, platform time) dominates. It pays off when many services share it.',
      'Dedicated profiles and AKS nodes can use reservations or savings plans for 30–60% savings on steady load.',
      'Count the people cost: an AKS platform engineer part-time is worth more than the monthly VM bill difference.',
      'Add ACR (Standard about $20/month), Log Analytics ingestion and egress to any estimate.',
    ],
  },

  build: {
    intro: 'Build and ship a container to Container Apps: ACR with managed identity pull, an environment, an app with ingress, a 80/20 revision split, and a KEDA queue rule for a worker.',
    arch: 'ACR (Standard) → Container Apps environment + Log Analytics → app <code>ca-orders-api</code> (multiple revisions) → worker <code>ca-orders-worker</code> scaled by Service Bus.',
    steps: [
      { t: 'Create the registry and build the image in the cloud', d: 'No local Docker needed. Admin user stays disabled.',
        cli: 'az group create -n rg-orders-prod -l centralindia\naz acr create -g rg-orders-prod -n acrordersprod01 --sku Standard --admin-enabled false\naz acr build -r acrordersprod01 -t orders-api:1.0.0 .',
        code: "# Dockerfile (multi-stage, non-root)\nFROM python:3.12-slim AS base\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd -r app && chown -R app /app\nUSER app\nEXPOSE 8080\nCMD [\"gunicorn\", \"-b\", \"0.0.0.0:8080\", \"app:app\"]" },
      { t: 'Create the environment', d: 'Workload profiles environment with a Log Analytics workspace. For private networks add <code>--infrastructure-subnet-resource-id</code> and <code>--internal-only</code>.',
        cli: 'az monitor log-analytics workspace create -g rg-orders-prod -n log-orders-prod -l centralindia\nLAW_ID=$(az monitor log-analytics workspace show -g rg-orders-prod -n log-orders-prod --query customerId -o tsv)\nLAW_KEY=$(az monitor log-analytics workspace get-shared-keys -g rg-orders-prod -n log-orders-prod --query primarySharedKey -o tsv)\naz containerapp env create -g rg-orders-prod -n cae-orders-prod -l centralindia \\\n  --logs-workspace-id $LAW_ID --logs-workspace-key $LAW_KEY --enable-workload-profiles',
        bicep: "resource env 'Microsoft.App/managedEnvironments@2024-03-01' = {\n  name: 'cae-orders-prod'\n  location: resourceGroup().location\n  properties: {\n    appLogsConfiguration: {\n      destination: 'log-analytics'\n      logAnalyticsConfiguration: {\n        customerId: law.properties.customerId\n        sharedKey: law.listKeys().primarySharedKey\n      }\n    }\n    workloadProfiles: [ { name: 'Consumption', workloadProfileType: 'Consumption' } ]\n  }\n}" },
      { t: 'Deploy the API with identity-based image pull', d: 'System identity gets AcrPull. Multiple revision mode enables the split.',
        cli: 'az containerapp create -g rg-orders-prod -n ca-orders-api --environment cae-orders-prod \\\n  --image acrordersprod01.azurecr.io/orders-api:1.0.0 --target-port 8080 --ingress external \\\n  --system-assigned --registry-server acrordersprod01.azurecr.io --registry-identity system \\\n  --min-replicas 1 --max-replicas 10 --cpu 0.5 --memory 1.0Gi \\\n  --scale-rule-name http --scale-rule-type http --scale-rule-http-concurrency 50\naz containerapp revision set-mode -g rg-orders-prod -n ca-orders-api --mode multiple',
        bicep: "resource api 'Microsoft.App/containerApps@2024-03-01' = {\n  name: 'ca-orders-api'\n  location: resourceGroup().location\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    managedEnvironmentId: env.id\n    configuration: {\n      activeRevisionsMode: 'Multiple'\n      ingress: { external: true, targetPort: 8080, traffic: [ { latestRevision: true, weight: 100 } ] }\n      registries: [ { server: 'acrordersprod01.azurecr.io', identity: 'system' } ]\n    }\n    template: {\n      containers: [ { name: 'api', image: 'acrordersprod01.azurecr.io/orders-api:1.0.0', resources: { cpu: json('0.5'), memory: '1Gi' } } ]\n      scale: {\n        minReplicas: 1\n        maxReplicas: 10\n        rules: [ { name: 'http', http: { metadata: { concurrentRequests: '50' } } } ]\n      }\n    }\n  }\n}" },
      { t: 'Release v2 as a canary (80/20)', d: 'Build a new image, create a revision, then move traffic in steps.',
        cli: 'az acr build -r acrordersprod01 -t orders-api:1.1.0 .\naz containerapp update -g rg-orders-prod -n ca-orders-api --revision-suffix v110 \\\n  --image acrordersprod01.azurecr.io/orders-api:1.1.0\naz containerapp revision list -g rg-orders-prod -n ca-orders-api -o table\naz containerapp ingress traffic set -g rg-orders-prod -n ca-orders-api \\\n  --revision-weight ca-orders-api--v100=80 ca-orders-api--v110=20\n# rollback in one line:\naz containerapp ingress traffic set -g rg-orders-prod -n ca-orders-api --revision-weight ca-orders-api--v100=100' },
      { t: 'Create a queue worker scaled by KEDA', d: 'The worker scales on Service Bus queue length and can scale to zero. The identity needs <i>Azure Service Bus Data Receiver</i>.',
        cli: 'az containerapp create -g rg-orders-prod -n ca-orders-worker --environment cae-orders-prod \\\n  --image acrordersprod01.azurecr.io/orders-worker:1.0.0 --system-assigned \\\n  --registry-server acrordersprod01.azurecr.io --registry-identity system \\\n  --min-replicas 0 --max-replicas 10 --cpu 0.5 --memory 1.0Gi \\\n  --scale-rule-name orders-queue --scale-rule-type azure-servicebus \\\n  --scale-rule-metadata "queueName=orders" "namespace=sb-orders-prod-01" "messageCount=20" \\\n  --scale-rule-identity system',
        portal: '1. Container App → <b>Application → Scale and replicas → Edit and deploy</b>.\n2. Min 0, max 10. <b>Add scale rule</b>: type <b>Azure Service Bus</b>, queue <code>orders</code>, message count 20.\n3. Authentication: <b>System assigned identity</b>. Save to create a new revision.' },
      { t: 'AKS, if you really need it', d: 'Minimal production-shaped cluster: Standard tier, zones, autoscaler, workload identity.',
        cli: 'az aks create -g rg-orders-prod -n aks-orders-prod -l centralindia --tier standard \\\n  --node-count 3 --zones 1 2 3 --enable-cluster-autoscaler --min-count 3 --max-count 6 \\\n  --network-plugin azure --network-plugin-mode overlay \\\n  --enable-managed-identity --enable-oidc-issuer --enable-workload-identity \\\n  --attach-acr acrordersprod01 --auto-upgrade-channel patch\naz aks get-credentials -g rg-orders-prod -n aks-orders-prod' },
    ],
    verify: [
      '<code>az containerapp revision list</code> shows two active revisions with 80/20 weights.',
      'Requests to the FQDN return both versions in a 5:1 ratio over a few hundred calls.',
      'Setting v2 to 0% restores the old behaviour immediately.',
      'Sending 200 messages makes the worker go from 0 to about 10 replicas, then back to 0 after the cool-down.',
      'ACR admin user is disabled; image pull works via identity.',
    ],
  },

  pitfalls: [
    { t: 'Using the latest tag', symptom: 'Different replicas run different code; rollback is impossible.', cause: 'Mutable tag; a revision is not created when the tag content changes.', fix: 'Immutable versioned tags or digests; every release creates a new revision.' },
    { t: 'Admin credentials for ACR', symptom: 'Registry password sits in pipeline variables and app config.', cause: 'ACR admin user enabled.', fix: 'Managed identity with AcrPull; disable admin user.' },
    { t: 'Cold start from min replicas 0 on an API', symptom: 'First request after quiet period takes seconds.', cause: 'Scale to zero plus image pull and app start.', fix: '<code>minReplicas: 1</code> for APIs; keep images small.' },
    { t: 'Max replicas too high', symptom: 'ERP or database overwhelmed during a backlog.', cause: 'KEDA scaled to 100 replicas, each with parallel calls.', fix: 'Set max replicas by downstream capacity; limit concurrency per replica.' },
    { t: 'Traffic weights or revision mode wrong', symptom: 'Split does not work, or old revision still gets traffic.', cause: 'Single revision mode; weights not 100; labels instead of weights.', fix: 'Multiple revision mode; weights sum to 100; deactivate old revisions.' },
    { t: 'No graceful shutdown', symptom: 'Messages processed twice or lost during scale-in or deployments.', cause: 'App ignores SIGTERM; terminated mid-message.', fix: 'Handle SIGTERM, finish current work, use peek-lock and idempotency.' },
    { t: 'AKS without upgrade plan', symptom: 'Cluster version falls out of support; forced upgrades break manifests.', cause: 'Nobody owns Kubernetes upgrades.', fix: 'Auto-upgrade channel, maintenance windows, quarterly review of deprecated APIs.' },
    { t: 'Choosing AKS for two small services', symptom: 'High bills and constant platform work.', cause: 'Cluster minimums and operations dwarf the workload.', fix: 'Container Apps first; AKS when you can name the missing capability.' },
    { t: 'Storing state in the container', symptom: 'Data disappears on restart or scale-in.', cause: 'Writing to the container filesystem.', fix: 'Use Azure Files, Blob, a database or a cache.' },
  ],

  checklist: [
    'Images built in CI, tagged immutably, scanned, stored in ACR (Standard or Premium for private endpoints).',
    'Apps pull with managed identity (AcrPull); ACR admin user disabled.',
    'Revisions in multiple mode for production APIs; rollback is a documented one-liner.',
    'Scale rules defined with explicit min and max; max sized to downstream limits.',
    'Health probes (liveness, readiness, startup) configured; graceful shutdown tested.',
    'Secrets in Key Vault references; no secrets in images or environment files.',
    'Environment in a VNet with internal ingress or private endpoints where required; logs to Log Analytics.',
    'Cost estimate includes idle replicas, ACR, logs and egress; budget alert set.',
    'If AKS: Standard tier, zones, autoscaler, auto-upgrade channel and an owner for upgrades.',
  ],
  quiz: [
    { q: 'What is a Container Apps revision?', a: ['A backup', 'An immutable snapshot of the app template used for traffic splitting', 'A scale rule', 'A registry tag'], c: 1, why: 'Changing the template creates a new revision; in multiple mode several can be active with weights.' },
    { q: 'How do you send 20% of traffic to a new version?', a: ['Scale replicas to 20', 'Multiple revision mode and set revision weights 80/20', 'Use two registries', 'Disable ingress'], c: 1, why: 'Ingress traffic weights per revision.' },
    { q: 'Which KEDA setting keeps one worker replica per 20 waiting messages?', a: ['<code>messageCount: 20</code> on a queue scale rule', 'cpu: 20', 'minReplicas: 20', 'cooldown: 20'], c: 0, why: 'The queue scaler divides messages by messageCount.' },
    { q: 'You see a 5-second delay on the first request each morning. Cause and fix?', a: ['Disk full; add storage', 'Scale to zero cold start; set minReplicas to 1', 'ACR is slow; switch SKU', 'Wrong region'], c: 1, why: 'With min 0 the first request waits for a replica to start.' },
    { q: 'When is AKS clearly justified over Container Apps?', a: ['For one small API', 'When you need CRDs/operators, mesh control or DaemonSets and have a platform team', 'To save money on tiny workloads', 'To avoid containers'], c: 1, why: 'AKS exposes the Kubernetes API and everything that needs it.' },
    { q: 'Best way for an app to pull images from ACR?', a: ['Admin user password', 'Managed identity with AcrPull role', 'Public registry', 'Store the password in the image'], c: 1, why: 'Identity-based pull avoids secrets.' },
    { q: 'What happens to your AKS cluster if you never upgrade it?', a: ['Nothing', 'Its Kubernetes version eventually leaves support', 'It scales to zero', 'It moves to Container Apps'], c: 1, why: 'Kubernetes minor versions are supported for about 12 months.' },
  ],
});


BOOK.add({
  id: 'vms', part: 5, order: 8, icon: '🖥️', minutes: 35,
  title: 'Virtual Machines',
  tagline: 'Sizes, disks, zones, scale sets, Spot, reservations, patching, Bastion and backup.',
  summary: 'A virtual machine is the <b>most flexible and the most work</b> compute option: you choose the size, the disks and the OS, and you are responsible for patching, backup, security and availability. VMs are still the right answer for legacy software, special licences and lift-and-shift, but they must be built for failure: <b>at least two VMs across availability zones</b>, <b>no public RDP/SSH</b>, <b>automated patching</b> and <b>tested backups</b>.',
  analogy: 'A VM is <b>renting an empty flat and furnishing it yourself</b>. You pick the size (1BHK or 3BHK), bring your own furniture (software), and you are responsible for repairs, cleaning and security. A scale set is a <b>row of identical flats</b> a manager can add or remove. Availability zones are <b>flats in different buildings</b>, so one water-tank failure does not hit everyone. Bastion is the <b>reception desk</b>: nobody climbs in through the window; they sign in at reception.',
  points: [
    '<b>Families</b>: <b>B</b> burstable (cheap, low steady CPU), <b>D</b> general purpose, <b>E</b> memory optimised, <b>F</b> compute optimised; also L (storage), N (GPU), M (huge memory). A name like <code>D4s_v5</code> = D family, 4 vCPU, premium-storage capable, generation 5.',
    '<b>Disks</b>: Standard HDD, Standard SSD, <b>Premium SSD</b> (production default), Premium SSD v2 and Ultra (tunable performance for databases). A single VM gets the 99.9% SLA only with Premium SSD or Ultra disks.',
    'Availability: a <b>single VM 99.9%</b> (premium disks), <b>availability set</b> 99.95%, <b>two or more VMs across zones 99.99%</b>. Prefer zones where the region supports them.',
    '<b>VM Scale Sets (VMSS)</b> run many identical VMs behind a load balancer, with autoscale and rolling upgrades. Use Flexible orchestration mode and spread across zones.',
    'Save money with <b>Reservations / savings plans</b> (1 or 3 years), <b>Azure Hybrid Benefit</b> for Windows/SQL/RHEL/SUSE licences you own, <b>Spot</b> for interruptible work and <b>auto-shutdown</b> for dev/test.',
    'Patch with <b>Azure Update Manager</b> on a schedule with maintenance windows; reach servers through <b>Azure Bastion</b> (or JIT), never public RDP/SSH.',
    'Back up with <b>Azure Backup</b> and test a restore. A backup you have never restored is a hope, not a backup.',
  ],
  read: [
    { h: 'VM size families and how to read a name', p: `
      <table><tr><th>Family</th><th>Ratio / purpose</th><th>Use for</th><th>About per month (2 vCPU, Linux)</th></tr>
      <tr><td><b>B</b> burstable</td><td>Low baseline CPU with credits to burst</td><td>Dev/test, small web, jump boxes, low-traffic apps</td><td>B2s about $30</td></tr>
      <tr><td><b>D</b> general</td><td>About 4 GB RAM per vCPU</td><td>Web, app servers, small DBs; the default</td><td>D2s v5 about $70</td></tr>
      <tr><td><b>E</b> memory</td><td>About 8 GB RAM per vCPU</td><td>Databases, caches, in-memory analytics</td><td>E2s v5 about $92</td></tr>
      <tr><td><b>F</b> compute</td><td>About 2 GB RAM per vCPU, fast CPUs</td><td>Batch, gaming, web with CPU-heavy work</td><td>F2s v2 about $62</td></tr>
      <tr><td>L / N / M / H</td><td>Local NVMe / GPU / very large memory / HPC</td><td>Specialised</td><td>Varies widely</td></tr></table>
      <p><b>Reading a name</b>: <code>Standard_D4as_v5</code> = D family, <b>4</b> vCPU, <b>a</b> = AMD CPU, <b>s</b> = supports premium storage, <b>v5</b> = generation. Newer generations (v5, v6) are usually cheaper per performance. Always check the VM size is offered in <code>centralindia</code> and that you have vCPU quota (a request in Subscription → Usage + quotas).</p>` },
    { h: 'Disks and storage', p: `
      <table><tr><th>Disk type</th><th>Good for</th><th>Notes</th></tr>
      <tr><td>Standard HDD</td><td>Backup, rarely used data</td><td>Cheapest, high latency; no single-VM SLA</td></tr>
      <tr><td>Standard SSD</td><td>Dev/test, light web</td><td>Better latency, lower cost than premium</td></tr>
      <tr><td><b>Premium SSD</b></td><td>Production OS and data disks</td><td>Sizes P10–P80; baseline IOPS per size; supports the single-VM 99.9% SLA; zone-redundant (ZRS) variants exist</td></tr>
      <tr><td>Premium SSD v2</td><td>Databases needing tunable IOPS/throughput</td><td>Set capacity, IOPS and throughput separately; data disk only; zonal</td></tr>
      <tr><td>Ultra Disk</td><td>Top-tier latency (SAP HANA, big SQL)</td><td>Highest cost, zonal</td></tr></table>
      <p>Other points: <b>temporary disk</b> (D:\\ or /mnt) is lost on redeploy or host move: use for swap and cache only. <b>Managed disks</b> are replicated three times inside a zone/region. Use <b>encryption at host</b> or disk encryption sets (customer-managed keys) when policy requires. Disk performance is also capped by the <b>VM size</b>, so a P30 on a tiny VM will not reach its IOPS.</p>` },
    { h: 'Availability: sets, zones and scale sets', p: `
      <ul>
        <li><b>Single VM</b>: 99.9% SLA with premium disks. Any planned maintenance or host failure means a reboot or downtime.</li>
        <li><b>Availability set</b>: spreads VMs across fault domains (racks) and update domains inside one datacentre. SLA 99.95%. Older pattern; use when zones are unavailable.</li>
        <li><b>Availability zones</b>: physically separate datacentres (zone 1, 2, 3) in a region with independent power, cooling and network. Two or more VMs in different zones: SLA 99.99%. Put a Standard Load Balancer (zone-redundant) in front.</li>
        <li><b>VM Scale Sets</b>: Flexible orchestration mode is recommended. It spreads instances across zones and fault domains, supports autoscale (CPU, schedule, queue length), <b>automatic repairs</b> (replace unhealthy instances using a health probe) and <b>rolling upgrades</b> (update a few instances at a time).</li>
        <li><b>Stateful servers</b> (databases, file servers) need application-level replication (Always On availability groups, DFS-R) in addition to zones.</li>
      </ul>` },
    { h: 'Pricing levers: reservations, Hybrid Benefit, Spot, shutdown', p: `
      <table><tr><th>Lever</th><th>Typical saving</th><th>Catch</th></tr>
      <tr><td>Reserved Instance (1 or 3 year)</td><td>About 35–40% (1 yr), 55–60%+ (3 yr)</td><td>Commitment; size flexibility within a family; exchanges and refunds are limited</td></tr>
      <tr><td>Savings plan for compute</td><td>About 20–50% depending on term</td><td>Commit $/hour; flexible across families, regions, and services</td></tr>
      <tr><td>Azure Hybrid Benefit</td><td>Windows Server up to about 40%; SQL Server much more; also RHEL/SUSE</td><td>Needs eligible licences with Software Assurance or subscriptions; track compliance</td></tr>
      <tr><td>Spot VMs</td><td>Up to about 90%</td><td>Can be evicted with a 30-second notice; only for stateless, restartable work</td></tr>
      <tr><td>Auto-shutdown / schedules</td><td>About 65–70% for office-hours workloads</td><td>Dev/test only; deallocate (not just OS shutdown) to stop billing for compute</td></tr>
      <tr><td>Right-sizing</td><td>20–50%</td><td>Review CPU/memory in Azure Monitor and Advisor</td></tr></table>
      <p>Stack them: a steady production Windows VM with a 3-year reservation and Hybrid Benefit can cost less than half of pay-as-you-go.</p>` },
    { h: 'Patching with Azure Update Manager', p: `
      <ul>
        <li><b>Azure Update Manager</b> replaces the old Automation Update Management (retired in 2024). It works for Azure VMs and Arc-enabled servers (on-prem or other clouds) with no agent to install on Azure VMs beyond the guest extension.</li>
        <li><b>Assess</b>: periodic assessment shows missing updates per VM, classification and severity.</li>
        <li><b>Schedule</b>: a <b>maintenance configuration</b> defines the window (say Sunday 02:00–05:00 IST), reboot behaviour, classifications (Critical, Security) and the VMs it applies to (by resource group, tag or subscription).</li>
        <li><b>Patch orchestration</b>: for HA sets, patch zone by zone, not all at once. Use <code>patchMode: AutomaticByPlatform</code> for Azure-orchestrated patching that respects availability. Windows Server Azure Edition supports <b>hotpatch</b> (fewer reboots).</li>
        <li><b>Test first</b>: patch a dev ring a week before production; keep a rollback (snapshot or backup).</li>
      </ul>` },
    { h: 'Secure access: Bastion instead of public RDP/SSH', p: `
      <p>Never open ports 3389 or 22 to the internet. Bots find them within minutes. Options:</p>
      <ul>
        <li><b>Azure Bastion</b>: a managed jump service in your VNet (subnet <code>AzureBastionSubnet</code>, /26). Connect from the portal over TLS 443; the VM needs no public IP. SKUs: <b>Developer</b> (free, one VM at a time, shared pool), <b>Basic</b> (about $140/month), <b>Standard</b> (native client, IP-based connection, file transfer, scale units, about $210+/month), <b>Premium</b> (session recording, private-only deployment).</li>
        <li><b>Just-in-time access</b> (Defender for Cloud): opens port 22/3389 for your IP for a few hours on request, then closes it.</li>
        <li><b>VPN or ExpressRoute</b> plus private IPs only, for admin from the office network.</li>
        <li>Also: NSG with deny-by-default, Entra ID login for Windows/Linux VMs (no local passwords, with RBAC role <i>Virtual Machine Administrator Login</i>), disable password SSH, disk encryption, Trusted Launch.</li>
      </ul>` },
    { h: 'Backup and recovery', p: `
      <ul>
        <li><b>Azure Backup</b> for VMs: policy-based snapshots stored in a <b>Recovery Services vault</b>. Enhanced policy supports multiple backups per day. Instant restore keeps recent snapshots for fast recovery. Cost: about $5–10 per protected instance per month (by size) plus backup storage.</li>
        <li><b>Application-consistent</b> backups use VSS (Windows) or pre/post scripts (Linux); database VMs may need SQL-aware backup instead.</li>
        <li><b>Azure Site Recovery</b> replicates VMs to another region for disaster recovery with failover plans (RPO of minutes, RTO in tens of minutes).</li>
        <li><b>Test restores</b> quarterly: restore to a new VM, boot, verify the app. Enable <b>soft delete</b> and immutable vaults against ransomware.</li>
        <li>Do not rely on VM snapshots as the only backup; they live with the disk.</li>
      </ul>` },
    { h: 'When VMs are still the right answer', p: `
      <ul>
        <li><b>Legacy software</b> that installs with an MSI, uses Windows services, COM, or old .NET Framework features that App Service cannot host.</li>
        <li><b>Licensing</b> tied to a machine or core count, vendor products supported only on VMs, SQL Server features not in managed services (check SQL Managed Instance first).</li>
        <li><b>Lift-and-shift</b> migration: move first, modernise later. Use Azure Migrate, right-size, then reserve.</li>
        <li><b>OS-level control</b>: kernel modules, drivers, special networking appliances (NVA), GPU stacks.</li>
        <li><b>Predictable, steady, heavy workloads</b> where reserved VMs are cheapest.</li>
      </ul>
      <p>If none of these apply, move one layer right: App Service or Container Apps.</p>` },
  ],
  terms: [
    ['VM size', 'A named combination of vCPU, memory, disk throughput and network, such as <code>Standard_D4s_v5</code>.'],
    ['Burstable (B-series)', 'VM that earns CPU credits while idle and spends them when busy.'],
    ['Managed disk', 'Azure-managed block storage for VMs (Standard HDD/SSD, Premium SSD, Premium SSD v2, Ultra).'],
    ['Availability zone', 'A physically separate datacentre within an Azure region.'],
    ['Availability set', 'Spreads VMs across fault and update domains within one datacentre.'],
    ['VM Scale Set (VMSS)', 'A group of identical VMs managed as one, with autoscale and rolling upgrades.'],
    ['Flexible orchestration', 'Recommended VMSS mode: spreads across zones/fault domains and mixes VM types.'],
    ['Spot VM', 'Spare capacity VM sold at a discount that Azure can evict with short notice.'],
    ['Reserved Instance', 'A 1- or 3-year commitment for a VM size/region in exchange for a discount.'],
    ['Azure Hybrid Benefit', 'Use existing Windows Server, SQL Server, RHEL or SUSE licences to lower VM prices.'],
    ['Azure Update Manager', 'Service to assess and install OS updates on Azure and Arc servers on a schedule.'],
    ['Maintenance configuration', 'Defines a patching window, reboot behaviour and update classifications.'],
    ['Azure Bastion', 'Managed jump host giving RDP/SSH over TLS to private VMs without public IPs.'],
    ['Just-in-time (JIT) access', 'Temporarily opens management ports for approved users.'],
    ['Recovery Services vault', 'Storage and management container for Azure Backup and Site Recovery.'],
    ['Azure Site Recovery', 'Replicates VMs to another region for disaster recovery.'],
  ],
  links: [
    ['Virtual machine sizes overview', 'https://learn.microsoft.com/azure/virtual-machines/sizes/overview'],
    ['Azure managed disk types', 'https://learn.microsoft.com/azure/virtual-machines/disks-types'],
    ['Availability options for VMs', 'https://learn.microsoft.com/azure/virtual-machines/availability'],
    ['Virtual Machine Scale Sets overview', 'https://learn.microsoft.com/azure/virtual-machine-scale-sets/overview'],
    ['Azure Update Manager', 'https://learn.microsoft.com/azure/update-manager/overview'],
    ['Azure Bastion', 'https://learn.microsoft.com/azure/bastion/bastion-overview'],
    ['Azure Backup for VMs', 'https://learn.microsoft.com/azure/backup/backup-azure-vms-introduction'],
    ['Azure Hybrid Benefit', 'https://learn.microsoft.com/azure/virtual-machines/windows/hybrid-use-benefit-licensing'],
  ],

  arch: [
    {
      id: 'vmss', title: 'VM scale set across zones with Bastion', vb: [360, 400],
      desc: 'Users reach a <b>zone-redundant load balancer</b> that spreads requests over a scale set with one VM in each of three availability zones. Admins connect through <b>Bastion</b>, not a public IP. All VMs use the same database.',
      normal: 'Normal day: traffic spreads evenly across three zones; admin sessions use Bastion.',
      zones: [
        { label: 'Zone 1', x: 11, y: 168, w: 108, h: 98, tone: 'net' },
        { label: 'Zone 2', x: 126, y: 168, w: 108, h: 98, tone: 'net' },
        { label: 'Zone 3', x: 241, y: 168, w: 108, h: 98, tone: 'net' },
      ],
      nodes: [
        { id: 'users', label: 'Users', sub: 'web / API', icon: '👥', x: 100, y: 36, kind: 'source', rate: 2,
          info: { what: 'Customers or staff calling the app.' } },
        { id: 'admin', label: 'Admin', sub: 'RDP / SSH', icon: '🧑‍💻', x: 290, y: 36, kind: 'source', rate: 0.3,
          info: { what: 'An engineer who needs to log in to a VM. Authenticates with Entra ID and MFA in the portal.' } },
        { id: 'lb', label: 'Load balancer', sub: 'zone-redundant', icon: '⚖️', x: 100, y: 112, conc: 30, cap: 60, retries: 2, retryDelay: 0.4,
          info: { what: 'Standard Load Balancer with a zone-redundant front end. A health probe removes failed VMs from rotation.', how: ['Probe every 5 s, 2 failures = out', 'Rules per port'], cost: 'About $20/month for a few rules plus data processed.', breaks: ['Probe path wrong: all VMs marked unhealthy', 'Basic SKU does not support zones'], see: 'front-door-appgw' } },
        { id: 'bas', label: 'Bastion', sub: 'no public IP on VM', icon: '🛂', x: 290, y: 112, kind: 'sec', conc: 5, cap: 10,
          info: { what: 'Managed jump service. TLS from the browser; the VM keeps only a private IP.', cost: 'Developer SKU free; Basic about $140/month; Standard about $210+/month.', breaks: ['NSG blocks Bastion subnet to VM on 22/3389', 'Subnet must be named AzureBastionSubnet, /26 or larger'], see: 'vnet' } },
        { id: 'vm1', label: 'VM · zone 1', sub: 'D2s v5', icon: '🖥️', x: 65, y: 222, w: 90, conc: 4, cap: 3.2, maxWait: 6,
          info: { what: 'Instance of the scale set pinned to zone 1.', how: ['Same image and extension on every instance', 'Automatic repair if health probe fails'], breaks: ['Local state is lost when the instance is replaced', 'Patched at the same time as others: outage'] } },
        { id: 'vm2', label: 'VM · zone 2', sub: 'D2s v5', icon: '🖥️', x: 180, y: 222, w: 90, conc: 4, cap: 3.2, maxWait: 6,
          info: { what: 'Instance in zone 2.' } },
        { id: 'vm3', label: 'VM · zone 3', sub: 'D2s v5', icon: '🖥️', x: 295, y: 222, w: 90, conc: 4, cap: 3.2, maxWait: 6,
          info: { what: 'Instance in zone 3.' } },
        { id: 'db', label: 'Azure SQL', sub: 'zone redundant', icon: '🗄️', x: 180, y: 336, kind: 'store', conc: 12, cap: 20,
          info: { what: 'Shared data tier. Keep state here, not on the VMs, so any instance can be replaced.', see: 'sql' } },
      ],
      links: [
        { from: 'users', to: 'lb', label: 'HTTPS' },
        { from: 'admin', to: 'bas', label: 'TLS 443' },
        { from: 'lb', to: 'vm1' }, { from: 'lb', to: 'vm2' }, { from: 'lb', to: 'vm3' },
        { from: 'bas', to: 'vm2', dash: true, label: 'RDP/SSH', via: [[290, 168], [230, 168]] },
        { from: 'vm1', to: 'db' }, { from: 'vm2', to: 'db' }, { from: 'vm3', to: 'db' },
      ],
      scenarios: [
        { id: 'zonedown', label: 'Zone 1 down', down: ['vm1'], desc: '<b>Zone 1 loses power.</b> The load balancer\'s probe fails for VM 1 and the retry sends requests to zones 2 and 3 (amber). Capacity drops by a third and a few requests are still lost before the probe reacts, but the service stays up. This is why you need at least two zones and some headroom (N+1).' },
        { id: 'patch', label: 'Patch reboot, no HA', down: ['vm1', 'vm2', 'vm3'], desc: '<b>All VMs are patched and rebooted at the same time</b> (one schedule, no ordering). Nothing can answer, so every request fails (red). Fix: patch zone by zone (maintenance configuration with <code>AutomaticByPlatform</code> or rolling upgrade) and keep at least N-1 instances running.' },
        { id: 'spike', label: 'Traffic ×4', load: 4, desc: '<b>Traffic jumps 4×.</b> Three VMs saturate: queues fill and requests are rejected. VMSS autoscale would add instances, but a new VM takes minutes to boot and start the app, so keep headroom or scale on a schedule.' },
        { id: 'bastiondown', label: 'Bastion unavailable', down: ['bas'], desc: '<b>Bastion is down or misconfigured.</b> Admin sessions fail (red) but customer traffic is unaffected: management and data paths are separate. Keep a break-glass option (serial console, JIT) and test it.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A request and an admin session', diagram: 'vmss',
      steps: [
        { t: 'The user connects to the front end', links: ['users>lb'], d: '<p>DNS points to the load balancer\'s zone-redundant public IP (or an internal IP behind Application Gateway/Front Door). The traffic enters the region through any zone.</p>' },
        { t: 'The probe decides who is healthy', nodes: ['lb'], d: '<p>The load balancer probes each VM every few seconds (TCP port or HTTP path such as <code>/health</code>). Unhealthy instances get no new connections.</p>', tip: 'Make the health path check the app, not just the OS.' },
        { t: 'One VM serves the request', links: ['lb>vm1', 'lb>vm2', 'lb>vm3'], d: '<p>A 5-tuple hash picks a VM. The VM runs the app and talks to the database. No local state, so any VM can serve the next request.</p>' },
        { t: 'Admin connects through Bastion', links: ['admin>bas', 'bas>vm2'], d: '<p>The engineer signs in to the portal (Entra ID, MFA), opens "Connect → Bastion". The browser gets an RDP/SSH session over TLS 443; Bastion connects to the VM\'s <b>private IP</b>. No inbound port is open to the internet.</p>', warn: 'If you have a public IP and open 3389 as well, Bastion gives no protection.' },
        { t: 'Patching window', nodes: ['vm1', 'vm2', 'vm3'], d: '<p>Update Manager patches one zone at a time: VM leaves the load balancer rotation, patches, reboots, passes the probe, rejoins; then the next. Users never notice.</p>' },
        { t: 'A zone fails', nodes: ['vm1'], d: '<p>Power or cooling fails in zone 1. The probe marks VM 1 unhealthy; VMSS automatic repairs replace it in a healthy zone. The remaining zones carry the load.</p>' },
      ],
    },
  ],

  options: {
    intro: 'How to buy and run VM capacity.',
    cols: ['', 'Pay-as-you-go', 'Reserved (1–3 yr)', 'Savings plan', 'Spot', 'Scheduled start/stop'],
    rows: [
      ['Discount vs list', '0%', 'About 35–60%', 'About 20–50%', 'Up to about 90%', 'About 65% for office hours'],
      ['Commitment', 'None', '1 or 3 years, specific size/region', '1 or 3 years, $ per hour', 'None', 'None'],
      ['Flexibility', 'Full', 'Limited (size flexibility in family)', 'High', 'Can be evicted', 'Full'],
      ['Best for', 'Unknown or short-lived', 'Steady production', 'Mixed estate with changing sizes', 'Batch, rendering, CI agents', 'Dev/test, training labs'],
      ['Risk', 'Highest unit price', 'Paying for unused capacity if you shrink', 'Same', 'Interruption', 'Forgetting to deallocate'],
    ],
    best: [
      { name: 'Reservations', when: 'The workload will run for a year or more at a stable size.' },
      { name: 'Savings plan', when: 'Compute will stay but sizes, regions or services (App Service, Functions Premium) change.' },
      { name: 'Spot', when: 'Fault-tolerant batch jobs, build agents, stateless workers.' },
      { name: 'Hybrid Benefit', when: 'You own Windows Server or SQL licences with Software Assurance. Apply it on top of the others.' },
      { name: 'Auto-shutdown', when: 'Dev/test machines used only in working hours.' },
    ],
  },
  decide: {
    title: 'Do I really need a VM?', start: 'q1',
    nodes: {
      q1: { q: 'Does the software need a full OS: custom installer, Windows services, drivers, machine-bound licence or vendor-mandated VM?', a: [['Yes', 'q2'], ['No', 'rPaas']] },
      q2: { q: 'Is it business critical (must survive a zone or host failure)?', a: [['Yes', 'q3'], ['No', 'rSingle']] },
      q3: { q: 'Can the app run as several identical instances (stateless or replicated)?', a: [['Yes', 'q4'], ['No, single stateful server', 'rStateful']] },
      q4: { q: 'Is the load interruptible batch work (can be restarted)?', a: [['Yes', 'rSpot'], ['No', 'rVmss']] },
      rPaas: { r: 'Use App Service, Container Apps or Functions instead', why: 'No OS to patch; see the compute choices chapter.' },
      rSingle: { r: 'Single VM with Premium SSD, backup and auto-shutdown where possible', why: '99.9% SLA with premium disks; accept downtime for maintenance; use Bastion and Update Manager.' },
      rStateful: { r: 'Two VMs in different zones with application-level replication (and Site Recovery for DR)', why: 'Zones protect infrastructure; replication protects data.' },
      rSpot: { r: 'VMSS with Spot priority (optionally mixed with regular instances)', why: 'Large savings; handle eviction by checkpointing and retries.' },
      rVmss: { r: 'VM Scale Set (Flexible) across 3 zones behind a Standard Load Balancer', why: '99.99% with 2+ zones, autoscale, rolling upgrades, automatic repairs.' },
    },
  },

  cost: {
    intro: 'Monthly cost of VMs in different purchase models (D2s v5, about $0.096 per hour Linux, $0.188 Windows pay-as-you-go). Includes one 128 GB Premium SSD per VM (about $19). Load balancer, Bastion and backup are not included.',
    inputs: [
      { id: 'n', label: 'Number of VMs', min: 1, max: 20, val: 3, unit: '' },
      { id: 'win', label: 'Windows (1) or Linux (0)', min: 0, max: 1, val: 0, unit: '' },
      { id: 'hrs', label: 'Hours per day running (scheduled plan)', min: 1, max: 24, val: 10, unit: 'h' },
    ],
    plans: [
      { name: 'Pay-as-you-go 24x7', note: 'no commitment', items: [
        { label: 'VM compute (Linux rate)', unit: 'VM-hour', price: 0.096, qty: v => v.n * 730 },
        { label: 'Windows licence surcharge', unit: 'VM-hour', price: 0.092, qty: v => v.win * v.n * 730 },
        { label: 'Premium SSD 128 GB', unit: 'disk-month', price: 19, qty: v => v.n },
      ] },
      { name: 'Pay-as-you-go, scheduled hours only', note: 'deallocated outside the schedule (disks still billed)', items: [
        { label: 'VM compute (Linux rate)', unit: 'VM-hour', price: 0.096, qty: v => v.n * v.hrs * 30 },
        { label: 'Windows licence surcharge', unit: 'VM-hour', price: 0.092, qty: v => v.win * v.n * v.hrs * 30 },
        { label: 'Premium SSD 128 GB', unit: 'disk-month', price: 19, qty: v => v.n },
      ] },
      { name: '3-year reservation + Hybrid Benefit', note: 'about 60% off compute; Windows licence covered by your own', items: [
        { label: 'Reserved compute (approx.)', unit: 'VM-hour', price: 0.038, qty: v => v.n * 730 },
        { label: 'Premium SSD 128 GB', unit: 'disk-month', price: 19, qty: v => v.n },
      ] },
      { name: '1-year reservation', note: 'about 37% off compute; licence still paid for Windows', items: [
        { label: 'Reserved compute (approx.)', unit: 'VM-hour', price: 0.060, qty: v => v.n * 730 },
        { label: 'Windows licence surcharge', unit: 'VM-hour', price: 0.092, qty: v => v.win * v.n * 730 },
        { label: 'Premium SSD 128 GB', unit: 'disk-month', price: 19, qty: v => v.n },
      ] },
      { name: 'Spot (interruptible)', noBest: true, note: 'about 70% off, can be evicted; only for restartable work', items: [
        { label: 'Spot compute (approx. price)', unit: 'VM-hour', price: 0.030, qty: v => v.n * 730 },
        { label: 'Premium SSD 128 GB', unit: 'disk-month', price: 19, qty: v => v.n },
      ] },
    ],
    tips: [
      'Reserve only the steady baseline you are sure of; leave bursts on pay-as-you-go or autoscale.',
      'A deallocated VM costs nothing for compute but its disks and public IPs still bill. Delete what you no longer need.',
      'Combine: reservation + Hybrid Benefit + right-sizing is how a Windows estate gets cut by half or more.',
      'Add the invisible costs: Bastion (about $140 Basic), backup (about $5–10 per VM plus storage), Log Analytics, egress and a load balancer.',
      'Use Azure Advisor cost recommendations for idle and oversized VMs every month.',
    ],
  },

  build: {
    intro: 'Build a zone-spread web tier: a VNet with Bastion, a Flexible VM Scale Set in 3 zones behind a Standard Load Balancer, a weekly patch schedule, backup and an autoscale rule.',
    arch: 'VNet (web subnet + AzureBastionSubnet) → Bastion → VMSS (3 zones, no public IPs) → Standard LB → Update Manager schedule + Backup vault.',
    steps: [
      { t: 'Create the network and Bastion', d: 'Bastion lives in its own /26 subnet. The web VMs get no public IPs.',
        cli: 'az group create -n rg-web-prod -l centralindia\naz network vnet create -g rg-web-prod -n vnet-web-prod --address-prefixes 10.20.0.0/16 \\\n  --subnet-name snet-web --subnet-prefixes 10.20.1.0/24\naz network vnet subnet create -g rg-web-prod --vnet-name vnet-web-prod -n AzureBastionSubnet --address-prefixes 10.20.250.0/26\naz network public-ip create -g rg-web-prod -n pip-bastion --sku Standard --zone 1 2 3\naz network bastion create -g rg-web-prod -n bas-web-prod --vnet-name vnet-web-prod --public-ip-address pip-bastion --sku Standard',
        portal: '1. Create a <b>Virtual network</b> with subnet <code>snet-web</code>.\n2. Create <b>Azure Bastion</b> (Standard) in the same VNet; the portal creates <code>AzureBastionSubnet</code> for you.\n3. Add an NSG on <code>snet-web</code> that allows 22/3389 only from the Bastion subnet.' },
      { t: 'Create the scale set across three zones with a load balancer', d: 'Flexible orchestration, rolling upgrades, SSH key only, no public IP on instances.',
        cli: 'az vmss create -g rg-web-prod -n vmss-web --image Ubuntu2204 --vm-sku Standard_D2s_v5 \\\n  --instance-count 3 --zones 1 2 3 --orchestration-mode Flexible \\\n  --vnet-name vnet-web-prod --subnet snet-web --lb lb-web --public-ip-address "" \\\n  --admin-username azureuser --generate-ssh-keys --upgrade-policy-mode Rolling \\\n  --storage-sku Premium_LRS --os-disk-size-gb 64\naz network lb probe create -g rg-web-prod --lb-name lb-web -n probe-http --protocol Http --port 80 --path /health --interval 5\naz network lb rule create -g rg-web-prod --lb-name lb-web -n rule-http --protocol Tcp --frontend-port 80 --backend-port 80 --probe-name probe-http',
        bicep: "resource vmss 'Microsoft.Compute/virtualMachineScaleSets@2024-03-01' = {\n  name: 'vmss-web'\n  location: resourceGroup().location\n  zones: [ '1', '2', '3' ]\n  sku: { name: 'Standard_D2s_v5', tier: 'Standard', capacity: 3 }\n  properties: {\n    orchestrationMode: 'Flexible'\n    platformFaultDomainCount: 1\n    singlePlacementGroup: false\n    virtualMachineProfile: {\n      osProfile: { computerNamePrefix: 'web', adminUsername: 'azureuser', linuxConfiguration: { disablePasswordAuthentication: true, ssh: { publicKeys: [ { path: '/home/azureuser/.ssh/authorized_keys', keyData: sshKey } ] } } }\n      storageProfile: { imageReference: { publisher: 'Canonical', offer: '0001-com-ubuntu-server-jammy', sku: '22_04-lts-gen2', version: 'latest' }, osDisk: { createOption: 'FromImage', managedDisk: { storageAccountType: 'Premium_LRS' } } }\n      networkProfile: { networkApiVersion: '2020-11-01', networkInterfaceConfigurations: [ { name: 'nic', properties: { primary: true, ipConfigurations: [ { name: 'ipc', properties: { subnet: { id: subnetId }, loadBalancerBackendAddressPools: [ { id: backendPoolId } ] } } ] } } ] }\n    }\n  }\n}" },
      { t: 'Autoscale and automatic repairs', d: 'Scale 3 to 9 on CPU, and replace instances whose probe fails.',
        cli: 'VMSS_ID=$(az vmss show -g rg-web-prod -n vmss-web --query id -o tsv)\naz monitor autoscale create -g rg-web-prod --resource $VMSS_ID --resource-type Microsoft.Compute/virtualMachineScaleSets \\\n  -n as-vmss-web --min-count 3 --max-count 9 --count 3\naz monitor autoscale rule create -g rg-web-prod --autoscale-name as-vmss-web \\\n  --condition "Percentage CPU > 65 avg 10m" --scale out 2 --cooldown 10\naz monitor autoscale rule create -g rg-web-prod --autoscale-name as-vmss-web \\\n  --condition "Percentage CPU < 30 avg 20m" --scale in 1 --cooldown 20' },
      { t: 'Weekly patching with Update Manager', d: 'Define a maintenance window and assign VMs by tag. IST window on Sundays.',
        bicep: "resource mc 'Microsoft.Maintenance/maintenanceConfigurations@2023-04-01' = {\n  name: 'mc-web-weekly'\n  location: resourceGroup().location\n  properties: {\n    maintenanceScope: 'InGuestPatch'\n    visibility: 'Custom'\n    extensionProperties: { InGuestPatchMode: 'User' }\n    maintenanceWindow: {\n      startDateTime: '2026-12-13 02:00'\n      duration: '03:00'\n      timeZone: 'India Standard Time'\n      recurEvery: 'Week Sunday'\n    }\n    installPatches: {\n      rebootSetting: 'IfRequired'\n      linuxParameters: { classificationsToInclude: [ 'Critical', 'Security' ] }\n      windowsParameters: { classificationsToInclude: [ 'Critical', 'Security' ] }\n    }\n  }\n}",
        portal: '1. <b>Azure Update Manager → Schedule updates → Create</b>: name <code>mc-web-weekly</code>, maintenance scope <b>Guest</b>.\n2. Window: Sunday 02:00, 3 hours, time zone India Standard Time, reboot <b>If required</b>.\n3. <b>Dynamic scope</b>: subscription + tag <code>patch-group = web</code>.\n4. Set VMs to <b>Patch orchestration: Azure-orchestrated</b> so zones are patched in order.' },
      { t: 'Back up and test a restore', d: 'Daily backup with a Recovery Services vault; restore to a new VM quarterly.',
        cli: 'az backup vault create -g rg-web-prod -n rsv-web-prod -l centralindia\n# for a standalone VM (scale set Flexible instances are protected per VM):\naz backup protection enable-for-vm -g rg-web-prod --vault-name rsv-web-prod --vm <vm-name> --policy-name DefaultPolicy\naz backup protection backup-now -g rg-web-prod --vault-name rsv-web-prod --container-name <vm-name> --item-name <vm-name> --backup-management-type AzureIaasVM --workload-type VM' },
    ],
    verify: [
      'Stop one instance: the load balancer probe fails for it and traffic continues from the other zones.',
      'Connecting with RDP/SSH from your laptop to the VM private IP fails; Bastion works.',
      'The Update Manager history shows the next scheduled window and a successful assessment.',
      'A test restore from the vault boots and serves the app.',
      'CPU load test scales the set from 3 to more instances within a few minutes.',
    ],
  },

  pitfalls: [
    { t: 'Public RDP/SSH', symptom: 'Failed login floods in the security log; compromise within days.', cause: 'Port 3389/22 open to the internet with a public IP on the VM.', fix: 'Remove public IPs, use Bastion or JIT, NSG deny by default, Entra ID login.' },
    { t: 'Single VM in production', symptom: 'Planned maintenance or a host failure causes downtime.', cause: 'No redundancy.', fix: 'Two or more VMs across zones behind a load balancer, or accept a documented RTO with backup.' },
    { t: 'Patching everything at once', symptom: 'Brief total outage every Sunday night.', cause: 'One schedule reboots all instances together.', fix: 'Azure-orchestrated patching zone by zone, rolling upgrades, health probes.' },
    { t: 'Pet servers with local state', symptom: 'Cannot replace a VM; hand-edited config; data loss on rebuild.', cause: 'State on the VM disk and manual changes.', fix: 'Immutable images (Compute Gallery), cloud-init/Custom Script, state in databases or storage.' },
    { t: 'Paying for stopped VMs', symptom: 'Bill still high after "shutting down" dev VMs.', cause: 'OS shutdown without deallocate; disks and IPs still billed.', fix: 'Deallocate, use auto-shutdown or Start/Stop automation, delete orphan disks and IPs.' },
    { t: 'Oversized or wrong family', symptom: 'CPU at 5% on D8; or B-series throttled at 100%.', cause: 'Guessing sizes; burstable VM running steady load.', fix: 'Check metrics and Advisor; use D/F for steady CPU, B only for spiky low average.' },
    { t: 'No tested backup', symptom: 'Restore fails or misses data when needed.', cause: 'Backup assumed to work, app-consistency not tested.', fix: 'Quarterly restore drill; soft delete and immutability on the vault.' },
    { t: 'Quota or SKU unavailable', symptom: 'Deployment fails with QuotaExceeded or SKU not available in zone.', cause: 'Default vCPU quota or capacity limits in the region/zone.', fix: 'Request quota early; keep an alternative size in the template.' },
    { t: 'Spot used for stateful work', symptom: 'Jobs vanish mid-run.', cause: 'Spot eviction with 30 seconds notice.', fix: 'Checkpoint and retry; use Spot only for restartable workloads, mix with regular instances.' },
  ],

  checklist: [
    'At least two VMs in different availability zones behind a Standard Load Balancer (or documented single-VM exception).',
    'Premium SSD disks for production; temporary disk used only for cache.',
    'No public IPs or open RDP/SSH; Bastion or JIT; NSGs deny by default; Entra ID login.',
    'Update Manager schedule with maintenance window, zone-by-zone orchestration and a dev ring.',
    'Azure Backup enabled with soft delete; restore tested this quarter.',
    'VMSS Flexible with autoscale limits, health probe, automatic repairs and rolling upgrades.',
    'Reservations or savings plan on the steady baseline; Hybrid Benefit applied where licensed.',
    'Auto-shutdown for dev/test; Advisor recommendations reviewed monthly.',
    'Monitoring: Azure Monitor agent, alerts on CPU, memory, disk and heartbeat.',
    'Images built (Compute Gallery) and configuration as code; no snowflake servers.',
  ],
  quiz: [
    { q: 'Which setup gives the 99.99% VM SLA?', a: ['One VM with Premium SSD', 'Two or more VMs in an availability set', 'Two or more VMs across availability zones', 'A VM with a public IP'], c: 2, why: 'Zone-spread instances give 99.99%; sets give 99.95%; a single premium-disk VM 99.9%.' },
    { q: 'How do you reach a VM that has no public IP, without a VPN?', a: ['Open port 3389', 'Azure Bastion', 'Function key', 'Public load balancer rule'], c: 1, why: 'Bastion provides RDP/SSH over TLS to private IPs.' },
    { q: 'Which VM family suits an in-memory cache with lots of RAM per core?', a: ['B', 'D', 'E', 'F'], c: 2, why: 'E-series is memory optimised (about 8 GB per vCPU).' },
    { q: 'Dev VMs are used 10 hours a day. Cheapest sensible move?', a: ['3-year reservation', 'Auto-shutdown / scheduled deallocate', 'Spot', 'Move to AKS'], c: 1, why: 'Deallocating stops compute billing outside working hours.' },
    { q: 'A patch run reboots all three VMs at once. What was missing?', a: ['A bigger VM', 'Zone-by-zone orchestrated patching with health checks', 'More disks', 'A Basic load balancer'], c: 1, why: 'Use Azure-orchestrated patching and keep capacity available during maintenance.' },
    { q: 'Where should a stateless VMSS instance keep customer data?', a: ['On the OS disk', 'On the temporary disk', 'In an external database or storage', 'In RAM only'], c: 2, why: 'Instances can be replaced at any time.' },
    { q: 'When are Spot VMs appropriate?', a: ['A production database', 'Interruptible, restartable batch work', 'A domain controller', 'A single critical web server'], c: 1, why: 'Spot VMs can be evicted with short notice.' },
    { q: 'What replaced Automation Update Management for patching?', a: ['Azure Update Manager', 'Azure Advisor', 'Logic Apps', 'Azure Policy'], c: 0, why: 'Update Manager is the current service.' },
  ],
});
