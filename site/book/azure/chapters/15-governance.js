BOOK.add({
  id: 'governance', part: 15, order: 1, icon: '⚖️', minutes: 35,
  title: 'Governance with Azure Policy',
  tagline: 'Policy effects, initiatives, management groups, tags, locks, budgets and deployment stacks.',
  summary: '<b>Governance</b> is how you keep many teams fast <i>and</i> safe: rules that are checked automatically instead of by meetings. <b>Azure Policy</b> evaluates every create or update against your rules (deny, audit, fix, or deploy a missing piece) and reports compliance across all subscriptions. Management groups, tags, locks and budgets are the supporting cast.',
  analogy: 'Think of building regulations in a city. Anyone can build, but the <b>permit office</b> (Azure Policy) checks every plan: fire exits required (deny if missing), paint colour just noted (audit), missing house number added automatically (modify), smoke alarm installed if absent (deployIfNotExists). The city is split into districts (management groups) so one rule can cover a whole district, and heritage buildings get a signed exemption with an end date.',
  points: [
    '<b>Policy = rules about resource properties</b> ("no public IPs", "only Indian regions", "storage must use TLS 1.2"). RBAC = who may act. They answer different questions and work together.',
    '<b>Effects</b>: <code>deny</code> blocks, <code>audit</code> flags, <code>modify</code> changes properties/tags, <code>deployIfNotExists</code> (DINE) adds a missing companion resource, <code>auditIfNotExists</code>, <code>disabled</code>.',
    'Bundle policies into an <b>initiative</b> (policy set); assign it once at a <b>management group</b> and it covers every subscription below.',
    'Start with <b>audit</b>, read the compliance report, fix, then switch to <b>deny</b>. Use <b>exemptions</b> with an expiry for justified exceptions.',
    '<b>modify</b> and <b>DINE</b> need a managed identity on the assignment; existing resources are fixed by a <b>remediation task</b>, not automatically.',
    'Blueprints are deprecated. Use <b>template specs</b> (versioned templates) and <b>deployment stacks</b> (managed groups of resources with deny settings) instead.',
  ],
  read: [
    { h: 'What Azure Policy does and does not do', p: `
      <p>A <b>policy definition</b> has a condition (<code>if</code>) on resource fields, and an effect (<code>then</code>). An <b>assignment</b> applies it to a scope with parameters. Every ARM create/update is evaluated; existing resources are scanned for compliance (a full scan runs about every 24 hours, and shortly after a new assignment).</p>
      <ul>
        <li>It controls <b>properties of resources</b> (SKU, region, network access, tags, TLS version).</li>
        <li>It does <b>not</b> grant or remove access (that is RBAC) and does not stop an already-existing non-compliant resource from running. It marks it non-compliant.</li>
        <li>A few effects act at the data plane through resource-provider modes (for example Key Vault, AKS admission control), but most work at the ARM level.</li>
      </ul>` },
    { h: 'The effects, with when to use each', p: `
      <table><tr><th>Effect</th><th>What happens</th><th>Typical use</th></tr>
      <tr><td><code>Deny</code></td><td>Request rejected with <code>RequestDisallowedByPolicy</code></td><td>Allowed locations, no public IP, required TLS, allowed SKUs</td></tr>
      <tr><td><code>Audit</code></td><td>Resource marked non-compliant; request succeeds</td><td>New rule rollout, soft requirements</td></tr>
      <tr><td><code>AuditIfNotExists</code></td><td>Flags a resource when a related one is missing</td><td>VM without backup, SQL without auditing</td></tr>
      <tr><td><code>Modify</code></td><td>Adds, replaces or removes properties/tags during create or update, and via remediation on old resources</td><td>Add or inherit tags, enable HTTPS only, disable public access</td></tr>
      <tr><td><code>DeployIfNotExists</code></td><td>Deploys a template when the related resource is missing</td><td>Diagnostic settings to Log Analytics, Defender plans, extensions</td></tr>
      <tr><td><code>DenyAction</code></td><td>Blocks a specific action such as DELETE</td><td>Prevent deleting diagnostic settings or critical resources</td></tr>
      <tr><td><code>Disabled</code></td><td>Definition stays assigned but is off</td><td>Temporarily switch a rule off</td></tr></table>
      <p>Evaluation order on a request: <b>Disabled → Append/Modify → Deny → Audit</b>; DINE and audit-if-not-exists run after the resource is created.</p>
      <p class="note"><b>Modify and DINE need an identity.</b> The assignment gets a system-assigned managed identity, and you grant it the roles the definition lists (for example <i>Tag Contributor</i> or <i>Contributor</i>). Missing role = remediation fails with an authorisation error.</p>` },
    { h: 'Initiatives, assignments, exemptions, remediation', p: `
      <ul>
        <li><b>Initiative (policy set)</b>: a group of policies with shared parameters and one compliance score. Examples: <i>Microsoft cloud security benchmark</i>, your own "Contoso baseline".</li>
        <li><b>Assignment scope</b>: management group, subscription, resource group (or one resource). Use <b>exclusions</b> (notScopes) for areas the rule must skip.</li>
        <li><b>Enforcement mode</b>: <code>Default</code> or <code>DoNotEnforce</code> (evaluates and reports but does not block). Great for dry runs.</li>
        <li><b>Exemption</b>: a recorded exception for a scope, as <b>Waiver</b> (accepted risk) or <b>Mitigated</b> (handled another way), with an owner, reason and <b>expiry date</b>.</li>
        <li><b>Remediation task</b>: re-runs Modify/DINE on <i>existing</i> non-compliant resources. Review the list first; start with one resource group.</li>
        <li><b>Policy as code</b>: keep definitions and assignments in Git (Bicep/Terraform or the EPAC approach) and deploy via pipeline.</li>
      </ul>` },
    { h: 'Management groups: apply once, inherit everywhere', p: `
      <p>Management groups sit above subscriptions (up to six levels under the tenant root group). Policy and RBAC assigned to a management group apply to every subscription below it. A common minimal tree:</p>
      <pre>Tenant Root Group
└─ mg-contoso
   ├─ mg-platform      (connectivity, identity, management subscriptions)
   ├─ mg-landingzones
   │   ├─ mg-prod
   │   └─ mg-nonprod
   ├─ mg-sandbox       (loose rules, budget cap)
   └─ mg-decommissioned</pre>
      <p>Put <b>baseline policies</b> (allowed regions, required tags, diagnostics) on <code>mg-contoso</code>, <b>stricter ones</b> on <code>mg-prod</code>, and <b>relaxed ones</b> on sandbox. Do not assign policy directly to the tenant root group, because it affects everything including your platform subscriptions.</p>` },
    { h: 'Tags and tag governance', p: `
      <p>Tags are only useful when they are present. Three built-in patterns:</p>
      <ul>
        <li><b>Require a tag on resource groups</b> (deny). Developers must say who owns each group.</li>
        <li><b>Inherit a tag from the resource group if missing</b> (modify). Resources copy <code>owner</code>, <code>costcenter</code> etc. automatically. Run a remediation task for old resources.</li>
        <li><b>Cost Management tag inheritance</b> setting: copy subscription and group tags onto cost records, no policy needed.</li>
      </ul>
      <p>Not every resource type supports tags, and tag names are limited to 512 characters (storage accounts 128). Keep the set small and meaningful.</p>` },
    { h: 'Locks, budgets and security hooks', p: `
      <ul>
        <li><b>Locks</b> (<code>CanNotDelete</code>/<code>ReadOnly</code>) protect against accidents. Policy <code>DenyAction</code> or deployment stack deny settings cover some of the same ground at scale.</li>
        <li><b>Budgets</b> (Cost Management): monthly amount per subscription or group, with email alerts at 50/80/100 percent, and an action group that can trigger automation. <b>Anomaly alerts</b> catch sudden spikes. Details in the FinOps chapter.</li>
        <li><b>Defender for Cloud</b> assigns the <i>Microsoft cloud security benchmark</i> initiative, shows a <b>secure score</b> and recommendations built on Azure Policy. Many "recommendations" are simply policies in audit mode. See the Defender chapter.</li>
        <li><b>Activity Log + Policy compliance</b> exported to Log Analytics feed alerts such as "someone deleted a lock".</li>
      </ul>` },
    { h: 'Template specs, deployment stacks and the end of Blueprints', p: `
      <p><b>Azure Blueprints</b> is deprecated and was scheduled for retirement in 2026; do not start new work with it. The replacements are:</p>
      <ul>
        <li><b>Template specs</b>: store a versioned Bicep/ARM template in Azure as a resource. Teams deploy <i>approved</i> templates and RBAC controls who can read and deploy them.</li>
        <li><b>Deployment stacks</b>: deploy a template as a <i>stack</i> that remembers which resources belong to it. <code>actionOnUnmanage</code> decides what happens to resources you remove from the template (<code>detachAll</code>, <code>deleteResources</code>, <code>deleteAll</code>), and <code>denySettings</code> (<code>denyDelete</code> or <code>denyWriteAndDelete</code>) protect stack-managed resources even from Owners, except excluded principals.</li>
        <li><b>Azure Policy + management groups + pipelines</b> do the rest. This is how Azure landing zones are deployed today.</li>
      </ul>` },
  ],
  terms: [
    ['Policy definition', 'A rule: a condition on resource properties plus an effect.'],
    ['Policy assignment', 'Applying a definition or initiative to a scope with chosen parameters.'],
    ['Initiative (policy set)', 'A bundle of policy definitions assigned and scored together.'],
    ['Effect', 'What a policy does when its condition matches: deny, audit, modify, deployIfNotExists...'],
    ['Compliance state', 'Whether each resource satisfies the assigned policies (Compliant, Non-compliant, Exempt).'],
    ['Enforcement mode', 'Default (enforced) or DoNotEnforce (evaluate and report only).'],
    ['Exemption', 'A documented, time-limited exception to a policy for a scope.'],
    ['Remediation task', 'A job that applies Modify or DINE to existing non-compliant resources.'],
    ['Management group', 'A container for subscriptions; policy and RBAC assigned here are inherited.'],
    ['Tag inheritance', 'Copying tags from a resource group or subscription to resources via policy or Cost Management settings.'],
    ['Resource lock', 'CanNotDelete or ReadOnly guard on a scope.'],
    ['Budget', 'A Cost Management threshold on spending with alerts and optional actions.'],
    ['Secure score', 'Defender for Cloud percentage showing how many security recommendations you satisfy.'],
    ['Template spec', 'A versioned ARM/Bicep template stored as an Azure resource for reuse.'],
    ['Deployment stack', 'A deployed set of resources managed as one unit, with deny settings and unmanage actions.'],
    ['EPAC', 'Enterprise Policy as Code: a community toolkit to manage policies from Git.'],
  ],
  links: [
    ['Azure Policy overview', 'https://learn.microsoft.com/azure/governance/policy/overview'],
    ['Policy definition effects', 'https://learn.microsoft.com/azure/governance/policy/concepts/effects'],
    ['Remediate non-compliant resources', 'https://learn.microsoft.com/azure/governance/policy/how-to/remediate-resources'],
    ['Management groups overview', 'https://learn.microsoft.com/azure/governance/management-groups/overview'],
    ['Deployment stacks', 'https://learn.microsoft.com/azure/azure-resource-manager/bicep/deployment-stacks'],
    ['Template specs', 'https://learn.microsoft.com/azure/azure-resource-manager/templates/template-specs'],
    ['Microsoft Defender for Cloud secure score', 'https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls'],
  ],

  arch: [
    {
      id: 'policy', title: 'Policy on the deployment path', vb: [360, 520],
      desc: 'A team deploys a resource. ARM evaluates Azure Policy before the resource provider builds anything. Afterwards the compliance scan finds older resources that break a rule and a remediation task fixes them.',
      normal: 'Normal day: deployments pass policy, resources are scanned and remediated.',
      zones: [
        { label: 'Control plane', x: 8, y: 78, w: 344, h: 190, tone: 'net' },
        { label: 'After creation', x: 8, y: 288, w: 344, h: 214, tone: 'sec' },
      ],
      nodes: [
        { id: 'dev', label: 'Team pipeline', sub: 'deploys a template', icon: '🚀', x: 180, y: 40, kind: 'source', rate: 1,
          info: { what: 'Developers or a CI/CD pipeline deploying resources.', breaks: ['Pipeline fails with RequestDisallowedByPolicy and nobody knows which rule'] } },
        { id: 'arm', label: 'ARM', sub: 'RBAC + routing', icon: '🚪', x: 180, y: 112, conc: 6, cap: 8, maxWait: 3,
          info: { what: 'Authenticates, authorises and passes the request to policy evaluation.', see: 'azure-basics' } },
        { id: 'policy', label: 'Azure Policy', sub: 'deny / modify', icon: '📜', x: 180, y: 190, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Evaluates every assignment in scope: management group, subscription, group. <code>Deny</code> rejects, <code>Modify</code> adds tags or settings, <code>Audit</code> records.', how: ['Assignments inherit down the management group tree', 'Error names the assignment and definition'], cost: 'Free.', breaks: ['A deny rule that is too broad blocks legitimate deployments', 'Conflicting policies (one requires a value another forbids)'] } },
        { id: 'rp', label: 'Resource prov.', sub: 'creates resource', icon: '🏗️', x: 180, y: 262, conc: 10, cap: 20,
          info: { what: 'Builds the resource once ARM and policy approve.' } },
        { id: 'res', label: 'Resource', sub: 'rg-shop-prod', icon: '📦', x: 180, y: 330, conc: 12, cap: 24,
          info: { what: 'The created resource. Policy compliance state is computed after creation, too.' } },
        { id: 'scan', label: 'Compliance', sub: 'scan + report', icon: '📋', x: 180, y: 400, kind: 'queue', queue: true, qmax: 30, cap: 6,
          info: { what: 'Compliance evaluation of resources (triggered at create/update, plus a scan about every 24 hours). Results appear in Policy → Compliance.', how: ['Export to Log Analytics or a dashboard'] } },
        { id: 'rem', label: 'Remediation', sub: 'DINE / modify task', icon: '🛠️', x: 180, y: 468, kind: 'store', conc: 2, cap: 4,
          info: { what: 'A remediation task uses the assignment\'s managed identity to fix existing non-compliant resources (for example add the missing tag or diagnostic setting).', how: ['Identity needs the roles listed in the definition', 'Run per scope; review first'], breaks: ['No role for the identity: remediation fails', 'Fixing thousands of resources at once: throttling'] } },
      ],
      links: [
        { from: 'dev', to: 'arm', label: 'PUT resource', sync: true },
        { from: 'arm', to: 'policy', label: 'evaluate', sync: true },
        { from: 'policy', to: 'rp', label: 'allowed', sync: true },
        { from: 'rp', to: 'res', label: 'create', sync: true },
        { from: 'res', to: 'scan', label: 'evaluate state' },
        { from: 'scan', to: 'rem', label: 'non-compliant' },
      ],
      scenarios: [
        { id: 'deny', label: 'Deny policy hits', down: ['policy'], desc: '<b>A deny policy matches the request</b> (for example a public IP, or a region that is not allowed). The deployment stops at the policy step with <code>RequestDisallowedByPolicy</code>; nothing is created and nothing reaches the resource provider. Fix the template or request a time-limited exemption.' },
        { id: 'storm', label: 'Deploy storm x10', load: 10, desc: '<b>Many pipelines deploy at once.</b> ARM only accepts a few requests at a time, so extra calls are rejected (429, red). Policy is not the bottleneck. Spread deployments and honour Retry-After.' },
        { id: 'slowrem', label: 'Remediation slow', slow: { rem: 0.2 }, desc: '<b>The remediation task is slow</b> (throttled or waiting on resource providers). The compliance queue grows (look at the fill bar on Compliance), so "non-compliant" counts stay high for longer even though new resources are fine.' },
        { id: 'rpdown', label: 'Provider failing', down: ['rp'], desc: '<b>The resource provider fails</b> (capacity or quota). Policy approved the request, but no resource is created, so nothing is scanned. Policy errors and provider errors look different in the deployment operations list.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A deployment meets policy', diagram: 'policy',
      steps: [
        { t: 'Deploy request reaches ARM', links: ['dev>arm'], d: '<p>The pipeline sends a <code>PUT</code> to create a storage account. ARM verifies the token and the caller\'s role (Contributor on the resource group).</p>' },
        { t: 'Policy evaluates every assignment in scope', links: ['arm>policy'], d: '<p>Assignments from the management group, subscription and resource group all apply. Example rules: allowed locations (deny), require <code>owner</code> tag (deny), inherit <code>costcenter</code> tag (modify), HTTPS only (modify).</p>', tip: 'Policy evaluates the <i>proposed</i> resource, so you can test with <code>az deployment group validate</code> or what-if before deploying.' },
        { t: 'Modify adds what is missing, deny stops what is wrong', nodes: ['policy'], d: '<p><code>modify</code> changes the request body on the way in (adds the tag). If any <code>deny</code> matches, the whole request is rejected with the policy and assignment names in the message.</p>', warn: 'Deny messages show the assignment ID. Search for it in Policy → Assignments to find the owner.' },
        { t: 'Provider creates the resource', links: ['policy>rp', 'rp>res'], d: '<p>Only compliant requests reach the provider, which builds the storage account.</p>' },
        { t: 'Compliance is evaluated', links: ['res>scan'], d: '<p>A few minutes after create/update the resource gets a compliance state. A resource that existed before the policy was assigned is evaluated in the next scan.</p>' },
        { t: 'Remediation fixes the old ones', links: ['scan>rem'], d: '<p>A remediation task runs the Modify/DINE effect on existing non-compliant resources using the assignment\'s managed identity. New resources do not need it, because policy already corrected them at creation.</p>', tip: 'Create remediation tasks per resource group first. Verify the result before doing the whole management group.' },
      ],
    },
  ],

  options: {
    intro: 'Different guard-rails solve different problems. Use <b>several together</b>; they overlap on purpose.',
    cols: ['', 'Azure Policy', 'RBAC', 'Resource locks', 'Deployment stacks', 'Budgets'],
    rows: [
      ['Controls', 'What resources look like', 'Who can do what', 'Accidental delete / change', 'Which resources a template owns', 'How much you spend'],
      ['Stops it before it happens', 'Yes (deny)', 'Yes', 'Yes', 'Yes (deny settings)', 'No (alerts, optional actions)'],
      ['Works across subscriptions', 'Yes (management group)', 'Yes (inherit)', 'Per scope', 'Per stack scope', 'Per scope'],
      ['Fixes existing resources', 'Yes (remediation)', 'No', 'No', 'Partly (unmanage)', 'No'],
      ['Cost', 'Free', 'Free', 'Free', 'Free', 'Free'],
      ['Typical owner', 'Platform / security', 'Platform / app teams', 'Platform', 'DevOps', 'Finance + platform'],
    ],
    best: [
      { name: 'Policy deny', when: 'A requirement is absolute: no public IPs in the corp zone, only approved regions, TLS 1.2 minimum.' },
      { name: 'Policy audit then deny', when: 'Rolling out a new rule to existing estate; learn the impact first.' },
      { name: 'Modify / DINE', when: 'You can fix the problem for the user (tags, diagnostics, Defender plans) instead of blocking them.' },
      { name: 'Locks and deny settings', when: 'Protect specific critical resources from deletion.' },
      { name: 'Budgets with alerts', when: 'Every subscription, always. Cheap early warning.' },
    ],
  },
  decide: {
    title: 'Which effect should this rule use?', start: 'q1',
    nodes: {
      q1: { q: 'Is it acceptable that a non-compliant resource is created?', a: [['No, never', 'q2'], ['Yes, but I want to know', 'rAudit']] },
      q2: { q: 'Can the platform fix the request automatically (add tag, turn on a setting)?', a: [['Yes', 'rModify'], ['No', 'q3']] },
      q3: { q: 'Is the rule new and applies to a large existing estate?', a: [['Yes', 'rStage'], ['No', 'rDeny']] },
      rAudit: { r: 'Audit', why: 'Lowest friction. Review compliance weekly; promote to deny when the numbers are good.' },
      rModify: { r: 'Modify (or DeployIfNotExists for companion resources)', why: 'Users are not blocked; resources end up compliant. Grant the assignment identity the needed roles.' },
      rStage: { r: 'Audit first, then Deny', why: 'Use DoNotEnforce or Audit for 2–4 weeks, fix the findings, then switch the effect.' },
      rDeny: { r: 'Deny', why: 'Absolute rules. Provide an exemption process with owner, reason and expiry.' },
    },
  },

  cost: {
    intro: 'Azure Policy, management groups, tags, locks, budgets, template specs and deployment stacks are <b>free</b>. Costs come from what you <b>connect</b> to them: log storage and the paid security tier. Compare governance set-ups for an estate of your size.',
    inputs: [
      { id: 'res', label: 'Billable resources (VMs, storage accounts, databases)', min: 10, max: 5000, val: 200, log: true, unit: 'resources' },
      { id: 'gb', label: 'Activity + compliance logs to Log Analytics', min: 0, max: 500, val: 10, unit: 'GB/month' },
    ],
    plans: [
      { name: 'Policy + locks + budgets only', note: 'native, no extra billing', items: [
        { label: 'Azure Policy, locks, budgets, management groups', unit: 'month', price: 0, qty: v => 1 },
      ] },
      { name: 'Add logs and alerts', note: 'send Activity Log and policy state to a workspace', items: [
        { label: 'Log Analytics ingestion', note: 'about $2.3–2.8 per GB depending on region; first 5 GB per month are free per billing account', unit: 'GB', price: 2.5, qty: v => Math.max(0, v.gb - 5) },
        { label: 'Alert rules (a few)', note: 'about', unit: 'alert', price: 0.1, qty: v => 10 },
      ] },
      { name: 'Add Defender CSPM', note: 'attack-path analysis and governance rules in Defender for Cloud', items: [
        { label: 'Log Analytics ingestion', unit: 'GB', price: 2.5, qty: v => Math.max(0, v.gb - 5) },
        { label: 'Defender CSPM per billable resource', note: 'about $5 per resource per month; the foundational CSPM tier is free', unit: 'resource-month', price: 5, qty: v => v.res },
      ] },
    ],
    tips: [
      'Start with the free foundational tier of Defender for Cloud (secure score and recommendations) before buying paid plans.',
      'Send only the logs you will alert on to Log Analytics. Keep the rest in a cheap storage account.',
      'A budget with 50/80/100 percent alerts on each subscription costs nothing and often pays for itself in the first month.',
      'Prices are approximate and region dependent; check the pricing pages.',
      'Policy that blocks expensive SKUs (for example restrict VM sizes in sandbox) is cost control that costs nothing.',
    ],
  },

  build: {
    intro: 'Build a small governance baseline: a management group, an initiative-style set of three policies (allowed regions, required tag, inherited tag), a remediation, an exemption, and a deployment stack that protects a production resource group.',
    arch: 'Management group <code>mg-contoso</code> contains the subscription. Policies assigned at the management group. Stack <code>stack-shop-core</code> manages the resources in <code>rg-shop-prod</code> with deny settings.',
    steps: [
      { t: 'Create the management group and move the subscription', d: 'Give yourself the right at the tenant root first (Owner of the group or Management Group Contributor).',
        portal: '1. Search <b>Management groups</b> → <b>Create</b>: ID <code>mg-contoso</code>, name <i>Contoso</i>.\n2. Open it → <b>Subscriptions → Add</b> your subscription.',
        cli: 'az account management-group create --name mg-contoso --display-name Contoso\naz account management-group subscription add --name mg-contoso --subscription <subscription-id>',
        bicep: `targetScope = 'tenant'

resource mg 'Microsoft.Management/managementGroups@2021-04-01' = {
  name: 'mg-contoso'
  properties: { displayName: 'Contoso' }
}` },
      { t: 'Assign "Allowed locations" at the management group', d: 'Start in audit-style mode (DoNotEnforce) to see impact, then enforce.',
        portal: '1. <b>Policy → Assignments → Assign policy</b>. Scope = management group <code>mg-contoso</code>.\n2. Policy definition: <i>Allowed locations</i>. Parameters: Central India, South India.\n3. <b>Enforcement mode: Disabled</b> for a week (reports only), then <b>Enabled</b>.',
        cli: 'DEF=$(az policy definition list --query "[?displayName==\'Allowed locations\'].name | [0]" -o tsv)\naz policy assignment create -n allowed-locations --display-name "Allowed locations" \\\n  --scope /providers/Microsoft.Management/managementGroups/mg-contoso \\\n  --policy $DEF --enforcement-mode DoNotEnforce \\\n  --params \'{"listOfAllowedLocations":{"value":["centralindia","southindia"]}}\'',
        bicep: `targetScope = 'managementGroup'

resource allowedLoc 'Microsoft.Authorization/policyAssignments@2024-04-01' = {
  name: 'allowed-locations'
  properties: {
    displayName: 'Allowed locations'
    policyDefinitionId: tenantResourceId('Microsoft.Authorization/policyDefinitions', 'e56962a6-4747-49cd-b67b-bf8b01975c4c')
    enforcementMode: 'DoNotEnforce'
    parameters: {
      listOfAllowedLocations: { value: [ 'centralindia', 'southindia' ] }
    }
  }
}` },
      { t: 'Require an owner tag and inherit the cost centre tag', d: 'One deny and one modify policy. Modify needs an identity and a location on the assignment.',
        cli: 'REQ=$(az policy definition list --query "[?displayName==\'Require a tag on resource groups\'].name | [0]" -o tsv)\nINH=$(az policy definition list --query "[?displayName==\'Inherit a tag from the resource group if missing\'].name | [0]" -o tsv)\nMG=/providers/Microsoft.Management/managementGroups/mg-contoso\n\naz policy assignment create -n require-owner-tag --scope $MG --policy $REQ \\\n  --params \'{"tagName":{"value":"owner"}}\'\n\naz policy assignment create -n inherit-costcenter --scope $MG --policy $INH \\\n  --params \'{"tagName":{"value":"costcenter"}}\' \\\n  --mi-system-assigned --location centralindia\n\n# grant the modify identity the role the definition needs (Tag Contributor)\nPID=$(az policy assignment show -n inherit-costcenter --scope $MG --query identity.principalId -o tsv)\naz role assignment create --assignee-object-id $PID --assignee-principal-type ServicePrincipal \\\n  --role "Tag Contributor" --scope $MG',
        portal: '1. <b>Policy → Assign</b>, pick <i>Inherit a tag from the resource group if missing</i>, tag name <code>costcenter</code>.\n2. <b>Remediation</b> tab: tick <b>Create a remediation task</b> and keep <b>Create a managed identity</b> (assign the role it suggests).' },
      { t: 'Remediate old resources and check compliance', d: 'Policy fixes new resources instantly; old ones need a remediation task.',
        cli: 'az policy remediation create -n fix-costcenter-tags -g rg-shop-prod \\\n  --policy-assignment /providers/Microsoft.Management/managementGroups/mg-contoso/providers/Microsoft.Authorization/policyAssignments/inherit-costcenter\n\naz policy state summarize --management-group mg-contoso --query "results.nonCompliantResources"',
        portal: 'Policy → <b>Compliance</b> → pick the assignment → <b>Create remediation task</b> → scope to one resource group first.' },
      { t: 'Record an exemption with an expiry', d: 'A project needs a region outside the list for 60 days. Make it explicit, owned and temporary.',
        cli: 'az policy exemption create -n ex-eastus-pilot \\\n  --policy-assignment /providers/Microsoft.Management/managementGroups/mg-contoso/providers/Microsoft.Authorization/policyAssignments/allowed-locations \\\n  --scope $(az group show -n rg-pilot --query id -o tsv) \\\n  --exemption-category Waiver --expires-on 2027-03-31T00:00:00Z \\\n  --description "Pilot approved by platform owner, ticket 1234"' },
      { t: 'Protect production with a deployment stack', d: 'The stack owns the resources in the template and denies delete and write from everyone except your break-glass group.',
        cli: 'az stack group create -n stack-shop-core -g rg-shop-prod -f main.bicep \\\n  --action-on-unmanage deleteResources \\\n  --deny-settings-mode denyWriteAndDelete \\\n  --deny-settings-excluded-principals <break-glass-group-object-id> --yes\n\n# publish a reusable, versioned template\naz ts create -g rg-platform-specs -n shop-storage -v 1.0 -l centralindia -f storage.bicep' },
    ],
    verify: [
      'Creating a resource group without an <code>owner</code> tag fails with <code>RequestDisallowedByPolicy</code> naming <code>require-owner-tag</code>.',
      'A new storage account in a group tagged <code>costcenter=1001</code> automatically gets the tag.',
      'Policy → Compliance shows percentages per assignment; the exemption appears as Exempt.',
      'Deleting a resource in the stack, even as Owner, is blocked by the deny assignment.',
    ],
  },

  pitfalls: [
    { t: 'Deny on day one', symptom: 'Pipelines fail across teams after a new assignment.', cause: 'Rule enforced before the estate was checked.', fix: 'DoNotEnforce or Audit first, publish the findings, then enforce with a date.' },
    { t: 'Modify without the right role', symptom: 'Remediation task fails with an authorisation error.', cause: 'The assignment\'s managed identity lacks the role named in the definition.', fix: 'Grant the role (for example Tag Contributor, Contributor) at the assignment scope.' },
    { t: 'Expecting remediation to be automatic', symptom: 'Old resources stay non-compliant forever.', cause: 'Modify/DINE only act on create/update; existing resources need a remediation task.', fix: 'Create and monitor a remediation task per scope.' },
    { t: 'Policy at the tenant root', symptom: 'Platform subscriptions or break-glass work broken.', cause: 'The assignment covers everything.', fix: 'Assign at your own top-level management group, use exclusions, test in sandbox.' },
    { t: 'Permanent exemptions', symptom: 'Exceptions pile up and nobody remembers why.', cause: 'No owner or expiry.', fix: 'Waiver with expiry date, ticket, and a review report.' },
    { t: 'Stale compliance data', symptom: 'Resource looks non-compliant after you fixed it.', cause: 'Evaluation is not instant (minutes; a full scan about daily).', fix: 'Trigger <code>az policy state trigger-scan</code> for the resource group and wait.' },
    { t: 'Locks block automation', symptom: 'Deployment fails with ScopeLocked.', cause: 'ReadOnly lock on the group.', fix: 'Prefer CanNotDelete; automate lock removal and re-add only through a controlled pipeline.' },
    { t: 'Using Blueprints for new work', symptom: 'Documentation tells you to create a blueprint.', cause: 'Old guidance.', fix: 'Use template specs, deployment stacks, policy and pipelines instead.' },
  ],

  checklist: [
    'Management group tree created; subscriptions placed; no policy directly on the tenant root.',
    'Baseline initiative assigned at the top management group: allowed regions, required tags, diagnostics, TLS and public-access rules.',
    'New rules start in audit or DoNotEnforce, with a published enforcement date.',
    'Modify/DINE assignments have identities with the minimum required roles.',
    'Exemptions are waivers with owner, ticket and expiry; reviewed monthly.',
    'Tags: required on resource groups, inherited to resources, used in cost reports.',
    'CanNotDelete locks or stack deny settings on production groups.',
    'Budget alerts on every subscription; Defender secure score reviewed regularly.',
    'Policies and assignments live in Git and deploy by pipeline.',
  ],
  quiz: [
    { q: 'Which effect blocks a non-compliant create request?', a: ['Audit', 'Deny', 'Modify', 'AuditIfNotExists'], c: 1, why: 'Deny rejects the request with RequestDisallowedByPolicy.' },
    { q: 'Where do you assign a rule that must cover 20 subscriptions?', a: ['In each subscription', 'On a management group above them', 'On each resource', 'In Entra ID'], c: 1, why: 'Assignments are inherited down the management group tree.' },
    { q: 'You assigned a modify policy. Why do old resources still lack the tag?', a: ['Policy is broken', 'Remediation tasks are needed for existing resources', 'Tags cannot be added later', 'They are exempt'], c: 1, why: 'Modify acts on create/update; a remediation task fixes existing resources.' },
    { q: 'What replaces Azure Blueprints?', a: ['Resource locks', 'Template specs, deployment stacks, policy and pipelines', 'Azure Advisor', 'Nothing'], c: 1, why: 'Blueprints is deprecated; use these building blocks.' },
    { q: 'What should every policy exemption have?', a: ['A secret', 'An owner, reason and expiry date', 'A lock', 'An Owner role'], c: 1, why: 'Exceptions must be explicit and temporary.' },
    { q: 'How much do Azure Policy and management groups cost?', a: ['About $1 per policy', 'Nothing', 'Per management group per month', 'Per assignment'], c: 1, why: 'They are free; you pay for connected services such as Log Analytics and Defender plans.' },
  ],
});

BOOK.add({
  id: 'landing-zones', part: 15, order: 2, icon: '🏙️', minutes: 35,
  title: 'Landing zones and the frameworks',
  tagline: 'Cloud Adoption Framework, Well-Architected, hub-spoke, Virtual WAN and how to start small.',
  summary: 'An <b>Azure landing zone</b> is a ready-made, governed place for workloads: subscriptions, network, identity, policy and monitoring already set up, so each team just deploys its app. Two Microsoft frameworks guide the thinking: the <b>Cloud Adoption Framework (CAF)</b> for the journey and the <b>Well-Architected Framework (WAF)</b> for the quality of each workload.',
  analogy: 'A landing zone is a serviced plot in a planned township. Roads, water, electricity and security gates (hub network, identity, policy, monitoring) are built once by the township authority (platform team). Each family (application team) then builds its own house on its plot (spoke subscription) without digging its own sewer, and cannot build a factory in a residential zone.',
  points: [
    '<b>CAF</b> = the journey: Strategy, Plan, Ready, Adopt (migrate / build), Govern, Secure, Manage. <b>"Ready"</b> is where the landing zone lives.',
    '<b>WAF</b> = five pillars to judge each workload: <b>Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency</b>. Use the Azure Well-Architected Review as a checklist.',
    'Two kinds of landing zone: <b>platform</b> (shared connectivity, identity, management) and <b>application</b> (one per workload or team, where apps run).',
    'Network choice: <b>hub-spoke</b> (you manage a hub VNet with firewall and gateway) or <b>Virtual WAN</b> (Microsoft manages the hub; best for many branches/regions).',
    '<b>Start small.</b> Two management groups, two or three subscriptions, one hub or none, policy in audit: then grow. Do not wait for a perfect design.',
    'Deploy it <b>as code</b> (the Azure Landing Zones accelerators for Bicep or Terraform), so it can be reviewed, repeated and upgraded.',
  ],
  read: [
    { h: 'The Cloud Adoption Framework in one page', p: `
      <table><tr><th>Phase</th><th>Question it answers</th><th>You produce</th></tr>
      <tr><td><b>Strategy</b></td><td>Why are we going to cloud?</td><td>Business goals and measures</td></tr>
      <tr><td><b>Plan</b></td><td>What do we move or build, and who needs which skills?</td><td>Inventory, business case, skills plan</td></tr>
      <tr><td><b>Ready</b></td><td>Where will workloads land?</td><td><b>Landing zone</b>, network, identity, policy</td></tr>
      <tr><td><b>Adopt</b></td><td>How do we get there?</td><td>Migration (rehost, replatform, refactor) or new builds</td></tr>
      <tr><td><b>Govern</b></td><td>How do we stay in control?</td><td>Policies, cost management, risk process</td></tr>
      <tr><td><b>Secure</b></td><td>How do we protect it?</td><td>Zero Trust, Defender, incident response</td></tr>
      <tr><td><b>Manage</b></td><td>How do we operate it?</td><td>Monitoring, backup, DR, runbooks</td></tr></table>
      <p>For a small team, the useful part is: <b>decide the Ready foundations once</b>, then adopt workload by workload.</p>` },
    { h: 'Well-Architected Framework: the five pillars', p: `
      <table><tr><th>Pillar</th><th>Ask</th><th>Typical Azure answer</th></tr>
      <tr><td><b>Reliability</b></td><td>Will it keep working and recover?</td><td>Zones, health probes, retries, backups, tested DR</td></tr>
      <tr><td><b>Security</b></td><td>Is it protected end to end?</td><td>Entra ID, managed identity, private endpoints, Defender, Key Vault</td></tr>
      <tr><td><b>Cost Optimization</b></td><td>Do we pay only for value?</td><td>Right-sizing, reservations, autoscale, budgets, tags</td></tr>
      <tr><td><b>Operational Excellence</b></td><td>Can we deploy and run it safely?</td><td>IaC, CI/CD, monitoring, runbooks, safe deployment</td></tr>
      <tr><td><b>Performance Efficiency</b></td><td>Does it scale to demand?</td><td>Autoscale, caching, right SKU, load tests</td></tr></table>
      <p>The pillars <b>trade off</b>: more reliability usually costs more; more security can slow delivery. WAF makes those trades explicit. Run the <b>Azure Well-Architected Review</b> on each important workload before go-live and once a year.</p>` },
    { h: 'What is inside an Azure landing zone', p: `
      <p>The reference architecture (called "Azure landing zone" or ALZ) has these building blocks:</p>
      <ul>
        <li><b>Management groups</b>: <i>Platform</i> (Connectivity, Identity, Management), <i>Landing zones</i> (Corp for private apps, Online for internet-facing), <i>Sandbox</i>, <i>Decommissioned</i>.</li>
        <li><b>Platform subscriptions</b>:
          <ul>
            <li><b>Connectivity</b>: hub VNet or Virtual WAN hub, Azure Firewall, VPN/ExpressRoute gateway, private DNS zones, Bastion.</li>
            <li><b>Identity</b>: domain controllers if you still need AD DS in Azure, plus identity-related services.</li>
            <li><b>Management</b>: Log Analytics workspace, Automation, Defender, monitoring and backup vaults.</li>
          </ul></li>
        <li><b>Application landing zone subscriptions</b>: one per workload (or per team) and environment. Each has a spoke VNet peered to the hub, inherited policy, and the team gets Owner/Contributor on its own subscription only.</li>
        <li><b>Policy</b> at management group level: allowed regions, no public IPs in Corp, diagnostics to the central workspace, Defender on, required tags.</li>
        <li><b>Subscription vending</b>: a pipeline that creates a new application subscription with all of the above in minutes.</li>
      </ul>` },
    { h: 'Hub-spoke vs Virtual WAN', p: `
      <table><tr><th></th><th>Hub-spoke (you build the hub)</th><th>Virtual WAN</th></tr>
      <tr><td>Hub</td><td>A VNet you own, with firewall, gateways and DNS you configure</td><td>A Microsoft-managed hub; routing is built in</td></tr>
      <tr><td>Routing between spokes</td><td>You write UDRs (route tables) that send traffic to the firewall</td><td>Routing intent / routing policies do it for you</td></tr>
      <tr><td>Many branches or regions</td><td>Manual, more work</td><td>Designed for it: auto any-to-any, SD-WAN partners</td></tr>
      <tr><td>Control and flexibility</td><td>High, any NVA, custom routes</td><td>Less low-level control</td></tr>
      <tr><td>Cost for small setups</td><td>Lower (one VNet, firewall of your choice)</td><td>Higher base (hub fee plus units)</td></tr>
      <tr><td>Good for</td><td>One or two regions, small to medium estates, teams that like control</td><td>Large estates, many sites, multi-region</td></tr></table>
      <p>In both models, <b>spoke-to-spoke and spoke-to-internet traffic goes through a firewall</b> in the hub, <b>on-premises</b> connects through a VPN or ExpressRoute gateway, and DNS is centralised so private endpoints resolve everywhere. See the Networking chapters.</p>
      <p class="note">In hub-spoke, a spoke needs a <b>route table (UDR)</b> with <code>0.0.0.0/0 → virtual appliance (firewall private IP)</code>, and the firewall needs rules that allow what you want. Forgetting either gives "it works from the hub but not from the spoke".</p>` },
    { h: 'How to start small (the honest path)', p: `
      <p>Many teams stall trying to copy a large enterprise design. A staged approach that fits 3–30 people:</p>
      <ol>
        <li><b>Week 1 – Identity and structure.</b> MFA on, break-glass accounts, groups, <code>mg-contoso</code> with <i>Platform</i>, <i>LandingZones</i> and <i>Sandbox</i>. Move subscriptions: <code>sub-platform</code>, <code>sub-app-prod</code>, <code>sub-app-nonprod</code>.</li>
        <li><b>Week 2 – Guard-rails.</b> Policies in audit then deny: regions, tags, TLS, no public IP on VMs. Budgets and alerts. Activity Log to one Log Analytics workspace.</li>
        <li><b>Month 1 – Network.</b> If apps are PaaS with private endpoints, one small hub VNet with DNS and Bastion, and spokes by peering. Add <b>Azure Firewall Basic</b> or an NVA only when you need central egress control or on-premises links.</li>
        <li><b>Month 2 – Code.</b> Put all of it in a Git repo as Bicep (or Terraform), deployed by pipeline with what-if.</li>
        <li><b>Later</b> – Virtual WAN, more regions, DDoS protection, subscription vending, Defender plans, DR.</li>
      </ol>
      <p>Every step is reversible and each makes the next workload easier.</p>` },
    { h: 'Tooling you can reuse', p: `
      <ul>
        <li><b>Azure Landing Zones accelerators</b> (Bicep: ALZ-Bicep / Azure Verified Modules; Terraform: the ALZ module). They deploy the management groups, policies and platform pieces. Read what they deploy before running them; remove what you do not need.</li>
        <li><b>Azure Verified Modules (AVM)</b>: Microsoft-supported Bicep and Terraform modules for resources and patterns.</li>
        <li><b>Azure Advisor</b> and <b>Well-Architected Review</b> for ongoing recommendations.</li>
        <li><b>Azure Migrate</b> and landing zone checklists inside the Azure portal ("Azure landing zone" portal accelerator) for guided start.</li>
      </ul>` },
  ],
  terms: [
    ['Cloud Adoption Framework (CAF)', 'Microsoft\'s guidance for the whole cloud journey: strategy, plan, ready, adopt, govern, secure, manage.'],
    ['Well-Architected Framework (WAF)', 'Guidance and review for workload quality across five pillars.'],
    ['Landing zone', 'A prepared, governed environment (subscriptions, network, identity, policy) where workloads are deployed.'],
    ['Platform landing zone', 'Shared services: connectivity, identity, management and monitoring.'],
    ['Application landing zone', 'The subscription(s) and spoke network where one workload or team runs.'],
    ['Hub-spoke', 'Network layout: a central hub VNet with shared services, spoke VNets for workloads, connected by peering.'],
    ['Virtual WAN', 'A Microsoft-managed network service with hubs, automatic routing and branch connectivity.'],
    ['VNet peering', 'Private connection between two VNets over the Microsoft backbone.'],
    ['UDR (user-defined route)', 'A custom route that overrides default routing, for example sending 0.0.0.0/0 to the firewall.'],
    ['Azure Firewall', 'Managed, stateful network firewall (Basic, Standard, Premium) with FQDN and threat-intel filtering.'],
    ['NVA', 'Network virtual appliance: a third-party firewall or router running as a VM.'],
    ['Corp / Online', 'Two landing zone flavours: private internal workloads vs internet-facing workloads.'],
    ['Subscription vending', 'Automated creation of fully configured application subscriptions.'],
    ['Azure Verified Modules', 'Microsoft-maintained Bicep and Terraform modules following common standards.'],
    ['Azure Well-Architected Review', 'A questionnaire-based assessment that scores a workload against the five pillars and lists actions.'],
  ],
  links: [
    ['Cloud Adoption Framework', 'https://learn.microsoft.com/azure/cloud-adoption-framework/'],
    ['What is an Azure landing zone?', 'https://learn.microsoft.com/azure/cloud-adoption-framework/ready/landing-zone/'],
    ['Azure Well-Architected Framework', 'https://learn.microsoft.com/azure/well-architected/'],
    ['Hub-spoke network topology', 'https://learn.microsoft.com/azure/architecture/networking/architecture/hub-spoke'],
    ['Azure Virtual WAN overview', 'https://learn.microsoft.com/azure/virtual-wan/virtual-wan-about'],
    ['Landing zone design areas', 'https://learn.microsoft.com/azure/cloud-adoption-framework/ready/landing-zone/design-areas'],
    ['Azure Verified Modules', 'https://azure.github.io/Azure-Verified-Modules/'],
  ],

  arch: [
    {
      id: 'hubspoke', title: 'Hub-spoke through a firewall', vb: [360, 470],
      desc: 'Two application spokes send traffic out. A route table (UDR) forces everything to the Azure Firewall in the hub. The firewall allows it to on-premises through the VPN/ExpressRoute gateway or to the internet. Break the pieces to see what happens.',
      normal: 'Normal day: both spokes reach on-premises and the internet through the firewall.',
      zones: [
        { label: 'Application landing zones (spokes)', x: 8, y: 8, w: 344, h: 164, tone: 'net' },
        { label: 'Hub VNet (connectivity subscription)', x: 8, y: 180, w: 344, h: 142, tone: 'sec' },
        { label: 'On-premises', x: 12, y: 336, w: 160, h: 118, tone: 'onprem' },
        { label: 'Internet', x: 188, y: 336, w: 160, h: 118, tone: 'ext' },
      ],
      nodes: [
        { id: 'a', label: 'Spoke A', sub: 'shop-prod VNet', icon: '🛒', x: 90, y: 54, kind: 'source', rate: 1,
          info: { what: 'Application subscription with its own VNet (for example 10.10.0.0/16) peered to the hub.', how: ['Peering with "use remote gateway" enabled', 'Subnets associated with the route table'], breaks: ['Subnet not associated with the route table: traffic skips the firewall'] } },
        { id: 'b', label: 'Spoke B', sub: 'erp-prod VNet', icon: '📦', x: 270, y: 54, kind: 'source', rate: 0.8,
          info: { what: 'A second workload in another subscription. Spoke-to-spoke traffic also goes via the firewall.' } },
        { id: 'udr', label: 'Route table', sub: '0.0.0.0/0 → fw', icon: '🧭', x: 180, y: 128, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'A user-defined route table on the spoke subnets: <code>0.0.0.0/0</code> with next hop type <i>Virtual appliance</i> and the firewall\'s private IP (for example 10.0.1.4).', how: ['Create one per spoke (or shared), associate it with each workload subnet', 'Disable BGP route propagation if you must stop gateway routes overriding it'], cost: 'Free.', breaks: ['Wrong next-hop IP: traffic is black-holed', 'Not associated: traffic goes direct and is not inspected', 'Missing return route on the other side: asymmetric routing, connections hang'] } },
        { id: 'fw', label: 'Azure Firewall', sub: 'hub · rules + logs', icon: '🧱', x: 180, y: 236, kind: 'sec', conc: 6, cap: 8, maxWait: 4,
          info: { what: 'Central, stateful firewall. Network rules (IP/port), application rules (FQDN), optional threat intelligence and TLS inspection (Premium). Logs every flow.', how: ['SKUs: Basic, Standard, Premium', 'Use a firewall policy so rules can be shared and versioned', 'Zone-redundant deployment for production'], cost: 'About $1.25 per hour for Standard (≈ $900/month) plus ≈ $0.016/GB processed; Basic about $0.4/hour. A fixed cost, whatever the traffic.', breaks: ['Firewall down or rule missing: all outbound traffic stops', 'SNAT port exhaustion with many connections to one destination (add public IPs or a NAT gateway)'], see: 'vnet' } },
        { id: 'gw', label: 'VPN / ER GW', sub: 'to on-premises', icon: '🔗', x: 90, y: 292, w: 100, conc: 6, cap: 10,
          info: { what: 'Gateway in the hub\'s GatewaySubnet. Carries traffic to the company network over IPsec VPN or ExpressRoute.', how: ['Zone-redundant SKUs (AZ) for production', 'Two tunnels / active-active'], cost: 'VPN gateway about $0.19–0.5 per hour by SKU; ExpressRoute circuit billed separately.', breaks: ['Tunnel down or BGP session lost', 'Overlapping IP ranges with on-premises'], see: 'hybrid' } },
        { id: 'onprem', label: 'Office / DC', sub: 'ERP, AD, files', icon: '🏢', x: 90, y: 392, kind: 'ext', conc: 6, cap: 10,
          info: { what: 'The existing company network and its servers.', breaks: ['On-prem outage or firewall blocking Azure ranges'] } },
        { id: 'net', label: 'Internet', sub: 'APIs, updates', icon: '🌐', x: 270, y: 392, kind: 'ext', conc: 10, cap: 20,
          info: { what: 'Outbound calls to partner APIs, package feeds, updates. Allowed by FQDN application rules.', cost: 'Outbound data transfer is billed after the first free allowance (about 100 GB/month).' } },
      ],
      links: [
        { from: 'a', to: 'udr', label: 'default route', sync: true },
        { from: 'b', to: 'udr', sync: true },
        { from: 'udr', to: 'fw', label: 'next hop = fw', sync: true },
        { from: 'fw', to: 'gw', label: 'to 192.168/16', w: 1, sync: true },
        { from: 'fw', to: 'net', label: 'allowed FQDN', w: 1, sync: true, via: [[270, 236]] },
        { from: 'gw', to: 'onprem', sync: true },
      ],
      scenarios: [
        { id: 'fwdown', label: 'Firewall down', down: ['fw'], desc: '<b>The firewall is unavailable (or a bad rule change blocks everything).</b> Both spokes lose on-premises and internet access at once; nothing passes the hub (red crosses). Use zone-redundant firewalls, change firewall policy through pipelines, and alert on the firewall health metric.' },
        { id: 'udr', label: 'Wrong UDR next hop', down: ['udr'], desc: '<b>A route table points to the wrong IP (or the next hop is "None").</b> Packets are black-holed right at the spoke; the firewall and gateway are healthy but see nothing. Check effective routes on the VM\'s network interface.' },
        { id: 'gwdown', label: 'VPN tunnel down', down: ['gw'], desc: '<b>The gateway or tunnel is down.</b> Internet traffic through the firewall continues, but anything for on-premises fails. Spokes still work for cloud-only paths. Use two tunnels or ExpressRoute with VPN as backup.' },
        { id: 'peak', label: 'Traffic peak x6', load: 6, desc: '<b>A backup job or migration pushes 6x traffic.</b> The firewall is the shared choke point: it saturates and rejects (red) new flows for everyone. Size the SKU for peak, watch throughput metrics, and keep bulk transfers off the firewall with private endpoints or direct peering where policy allows.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A spoke VM calls an on-premises server', diagram: 'hubspoke',
      steps: [
        { t: 'VM sends the packet', nodes: ['a'], d: '<p>A VM in Spoke A (10.10.1.4) connects to the ERP at 192.168.10.20 on port 1433. The destination is not in the spoke or peered ranges, so the default route applies.</p>' },
        { t: 'UDR overrides the default path', links: ['a>udr'], d: '<p>The subnet\'s route table has <code>0.0.0.0/0 → 10.0.1.4 (virtual appliance)</code>. This beats the system route that would send it straight to the internet, or via the gateway.</p>', warn: 'If the subnet is not associated with the route table, the firewall is bypassed.' },
        { t: 'Peering carries it to the hub', links: ['udr>fw'], d: '<p>Peering allows forwarded traffic into the hub VNet, where the Azure Firewall\'s private IP receives it.</p>' },
        { t: 'Firewall policy decides', nodes: ['fw'], d: '<p>Rule collections are evaluated by priority: network rules (source, destination, port), then application rules. A rule "Spoke A → 192.168.10.20:1433 allow" lets it through, otherwise it is denied (default deny) and logged.</p>', tip: 'Turn on diagnostic logs to Log Analytics (AZFWNetworkRule, AZFWApplicationRule tables). The first question in every outage is "what does the firewall log say?".' },
        { t: 'Gateway sends it on-premises', links: ['fw>gw', 'gw>onprem'], d: '<p>The firewall\'s subnet has a route for 192.168.0.0/16 learned from the gateway (BGP) and forwards the packet through the IPsec tunnel or ExpressRoute to the datacentre.</p>' },
        { t: 'The return path must mirror it', nodes: ['onprem'], d: '<p>On-premises must route 10.10.0.0/16 back to the gateway. The firewall is stateful, so replies pass; but if the return goes another way, the connection hangs (asymmetric routing).</p>', warn: 'On-prem and Azure address ranges must not overlap. Plan IP space before the first VNet.' },
      ],
    },
  ],

  options: {
    intro: 'Choose the <b>network backbone</b> that matches your size. You can start with the simplest and move up later.',
    cols: ['', 'No hub (spoke only)', 'Hub-spoke with Firewall', 'Hub-spoke with NVA', 'Virtual WAN (secured hub)'],
    rows: [
      ['Central egress control', 'No (NSGs, NAT gateway)', 'Yes', 'Yes', 'Yes'],
      ['On-prem connectivity', 'Per spoke VPN (messy)', 'Shared gateway in hub', 'Shared gateway in hub', 'Built-in hub gateways'],
      ['Routing effort', 'None', 'UDRs by you', 'UDRs by you', 'Mostly automatic'],
      ['Monthly base cost (approx.)', 'Very low', 'About $300 (Basic) to $900+ (Standard)', 'VM + licences', 'Hub fee + units + firewall'],
      ['Best at', 'Tiny, cloud-only workloads', 'Most small and medium estates', 'Existing vendor skills', 'Many sites, regions, SD-WAN'],
      ['Complexity', 'Lowest', 'Medium', 'Higher', 'Medium (less manual routing)'],
    ],
    best: [
      { name: 'Spoke only with NSGs and NAT gateway', when: 'A few cloud-only apps; no on-premises link yet. Add a hub when the first VPN or shared service appears.' },
      { name: 'Hub-spoke with Azure Firewall (Basic or Standard)', when: 'You need central control of egress, spoke-to-spoke rules and a gateway to on-premises. The common default.' },
      { name: 'Hub-spoke with a vendor NVA', when: 'Your security team already runs that product and wants one policy language everywhere.' },
      { name: 'Virtual WAN', when: 'Many branches, several regions or SD-WAN partners; you prefer managed routing over hand-written UDRs.' },
    ],
  },
  decide: {
    title: 'How big a landing zone do I need?', start: 'q1',
    nodes: {
      q1: { q: 'Do you need private connectivity to on-premises now?', a: [['Yes', 'q2'], ['No, cloud-only for now', 'q3']] },
      q2: { q: 'More than ~20 sites or more than 2 Azure regions?', a: [['Yes', 'rVwan'], ['No', 'q4']] },
      q3: { q: 'Do you need central outbound filtering or compliance logging of all traffic?', a: [['Yes', 'q4'], ['No', 'rSmall']] },
      q4: { q: 'Does your security team already own a vendor firewall they must use?', a: [['Yes', 'rNva'], ['No', 'rFw']] },
      rSmall: { r: 'Spoke-only + policy + budgets (start small)', why: 'Management groups, 3 subscriptions, NSGs, NAT gateway. Add a hub later.' },
      rFw: { r: 'Hub-spoke with Azure Firewall', why: 'Standard, or Basic for small throughput. Policy-based rules, logs to Log Analytics.' },
      rNva: { r: 'Hub-spoke with NVA', why: 'Familiar tooling. Plan HA pairs, licences and UDRs carefully.' },
      rVwan: { r: 'Virtual WAN', why: 'Managed hubs and routing at scale. Use routing intent with a secured hub.' },
    },
  },

  cost: {
    intro: 'Landing zone <b>governance is free</b>; the <b>network backbone is the main cost</b>. Prices are approximate pay-as-you-go list prices per month (730 hours); check your region. Enter your traffic.',
    inputs: [
      { id: 'gb', label: 'Traffic inspected by firewall / NAT', min: 10, max: 50000, val: 500, log: true, unit: 'GB/month' },
      { id: 'spokes', label: 'Number of spokes (peerings)', min: 1, max: 30, val: 4, unit: 'spokes' },
    ],
    plans: [
      { name: 'Spoke only: NAT gateway + NSGs', note: 'no hub, no on-prem link', items: [
        { label: 'NAT gateway', note: 'about $0.045/hour', unit: 'hour', price: 0.045, qty: v => 730 * Math.min(v.spokes, 2) },
        { label: 'NAT data processed', note: 'about', unit: 'GB', price: 0.045, qty: v => v.gb },
      ] },
      { name: 'Hub-spoke + Firewall Basic', note: 'small throughput (up to ~250 Mbps)', items: [
        { label: 'Azure Firewall Basic', note: 'about $0.4/hour', unit: 'hour', price: 0.395, qty: v => 730 },
        { label: 'Firewall data processed', note: 'about $0.065/GB on Basic', unit: 'GB', price: 0.065, qty: v => v.gb },
        { label: 'VPN gateway (VpnGw1-class)', note: 'about', unit: 'hour', price: 0.19, qty: v => 730 },
        { label: 'VNet peering traffic', note: 'about $0.01 per GB each direction in-region', unit: 'GB', price: 0.02, qty: v => v.gb },
      ] },
      { name: 'Hub-spoke + Firewall Standard', note: 'production default', items: [
        { label: 'Azure Firewall Standard', note: 'about $1.25/hour', unit: 'hour', price: 1.25, qty: v => 730 },
        { label: 'Firewall data processed', note: 'about $0.016/GB', unit: 'GB', price: 0.016, qty: v => v.gb },
        { label: 'VPN gateway (VpnGw1-class)', unit: 'hour', price: 0.19, qty: v => 730 },
        { label: 'VNet peering traffic', unit: 'GB', price: 0.02, qty: v => v.gb },
      ] },
      { name: 'Virtual WAN secured hub', note: 'managed hub with firewall', items: [
        { label: 'Virtual hub', note: 'about $0.25/hour', unit: 'hour', price: 0.25, qty: v => 730 },
        { label: 'Firewall Standard in hub', unit: 'hour', price: 1.25, qty: v => 730 },
        { label: 'Hub data processing', note: 'about $0.02/GB', unit: 'GB', price: 0.02, qty: v => v.gb },
        { label: 'Firewall data processed', unit: 'GB', price: 0.016, qty: v => v.gb },
        { label: 'S2S VPN scale unit (1)', note: 'about $0.361/hour per scale unit; 2 units shown', unit: 'hour', price: 0.361, qty: v => 730 * 2 },
      ] },
    ],
    tips: [
      'The firewall is a <b>fixed cost</b>. One shared firewall for ten spokes is far cheaper than one per spoke. Do not add it until you need central control.',
      'Deallocate the firewall in dev/test environments outside work hours, or use Basic there.',
      'Use private endpoints and peering for Azure-to-Azure traffic; keep big data flows off the firewall when policy allows.',
      'Azure Bastion has a free Developer SKU for a single VM; Basic starts at about $0.19/hour.',
      'These numbers move; use the Azure pricing calculator for a final quote.',
    ],
  },

  build: {
    intro: 'Create a minimal but real platform: a hub VNet with a firewall subnet, one spoke peered to it, a route table that sends all spoke traffic to the firewall, and a firewall policy that allows only what you list.',
    arch: 'Hub <code>vnet-hub-prod-cin</code> (10.0.0.0/22) with AzureFirewallSubnet. Spoke <code>vnet-shop-prod-cin</code> (10.10.0.0/16). Route table <code>rt-shop-spoke</code> with default route → firewall private IP.',
    steps: [
      { t: 'Create the hub and spoke VNets', d: 'Plan address space first; ranges must not overlap with on-premises or other spokes.',
        portal: '1. <b>Virtual networks → Create</b> in <code>rg-platform-network</code>: <code>vnet-hub-prod-cin</code>, 10.0.0.0/22, Central India. Add subnet <b>AzureFirewallSubnet</b> 10.0.1.0/26 and <b>GatewaySubnet</b> 10.0.2.0/27.\n2. Create <code>vnet-shop-prod-cin</code> 10.10.0.0/16 with subnet <code>snet-app</code> 10.10.1.0/24 in <code>rg-shop-prod</code>.',
        cli: 'az group create -n rg-platform-network -l centralindia\naz network vnet create -g rg-platform-network -n vnet-hub-prod-cin -l centralindia \\\n  --address-prefixes 10.0.0.0/22\naz network vnet subnet create -g rg-platform-network --vnet-name vnet-hub-prod-cin \\\n  -n AzureFirewallSubnet --address-prefixes 10.0.1.0/26\naz network vnet subnet create -g rg-platform-network --vnet-name vnet-hub-prod-cin \\\n  -n GatewaySubnet --address-prefixes 10.0.2.0/27\n\naz network vnet create -g rg-shop-prod -n vnet-shop-prod-cin -l centralindia \\\n  --address-prefixes 10.10.0.0/16 --subnet-name snet-app --subnet-prefixes 10.10.1.0/24',
        bicep: `resource hub 'Microsoft.Network/virtualNetworks@2023-11-01' = {
  name: 'vnet-hub-prod-cin'
  location: 'centralindia'
  properties: {
    addressSpace: { addressPrefixes: [ '10.0.0.0/22' ] }
    subnets: [
      { name: 'AzureFirewallSubnet', properties: { addressPrefix: '10.0.1.0/26' } }
      { name: 'GatewaySubnet', properties: { addressPrefix: '10.0.2.0/27' } }
    ]
  }
}` },
      { t: 'Peer hub and spoke', d: 'Peering is not transitive and must exist in both directions. Allow forwarded traffic so the firewall can route.',
        cli: 'HUB=$(az network vnet show -g rg-platform-network -n vnet-hub-prod-cin --query id -o tsv)\nSPOKE=$(az network vnet show -g rg-shop-prod -n vnet-shop-prod-cin --query id -o tsv)\n\naz network vnet peering create -g rg-platform-network -n hub-to-shop \\\n  --vnet-name vnet-hub-prod-cin --remote-vnet $SPOKE \\\n  --allow-vnet-access --allow-forwarded-traffic\naz network vnet peering create -g rg-shop-prod -n shop-to-hub \\\n  --vnet-name vnet-shop-prod-cin --remote-vnet $HUB \\\n  --allow-vnet-access --allow-forwarded-traffic',
        portal: 'VNet → <b>Peerings → Add</b>. Tick "Allow traffic forwarded from the remote network". Create both directions in one wizard.' },
      { t: 'Deploy Azure Firewall with a policy', d: 'Start with Basic or Standard in a non-prod hub; production uses zone-redundant public IPs. Note the private IP it receives.',
        cli: 'az network firewall policy create -g rg-platform-network -n fwp-hub-prod --sku Standard\naz network public-ip create -g rg-platform-network -n pip-fw-hub --sku Standard --allocation-method Static\naz network firewall create -g rg-platform-network -n fw-hub-prod-cin -l centralindia \\\n  --sku AZFW_VNet --tier Standard --firewall-policy fwp-hub-prod\naz network firewall ip-config create -g rg-platform-network -f fw-hub-prod-cin -n ipc \\\n  --public-ip-address pip-fw-hub --vnet-name vnet-hub-prod-cin\nFWIP=$(az network firewall show -g rg-platform-network -n fw-hub-prod-cin \\\n  --query "ipConfigurations[0].privateIPAddress" -o tsv)',
        portal: '1. <b>Firewalls → Create</b>: name, region, SKU <b>Standard</b>, firewall management: <b>Use a Firewall Policy</b> (new), choose the hub VNet and a new public IP.\n2. Open the policy → <b>Network rules</b>: add a collection <code>allow-spoke</code> with source 10.10.0.0/16, destination 192.168.10.0/24, port 1433.\n3. <b>Application rules</b>: allow FQDNs such as <code>*.microsoft.com</code> only as needed.\n4. Diagnostic settings → send to Log Analytics.' },
      { t: 'Force spoke traffic through the firewall', d: 'Route table with a default route to the firewall, associated to the workload subnet.',
        cli: 'az network route-table create -g rg-shop-prod -n rt-shop-spoke -l centralindia \\\n  --disable-bgp-route-propagation true\naz network route-table route create -g rg-shop-prod --route-table-name rt-shop-spoke \\\n  -n default-to-fw --address-prefix 0.0.0.0/0 --next-hop-type VirtualAppliance \\\n  --next-hop-ip-address $FWIP\naz network vnet subnet update -g rg-shop-prod --vnet-name vnet-shop-prod-cin \\\n  -n snet-app --route-table rt-shop-spoke',
        bicep: `param fwIp string = '10.0.1.4'

resource rt 'Microsoft.Network/routeTables@2023-11-01' = {
  name: 'rt-shop-spoke'
  location: 'centralindia'
  properties: {
    disableBgpRoutePropagation: true
    routes: [
      {
        name: 'default-to-fw'
        properties: {
          addressPrefix: '0.0.0.0/0'
          nextHopType: 'VirtualAppliance'
          nextHopIpAddress: fwIp
        }
      }
    ]
  }
}` },
      { t: 'Prove it with effective routes and firewall logs', d: 'Always verify what the VM actually sees, not what you configured.',
        cli: 'az network nic show-effective-route-table -g rg-shop-prod -n nic-vm-app-01 -o table\n\n# Log Analytics (KQL), firewall network rule log:\n# AZFWNetworkRule | where TimeGenerated > ago(1h) | summarize count() by Action, SourceIp, DestinationIp, DestinationPort | order by count_ desc' },
    ],
    verify: [
      'Effective routes on a spoke VM show <code>0.0.0.0/0 → VirtualAppliance 10.0.1.4</code>.',
      'A test connection to an allowed destination succeeds and appears as <i>Allow</i> in the firewall log; an unlisted destination is <i>Deny</i>.',
      'Stopping the firewall breaks outbound access from the spoke (proves the path), then start it again.',
    ],
  },

  pitfalls: [
    { t: 'Subnet not associated with the route table', symptom: 'Firewall logs show nothing; traffic leaves directly.', cause: 'Route table created but never attached to the subnet.', fix: 'Associate it, then check effective routes.' },
    { t: 'Overlapping address ranges', symptom: 'VPN works for some servers only, peering refuses to create.', cause: 'Same or overlapping CIDR in Azure and on-premises or between spokes.', fix: 'Plan a company-wide IP address plan before the first VNet.' },
    { t: 'Asymmetric routing', symptom: 'Connections hang after the first packets.', cause: 'Forward path via firewall, return path direct (or the reverse).', fix: 'Route both directions through the firewall; fix on-prem routes and spoke UDRs.' },
    { t: 'Perfect design first', symptom: 'Six months of workshops, nothing deployed.', cause: 'Copying an enterprise reference architecture.', fix: 'Start with the minimal landing zone and grow in steps as needs appear.' },
    { t: 'One shared subscription for everything', symptom: 'Quota, cost and access mix up between teams.', cause: 'Skipping application landing zones.', fix: 'One subscription per workload and environment, created by a template.' },
    { t: 'Firewall rules with any-any', symptom: 'Firewall exists but allows everything.', cause: 'Rules opened broadly to stop complaints.', fix: 'Use FQDN rules and logs to build a least-privilege list; review monthly.' },
    { t: 'Firewall cost surprise', symptom: 'The firewall costs more than all the VMs.', cause: 'Premium or Standard in every environment.', fix: 'Basic or none in dev/test, one shared firewall in production.' },
    { t: 'Private DNS forgotten', symptom: 'Private endpoints resolve to public IPs from the spokes.', cause: 'Private DNS zones not linked to the hub and spokes or DNS not centralised.', fix: 'Central private DNS zones, linked to the hub; hub DNS (resolver or firewall DNS proxy) used by spokes.' },
  ],

  checklist: [
    'Management groups: Platform, Landing zones (prod / non-prod), Sandbox; policy assigned at the right level.',
    'At least separate subscriptions for platform, prod and non-prod; new ones created from a template.',
    'IP address plan documented; no overlaps with on-premises.',
    'Hub with DNS, firewall or NAT as chosen; spokes peered; UDRs attached and verified with effective routes.',
    'Firewall and gateway are zone-redundant in production; firewall policy is managed as code.',
    'All platform logs go to one Log Analytics workspace; alerts on firewall, gateway and policy denials.',
    'Defender for Cloud enabled with the baseline initiative; secure score reviewed.',
    'Well-Architected Review run for each critical workload before go-live.',
    'Everything defined as Bicep or Terraform in Git and deployed by a pipeline.',
  ],
  quiz: [
    { q: 'What are the five pillars of the Well-Architected Framework?', a: ['Cost, Speed, Size, Region, Backup', 'Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency', 'Network, Compute, Storage, Identity, Policy', 'Plan, Build, Test, Deploy, Run'], c: 1, why: 'Those are the five pillars.' },
    { q: 'What makes spoke traffic go to the hub firewall?', a: ['VNet peering alone', 'A UDR with next hop virtual appliance', 'An NSG rule', 'A resource lock'], c: 1, why: 'A route table with 0.0.0.0/0 to the firewall IP, associated to the subnet.' },
    { q: 'Which is the best first step for a small team?', a: ['Deploy the full enterprise reference with Virtual WAN', 'Management groups, three subscriptions, a few policies and budgets, then grow', 'Wait until all workloads are designed', 'Put everything in one subscription forever'], c: 1, why: 'Start small and add pieces as needs appear.' },
    { q: 'When is Virtual WAN a better fit than hub-spoke?', a: ['One small web app', 'Many sites and regions where you want managed routing', 'You want the lowest base cost', 'You only use PaaS'], c: 1, why: 'It reduces manual routing at scale but has a higher base cost.' },
    { q: 'The firewall and gateway are healthy but a spoke cannot reach anything. First check?', a: ['Subscription quota', 'Effective routes on the VM NIC', 'Resource group tags', 'Entra licences'], c: 1, why: 'A missing, unattached or wrong UDR is the usual cause.' },
    { q: 'What is the difference between platform and application landing zones?', a: ['Cost only', 'Platform holds shared connectivity, identity and management; application zones hold workloads', 'Application zones are in another tenant', 'There is none'], c: 1, why: 'Platform is shared services; application zones are where teams deploy.' },
  ],
});


