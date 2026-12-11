BOOK.add({
  id: 'azure-basics', part: 1, order: 1, icon: '🧭', minutes: 30,
  title: 'How Azure is organised',
  tagline: 'Tenant, subscriptions, resource groups, regions, zones and what happens when you click Create.',
  summary: 'Azure is a <b>hierarchy of containers</b> (tenant → management groups → subscriptions → resource groups → resources) sitting on top of a <b>global network of regions</b>. Every action you take, from the portal or from code, goes through one front door called <b>Azure Resource Manager (ARM)</b>, which checks who you are, what you may do and what policy allows, and only then asks the right service to do the work.',
  analogy: 'Think of a big company campus. The <b>tenant</b> is the company badge office (who is a person). <b>Subscriptions</b> are separate departments with their own budget. <b>Resource groups</b> are the project rooms inside a department. <b>Resources</b> are the desks and machines. Every request goes through the same reception desk (ARM), which checks your badge, the house rules (policy) and only then calls the right team (resource provider).',
  points: [
    '<b>Tenant</b> = your Microsoft Entra ID directory (people and apps). One tenant can hold many subscriptions.',
    '<b>Subscription</b> is the billing, quota and access boundary. Most companies use several (prod, non-prod, platform).',
    '<b>Resource group</b> is a folder for resources that share a life cycle. It is free and holds only metadata. Delete the group and everything inside goes.',
    '<b>Region</b> = a set of datacentres in one area (for example <code>centralindia</code>). <b>Availability zones</b> = separate datacentres inside a region.',
    '<b>Control plane</b> (ARM, <code>management.azure.com</code>) creates and configures things. <b>Data plane</b> (the service endpoint, for example <code>mystore.blob.core.windows.net</code>) uses them. Different permissions, different throttling.',
    'Everything you do through portal, CLI, PowerShell, Bicep or Terraform is the <b>same REST call to ARM</b>. So RBAC, policy, locks and the Activity Log work the same for all tools.',
  ],
  read: [
    { h: 'The hierarchy, top to bottom', p: `
      <table><tr><th>Level</th><th>What it is</th><th>What you do here</th></tr>
      <tr><td><b>Tenant</b> (Entra ID)</td><td>The identity directory, for example <code>contoso.onmicrosoft.com</code>. Holds users, groups, apps.</td><td>Sign-in, MFA, Conditional Access. One company usually has one tenant.</td></tr>
      <tr><td><b>Management group</b></td><td>Optional folders that hold subscriptions. Up to 6 levels deep under the root group.</td><td>Apply policy and RBAC once to many subscriptions.</td></tr>
      <tr><td><b>Subscription</b></td><td>Billing and limits boundary. Each resource lives in exactly one.</td><td>Separate prod from non-prod, one per team or workload, track cost.</td></tr>
      <tr><td><b>Resource group</b></td><td>A logical folder with a region for its <i>metadata</i>. Resources inside can be in other regions.</td><td>Group by life cycle: things deployed and deleted together.</td></tr>
      <tr><td><b>Resource</b></td><td>The actual thing: VM, storage account, Service Bus namespace, web app.</td><td>Configure, secure, monitor.</td></tr></table>
      <p>Access (RBAC) and policy are <b>inherited downwards</b>: grant Reader on a management group and the person can read everything below it.</p>
      <p class="note">A subscription trusts exactly one tenant at a time. You can move a subscription to another tenant, but its role assignments are lost, so plan it.</p>` },
    { h: 'Regions, region pairs and availability zones', p: `
      <p>A <b>region</b> is a group of datacentres close to each other. India has several: <code>centralindia</code> (Pune), <code>southindia</code> (Chennai), <code>westindia</code> (Mumbai), plus newer ones. Not every service or VM size exists in every region, so check before you design.</p>
      <ul>
        <li><b>Availability zone (AZ)</b>: a physically separate datacentre (own power, cooling, network) inside a region that has zones. Regions with zones have at least 3. A zone-redundant service survives the loss of one datacentre.</li>
        <li><b>Region pair</b>: Microsoft pairs regions in the same geography (for example Central India and South India) for disaster recovery. Platform updates are rolled out to one region of a pair at a time, and some geo-redundant storage copies go to the pair.</li>
        <li><b>Zonal vs zone-redundant</b>: <i>zonal</i> means you pin a resource to zone 1, 2 or 3 (a VM). <i>Zone-redundant</i> means the service spreads itself across zones for you (zone-redundant storage, SQL, App Service plans with zone redundancy).</li>
      </ul>
      <table><tr><th>Design</th><th>Survives</th><th>Typical VM SLA</th></tr>
      <tr><td>Single VM</td><td>Almost nothing</td><td>99.9% with premium SSD</td></tr>
      <tr><td>Two VMs in an availability set</td><td>Rack / host failure</td><td>99.95%</td></tr>
      <tr><td>Two VMs in two zones</td><td>One datacentre failure</td><td>99.99%</td></tr>
      <tr><td>Second region</td><td>Whole region failure</td><td>Your own design (see the HA/DR chapter)</td></tr></table>
      <p>Always check the current SLA table on Microsoft Learn; numbers change.</p>` },
    { h: 'Control plane vs data plane', p: `
      <p>Azure splits every service into two surfaces:</p>
      <table><tr><th></th><th>Control plane</th><th>Data plane</th></tr>
      <tr><td>Endpoint</td><td><code>management.azure.com</code> (ARM)</td><td>The service itself: <code>name.vault.azure.net</code>, <code>name.blob.core.windows.net</code> ...</td></tr>
      <tr><td>Examples</td><td>Create storage account, change SKU, add a Key Vault, set a firewall rule</td><td>Upload a blob, read a secret, send a message, run a SQL query</td></tr>
      <tr><td>RBAC actions</td><td><code>Microsoft.Storage/storageAccounts/write</code></td><td><code>.../blobServices/containers/blobs/read</code> (in <code>dataActions</code>)</td></tr>
      <tr><td>Roles</td><td>Owner, Contributor, Reader</td><td>Storage Blob Data Reader, Key Vault Secrets User, Service Bus Data Sender</td></tr>
      <tr><td>Throttling</td><td>ARM limits per subscription / principal</td><td>Per service (for example storage account IOPS)</td></tr></table>
      <p><b>Why it matters:</b> an Owner of a storage account cannot necessarily read its blobs with Entra ID. And a control-plane problem (portal slow, deploy failing) rarely stops already-running data-plane traffic. Your running app usually keeps working while you cannot deploy.</p>` },
    { h: 'What happens when you click Create', p: `
      <ol>
        <li><b>You sign in.</b> The portal, CLI or SDK gets a token from <b>Entra ID</b> for the audience <code>https://management.azure.com/</code>.</li>
        <li><b>The request hits ARM:</b> a <code>PUT</code> to <code>/subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Storage/storageAccounts/{name}?api-version=...</code> with the JSON body.</li>
        <li><b>ARM authenticates</b> the token and <b>authorises</b> it with RBAC: does this principal have <code>.../write</code> at this scope?</li>
        <li><b>Policy is evaluated</b> (Azure Policy). A <code>deny</code> stops the request with <code>RequestDisallowedByPolicy</code>. A <code>modify</code> may add tags. Locks are checked too.</li>
        <li><b>ARM routes to the resource provider (RP)</b>, for example <code>Microsoft.Storage</code>. The RP must be <i>registered</i> in your subscription (most are automatic; if not: <code>az provider register</code>).</li>
        <li><b>The RP does the real work</b>, checks quota, and creates the resource. Long jobs return <code>201/202</code> and an <code>Azure-AsyncOperation</code> URL that the client polls until <code>Succeeded</code>.</li>
        <li><b>The Activity Log</b> records who did what, when and the result.</li>
      </ol>
      <p>Because the whole thing is a declarative REST API, "deploy the same template again" is safe: ARM compares and only changes what is different (idempotent).</p>` },
    { h: 'ARM throttling and quotas', p: `
      <p>ARM protects itself. Each subscription and principal gets a token-bucket allowance; when you exceed it you receive <code>429 Too Many Requests</code> with a <code>Retry-After</code> header. As a guide, the limits are about 1,200 writes and 12,000 reads per hour per subscription per principal (always check Learn for the current numbers). Typical causes: a script that loops <code>az resource show</code> over thousands of resources, or many pipelines deploying at the same moment.</p>
      <ul>
        <li>Honour <code>Retry-After</code>. The CLI and SDKs already retry with back-off; custom scripts must too.</li>
        <li>Use <b>Azure Resource Graph</b> for big read queries instead of listing resource by resource.</li>
        <li><b>Quotas</b> are different: they limit what you may create (for example 10 cores of a VM family in a region for a new subscription). Hitting one gives <code>QuotaExceeded</code>; request an increase under <b>Subscriptions → Usage + quotas</b>.</li>
      </ul>` },
    { h: 'How to organise your own estate', p: `
      <ul>
        <li><b>One tenant</b> unless there is a legal reason for two.</li>
        <li><b>Subscriptions per environment and per workload</b> (for example <code>sub-shop-prod</code>, <code>sub-shop-nonprod</code>). Quotas, budgets and blast radius are per subscription.</li>
        <li><b>Resource groups per application life cycle.</b> Shared things (a hub network) get their own group.</li>
        <li><b>Management groups</b> for policy: <i>Platform</i>, <i>Landing zones (prod / non-prod)</i>, <i>Sandbox</i>. See the Governance and Landing zones chapters.</li>
        <li><b>Naming and tags</b> from day one (next chapter).</li>
      </ul>` },
  ],
  terms: [
    ['Tenant', 'A dedicated instance of Microsoft Entra ID that holds your users, groups and app identities. Has a tenant ID (GUID) and a domain.'],
    ['Management group', 'A container above subscriptions used to apply policy and RBAC to many subscriptions at once.'],
    ['Subscription', 'The billing, quota and access boundary for resources. Identified by a subscription ID (GUID).'],
    ['Resource group', 'A logical container for resources that share a life cycle. Free to create. Deleting it deletes all contents.'],
    ['Resource', 'A manageable item such as a VM, database or web app. Has a type, a name and an ID path.'],
    ['Resource ID', 'The full path of a resource, like <code>/subscriptions/&lt;id&gt;/resourceGroups/rg-shop-prod/providers/Microsoft.Storage/storageAccounts/stshopprod01</code>.'],
    ['Region', 'A geographic area with Azure datacentres, for example centralindia.'],
    ['Availability zone', 'A physically separate datacentre within a region. A region with zones has at least three.'],
    ['Region pair', 'Two regions in one geography that Azure pairs for recovery and staged updates.'],
    ['ARM', 'Azure Resource Manager, the single management API and deployment engine behind the portal, CLI and templates.'],
    ['Resource provider (RP)', 'The service behind a namespace such as <code>Microsoft.Compute</code>. ARM forwards requests to it. May need registration per subscription.'],
    ['Control plane', 'Management operations that create or configure resources, served by ARM.'],
    ['Data plane', 'Operations that use the resource (read blob, send message), served by the service endpoint.'],
    ['Activity Log', 'A subscription-level log of control-plane operations (who, what, when, result). Kept 90 days by default.'],
    ['Idempotent deployment', 'Running the same declarative deployment again gives the same result and changes nothing extra.'],
  ],
  links: [
    ['Azure fundamentals: management hierarchy', 'https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-setup-guide/organize-resources'],
    ['Regions and availability zones', 'https://learn.microsoft.com/azure/reliability/availability-zones-overview'],
    ['What is Azure Resource Manager?', 'https://learn.microsoft.com/azure/azure-resource-manager/management/overview'],
    ['ARM request limits and throttling', 'https://learn.microsoft.com/azure/azure-resource-manager/management/request-limits-and-throttling'],
    ['Resource providers and types', 'https://learn.microsoft.com/azure/azure-resource-manager/management/resource-providers-and-types'],
  ],

  arch: [
    {
      id: 'create', title: 'What happens on Create', vb: [360, 470],
      desc: 'An engineer creates a resource. Follow the request: sign-in token from Entra ID, then ARM, then the policy check, then the resource provider, which builds the resource in a zone. Try the scenarios to see throttling, a policy deny and a zone outage.',
      normal: 'Normal day: every request passes all checks and the resource is created in either zone.',
      zones: [
        { label: 'Azure control plane', x: 8, y: 88, w: 344, h: 190, tone: 'net' },
        { label: 'Region centralindia', x: 8, y: 288, w: 344, h: 170, tone: 'net' },
      ],
      nodes: [
        { id: 'cli', label: 'Portal / CLI', sub: 'or Bicep pipeline', icon: '💻', x: 90, y: 40, kind: 'source', rate: 1, retries: 3, retryDelay: 1.5,
          info: { what: 'Any client. They all send the same REST call to ARM.', how: ['Sends <code>Authorization: Bearer &lt;token&gt;</code>', 'Honours <code>Retry-After</code> on 429'], breaks: ['Custom scripts that ignore 429 and hammer ARM'] } },
        { id: 'entra', label: 'Entra ID', sub: 'token for ARM', icon: '🪪', x: 270, y: 40, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Issues an access token whose audience is <code>https://management.azure.com/</code>. MFA and Conditional Access are applied here.', how: ['Token lifetime about 1 hour (cached by the CLI)'], cost: 'Free tier covers sign-in; Conditional Access needs P1.', breaks: ['Entra outage: no new tokens, but already running apps keep working until tokens expire'], see: 'entra-id' } },
        { id: 'arm', label: 'ARM', sub: 'management.azure.com', icon: '🚪', x: 180, y: 130, conc: 6, cap: 8, maxWait: 3,
          info: { what: 'The front door. Validates the token, checks RBAC, runs policy and routes to the provider.', how: ['Throttles per subscription and principal (429)', 'Records the Activity Log'], cost: 'Free. You pay for resources, not for the API.', breaks: ['Too many writes per hour: 429 with Retry-After'] } },
        { id: 'policy', label: 'Policy + locks', sub: 'deny / modify', icon: '📜', x: 180, y: 205, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Azure Policy evaluates the request against all assignments in scope. Locks block delete or write.', how: ['<code>deny</code> returns 403 RequestDisallowedByPolicy', '<code>modify</code> can add tags or settings on the way in'], see: 'governance' } },
        { id: 'rp', label: 'Resource prov.', sub: 'Microsoft.Compute', icon: '🏗️', x: 180, y: 335, fanout: false, conc: 10, cap: 20, retries: 3, retryDelay: 1.2,
          info: { what: 'The service team\'s code. Checks quota, picks capacity, creates the resource and updates its status.', how: ['Must be registered in the subscription', 'Returns 201/202 and an async operation URL'], breaks: ['QuotaExceeded', 'SkuNotAvailable in that zone or region'] } },
        { id: 'z1', label: 'VM zone 1', sub: 'datacentre A', icon: '🖥️', x: 90, y: 410, kind: 'store', conc: 10, cap: 30,
          info: { what: 'The resource, pinned to availability zone 1.' } },
        { id: 'z2', label: 'VM zone 2', sub: 'datacentre B', icon: '🖥️', x: 270, y: 410, kind: 'store', conc: 10, cap: 30,
          info: { what: 'The same kind of resource in zone 2. Used by zone-redundant designs.' } },
      ],
      links: [
        { from: 'cli', to: 'entra', label: 'get token', sync: true },
        { from: 'entra', to: 'arm', label: 'Bearer token', sync: true, at: 0.6 },
        { from: 'arm', to: 'policy', label: 'RBAC + policy', sync: true },
        { from: 'policy', to: 'rp', label: 'forward', sync: true },
        { from: 'rp', to: 'z1', label: 'create', sync: true },
        { from: 'rp', to: 'z2', label: 'create', sync: true },
      ],
      scenarios: [
        { id: 'throttle', label: 'ARM throttled 429', load: 12, desc: '<b>A pipeline fires many deployments at once.</b> ARM accepts only a few at a time and rejects the rest with <code>429</code>. In this simulation most are lost (red crosses); a real client must wait for <code>Retry-After</code> and try again. Fix: honour <code>Retry-After</code>, spread deployments, batch reads with Resource Graph.' },
        { id: 'deny', label: 'Policy denies', down: ['policy'], desc: '<b>A <code>deny</code> policy blocks the request</b> (for example "only centralindia and southindia allowed" or "no public IP"). The request stops at the policy step and nothing reaches the resource provider. The error text names the policy assignment.' },
        { id: 'zone1', label: 'Zone 1 outage', down: ['z1'], desc: '<b>Datacentre A is down.</b> Resources pinned to zone 1 fail (retries visible), while zone 2 keeps working. This is why a two-VM design spread over two zones keeps serving. Control plane and zone 2 are unaffected.' },
        { id: 'entradown', label: 'Entra down', down: ['entra'], desc: '<b>No tokens can be issued</b>, so nothing new can be created or changed. Important: apps already running are on the data plane and keep working while their cached tokens are valid.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Click Create: request to resource', diagram: 'create',
      steps: [
        { t: 'Get a token from Entra ID', links: ['cli>entra'], nodes: ['cli', 'entra'], d: '<p>The portal or <code>az login</code> signs you in (password, MFA, Conditional Access) and receives an <b>access token</b>. The token says who you are and is meant for ARM (audience <code>https://management.azure.com/</code>). It is valid for about an hour.</p>', tip: 'Run <code>az account get-access-token</code> to see a real token request (never paste the token anywhere).' },
        { t: 'Send the REST call to ARM', links: ['entra>arm'], d: '<p>The client sends <code>PUT https://management.azure.com/subscriptions/{id}/resourceGroups/rg-shop-prod/providers/Microsoft.Compute/virtualMachines/vm-web-01?api-version=2024-03-01</code> with the token in the <code>Authorization</code> header and the desired state as JSON.</p>' },
        { t: 'ARM checks RBAC', nodes: ['arm'], d: '<p>ARM reads the role assignments at this scope and above. Is there a role that allows <code>Microsoft.Compute/virtualMachines/write</code>? If not you get <code>403 AuthorizationFailed</code>.</p>', warn: 'Role assignments can take a few minutes to take effect after you create them.' },
        { t: 'Policy and locks', links: ['arm>policy'], d: '<p>Every policy assignment above the resource is evaluated against the request. <code>deny</code> blocks it, <code>modify</code> adds tags, <code>audit</code> only records. A <b>CanNotDelete</b> or <b>ReadOnly</b> lock on the scope also applies.</p>' },
        { t: 'Hand over to the resource provider', links: ['policy>rp'], d: '<p>ARM forwards the call to <code>Microsoft.Compute</code>. The provider validates the body, checks <b>quota</b> and capacity, then starts creating. The client gets <code>201 Created</code> or <code>202 Accepted</code> with an operation URL.</p>', warn: 'QuotaExceeded and SkuNotAvailable come from here, not from ARM.' },
        { t: 'The resource appears in a zone', links: ['rp>z1', 'rp>z2'], d: '<p>The VM is built on a host in the zone you requested (or a zone chosen for you). The client polls the operation URL until it says <code>Succeeded</code>. Portal "Deployment in progress" is exactly this polling.</p>' },
        { t: 'Everything is logged', nodes: ['arm'], d: '<p>The Activity Log stores the operation (caller, time, status). Route it to Log Analytics if you want longer retention and alerts, for example "someone deleted a resource group".</p>' },
      ],
    },
  ],

  options: {
    intro: 'The main design choice in this chapter is <b>how much to isolate</b> and <b>how much resilience</b> to buy inside Azure.',
    cols: ['', 'Single subscription', 'Subscription per environment', 'Subscription per workload and env'],
    rows: [
      ['Quota and limits', 'Shared by everything', 'Shared by app teams per env', 'Isolated per workload'],
      ['Blast radius of a mistake', 'Large', 'Medium', 'Small'],
      ['Cost reporting', 'Needs strict tags', 'Per environment', 'Natural per workload'],
      ['RBAC and policy', 'Hard to separate', 'Easy: prod vs non-prod', 'Easy and precise'],
      ['Admin effort', 'Lowest', 'Low', 'Needs automation (subscription vending)'],
      ['Good for', 'Learning, tiny proof of concept', 'Small companies, a few apps', 'Medium and large estates'],
    ],
    best: [
      { name: 'Two subscriptions (prod and non-prod)', when: 'A small team with a handful of apps. Cheap to run and already gives clean separation of access and cost.' },
      { name: 'Subscription per workload and environment', when: 'Many teams, regulated data or independent quotas. Create them by automation.' },
      { name: 'Availability zones inside a region', when: 'You need to survive a datacentre failure at low extra cost. Default for production in zone-enabled regions.' },
      { name: 'Second region', when: 'You need to survive a regional outage and can afford the extra cost and complexity.' },
    ],
  },
  decide: {
    title: 'How should I split subscriptions and regions?', start: 'q1',
    nodes: {
      q1: { q: 'Is this only for learning or a short proof of concept?', a: [['Yes', 'rOne'], ['No, it is for real workloads', 'q2']] },
      q2: { q: 'Do you have more than ~5 applications or several teams?', a: [['Yes', 'rMany'], ['No', 'rTwo']] },
      rOne: { r: 'One subscription, one resource group per experiment', why: 'Delete the resource group when done. Set a budget alert so a forgotten VM does not surprise you.' },
      rTwo: { r: 'Two subscriptions: prod and non-prod', why: 'Cheap separation. Add management groups later without moving resources.' },
      rMany: { r: 'Subscription per workload and environment under management groups', why: 'Create new ones through a repeatable process and apply policy at management group level.' },
    },
  },

  cost: {
    intro: 'The organisation containers (tenant, management groups, subscriptions, resource groups) are <b>free</b>. You pay for resources. The biggest decision here is how much redundancy to buy. Example: web servers, about $0.10 per hour for a 2-vCPU general purpose VM (check your size).',
    inputs: [
      { id: 'vms', label: 'VMs needed to carry the load', min: 1, max: 20, val: 2, unit: 'VMs' },
      { id: 'gb', label: 'Data replicated to second region per month', min: 10, max: 5000, val: 200, log: true, unit: 'GB' },
    ],
    plans: [
      { name: 'Single zone', note: 'cheapest, no datacentre resilience', items: [
        { label: 'VM hours', note: 'about $0.10/hour for a D2s-class VM', unit: 'VM-hour', price: 0.10, qty: v => v.vms * 730 },
        { label: 'Premium SSD 128 GB per VM', note: 'about', unit: 'disk-month', price: 19, qty: v => v.vms },
      ] },
      { name: 'Two zones', note: 'one extra VM so one zone can fail, plus a Standard load balancer', items: [
        { label: 'VM hours (+1 VM for headroom)', unit: 'VM-hour', price: 0.10, qty: v => (v.vms + 1) * 730 },
        { label: 'Premium SSD 128 GB per VM', unit: 'disk-month', price: 19, qty: v => v.vms + 1 },
        { label: 'Standard load balancer, base rules', note: 'about, plus data processed', unit: 'month', price: 18, qty: v => 1 },
      ] },
      { name: 'Two regions (warm standby)', note: 'second region with half capacity and data copy', items: [
        { label: 'VM hours primary (two zones)', unit: 'VM-hour', price: 0.10, qty: v => (v.vms + 1) * 730 },
        { label: 'VM hours standby (half size)', unit: 'VM-hour', price: 0.10, qty: v => Math.ceil(v.vms / 2) * 730 },
        { label: 'Disks (both regions)', unit: 'disk-month', price: 19, qty: v => v.vms + 1 + Math.ceil(v.vms / 2) },
        { label: 'Load balancers / front door', note: 'about', unit: 'month', price: 40, qty: v => 1 },
        { label: 'Inter-region data transfer', note: 'about; check zone-to-zone rules too', unit: 'GB', price: 0.02, qty: v => v.gb },
      ] },
    ],
    tips: [
      'Resource groups, subscriptions, management groups, Azure Policy and Resource Graph cost nothing. Use them freely.',
      'Zones add roughly one VM of headroom and a load balancer, not double the bill. They are the best value in resilience.',
      'Idle resources are the real cost leak. Tag with <code>owner</code> and <code>environment</code> and set a budget per subscription.',
      'Check data-transfer pricing between zones and regions on the pricing page for your case; rules have changed over time.',
      'Dev/test: stop or deallocate VMs outside office hours; a stopped (deallocated) VM does not bill compute, but its disks still bill.',
    ],
  },

  build: {
    intro: 'Create the skeleton every project needs: a resource group with tags, an Activity Log check, and a policy that limits regions. You will use the CLI and portal; Bicep is shown for the group itself.',
    arch: 'Subscription → resource group <code>rg-shop-prod</code> (centralindia, tagged) → allowed-locations policy → look at what ARM recorded.',
    steps: [
      { t: 'Sign in and pick the subscription', d: 'Always check which subscription you are on before creating anything.',
        portal: '1. Open <b>portal.azure.com</b> and sign in.\n2. Top right → <b>Directories + subscriptions</b> → choose the tenant and tick the subscription you want.',
        cli: 'az login\naz account list -o table\naz account set --subscription "sub-shop-prod"\naz account show --query "{name:name, id:id, tenant:tenantId}" -o json' },
      { t: 'Make sure the resource providers you need are registered', d: 'A new subscription may not have every provider registered. Registration is free.',
        portal: '1. Subscription → <b>Settings → Resource providers</b>.\n2. Search <code>Microsoft.Web</code> → <b>Register</b>.',
        cli: 'az provider register --namespace Microsoft.Web\naz provider show --namespace Microsoft.Web --query registrationState -o tsv' },
      { t: 'Create a tagged resource group', d: 'Tags let finance and ops find the owner of anything. Resource group location only decides where its <i>metadata</i> lives.',
        portal: '1. <b>Resource groups → Create</b>.\n2. Subscription, name <code>rg-shop-prod</code>, region <b>Central India</b>.\n3. <b>Tags</b> tab: <code>owner=team-shop</code>, <code>env=prod</code>, <code>costcenter=1001</code>.',
        cli: 'az group create -n rg-shop-prod -l centralindia \\\n  --tags owner=team-shop env=prod costcenter=1001',
        bicep: `targetScope = 'subscription'

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-shop-prod'
  location: 'centralindia'
  tags: {
    owner: 'team-shop'
    env: 'prod'
    costcenter: '1001'
  }
}` },
      { t: 'Allow only the regions you use', d: 'Assign the built-in policy <i>Allowed locations</i> to the resource group (or later to a management group).',
        portal: '1. <b>Policy → Definitions</b> → search <i>Allowed locations</i> → <b>Assign</b>.\n2. Scope: the resource group. Parameter: Central India, South India.\n3. Review + create.',
        cli: 'DEF=$(az policy definition list --query "[?displayName==\'Allowed locations\'].name | [0]" -o tsv)\naz policy assignment create -n allowed-locations \\\n  --scope $(az group show -n rg-shop-prod --query id -o tsv) \\\n  --policy $DEF \\\n  --params \'{"listOfAllowedLocations":{"value":["centralindia","southindia"]}}\'' },
      { t: 'Prove the policy works and read the Activity Log', d: 'Try to create something in a region that is not allowed. It must be rejected with a policy error.',
        cli: 'az storage account create -n stshopdeny01 -g rg-shop-prod -l eastus --sku Standard_LRS\n# expect: RequestDisallowedByPolicy\n\naz monitor activity-log list -g rg-shop-prod --offset 1h \\\n  --query "[].{time:eventTimestamp, op:operationName.value, status:status.value}" -o table' },
    ],
    verify: [
      'The deployment to <code>eastus</code> fails with <code>RequestDisallowedByPolicy</code>.',
      '<code>az group show -n rg-shop-prod --query tags</code> returns the three tags.',
      'The Activity Log shows your create and the failed attempt.',
    ],
  },

  pitfalls: [
    { t: 'Everything in one subscription', symptom: 'A test deployment uses all vCPU quota; production cannot scale.', cause: 'Quotas are per subscription per region.', fix: 'Separate prod and non-prod subscriptions at least.' },
    { t: 'Confusing resource group region with resource region', symptom: 'A resource group says Central India but a VM is in East US.', cause: 'The group location only stores metadata.', fix: 'Enforce regions with Allowed locations policy and check <code>location</code> on resources.' },
    { t: 'Deleting a resource group by accident', symptom: 'Whole application disappears.', cause: 'Group delete removes every resource inside.', fix: 'CanNotDelete lock on prod groups, restricted delete permissions, backups and soft delete.' },
    { t: 'Treating 429 as a failure', symptom: 'Pipeline randomly fails with TooManyRequests.', cause: 'Many parallel deployments or read loops against ARM.', fix: 'Retry honouring <code>Retry-After</code>, reduce parallelism, use Resource Graph for reads.' },
    { t: 'Expecting Owner to read data', symptom: 'Owner gets 403 reading blobs or Key Vault secrets.', cause: 'Control-plane roles do not include data-plane actions.', fix: 'Grant a data role (for example Storage Blob Data Reader) at the right scope.' },
    { t: 'Region without the service or zone', symptom: '<code>SkuNotAvailable</code> or "zones not supported".', cause: 'Not all regions have all VM sizes or availability zones.', fix: 'Check the service availability page and your subscription\'s SKUs before choosing a region: <code>az vm list-skus -l centralindia --zone</code>.' },
    { t: 'Provider not registered', symptom: '<code>MissingSubscriptionRegistration</code> on first deploy.', cause: 'New subscription without that resource provider.', fix: '<code>az provider register --namespace Microsoft.&lt;Name&gt;</code> (needs contributor-level rights on the subscription).' },
  ],

  checklist: [
    'Written subscription plan: at least prod and non-prod, with owners.',
    'Management groups ready for policy even if you only use two levels now.',
    'Regions chosen on purpose (primary and, if needed, pair) and restricted by policy.',
    'Production uses availability zones wherever the service supports them.',
    'Resource group per life cycle; CanNotDelete lock on production groups.',
    'Tags on groups and resources: owner, environment, cost centre.',
    'Activity Log exported to Log Analytics for longer retention and alerts.',
    'Pipelines retry on 429 and respect Retry-After.',
  ],
  quiz: [
    { q: 'What is the boundary for billing and quotas?', a: ['Resource group', 'Subscription', 'Management group', 'Region'], c: 1, why: 'Quotas, budgets and invoices are per subscription.' },
    { q: 'You delete a resource group. What happens to the resources in it?', a: ['Nothing, groups are only labels', 'They are moved to the default group', 'They are all deleted', 'Only empty ones are deleted'], c: 2, why: 'A resource group controls the life cycle of its contents.' },
    { q: 'Which is the control plane endpoint?', a: ['<code>mystore.blob.core.windows.net</code>', '<code>management.azure.com</code>', '<code>login.microsoftonline.com</code>', '<code>mykv.vault.azure.net</code>'], c: 1, why: 'ARM at management.azure.com handles create/update/delete of resources.' },
    { q: 'A deploy returns 429 with Retry-After. What should you do?', a: ['Retry immediately in a tight loop', 'Wait the Retry-After time, then retry, and reduce parallelism', 'Switch to a different subscription', 'Ignore it, it is a warning'], c: 1, why: '429 means ARM throttling; back off.' },
    { q: 'What survives the loss of one datacentre in a region?', a: ['Two VMs in an availability set', 'Two VMs in different availability zones', 'One VM with premium SSD', 'A resource lock'], c: 1, why: 'Zones are separate datacentres. An availability set only protects within one datacentre.' },
    { q: 'In which order does ARM process a create request?', a: ['Provider, then policy, then token check', 'Token and RBAC, then policy and locks, then the resource provider', 'Policy, then Entra sign-in, then provider', 'Resource provider first, ARM logs later'], c: 1, why: 'Authenticate, authorise, policy, then route to the provider.' },
  ],
});


BOOK.add({
  id: 'arm-and-tools', part: 1, order: 2, icon: '🛠️', minutes: 30,
  title: 'ARM, tools and good housekeeping',
  tagline: 'Portal, Cloud Shell, CLI, PowerShell, Bicep, Resource Graph, tags, names, locks, quotas.',
  summary: 'There are many ways to talk to Azure, but they all end at the same <b>ARM API</b>. Pick the portal to learn, the CLI to script, Bicep to repeat. Then add the housekeeping that keeps a growing estate sane: <b>naming, tags, locks, quotas and a subscription design</b>.',
  analogy: 'ARM is a bank counter. The portal is the customer service window (friendly, manual), the CLI is the phone banking line (fast, scriptable), a Bicep file is a standing instruction ("every month do exactly this"). The counter clerk is the same person for all three, and names on the account (naming) and labels in the file (tags) decide whether anyone can find it later.',
  points: [
    '<b>Portal</b> to explore and learn, <b>CLI/PowerShell</b> to automate small tasks, <b>Bicep</b> (or Terraform) for anything you will do twice.',
    '<b>Cloud Shell</b> is a browser terminal with CLI, PowerShell and tools already logged in. Zero install; uses a small storage file share.',
    '<b>Bicep</b> is the friendly language that compiles to ARM JSON. Declarative and idempotent. Deep dive in the IaC chapter.',
    '<b>Azure Resource Graph</b> queries all your resources across subscriptions in seconds with KQL. Free.',
    '<b>Naming and tags</b> are cheap now and very expensive to fix later. Follow the Cloud Adoption Framework abbreviations.',
    '<b>Locks</b> (CanNotDelete / ReadOnly) stop accidents, even from Owners. <b>Quotas</b> cap what you can create; ask for increases before launch day.',
  ],
  read: [
    { h: 'The tools and when to use each', p: `
      <table><tr><th>Tool</th><th>Best for</th><th>Watch out</th></tr>
      <tr><td><b>Azure portal</b></td><td>Exploring, one-off checks, reading metrics, learning what a setting means</td><td>Clicks are not repeatable. Never build production by hand only.</td></tr>
      <tr><td><b>Cloud Shell</b></td><td>Quick commands from any browser or phone; nothing to install</td><td>Sessions time out after 20 min idle; it creates a storage account and file share (small cost).</td></tr>
      <tr><td><b>Azure CLI (<code>az</code>)</b></td><td>Scripts and pipelines on Windows, Linux, macOS. Output as JSON/table/TSV; filter with <code>--query</code> (JMESPath)</td><td>Quote carefully in PowerShell vs bash.</td></tr>
      <tr><td><b>Azure PowerShell (<code>Az</code> module)</b></td><td>Teams that live in PowerShell; objects instead of text</td><td>Different command names (<code>New-AzResourceGroup</code>).</td></tr>
      <tr><td><b>Bicep / ARM templates</b></td><td>Repeatable, reviewable infrastructure. Same file for dev, test, prod.</td><td>Deployment mode "Complete" deletes resources not in the file.</td></tr>
      <tr><td><b>Terraform</b></td><td>Multi-cloud teams</td><td>State file must be stored safely (blob + locking).</td></tr>
      <tr><td><b>SDKs and REST</b></td><td>Your own tools</td><td>Handle throttling and long-running operations.</td></tr></table>
      <p>Rule of thumb: <b>learn in the portal, work in the CLI, ship with Bicep.</b></p>` },
    { h: 'Templates and Bicep in five minutes', p: `
      <p>An <b>ARM template</b> is JSON that declares the resources you want. <b>Bicep</b> is a cleaner syntax that compiles to it (the <code>az</code> CLI does that for you).</p>
      <ul>
        <li><b>Declarative</b>: you describe the end state; ARM works out the steps and order.</li>
        <li><b>Idempotent</b>: deploy twice, get one result.</li>
        <li><b>Parameters</b> make the same file work in each environment; <b>modules</b> let you reuse pieces.</li>
        <li><b>What-if</b>: <code>az deployment group what-if</code> shows what will change before you do it.</li>
        <li><b>Scopes</b>: deploy to a resource group, subscription, management group or tenant.</li>
      </ul>
      <p class="note">Deployment mode <b>Incremental</b> (default) only adds or updates. <b>Complete</b> deletes resources in the group that are not in the template. Use Complete only deliberately.</p>` },
    { h: 'Azure Resource Graph: query everything fast', p: `
      <p>Resource Graph is an index of all your resources across every subscription you can read. You query it with a KQL-like language, and results come back in a second or two. It is free and avoids hammering ARM with list calls.</p>
      <pre>resources
| where type =~ 'microsoft.storage/storageaccounts'
| where properties.allowBlobPublicAccess == true
| project name, resourceGroup, subscriptionId, location</pre>
      <pre>resources
| summarize count() by type
| order by count_ desc</pre>
      <p>Use it for: "which VMs have no owner tag?", "which storage accounts allow public blobs?", "list all public IPs". Run it in the portal (<b>Resource Graph Explorer</b>) or with <code>az graph query -q "..."</code>.</p>` },
    { h: 'Naming conventions', p: `
      <p>Follow the Cloud Adoption Framework pattern: <code>&lt;type&gt;-&lt;workload&gt;-&lt;env&gt;-&lt;region&gt;-&lt;instance&gt;</code>. Short, lowercase, predictable.</p>
      <table><tr><th>Resource</th><th>Abbreviation</th><th>Example</th></tr>
      <tr><td>Resource group</td><td><code>rg</code></td><td><code>rg-shop-prod-cin-001</code></td></tr>
      <tr><td>Virtual network / subnet</td><td><code>vnet</code> / <code>snet</code></td><td><code>vnet-hub-prod-cin-001</code></td></tr>
      <tr><td>App Service / Function app</td><td><code>app</code> / <code>func</code></td><td><code>app-shop-web-prod</code></td></tr>
      <tr><td>Key Vault</td><td><code>kv</code></td><td><code>kv-shop-prod-01</code> (3–24 chars, global name)</td></tr>
      <tr><td>Storage account</td><td><code>st</code></td><td><code>stshopprod001</code> (3–24, lowercase letters and digits only, global)</td></tr>
      <tr><td>Service Bus namespace</td><td><code>sb</code> (or <code>sbns</code>)</td><td><code>sb-orders-prod-01</code></td></tr>
      <tr><td>Log Analytics workspace</td><td><code>log</code></td><td><code>log-platform-prod-cin</code></td></tr></table>
      <p>Names of many resources cannot be changed after creation, and some (storage, Key Vault, web apps) must be globally unique because they become part of a DNS name. Decide the pattern once and write it down.</p>` },
    { h: 'Tags', p: `
      <p>Tags are key/value labels on groups and resources (up to 50 per resource). They drive <b>cost reports</b>, <b>ownership</b> and automation. A good minimum set: <code>owner</code>, <code>env</code>, <code>costcenter</code>, <code>app</code>.</p>
      <ul>
        <li>Tags are <b>not inherited</b> by default. A tag on the resource group does not appear on its resources unless a policy copies it (see the Governance chapter) or Cost Management tag inheritance is turned on.</li>
        <li>Tag names are case-insensitive, values are case-sensitive for reporting. Agree on lower case.</li>
        <li>Never store secrets in tags; they are readable by anyone with Reader.</li>
      </ul>` },
    { h: 'Locks, quotas and limits', p: `
      <ul>
        <li><b>Locks</b>: <code>CanNotDelete</code> (can change, cannot delete) and <code>ReadOnly</code> (no changes at all, which can break things like storage key listing or app scale-out). They apply to every user including Owner; removing one needs <code>Microsoft.Authorization/locks/*</code> rights. Locks protect the <i>management</i> plane only, not data inside (a blob can still be deleted).</li>
        <li><b>Quotas</b>: per subscription per region, for example vCPUs per VM family. Default is modest on new accounts. Request increases in <b>Usage + quotas</b> (many are approved in minutes, some need support). Check before a launch or a migration.</li>
        <li><b>Limits</b>: hard service limits (for example about 980 resource groups per subscription). Some can be raised by support, some not. Always read the "limits" page of the service in your design.</li>
        <li><b>Resource Graph + Policy + Cost Management</b> are free ways to keep a view on all of this.</li>
      </ul>` },
    { h: 'Subscription design in practice', p: `
      <ul>
        <li><b>Start small</b>: <code>sub-platform</code> (shared network, monitoring), <code>sub-app-prod</code>, <code>sub-app-nonprod</code>. Add more when quotas, teams or compliance need it.</li>
        <li><b>Separate prod from non-prod</b> for access, quotas and blast radius.</li>
        <li><b>Budgets and alerts</b> on every subscription from day one.</li>
        <li>Automate creation ("subscription vending") once you pass about 5–10 subscriptions, so each starts with the same policy, network, tags and role assignments.</li>
        <li>Use <b>groups</b>, not individuals, for role assignments. People change jobs; groups stay.</li>
      </ul>` },
  ],
  terms: [
    ['Cloud Shell', 'A browser-based terminal in the portal (Bash or PowerShell) with Azure CLI, PowerShell, Bicep and common tools pre-installed and signed in.'],
    ['Azure CLI', 'Cross-platform command line (<code>az</code>) that calls ARM.'],
    ['Azure PowerShell', 'The <code>Az</code> PowerShell module for managing Azure.'],
    ['ARM template', 'A JSON file declaring Azure resources for repeatable deployment.'],
    ['Bicep', 'A domain-specific language that compiles to ARM templates; easier to read and write than JSON.'],
    ['What-if', 'A deployment preview that shows creates, changes and deletes without applying them.'],
    ['Deployment mode', 'Incremental (default, add/update) or Complete (also deletes resources not in the template).'],
    ['Resource Graph', 'A fast, free cross-subscription query service over resource metadata, using Kusto-style queries.'],
    ['Tag', 'A name/value label on a resource or group used for cost, ownership and automation.'],
    ['CAF abbreviation', 'Standard short prefixes from the Cloud Adoption Framework, such as <code>rg</code>, <code>vnet</code>, <code>kv</code>, <code>st</code>.'],
    ['Resource lock', 'CanNotDelete or ReadOnly protection set on a subscription, group or resource.'],
    ['Quota', 'A per-subscription, per-region limit on how much of a resource type you can create. Increase on request.'],
    ['Subscription vending', 'An automated process that creates a new subscription with baseline policy, network and access already applied.'],
    ['JMESPath', 'The query language behind the CLI <code>--query</code> flag.'],
  ],
  links: [
    ['Azure CLI documentation', 'https://learn.microsoft.com/cli/azure/'],
    ['What is Bicep?', 'https://learn.microsoft.com/azure/azure-resource-manager/bicep/overview'],
    ['Azure Resource Graph overview', 'https://learn.microsoft.com/azure/governance/resource-graph/overview'],
    ['Abbreviations for Azure resource types', 'https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-best-practices/resource-abbreviations'],
    ['Lock your resources', 'https://learn.microsoft.com/azure/azure-resource-manager/management/lock-resources'],
    ['Azure subscription and service limits', 'https://learn.microsoft.com/azure/azure-resource-manager/management/azure-subscription-service-limits'],
  ],

  arch: [
    {
      id: 'tools', title: 'Many tools, one ARM', vb: [360, 480],
      desc: 'A person uses the portal, a pipeline runs the CLI with Bicep. Both go through ARM, then a lock and quota check, then the resource. Try the scenarios to see where each guard-rail stops you.',
      normal: 'Normal day: portal clicks and pipeline deployments both succeed.',
      zones: [{ label: 'Azure control plane', x: 8, y: 92, w: 344, h: 376, tone: 'net' }],
      nodes: [
        { id: 'portal', label: 'Portal / Shell', sub: 'manual changes', icon: '🖱️', x: 90, y: 42, kind: 'source', rate: 0.5, retries: 2, retryDelay: 1.5,
          info: { what: 'A human exploring or fixing something.', how: ['Same REST calls as the CLI behind the scenes'], breaks: ['Manual change that nobody records: "drift" from the template'] } },
        { id: 'pipe', label: 'Pipeline', sub: 'az + Bicep', icon: '🚀', x: 270, y: 42, kind: 'source', rate: 0.7, retries: 2, retryDelay: 1.5,
          info: { what: 'CI/CD running <code>az deployment group create</code> with a Bicep file.', how: ['Uses a workload identity or managed identity, not a personal account', 'Runs <code>what-if</code> on pull requests'], see: 'cicd' } },
        { id: 'arm', label: 'ARM', sub: 'one front door', icon: '🚪', x: 180, y: 135, conc: 6, cap: 8, maxWait: 3,
          info: { what: 'Receives every call, authenticates, authorises and throttles.', cost: 'Free.', breaks: ['429 when a script loops over thousands of resources'], see: 'azure-basics' } },
        { id: 'lock', label: 'Locks + policy', sub: 'guard-rails', icon: '🔒', x: 180, y: 215, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'A CanNotDelete or ReadOnly lock, or a deny policy, can reject the operation here.', how: ['Locks are inherited from group to resources', 'Lock check applies to Owners too'], breaks: ['ReadOnly lock on a storage account blocks listing keys, so some tools fail oddly'], see: 'governance' } },
        { id: 'rp', label: 'Provider/quota', sub: 'quota check', icon: '🏗️', x: 180, y: 295, conc: 10, cap: 20,
          info: { what: 'The resource provider checks quota and capacity before it builds.', breaks: ['<code>QuotaExceeded</code>: not enough cores in this family and region', 'Name already taken (global names)'] } },
        { id: 'res', label: 'Resources', sub: 'rg-shop-prod', icon: '📦', x: 180, y: 375, kind: 'store', conc: 20, cap: 40,
          info: { what: 'The deployed resources, with tags and names from your convention.', how: ['Query them later with Resource Graph'] } },
        { id: 'graph', label: 'Resource Graph', sub: 'read-only index', icon: '🔎', x: 290, y: 440, kind: 'ext', conc: 5, cap: 10,
          info: { what: 'Index used for fast queries across subscriptions. Updated shortly after changes.', cost: 'Free.' } },
      ],
      links: [
        { from: 'portal', to: 'arm', label: 'REST' },
        { from: 'pipe', to: 'arm', label: 'REST' },
        { from: 'arm', to: 'lock', label: 'RBAC ok', sync: true },
        { from: 'lock', to: 'rp', sync: true },
        { from: 'rp', to: 'res', label: 'create', sync: true },
      ],
      scenarios: [
        { id: 'throttle', label: 'Script floods ARM', load: 12, desc: '<b>Both clients fire many calls.</b> ARM has few free slots, so requests are rejected (429) and bounce back. Callers retry with delay (amber); some are finally lost. Use Resource Graph for reads and spread deployments over time.' },
        { id: 'locked', label: 'Lock / policy blocks', down: ['lock'], desc: '<b>A lock or deny policy rejects the call.</b> Nothing reaches the provider. For a delete this is the goal (it saved production). For a deployment, read the error: it names the lock or policy to change.' },
        { id: 'quota', label: 'Quota exceeded', down: ['rp'], desc: '<b>The provider says <code>QuotaExceeded</code>.</b> ARM, locks and policy all passed, but the build fails at the end. Fix: request a quota increase or use another VM family or region, then redeploy (idempotent).' },
      ],
    },
  ],

  flows: [
    {
      title: 'A pipeline deploys a Bicep file', diagram: 'tools',
      steps: [
        { t: 'Sign in as a workload identity', nodes: ['pipe'], d: '<p>The pipeline gets a token with <b>workload identity federation</b> (no stored secret). The token\'s audience is ARM.</p>' },
        { t: 'Compile and send', links: ['pipe>arm'], d: '<p><code>az deployment group create</code> compiles <code>main.bicep</code> to an ARM template and posts it to <code>.../Microsoft.Resources/deployments/{name}</code>.</p>' },
        { t: 'ARM authorises the identity', links: ['arm>lock'], d: '<p>RBAC check on the target scope (usually Contributor on the resource group). Then policies and locks are evaluated for every resource in the template.</p>', warn: 'A ReadOnly lock on the group makes the whole deployment fail.' },
        { t: 'Providers build in dependency order', links: ['lock>rp', 'rp>res'], d: '<p>ARM sorts resources by dependencies and calls each provider, in parallel where it can. Each provider checks its own quota.</p>' },
        { t: 'Result and Activity Log', nodes: ['res'], d: '<p>The deployment record shows each resource as Succeeded or Failed. Failed operations carry an error code and message in the deployment\'s <b>Operations</b> list.</p>', tip: 'Run <code>az deployment group what-if</code> first. It shows creates, modifies and deletes before you commit.' },
      ],
    },
  ],

  options: {
    intro: 'Which way of deploying? They all call ARM, so the difference is <b>repeatability and team fit</b>.',
    cols: ['', 'Portal', 'CLI / PowerShell scripts', 'Bicep / ARM', 'Terraform'],
    rows: [
      ['Repeatable', 'No', 'Partly (imperative)', 'Yes (declarative)', 'Yes (declarative)'],
      ['Preview of changes', 'No', 'Manual', 'what-if', 'plan'],
      ['Learning curve', 'Lowest', 'Low', 'Medium', 'Medium'],
      ['New Azure features', 'Day one', 'Day one', 'Day one (every API)', 'Slightly later via provider'],
      ['State to manage', 'None', 'None', 'None (ARM is the state)', 'State file'],
      ['Multi-cloud', 'No', 'No', 'Azure only', 'Yes'],
      ['Cost', 'Free', 'Free', 'Free', 'Free (paid HCP optional)'],
    ],
    best: [
      { name: 'Portal', when: 'Learning, investigating, one-time read-only checks.' },
      { name: 'CLI scripts', when: 'Small glue tasks, quick fixes, operations such as restarts and exports.' },
      { name: 'Bicep', when: 'Azure-only teams that want production infrastructure as code with no state file.' },
      { name: 'Terraform', when: 'You already use it, or you manage several clouds with one workflow.' },
    ],
  },
  decide: {
    title: 'Which tool for this task?', start: 'q1',
    nodes: {
      q1: { q: 'Will you do this exactly more than once (another environment, a rebuild)?', a: [['Yes', 'q2'], ['No, one-time', 'q3']] },
      q2: { q: 'Does your team already run Terraform for other clouds or systems?', a: [['Yes', 'rTf'], ['No', 'rBicep']] },
      q3: { q: 'Is it a read or an exploration?', a: [['Yes', 'rPortal'], ['No, a change that must be recorded', 'rCli']] },
      rTf: { r: 'Terraform (azurerm / azapi provider)', why: 'One workflow across clouds. Keep state in a locked blob container.' },
      rBicep: { r: 'Bicep with what-if in the pipeline', why: 'No state file, first-class Azure support, readable.' },
      rPortal: { r: 'Portal or Resource Graph Explorer', why: 'Fast to explore. Switch to code when you want to repeat it.' },
      rCli: { r: 'Azure CLI script in source control', why: 'Quick, scriptable and reviewable. Later promote it to Bicep.' },
    },
  },

  cost: {
    intro: 'Tools themselves are almost free: the portal, CLI, Bicep, Resource Graph, Policy, tags and locks cost nothing. What can cost money is <b>where automation runs</b>. Compare running the same scheduled automation (for example a nightly tag audit).',
    inputs: [
      { id: 'min', label: 'Automation run time per month', min: 60, max: 20000, val: 1500, log: true, unit: 'minutes' },
    ],
    plans: [
      { name: 'Cloud Shell / laptop', note: 'manual, no scheduler', items: [
        { label: 'Cloud Shell file share (5 GB, small)', note: 'about', unit: 'month', price: 0.3, qty: v => 1 },
      ] },
      { name: 'Azure Automation runbook', note: 'scheduled, managed identity', items: [
        { label: 'Job minutes above 500 free', note: 'about $0.002 per minute', unit: 'minute', price: 0.002, qty: v => Math.max(0, v.min - 500) },
      ] },
      { name: 'Pipeline hosted agent', note: 'GitHub Actions or Azure Pipelines', items: [
        { label: 'Minutes above a free allowance', note: 'about; GitHub free plans include 2,000 min, Azure Pipelines about 1,800 free min', unit: 'minute', price: 0.008, qty: v => Math.max(0, v.min - 2000) },
      ] },
      { name: 'Function (timer trigger)', note: 'Consumption plan', items: [
        { label: 'Compute above free grant', note: 'about $0.000016 per GB-s; 400,000 GB-s free; 1 GB x run time', unit: 'GB-second', price: 0.000016, qty: v => Math.max(0, v.min * 60 - 400000) },
      ] },
    ],
    tips: [
      'Resource Graph, Azure Policy, tags, locks and Cost Management budgets are free. Use them before buying a third-party tool.',
      'Cloud Shell itself is free but needs a storage account; put it in a small shared resource group and tag it.',
      'Prefer managed identity or workload identity federation for automation so you never need a secret rotation process.',
      'Heavy reads belong in Resource Graph, not in loops of <code>az resource show</code>, which are slow and throttled.',
      'Prices are approximate; check the pricing page and your region.',
    ],
  },

  build: {
    intro: 'Set up a tidy foundation: a naming-aware Bicep deployment with tags, a CanNotDelete lock, a Resource Graph audit for missing tags, and a quota check.',
    arch: 'Bicep deploys a storage account and a lock into <code>rg-shop-dev</code>. A Graph query finds resources without an owner tag. The CLI lists VM quota usage.',
    steps: [
      { t: 'Open Cloud Shell or install the CLI', d: 'Use Cloud Shell for zero setup or install the CLI locally.',
        portal: '1. Click the <b>Cloud Shell</b> icon (&gt;_) in the top bar.\n2. Choose <b>Bash</b>. If asked, create the small storage account.\n3. Run <code>az version</code> and <code>az account show</code>.',
        cli: '# local install (Windows)\nwinget install -e --id Microsoft.AzureCLI\naz login\naz bicep install\naz version' },
      { t: 'Write a Bicep file with names and tags from parameters', d: 'One file, any environment. Names follow the convention.',
        bicep: `param env string = 'dev'
param location string = resourceGroup().location
param owner string = 'team-shop'

var tags = {
  owner: owner
  env: env
  costcenter: '1001'
}

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stshop\${env}001'
  location: location
  tags: tags
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}

resource noDelete 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'lock-no-delete'
  scope: st
  properties: {
    level: 'CanNotDelete'
    notes: 'Production data. Remove the lock first, on purpose.'
  }
}` },
      { t: 'Preview, then deploy', d: 'what-if shows what will change. Then deploy.',
        cli: 'az group create -n rg-shop-dev -l centralindia --tags owner=team-shop env=dev\naz deployment group what-if -g rg-shop-dev -f main.bicep -p env=dev\naz deployment group create -g rg-shop-dev -f main.bicep -p env=dev',
        portal: '1. Resource group → <b>Deployments</b> shows the run and every operation.\n2. Storage account → <b>Locks</b> shows the lock.' },
      { t: 'Audit tags with Resource Graph', d: 'Find resources missing an owner tag across all your subscriptions.',
        cli: `az graph query -q "resources | where isnull(tags['owner']) | project name, type, resourceGroup, subscriptionId | limit 50" -o table`,
        portal: '1. Search <b>Resource Graph Explorer</b>.\n2. Paste the query and click <b>Run query</b>.\n3. Save it as a shared query or pin the result to a dashboard.' },
      { t: 'Check quota before a big deployment', d: 'See current usage versus limit for a region.',
        cli: 'az vm list-usage -l centralindia --query "[?contains(name.value, \'standardDSv5Family\')].{name:name.localizedValue, used:currentValue, limit:limit}" -o table',
        portal: 'Subscription → <b>Usage + quotas</b> → filter by provider <i>Compute</i> and region <i>Central India</i> → <b>Request increase</b>.' },
    ],
    verify: [
      'Trying <code>az storage account delete</code> on the account fails with a lock error.',
      'The Graph query lists any resource lacking an <code>owner</code> tag.',
      'Redeploying the same Bicep reports no changes (idempotent).',
    ],
  },

  pitfalls: [
    { t: 'Complete-mode deployment deletes things', symptom: 'Resources vanish after a deployment.', cause: 'Complete mode removes anything in the group that is not in the template.', fix: 'Use Incremental (default) and always run what-if first.' },
    { t: 'Storage name already taken', symptom: '<code>StorageAccountAlreadyTaken</code>.', cause: 'Storage account names are global and DNS based.', fix: 'Add a short unique suffix, for example <code>uniqueString(resourceGroup().id)</code> in Bicep.' },
    { t: 'ReadOnly lock breaks tools', symptom: 'Cannot list storage keys, App Service cannot scale, backups fail.', cause: 'ReadOnly blocks every POST action, even read-like ones.', fix: 'Prefer CanNotDelete for most cases. Use ReadOnly only for truly static resources.' },
    { t: 'Tags assumed to be inherited', symptom: 'Cost report has no owner for most resources.', cause: 'A tag on the resource group is not copied to its resources.', fix: 'Policy with <code>modify</code> effect (inherit a tag from the group) or Cost Management tag inheritance.' },
    { t: 'Quota discovered on launch day', symptom: '<code>QuotaExceeded</code> or <code>SkuNotAvailable</code> during go-live.', cause: 'Defaults are small on new subscriptions; some sizes are limited per region.', fix: 'Check <code>az vm list-usage</code> a week earlier and request increases.' },
    { t: 'Personal accounts in pipelines', symptom: 'Deployments stop when an engineer leaves or MFA expires.', cause: 'Pipeline runs as a person.', fix: 'Use a service principal with federated credentials or a managed identity with the least roles needed.' },
    { t: 'Looping list calls', symptom: '429 and very slow scripts.', cause: '<code>az resource list</code> followed by one <code>show</code> per item.', fix: 'One Resource Graph query, or request only the fields you need.' },
  ],

  checklist: [
    'Production is deployed from code in source control, not by hand.',
    'what-if (or terraform plan) runs on every pull request.',
    'Naming convention and tag set documented and enforced by policy.',
    'CanNotDelete locks on production resource groups and key data resources.',
    'Pipelines authenticate with workload identity, not personal accounts or long-lived secrets.',
    'Quotas for the launch size verified in advance.',
    'Budgets and alerts on every subscription.',
    'Shared Resource Graph queries for "missing tags" and "public endpoints".',
  ],
  quiz: [
    { q: 'Which statement about the portal, CLI and Bicep is correct?', a: ['They use different back ends with different permissions', 'They all call the same ARM API', 'Bicep bypasses Azure Policy', 'The CLI skips RBAC'], c: 1, why: 'All tools call ARM, so RBAC, policy and locks apply equally.' },
    { q: 'Which deployment mode can delete resources that are not in your template?', a: ['Incremental', 'Complete', 'What-if', 'Validate'], c: 1, why: 'Complete mode removes anything in the group not in the template.' },
    { q: 'A tag is set on a resource group. Do its resources get it automatically?', a: ['Yes, always', 'No, unless a policy or tag inheritance copies it', 'Only for VMs', 'Only for Owners'], c: 1, why: 'Tags are not inherited by default.' },
    { q: 'What does a CanNotDelete lock stop?', a: ['Any change', 'Deleting the resource (changes are allowed)', 'Reading the resource', 'Billing'], c: 1, why: 'CanNotDelete allows modification but not deletion; ReadOnly blocks changes too.' },
    { q: 'What is the best way to list all storage accounts across 40 subscriptions quickly?', a: ['A loop of az storage account list', 'Azure Resource Graph query', 'Open each in the portal', 'Export the invoice'], c: 1, why: 'Resource Graph indexes everything and is free.' },
    { q: 'Which name is a valid storage account name?', a: ['St-Shop-Prod', 'stshopprod001', 'storage_account_for_shop_production', 'ST'], c: 1, why: '3–24 characters, lowercase letters and digits only.' },
  ],
});



