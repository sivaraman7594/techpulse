BOOK.add({
  id: 'iac', part: 14, order: 1, icon: '📐', minutes: 40,
  title: 'Infrastructure as Code',
  tagline: 'ARM, Bicep, Terraform, what-if, deployment stacks, Azure Verified Modules and drift.',
  summary: '<b>Infrastructure as Code (IaC)</b> means your Azure resources are described in text files kept in Git and deployed by a pipeline, not clicked together in the portal. You get repeatable environments, reviewable changes (pull requests), a preview before every change (<b>what-if</b> / <b>plan</b>) and a way to detect <b>drift</b> when someone edits things by hand.',
  analogy: 'IaC is the architect\'s drawing plus a building inspector. Clicking in the portal is a builder improvising on site: the house stands, but nobody can build a second identical one. With drawings in Git, the same plan builds dev, test and prod, every change is reviewed on paper first, and the inspector (what-if) shows what would be knocked down before any wall moves.',
  points: [
    '<b>Declarative</b>: you describe the end state; Azure (Bicep/ARM) or Terraform works out the steps.',
    '<b>Bicep</b> is the Azure-native language that compiles to ARM JSON. No state file, day-0 support for new resource types, free.',
    '<b>Terraform</b> is multi-cloud, with a <b>state file</b> you must store safely (Blob with locking) and a <code>plan</code> before <code>apply</code>.',
    '<b>Always preview</b>: <code>az deployment group what-if</code> or <code>terraform plan</code> is part of the pull request, then a human approves.',
    '<b>Deployment stacks</b> track what a deployment created, so removing a resource from code can really delete it, and deny settings can block manual edits.',
    '<b>Drift</b> = reality differs from code. Detect it with a scheduled what-if/plan, fix by updating code or re-applying.',
  ],
  read: [
    { h: 'Why IaC (and what goes wrong without it)', p: `
      <ul>
        <li><b>Repeatable</b>: the "same" environment really is the same. No "works in test, fails in prod" caused by a forgotten setting.</li>
        <li><b>Reviewable</b>: a firewall rule change is a 3-line pull request that a colleague approves, with history and an author.</li>
        <li><b>Recoverable</b>: lost a resource group? Redeploy it in minutes. Data still needs backups, but the shell comes back.</li>
        <li><b>Documented</b>: the code is the up-to-date diagram.</li>
        <li><b>Cheaper</b>: you can create a full test environment, run tests and delete it the same day.</li>
      </ul>
      <p>Without IaC you get <i>snowflake</i> environments and tribal knowledge. Start small: put the next new workload in Bicep, then import or rewrite old parts when you touch them.</p>` },
    { h: 'ARM vs Bicep vs Terraform', p: `
      <table><tr><th></th><th>ARM template (JSON)</th><th>Bicep</th><th>Terraform</th></tr>
      <tr><td>Language</td><td>Verbose JSON</td><td>Clean DSL, compiles to ARM</td><td>HCL</td></tr>
      <tr><td>Scope</td><td>Azure</td><td>Azure</td><td>Azure + AWS + GCP + SaaS (Entra, GitHub, Datadog...)</td></tr>
      <tr><td>State</td><td>None (Azure is the state)</td><td>None</td><td><b>State file</b> (store in Blob, lock, restrict access)</td></tr>
      <tr><td>Preview</td><td><code>what-if</code></td><td><code>what-if</code></td><td><code>plan</code></td></tr>
      <tr><td>New Azure features</td><td>Day 0</td><td>Day 0 (any API version)</td><td>Often days to weeks later via the azurerm / azapi provider</td></tr>
      <tr><td>Cost</td><td>Free</td><td>Free</td><td>Free CLI; paid managed platforms optional</td></tr>
      <tr><td>Modules</td><td>Linked templates</td><td>Modules, registry (ACR / public), AVM</td><td>Modules, Terraform Registry, AVM</td></tr></table>
      <p><b>Pick Bicep</b> if you are Azure-only and want the least moving parts. <b>Pick Terraform</b> if your team already uses it or you manage several clouds and SaaS in one workflow. Do not mix both for the same resources. Write ARM JSON by hand only for legacy; you will mostly see it as exported output.</p>` },
    { h: 'Bicep in 10 minutes', p: `
      <p>A Bicep file declares <b>parameters</b>, <b>variables</b>, <b>resources</b>, <b>modules</b> and <b>outputs</b>.</p>
      <ul>
        <li><b>Parameters</b>: <code>param env string</code>, with <code>@allowed([...])</code>, <code>@minLength</code> and <code>@secure()</code> decorators. Use a <code>.bicepparam</code> file per environment.</li>
        <li><b>Resources</b>: <code>resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = { ... }</code>. Reference properties as <code>sa.id</code>; Bicep works out dependencies automatically.</li>
        <li><b>existing</b>: refer to a resource that is already there (a Key Vault, a VNet) without redeploying it: <code>resource kv '...' existing = { name: 'kv-shop-prod' }</code>.</li>
        <li><b>Loops</b>: <code>[for name in names: { ... }]</code> creates many resources or properties from an array.</li>
        <li><b>Conditions</b>: <code>= if (env == 'prod') { ... }</code> deploys only in prod (for example a zone-redundant plan).</li>
        <li><b>Modules</b>: <code>module net 'modules/network.bicep' = { name: 'net', params: { ... } }</code> splits big files; each module runs as a nested deployment.</li>
        <li><b>Outputs</b>: values returned to the caller or pipeline (resource IDs, URLs). Never output secrets.</li>
        <li><b>String interpolation</b>: <code>'st&#36;{uniqueString(resourceGroup().id)}'</code> builds a unique name (storage names must be 3-24 lowercase letters/digits).</li>
      </ul>
      <p class="note">Tools: the VS Code Bicep extension, <code>az bicep build</code>, <code>az bicep lint</code>, <code>az bicep decompile</code> (turn an ARM export into a first draft).</p>` },
    { h: 'Deployment scopes', p: `
      <table><tr><th>Scope</th><th>Use it to create</th><th>Command</th></tr>
      <tr><td>Resource group</td><td>Most resources (apps, VNets, databases)</td><td><code>az deployment group create</code></td></tr>
      <tr><td>Subscription</td><td>Resource groups, policy assignments, budgets, role assignments</td><td><code>az deployment sub create</code></td></tr>
      <tr><td>Management group</td><td>Policy definitions/initiatives across subscriptions</td><td><code>az deployment mg create</code></td></tr>
      <tr><td>Tenant</td><td>Management groups, tenant-wide items</td><td><code>az deployment tenant create</code></td></tr></table>
      <p>Set <code>targetScope = 'subscription'</code> at the top of the Bicep file. A subscription-scope file can call a module with <code>scope: resourceGroup(rgName)</code> to deploy inside a resource group it just created.</p>` },
    { h: 'What-if, deployment modes and deployment stacks', p: `
      <p><b>What-if</b> compares your template with the live resources and lists each resource as Create, Modify, Delete, NoChange or Ignore. It is the "plan" for Bicep/ARM and belongs in every pull request.</p>
      <ul>
        <li><b>Incremental mode</b> (default): resources not in the template are left alone. Safe, but removed code does not delete the resource.</li>
        <li><b>Complete mode</b>: resources in the group but not in the template are deleted. Powerful and dangerous; use it only with what-if and a clear scope.</li>
        <li><b>Deployment stacks</b>: a managed way to get "complete" behaviour safely. A stack remembers every resource it created. <code>--action-on-unmanage deleteAll</code> deletes resources you removed from code (or <code>detachAll</code> keeps them). <b>Deny settings</b> (<code>denyDelete</code>, <code>denyWriteAndDelete</code>) stop people changing stack resources outside the pipeline, unless excluded principals are listed.</li>
      </ul>
      <p>Terraform equivalent: <code>terraform plan</code> reads state + code + live resources; <code>terraform apply</code> changes them; <code>terraform destroy</code> deletes all. Protect state: private storage account, Entra auth (no keys), blob versioning, soft delete, lock.</p>` },
    { h: 'Azure Verified Modules (AVM) and good structure', p: `
      <p><b>AVM</b> is Microsoft's official, tested library of Bicep and Terraform modules for resources (<code>avm/res/...</code>) and patterns (<code>avm/ptn/...</code>). They follow the Well-Architected guidance (diagnostics, private endpoints, locks, RBAC as optional inputs). Bicep modules are published in the public registry: <code>module sa 'br/public:avm/res/storage/storage-account:&lt;version&gt;' = { ... }</code>. Pin the version.</p>
      <ul>
        <li>Layout: <code>main.bicep</code> (entry), <code>modules/</code> (your own), <code>env/dev.bicepparam</code>, <code>env/test.bicepparam</code>, <code>env/prod.bicepparam</code>.</li>
        <li>One deployment per lifecycle: networking (rarely changes) separate from apps (changes daily).</li>
        <li>Naming through a single variable so every resource follows the convention.</li>
        <li>Lint and policy-check in the pipeline: <code>az bicep lint</code>, PSRule for Azure, Checkov/tfsec for Terraform.</li>
      </ul>` },
    { h: 'Drift: when reality and code disagree', p: `
      <p>Someone fixes a production issue in the portal at 2 AM: a firewall rule added, an app setting changed. The code no longer matches reality. The next deployment either silently reverts it (Complete mode / Terraform apply) or ignores it (Incremental).</p>
      <ul>
        <li><b>Detect</b>: run what-if or <code>terraform plan -detailed-exitcode</code> on a nightly schedule against prod; alert when the result is not "no changes".</li>
        <li><b>Prevent</b>: RBAC that gives engineers Reader on prod and Contributor only to the pipeline identity; deployment stack deny settings; Azure Policy.</li>
        <li><b>Resolve</b>: either copy the manual change into code via a pull request (it was right) or re-apply the code (it was wrong). Never leave both.</li>
        <li><b>Break-glass</b>: keep an emergency role (PIM, time-limited) and a rule that every portal change must be back-ported to Git within a day.</li>
      </ul>` },
  ],
  terms: [
    ['IaC', 'Infrastructure as Code: managing infrastructure through versioned text files and automation.'],
    ['Declarative', 'You state the desired end result; the tool decides how to reach it.'],
    ['ARM template', 'Azure Resource Manager JSON template; the native deployment format Bicep compiles to.'],
    ['Bicep', 'Azure-native domain-specific language for ARM deployments; cleaner than JSON.'],
    ['Terraform state', 'A file mapping your code to real resource IDs. Must be stored remotely, locked and protected.'],
    ['What-if', 'Preview of a Bicep/ARM deployment showing what would be created, changed or deleted.'],
    ['Module', 'A reusable Bicep or Terraform unit with inputs (params) and outputs.'],
    ['Deployment scope', 'Where the deployment runs: resource group, subscription, management group or tenant.'],
    ['Incremental / Complete mode', 'Whether resources absent from the template are left alone (incremental) or deleted (complete).'],
    ['Deployment stack', 'An Azure object that manages a set of resources created by a template, with unmanage actions and deny settings.'],
    ['Deny settings', 'Stack-level protection that blocks delete or write on managed resources outside the stack.'],
    ['AVM', 'Azure Verified Modules: Microsoft-supported, tested Bicep and Terraform modules.'],
    ['Drift', 'Difference between the live environment and what the code describes.'],
    ['Bicep parameter file', 'A <code>.bicepparam</code> file that supplies parameter values per environment, with type checking.'],
    ['Idempotent', 'Running the deployment again gives the same result and changes nothing if nothing changed.'],
  ],
  links: [
    ['Bicep documentation', 'https://learn.microsoft.com/azure/azure-resource-manager/bicep/overview'],
    ['What-if deployment operation', 'https://learn.microsoft.com/azure/azure-resource-manager/templates/deploy-what-if'],
    ['Deployment stacks', 'https://learn.microsoft.com/azure/azure-resource-manager/bicep/deployment-stacks'],
    ['Azure Verified Modules', 'https://azure.github.io/Azure-Verified-Modules/'],
    ['Terraform on Azure', 'https://learn.microsoft.com/azure/developer/terraform/overview'],
    ['Store Terraform state in Azure Storage', 'https://learn.microsoft.com/azure/developer/terraform/store-state-in-azure-storage'],
  ],

  arch: [
    {
      id: 'pipe', title: 'Git to prod with what-if and approval', vb: [360, 560],
      desc: 'An engineer opens a pull request. The pipeline runs what-if, a human approves, then the same template deploys to dev, test and prod. If a deployment fails, the pipeline rolls back to the last good commit.',
      normal: 'Normal day: changes flow through review and reach all three environments.',
      zones: [
        { label: 'Git + pipeline', x: 8, y: 66, w: 344, h: 270, tone: 'ext' },
        { label: 'Azure subscriptions', x: 8, y: 345, w: 344, h: 128, tone: 'net' },
      ],
      nodes: [
        { id: 'eng', label: 'Engineer', sub: 'edits Bicep', icon: '👩‍💻', x: 180, y: 36, kind: 'source', rate: 1,
          info: { what: 'Changes the template on a branch. Never touches prod in the portal.', how: ['Branch from main', 'Small PRs'] } },
        { id: 'pr', label: 'Pull request', sub: 'lint + review', icon: '🔍', x: 180, y: 110, conc: 6, cap: 8,
          info: { what: 'Runs <code>bicep lint</code>, unit checks and policy checks. A colleague reviews the diff.', breaks: ['Direct pushes to main skip review: protect the branch'] } },
        { id: 'wi', label: 'What-if', sub: 'preview changes', icon: '🔮', x: 180, y: 185, conc: 4, cap: 4,
          info: { what: 'Shows Create / Modify / Delete per resource against the target environment. Posted as a PR comment.', how: ['<code>az deployment group what-if</code>', 'Or <code>terraform plan</code>'], breaks: ['Reviewers skip reading it'] } },
        { id: 'appr', label: 'Approval', sub: 'prod gate', icon: '✅', x: 180, y: 260, kind: 'queue', queue: true, cap: 1.5, qmax: 20,
          info: { what: 'A human gate (environment protection rule) before prod.', cost: 'Free; costs only waiting time.', breaks: ['One approver on holiday blocks every release'], see: 'cicd' } },
        { id: 'dep', label: 'Deploy', sub: 'same template', icon: '🚀', x: 180, y: 315, fanout: true, conc: 4, cap: 4, retries: 1, retryDelay: 1,
          info: { what: 'Deploys the same template with a different parameter file per environment, using an OIDC identity.', how: ['<code>az deployment group create</code>', 'Or <code>az stack group create</code>'] } },
        { id: 'dev', label: 'Dev', sub: 'rg-shop-dev', icon: '🧪', x: 65, y: 400, kind: 'store', conc: 6, cap: 6, w: 96,
          info: { what: 'Developer environment. Small SKUs, shut down at night.' } },
        { id: 'test', label: 'Test', sub: 'rg-shop-test', icon: '🧫', x: 180, y: 400, kind: 'store', conc: 6, cap: 6, w: 96,
          info: { what: 'Production-like, for integration tests.' } },
        { id: 'prod', label: 'Prod', sub: 'rg-shop-prod', icon: '🏭', x: 295, y: 400, kind: 'store', conc: 6, cap: 6, w: 96,
          info: { what: 'Live. Only the pipeline identity can write; humans are Reader.' } },
        { id: 'rb', label: 'Rollback', sub: 'redeploy last good', icon: '↩️', x: 270, y: 510, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'When a deployment fails, redeploy the last known-good commit (ARM has no automatic rollback of data). Open an incident for the failed change.', breaks: ['Rolling forward is often safer than rolling back for database changes'] } },
      ],
      links: [
        { from: 'eng', to: 'pr', label: 'git push' },
        { from: 'pr', to: 'wi', label: 'checks pass' },
        { from: 'wi', to: 'appr', label: 'diff reviewed' },
        { from: 'appr', to: 'dep', label: 'approved' },
        { from: 'dep', to: 'dev' }, { from: 'dep', to: 'test' }, { from: 'dep', to: 'prod' },
        { from: 'dep', to: 'rb', fail: true, label: 'on failure', via: [[345, 315], [345, 510]] },
      ],
      scenarios: [
        { id: 'testdown', label: 'Failed deploy', down: ['test'], desc: '<b>A deployment to test fails</b> (quota exhausted, bad parameter). The deploy step retries once, then follows the failure path: <b>rollback</b> receives the failed runs (red). Dev and prod copies are not affected by the failed one. Check the what-if output and the deployment error.' },
        { id: 'approver', label: 'Approver away', slow: { appr: 0.15 }, desc: '<b>The only approver is on leave.</b> Changes pile up at the approval gate (backlog grows). Fix: at least two approvers per environment and a documented backup.' },
        { id: 'burst', label: 'PR burst x4', load: 4, desc: '<b>A big release week.</b> The what-if and approval stages become the bottleneck, which is healthy: nothing reaches prod without review. Add pipeline concurrency if the queue is too long.' },
      ],
    },
    {
      id: 'drift', title: 'Detecting drift', vb: [360, 440],
      desc: 'A hotfix is made by hand in the portal. A nightly what-if compares prod to Git. When the scan runs, the drift becomes a ticket and a pull request. If the scan is broken, drift stays invisible.',
      normal: 'Normal day: manual edits are found by the nightly scan and turned into tickets.',
      zones: [{ label: 'Azure + Git', x: 8, y: 72, w: 344, h: 350, tone: 'net' }],
      nodes: [
        { id: 'edit', label: 'Portal edit', sub: 'manual hotfix', icon: '🖱️', x: 180, y: 38, kind: 'source', rate: 0.7,
          info: { what: 'A person changes a setting directly in production.', breaks: ['Not in Git, not reviewed, forgotten'] } },
        { id: 'live', label: 'Live prod', sub: 'actual state', icon: '🏭', x: 180, y: 120, conc: 4, cap: 6, retries: 1, retryDelay: 1,
          info: { what: 'Real resources, now different from the code.' } },
        { id: 'scan', label: 'Nightly what-if', sub: 'compare to Git', icon: '🔮', x: 180, y: 205, conc: 2, cap: 1.2,
          info: { what: 'A scheduled pipeline runs what-if / <code>terraform plan</code> against prod and fails when changes are found.', how: ['Schedule in the pipeline', 'Exit code non-zero when drift'], cost: 'A few pipeline minutes per night.' } },
        { id: 'tkt', label: 'Ticket + PR', sub: 'owner decides', icon: '🎫', x: 180, y: 290, kind: 'store', conc: 6, cap: 6,
          info: { what: 'The owner either back-ports the change to code or reverts it.' } },
        { id: 'silent', label: 'Silent drift', sub: 'nobody knows', icon: '🕳️', x: 270, y: 370, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Drift accumulating with no scan. The next deployment may revert it or break on it.' } },
      ],
      links: [
        { from: 'edit', to: 'live', label: 'portal change' },
        { from: 'live', to: 'scan', label: 'read state', sync: true },
        { from: 'scan', to: 'tkt', label: 'diff found' },
        { from: 'live', to: 'silent', fail: true, label: 'no scan', via: [[340, 120], [340, 370]] },
      ],
      scenarios: [
        { id: 'noscan', label: 'Scan broken', down: ['scan'], desc: '<b>The scheduled pipeline is disabled or failing.</b> Edits reach prod but nobody compares them: they land in <b>Silent drift</b> (red). Alert on a missing or failed nightly run.' },
        { id: 'storm', label: 'Many hotfixes x4', load: 4, desc: '<b>An incident week with many manual edits.</b> The scan can only compare so many changes per night, so far fewer reach the ticket stage than were made (watch the delivered count fall behind). Tighten RBAC so only break-glass roles can edit prod.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One change from commit to production', diagram: 'pipe',
      steps: [
        { t: 'Edit and push', links: ['eng>pr'], d: '<p>Change <code>sku</code> in <code>prod.bicepparam</code> on a feature branch and open a pull request.</p>' },
        { t: 'Static checks', links: ['pr>wi'], d: '<p>The pipeline runs <code>az bicep build</code> and lint (syntax, unused params, hard-coded locations) and policy checks such as PSRule.</p>' },
        { t: 'What-if shows the blast radius', links: ['pr>wi'], nodes: ['wi'], d: '<p>The output lists each resource as <b>Create / Modify / Delete</b>. A <b>Delete</b> of a database in the diff is the line a reviewer must stop on.</p>', warn: 'What-if has some noise (properties it cannot evaluate). Use it as a guide, not a guarantee.' },
        { t: 'Approve and merge', links: ['wi>appr'], d: '<p>Reviewers approve the PR. For prod, the pipeline <b>environment</b> adds a second approval by someone who can accept the risk.</p>' },
        { t: 'Deploy the same template everywhere', links: ['appr>dep', 'dep>dev', 'dep>test', 'dep>prod'], d: '<p>One template, three parameter files. In a real pipeline these run in sequence (dev, then test, then prod) with tests between. The pipeline logs in with <b>OIDC</b>, so there are no stored secrets.</p>' },
        { t: 'On failure: stop, roll back or roll forward', links: ['dep>rb'], d: '<p>Azure has no automatic rollback. Redeploy the previous commit, or fix forward with a new PR. Keep a stack or Git tag for the last good version.</p>', tip: 'Data changes (migrations) are not undone by redeploying infrastructure.' },
      ],
    },
    {
      title: 'Finding and fixing drift', diagram: 'drift',
      steps: [
        { t: 'A manual change happens', links: ['edit>live'], d: '<p>An engineer adds an app setting in the portal during an incident.</p>' },
        { t: 'The nightly scan reads live state', links: ['live>scan'], d: '<p>What-if compares the template to what exists and reports the difference.</p>' },
        { t: 'A ticket and a PR are created', links: ['scan>tkt'], d: '<p>The owner decides: back-port the setting to code (the fix was right) or re-apply the code and remove it.</p>', tip: 'Require "portal change = PR within one day".' },
        { t: 'If the scan is broken', links: ['live>silent'], d: '<p>Drift accumulates unseen. Alert if the scheduled pipeline has not succeeded in 24 hours.</p>' },
      ],
    },
  ],

  options: {
    intro: 'For Azure-only teams the real choice is Bicep or Terraform. ARM JSON is the format underneath.',
    cols: ['', 'Bicep', 'Terraform (azurerm / azapi)', 'ARM JSON', 'Portal / CLI scripts'],
    rows: [
      ['State handling', 'None needed', 'State file you must secure', 'None', 'None (and no record)'],
      ['New Azure features', 'Day 0', 'Provider lag, azapi fills gaps', 'Day 0', 'Day 0 via CLI'],
      ['Multi-cloud / SaaS', 'No', 'Yes', 'No', 'n/a'],
      ['Preview', 'what-if', 'plan', 'what-if', 'None'],
      ['Readability', 'Good', 'Good', 'Poor', 'Imperative scripts, brittle'],
      ['Delete handling', 'Stacks / Complete mode', 'Native (plan shows destroy)', 'Complete mode', 'Manual'],
      ['Learning curve', 'Low for Azure folks', 'Medium', 'High', 'Lowest to start'],
    ],
    best: [
      { name: 'Bicep', when: 'Azure-only landscape, small to medium team, you want no state file and day-0 support.' },
      { name: 'Terraform', when: 'You already use it, manage multiple clouds or SaaS, or have a platform team with module expertise.' },
      { name: 'ARM JSON', when: 'Only for legacy templates or exported output you will convert to Bicep.' },
      { name: 'CLI scripts', when: 'One-off ops tasks, not for environments you must reproduce.' },
    ],
  },
  decide: {
    title: 'Which IaC tool?', start: 'q1',
    nodes: {
      q1: { q: 'Do you need to manage resources outside Azure (other clouds, GitHub, Datadog, DNS providers) in the same code?', a: [['Yes', 'rTf'], ['No, Azure only', 'q2']] },
      q2: { q: 'Does your team already have strong Terraform skills and modules?', a: [['Yes', 'rTf2'], ['No', 'q3']] },
      q3: { q: 'Is this a one-off task, not an environment you must recreate?', a: [['Yes', 'rCli'], ['No', 'rBicep']] },
      rTf: { r: 'Terraform', why: 'One workflow for many providers. Store state in Blob with Entra auth, plan in every PR.' },
      rTf2: { r: 'Terraform (with AVM for Terraform)', why: 'Reuse skills; do not run two tools for the same resources.' },
      rCli: { r: 'Azure CLI script', why: 'Fast and fine for one-off operations. Keep it in Git anyway.' },
      rBicep: { r: 'Bicep + what-if + deployment stacks', why: 'No state to manage, day-0 features, easy for Azure engineers. Use AVM modules.' },
    },
  },

  cost: {
    intro: 'The tool is free; the real saving is <b>people time</b> and avoided mistakes. This compares engineer hours per month spending on environment changes (at about $25 per hour) with IaC pipelines. Pipeline minutes use GitHub-hosted Linux runners at about $0.008 per minute after 2,000 free minutes.',
    inputs: [
      { id: 'envs', label: 'Environments (dev, test, prod...)', min: 1, max: 12, val: 3, unit: '' },
      { id: 'chg', label: 'Infrastructure changes per month', min: 1, max: 200, val: 20, unit: '/month' },
      { id: 'man', label: 'Minutes to apply one change by hand per environment', min: 5, max: 90, val: 25, unit: 'min' },
    ],
    plans: [
      { name: 'Portal / manual', note: 'click each environment', items: [
        { label: 'Engineer time applying changes', unit: 'hour', price: 25, qty: v => v.envs * v.chg * v.man / 60 },
        { label: 'Rework from drift and mistakes (about 10%)', unit: 'hour', price: 25, qty: v => v.envs * v.chg * v.man / 60 * 0.1 },
      ] },
      { name: 'Bicep + GitHub Actions', note: 'what-if, approval, deploy', items: [
        { label: 'Runner minutes above free grant', note: 'about 6 min per env per change', unit: 'minute', price: 0.008, qty: v => Math.max(0, v.envs * v.chg * 6 - 2000) },
        { label: 'Review and approval time (5 min per change)', unit: 'hour', price: 25, qty: v => v.chg * 5 / 60 },
        { label: 'Setup and upkeep (40 h spread over a year)', unit: 'hour', price: 25, qty: v => 40 / 12 },
      ] },
      { name: 'Terraform + remote state', note: 'plan, approval, apply', items: [
        { label: 'Runner minutes above free grant', unit: 'minute', price: 0.008, qty: v => Math.max(0, v.envs * v.chg * 7 - 2000) },
        { label: 'Review and approval time', unit: 'hour', price: 25, qty: v => v.chg * 5 / 60 },
        { label: 'Setup and upkeep (60 h over a year)', unit: 'hour', price: 25, qty: v => 60 / 12 },
        { label: 'State storage account', unit: 'month', price: 2, qty: v => 1 },
      ] },
    ],
    tips: [
      'IaC pays back after the third environment or the second rebuild. For one throw-away PoC the portal is fine.',
      'Use ephemeral environments: deploy a full stack for a test run and delete it (a few hours of dev SKUs cost very little).',
      'The biggest saving is avoided outages and audit time, not the tool.',
      'Self-hosted runners are only worth it for private network access, not for saving minutes.',
    ],
  },

  build: {
    intro: 'Build a small but production-shaped Bicep deployment: a module, per-environment parameter files, a what-if, a deployment stack with deny settings, and a nightly drift check.',
    arch: '<code>main.bicep</code> creates a storage account (via a module) and a Key Vault, loops over containers, and adds a zone-redundant option only in prod. <code>dev.bicepparam</code> and <code>prod.bicepparam</code> supply values.',
    steps: [
      { t: 'Write a module', d: 'A storage module with a loop, a condition and an output. Interpolation builds a unique name.',
        bicep: "// modules/storage.bicep\nparam location string\nparam env string\nparam containers array = []\n@allowed([ 'Standard_LRS', 'Standard_ZRS' ])\nparam skuName string = 'Standard_LRS'\nparam enableVersioning bool = false\n\nvar saName = toLower(take(concat('stshop', env, uniqueString(resourceGroup().id)), 24))\n\nresource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {\n  name: saName\n  location: location\n  sku: { name: skuName }\n  kind: 'StorageV2'\n  properties: {\n    minimumTlsVersion: 'TLS1_2'\n    allowBlobPublicAccess: false\n    allowSharedKeyAccess: false\n  }\n}\n\nresource blob 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {\n  parent: sa\n  name: 'default'\n  properties: {\n    isVersioningEnabled: enableVersioning\n  }\n}\n\nresource cont 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = [for c in containers: {\n  parent: blob\n  name: c\n}]\n\noutput storageId string = sa.id\noutput storageName string = sa.name" },
      { t: 'Compose environments with a main file and parameter files', d: 'The main file calls the module; only the parameter file differs per environment.',
        bicep: "// main.bicep\ntargetScope = 'resourceGroup'\nparam env string\nparam location string = resourceGroup().location\n\nmodule storage 'modules/storage.bicep' = {\n  name: 'storage'\n  params: {\n    location: location\n    env: env\n    containers: [ 'inbox', 'archive' ]\n    skuName: env == 'prod' ? 'Standard_ZRS' : 'Standard_LRS'\n    enableVersioning: env == 'prod'\n  }\n}\n\noutput storageName string = storage.outputs.storageName\n\n// env/prod.bicepparam\n// using '../main.bicep'\n// param env = 'prod'",
        cli: '# resource group, then deploy with a parameter file\naz group create -n rg-shop-dev -l centralindia --tags env=dev cost-center=1001 owner=platform@contoso.example\naz deployment group create -g rg-shop-dev -f main.bicep -p env/dev.bicepparam' },
      { t: 'Preview with what-if', d: 'Run in every pull request. Review any Delete or unexpected Modify line.',
        cli: 'az deployment group what-if -g rg-shop-prod -f main.bicep -p env/prod.bicepparam\n\n# make it fail the job if anything would be deleted\naz deployment group what-if -g rg-shop-prod -f main.bicep -p env/prod.bicepparam \\\n  --no-pretty-print --query "changes[?changeType==\'Delete\']" -o tsv' },
      { t: 'Use a deployment stack so removed code means removed resources', d: 'Stack with <code>deleteAll</code> and deny-delete settings protects against manual edits and cleans up resources you remove from code.',
        cli: 'az stack group create --name stk-shop-prod -g rg-shop-prod \\\n  --template-file main.bicep --parameters env/prod.bicepparam \\\n  --action-on-unmanage deleteAll \\\n  --deny-settings-mode denyWriteAndDelete \\\n  --deny-settings-excluded-principals <pipeline-identity-object-id> \\\n  --yes\n\naz stack group show --name stk-shop-prod -g rg-shop-prod --query resources -o table' },
      { t: 'Try an Azure Verified Module', d: 'Replace your hand-written resource with the tested module. Pin the version (check the registry for the current one).',
        bicep: "// version is an example; look up the latest in the AVM index\nmodule kv 'br/public:avm/res/key-vault/vault:0.9.0' = {\n  name: 'kv'\n  params: {\n    name: 'kv-shop-prod-01'\n    location: location\n    enableRbacAuthorization: true\n    enablePurgeProtection: true\n    softDeleteRetentionInDays: 90\n  }\n}" },
      { t: 'Nightly drift check', d: 'A scheduled pipeline that fails when prod differs from Git.',
        code: "# .github/workflows/drift.yml\nname: drift\non:\n  schedule: [ { cron: '30 20 * * *' } ]   # 02:00 IST\n  workflow_dispatch:\npermissions:\n  id-token: write\n  contents: read\njobs:\n  whatif:\n    runs-on: ubuntu-latest\n    environment: prod-readonly\n    steps:\n      - uses: actions/checkout@v4\n      - uses: azure/login@v2\n        with:\n          client-id: ${{ vars.AZURE_CLIENT_ID }}\n          tenant-id: ${{ vars.AZURE_TENANT_ID }}\n          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}\n      - name: what-if\n        run: |\n          out=$(az deployment group what-if -g rg-shop-prod -f main.bicep -p env/prod.bicepparam --no-pretty-print --query \"length(changes[?changeType!='NoChange' && changeType!='Ignore'])\" -o tsv)\n          echo \"changes: $out\"\n          test \"$out\" = \"0\"" },
    ],
    verify: [
      'what-if on an unchanged environment shows only NoChange/Ignore.',
      'Edit a stack-managed resource in the portal: the write is denied.',
      'Remove the <code>archive</code> container from code and redeploy the stack: the container is deleted (after you checked what-if).',
      'Break the nightly workflow on purpose: you get an alert that the drift run failed.',
    ],
  },

  pitfalls: [
    { t: 'Complete mode on the wrong scope', symptom: 'A deployment deleted resources nobody expected.', cause: 'Complete mode deletes everything in the resource group that is not in the template (shared resources included).', fix: 'Use incremental by default; use stacks with a dedicated resource group and read what-if first.' },
    { t: 'Secrets in parameters or outputs', symptom: 'Passwords visible in deployment history.', cause: 'Plain string params or outputs.', fix: '<code>@secure()</code> params sourced from Key Vault references; use managed identities instead of passwords; never output secrets.' },
    { t: 'Terraform state exposed', symptom: 'State file with secrets readable by many people.', cause: 'State on a shared storage account with keys.', fix: 'Dedicated storage account, Entra auth, RBAC to the pipeline only, versioning and soft delete.' },
    { t: 'Storage account name collisions', symptom: '<code>StorageAccountAlreadyTaken</code>.', cause: 'Names are global.', fix: 'Add <code>uniqueString(resourceGroup().id)</code> to the name and respect the 24-character limit.' },
    { t: 'What-if ignored or noisy', symptom: 'Surprise changes after deploy.', cause: 'Reviewers skip the diff, or it is posted nowhere.', fix: 'Post what-if as a PR comment; require it to be green; learn the usual noise.' },
    { t: 'Portal hotfixes never back-ported', symptom: 'Next release reverts a fix and the incident returns.', cause: 'Drift not detected.', fix: 'Nightly what-if, RBAC read-only on prod, a break-glass role with PIM.' },
    { t: 'One giant template', symptom: 'Ten-minute deployments; a small change risks everything.', cause: 'Network, data and apps in a single deployment.', fix: 'Split by lifecycle and ownership; deploy networking rarely and apps often.' },
  ],
  checklist: [
    'All production infrastructure is in Git and deployed only by a pipeline identity.',
    'Branch protection and pull request review on infrastructure repositories.',
    'What-if (or plan) output is posted to every PR and read before approval.',
    'Per-environment parameter files; same template for all environments.',
    'Deployment stacks (or Terraform state) protect and track resources; deny settings on prod.',
    'No secrets in code, parameters or outputs; Key Vault references and managed identity instead.',
    'Nightly drift detection with alerting; humans are Reader on prod, with break-glass via PIM.',
    'Modules pinned to versions; AVM used where available; lint and policy checks in CI.',
  ],
  quiz: [
    { q: 'Which statement about Bicep is true?', a: ['It needs a state file', 'It compiles to ARM templates and has no state file', 'It only works on Windows', 'It replaces Azure Policy'], c: 1, why: 'Bicep compiles to ARM JSON; Azure Resource Manager is the source of truth, so there is no state file.' },
    { q: 'What does what-if do?', a: ['Deploys to a test slot', 'Previews Create/Modify/Delete changes without deploying', 'Rolls back the last deployment', 'Validates prices'], c: 1, why: 'It compares the template with live resources and lists the changes.' },
    { q: 'Why use a deployment stack?', a: ['To avoid writing parameters', 'To track managed resources, delete unmanaged ones and deny outside edits', 'To deploy faster', 'To switch to Terraform'], c: 1, why: 'Stacks have action-on-unmanage and deny settings.' },
    { q: 'An engineer changes prod in the portal. What is this called and how do you find it?', a: ['Rollback, via Advisor', 'Drift, via a scheduled what-if/plan', 'Scaling, via metrics', 'Throttling, via logs'], c: 1, why: 'Reality differs from code: detect with scheduled comparison.' },
    { q: 'Where should Terraform state live?', a: ['In the Git repo', 'On a developer laptop', 'In a private Blob container with Entra auth, versioning and locking', 'In a public container'], c: 2, why: 'State can hold secrets and must be protected and locked.' },
    { q: 'Which scope would you use to create resource groups and a budget?', a: ['Resource group', 'Subscription', 'Nothing, use the portal', 'Resource'], c: 1, why: 'Resource groups are created at subscription scope (<code>az deployment sub create</code>).' },
  ],
});


BOOK.add({
  id: 'cicd', part: 14, order: 2, icon: '🔁', minutes: 40,
  title: 'CI/CD pipelines',
  tagline: 'GitHub Actions or Azure DevOps, passwordless OIDC, approvals, slots, canaries and safe rollback.',
  summary: '<b>CI</b> (continuous integration) builds and tests every commit. <b>CD</b> (continuous delivery/deployment) ships the tested build through environments with approvals. On Azure the modern setup is: one pipeline, <b>build once and deploy the same artifact many times</b>, log in to Azure with <b>OIDC workload identity federation</b> (no secrets), release through a <b>staging slot or revision</b>, and keep a one-click way back.',
  analogy: 'A pipeline is a factory line with inspectors. A part is built once, inspected at each station (tests, security scan), stamped with a number (the artifact version) and then travels to the showroom. The showroom has a back room (staging slot) where the new model is checked before the curtains swap. If customers dislike it, you swap the curtains back in seconds.',
  points: [
    '<b>GitHub Actions</b> (YAML in <code>.github/workflows</code>) and <b>Azure DevOps Pipelines</b> (<code>azure-pipelines.yml</code>) are both good. Choose by where your code and boards already live.',
    '<b>OIDC federation</b>: the pipeline proves who it is with a short-lived token from GitHub/Azure DevOps. No client secret to store, rotate or leak.',
    '<b>Build once, deploy many</b>: the artifact tested in dev is byte-identical to what reaches prod; only configuration changes.',
    '<b>Environments + approvals</b> gate production; <b>quality gates</b> (tests, lint, vulnerability scan, what-if) must be green first.',
    '<b>Slots, revisions and canaries</b> give zero-downtime releases and instant rollback (swap back, shift traffic).',
    '<b>Secrets</b> live in Key Vault and are read by the app\'s managed identity at runtime, not stored in pipeline variables.',
  ],
  read: [
    { h: 'GitHub Actions vs Azure DevOps Pipelines', p: `
      <table><tr><th></th><th>GitHub Actions</th><th>Azure DevOps Pipelines</th></tr>
      <tr><td>Config</td><td>YAML workflows, huge marketplace of actions</td><td>YAML (or classic UI), tasks and templates</td></tr>
      <tr><td>Azure login</td><td><code>azure/login</code> with OIDC</td><td>Service connection with workload identity federation</td></tr>
      <tr><td>Approvals</td><td>Environments with required reviewers, wait timers, branch rules</td><td>Environments with approvals and checks</td></tr>
      <tr><td>Boards / work tracking</td><td>GitHub Projects/Issues</td><td>Azure Boards, test plans, artifacts feeds</td></tr>
      <tr><td>Hosted runner price (about)</td><td>2,000 free min on Free plan, then about $0.008 per Linux minute</td><td>1 free parallel job (limited minutes), extra about $40 per parallel job per month</td></tr>
      <tr><td>Self-hosted</td><td>Runner on VM / container</td><td>Agent on VM / container</td></tr></table>
      <p><b>Pick GitHub Actions</b> if code is on GitHub (the common choice for new projects). <b>Pick Azure DevOps</b> if you already use Boards, Test Plans and Repos, or have complex release governance. Both can deploy to the same Azure. Do not run two systems for one repo.</p>` },
    { h: 'OIDC workload identity federation (no secrets)', p: `
      <p>Old way: create a service principal, copy a <b>client secret</b> into the pipeline, forget it expires in 2 years, and hope nobody leaks it. New way:</p>
      <ol>
        <li>Create an <b>app registration</b> (or a user-assigned managed identity) in Entra ID.</li>
        <li>Add a <b>federated credential</b> that trusts tokens from your repo/environment: <i>issuer</i> <code>https://token.actions.githubusercontent.com</code>, <i>subject</i> <code>repo:contoso/shop:environment:prod</code>.</li>
        <li>Give that identity the <b>least privilege RBAC</b> on the target resource group (for example Contributor on <code>rg-shop-prod</code>, or only Website Contributor for app deploys).</li>
        <li>In the workflow request <code>id-token: write</code> and call <code>azure/login</code> with client ID, tenant ID and subscription ID. These three values are <b>not secrets</b>.</li>
      </ol>
      <p>Use one identity per environment so a dev pipeline cannot touch prod, and bind the subject to the <b>environment</b> so only the approved prod job can get a prod token.</p>` },
    { h: 'Build once, deploy many; environments and approvals', p: `
      <ul>
        <li><b>Build job</b>: restore, compile, unit test, package, produce one versioned artifact (zip, container image in ACR with the commit SHA as tag).</li>
        <li><b>Deploy jobs</b> reference that artifact. They never rebuild. Environment differences come from <b>configuration</b> (app settings, Key Vault) and parameter files, not from code.</li>
        <li><b>Environments</b> (dev, test, prod) hold their own variables, identities and rules. Prod requires reviewers, optionally a wait timer, and only allows deployments from <code>main</code>.</li>
        <li><b>Quality gates</b>: unit and integration tests, linters, SAST/dependency scan (GitHub Advanced Security, Defender for DevOps), IaC what-if, container image scan, and smoke tests after deploy.</li>
        <li><b>Trunk-based</b> flow (short-lived branches, merge to main often) works best with feature flags for unfinished work.</li>
      </ul>` },
    { h: 'Zero-downtime release patterns', p: `
      <table><tr><th>Pattern</th><th>How on Azure</th><th>Rollback</th></tr>
      <tr><td>Slot swap (blue-green)</td><td>App Service / Functions Standard+ : deploy to <code>staging</code> slot, warm up, run smoke tests, then <b>swap</b> with production</td><td>Swap again (seconds); the old build is now in staging</td></tr>
      <tr><td>Canary</td><td>Container Apps <b>revisions</b>: multiple revision mode, send 10% of traffic to the new revision, watch errors, then 100%. App Service slots can also do <i>traffic routing</i> by percentage</td><td>Set traffic back to 100% on the old revision</td></tr>
      <tr><td>Rolling</td><td>AKS deployments, VM scale sets</td><td>Roll back the deployment</td></tr>
      <tr><td>Recreate</td><td>Stop, deploy, start (acceptable for dev or batch)</td><td>Redeploy previous artifact</td></tr></table>
      <p><b>Slot tips</b>: mark connection strings and environment-specific settings as <b>slot settings</b> ("deployment slot setting") so they stay with the slot on swap. Enable <b>auto swap</b> only after warm-up is reliable. Each slot costs nothing extra but runs on the same plan, so it uses the plan\'s capacity.</p>` },
    { h: 'Database changes without outages', p: `
      <p>Code can be swapped back in seconds; a changed database cannot. Use the <b>expand / contract</b> pattern:</p>
      <ol>
        <li><b>Expand</b>: add new columns/tables only (nullable or default). Old and new code both work.</li>
        <li>Deploy the new app version (writes to both if needed).</li>
        <li><b>Contract</b>: in a later release, remove the old columns once nothing reads them.</li>
      </ol>
      <p>Run migrations as a separate, reviewed pipeline step before the app swap (EF Core migrations bundle, Flyway, Liquibase, DACPAC/SqlPackage). Take a restore point first (Azure SQL has point-in-time restore). Never put an irreversible change and the code that needs it in the same release.</p>` },
    { h: 'Secrets, configuration and Key Vault', p: `
      <ul>
        <li>Keep secrets out of YAML, repository variables and logs. GitHub masks known secrets, but code can still print them.</li>
        <li>App reads from <b>Key Vault</b> using its <b>managed identity</b>. In App Service/Functions use a <b>Key Vault reference</b> in app settings: <code>@Microsoft.KeyVault(SecretUri=https://kv-shop-prod.vault.azure.net/secrets/db-password/)</code>. The app needs the role <i>Key Vault Secrets User</i>.</li>
        <li>Non-secret settings: <b>App Configuration</b> or plain app settings, with feature flags.</li>
        <li>The pipeline itself needs almost no secrets thanks to OIDC. If it needs one (a third-party token), keep it as an environment secret or fetch it from Key Vault at run time.</li>
      </ul>` },
    { h: 'Rollback, observability and DORA metrics', p: `
      <ul>
        <li><b>Decide the rollback in advance</b>: swap back, shift traffic to the previous revision, redeploy the previous artifact, or fix forward. Write which one in the runbook.</li>
        <li><b>Automate the check</b>: after deploy, run smoke tests and query Application Insights for failed-request rate and p95 latency for 10 minutes; fail the job and swap back if above a threshold.</li>
        <li><b>Mark deployments</b> in Application Insights (release annotations) so charts show "what changed".</li>
        <li><b>DORA metrics</b> tell you if the pipeline is healthy: deployment frequency, lead time for changes, change failure rate, time to restore.</li>
      </ul>
      <p class="note">Keep pipeline definitions in the repo, protect <code>main</code>, require review for changes to workflow files, and pin third-party actions to a commit SHA (supply-chain safety).</p>` },
  ],
  terms: [
    ['CI / CD', 'Continuous integration (build and test every change) and continuous delivery/deployment (release automatically through environments).'],
    ['Workflow / pipeline', 'The YAML definition of jobs and steps that run on events like a push or a pull request.'],
    ['Runner / agent', 'The machine (hosted or self-hosted) that executes pipeline jobs.'],
    ['Artifact', 'The versioned output of a build (package or container image) that is deployed unchanged to every environment.'],
    ['Environment', 'A named deployment target (dev, test, prod) with its own approvals, variables and identity.'],
    ['OIDC federation', 'Trust between Entra ID and GitHub/Azure DevOps so the pipeline gets a short-lived token without a stored secret.'],
    ['Federated credential', 'The Entra setting that states which issuer and subject (repo, branch, environment) may obtain tokens for an identity.'],
    ['Service connection', 'Azure DevOps object that holds the identity used to reach Azure.'],
    ['Deployment slot', 'A live copy of an App Service or Function app with its own URL, used to stage and swap.'],
    ['Slot swap', 'Exchanging staging and production so the warmed-up new version becomes live instantly.'],
    ['Revision', 'An immutable version of a Container App; traffic can be split between revisions.'],
    ['Canary release', 'Sending a small percentage of traffic to the new version first.'],
    ['Quality gate', 'An automatic check (tests, scans, what-if) that must pass before the pipeline continues.'],
    ['Expand / contract', 'Database change pattern: add first, switch code, remove later, so each step is reversible.'],
    ['Key Vault reference', 'App setting that points to a secret in Key Vault; resolved by the platform using managed identity.'],
    ['DORA metrics', 'Four delivery-performance measures: deployment frequency, lead time, change failure rate, time to restore.'],
  ],
  links: [
    ['Deploy to Azure with GitHub Actions (OIDC)', 'https://learn.microsoft.com/azure/developer/github/connect-from-azure-openid-connect'],
    ['Azure DevOps workload identity federation', 'https://learn.microsoft.com/azure/devops/pipelines/library/connect-to-azure'],
    ['App Service deployment slots', 'https://learn.microsoft.com/azure/app-service/deploy-staging-slots'],
    ['Container Apps revisions and traffic splitting', 'https://learn.microsoft.com/azure/container-apps/revisions'],
    ['Key Vault references for App Service', 'https://learn.microsoft.com/azure/app-service/app-service-key-vault-references'],
    ['GitHub environments and deployment protection', 'https://docs.github.com/actions/deployment/targeting-different-environments/using-environments-for-deployment'],
  ],

  arch: [
    {
      id: 'release', title: 'Commit to production with a slot swap', vb: [360, 550],
      desc: 'A commit is built and tested once. The artifact deploys to dev, waits for approval, goes to the prod staging slot, passes smoke tests and is swapped live. Failing tests stop the line; a bad release is swapped back.',
      normal: 'Normal day: every commit passes tests, gets approved and reaches production.',
      zones: [
        { label: 'CI (build once)', x: 8, y: 66, w: 344, h: 218, tone: 'ext' },
        { label: 'CD (deploy many)', x: 8, y: 292, w: 344, h: 250, tone: 'net' },
      ],
      nodes: [
        { id: 'commit', label: 'Commit', sub: 'PR merged to main', icon: '📝', x: 180, y: 36, kind: 'source', rate: 1,
          info: { what: 'A merged pull request triggers the workflow.', how: ['Trunk-based, small changes'] } },
        { id: 'build', label: 'Build', sub: 'compile + package', icon: '🏗️', x: 180, y: 106, conc: 4, cap: 4, retries: 1, retryDelay: 1,
          info: { what: 'Restores dependencies, compiles, runs unit tests, builds the artifact.', cost: 'Hosted runner minutes (about $0.008 per Linux minute after the free grant).', breaks: ['Rebuilding for each environment gives different binaries'] } },
        { id: 'test', label: 'Test + scan', sub: 'unit, SAST, deps', icon: '🧪', x: 180, y: 176, conc: 4, cap: 4,
          info: { what: 'Automated gates: tests, lint, dependency and secret scanning, IaC what-if.', breaks: ['Flaky tests that everyone re-runs until green'] } },
        { id: 'blocked', label: 'Blocked', sub: 'fix before merge', icon: '⛔', x: 295, y: 106, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Failed builds or tests stop here. Nothing reaches an environment. The author fixes the commit.' } },
        { id: 'art', label: 'Artifact', sub: 'versioned zip/image', icon: '📦', x: 180, y: 246, conc: 6, cap: 8,
          info: { what: 'One immutable, versioned output, stored in the pipeline artifact store or Azure Container Registry.', how: ['Tag with commit SHA', 'Sign and scan images'], cost: 'ACR Basic about $5 per month.' } },
        { id: 'dev', label: 'Deploy dev', sub: 'auto', icon: '🧪', x: 90, y: 336, conc: 4, cap: 4,
          info: { what: 'Automatic deployment after CI; integration tests run against it.', how: ['OIDC login, dev identity only'] } },
        { id: 'appr', label: 'Approval', sub: 'prod reviewers', icon: '✅', x: 270, y: 336, kind: 'queue', queue: true, cap: 1.5, qmax: 20,
          info: { what: 'Environment protection rule: required reviewers, optional wait timer.', breaks: ['Single approver'] } },
        { id: 'rb', label: 'Swap back', sub: 'old build live', icon: '↩️', x: 90, y: 416, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Rollback: swap production with the slot that still holds the previous version (or shift traffic to the old revision).', how: ['<code>az webapp deployment slot swap</code> again'], breaks: ['Database change not backward compatible'] } },
        { id: 'stg', label: 'Staging slot', sub: 'warm-up + smoke', icon: '🎭', x: 270, y: 416, conc: 4, cap: 4, retries: 1, retryDelay: 1,
          info: { what: 'Deploy the artifact to the staging slot, warm it, run smoke tests, then swap.', how: ['Slot settings stay with the slot', 'App Service Standard or higher'], cost: 'No extra charge; shares the plan capacity.' } },
        { id: 'prod', label: 'Production', sub: 'after swap', icon: '🏭', x: 270, y: 496, kind: 'store', conc: 6, cap: 6,
          info: { what: 'Live traffic. Monitored for errors and latency after the swap.', see: 'monitor-insights' } },
      ],
      links: [
        { from: 'commit', to: 'build', label: 'push / merge' },
        { from: 'build', to: 'test' },
        { from: 'build', to: 'blocked', fail: true, label: 'red' },
        { from: 'test', to: 'art', label: 'green' },
        { from: 'art', to: 'dev' },
        { from: 'dev', to: 'appr', label: 'tests pass' },
        { from: 'appr', to: 'stg', label: 'approved' },
        { from: 'stg', to: 'prod', label: 'swap', sync: true },
        { from: 'stg', to: 'rb', fail: true, label: 'unhealthy' },
      ],
      scenarios: [
        { id: 'testsfail', label: 'Tests fail', down: ['test'], desc: '<b>The test stage fails.</b> The build step cannot hand over, so the change goes to <b>Blocked</b> (red). Nothing is deployed, dev and prod stay on the last good version. That is the pipeline doing its job.' },
        { id: 'badrelease', label: 'Bad release', down: ['prod'], desc: '<b>After the swap production is unhealthy</b> (errors in Application Insights). The release is sent down the failure path to <b>Swap back</b> (red): the previous version is still warm in the slot and returns in seconds.' },
        { id: 'approver', label: 'Approver away', slow: { appr: 0.15 }, desc: '<b>Nobody can approve.</b> Releases wait at the gate and the backlog grows. Use two or more reviewers and a team, not a person.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A release, step by step', diagram: 'release',
      steps: [
        { t: 'Merge triggers the workflow', links: ['commit>build'], d: '<p>A push to <code>main</code> starts the pipeline on a hosted runner.</p>' },
        { t: 'Build and test once', links: ['build>test'], d: '<p>Compile, run unit tests, run security scans. If anything fails the pipeline stops and nothing is deployed.</p>' },
        { t: 'Publish the artifact', links: ['test>art'], d: '<p>The package or container image is stored with a version (commit SHA). This exact artifact is what every later stage deploys.</p>', tip: 'Never rebuild per environment.' },
        { t: 'Deploy to dev with OIDC', links: ['art>dev'], d: '<p>The job requests an OIDC token from GitHub, exchanges it for an Azure token (no secret), deploys and runs integration tests.</p>' },
        { t: 'Wait for approval', links: ['dev>appr'], d: '<p>The prod environment pauses until a required reviewer approves. Reviewers see the commits, test results and what-if.</p>' },
        { t: 'Deploy to the staging slot and smoke test', links: ['appr>stg'], d: '<p>The same artifact goes to the <code>staging</code> slot. The slot warms up (app loads, caches fill) and automated smoke tests hit its own URL.</p>' },
        { t: 'Swap into production', links: ['stg>prod'], d: '<p>Azure swaps routing: the warmed staging instance becomes production with no cold start. The old version is now in staging.</p>', warn: 'Mark environment-specific settings as slot settings or they will travel with the swap.' },
        { t: 'Watch, and swap back if needed', links: ['stg>rb'], d: '<p>For 10 minutes the pipeline checks failed requests and latency. If they are worse than a threshold, swap again to return to the old version.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Choose the release strategy by how much risk you can tolerate and what you host on.',
    cols: ['', 'Slot swap (blue-green)', 'Canary (revisions / traffic %)', 'Rolling (AKS / VMSS)', 'Recreate'],
    rows: [
      ['Downtime', 'None', 'None', 'None', 'Yes'],
      ['Rollback speed', 'Seconds (swap back)', 'Seconds (shift traffic)', 'Minutes', 'Minutes'],
      ['Risk exposure', 'All users after swap', 'Small share first', 'Gradual', 'All users'],
      ['Hosting', 'App Service, Functions', 'Container Apps, App Service routing, Front Door, AKS ingress', 'AKS, scale sets', 'Anything'],
      ['Extra cost', 'None (same plan)', 'Capacity of two versions at once', 'Surge capacity', 'None'],
      ['Complexity', 'Low', 'Medium (needs metrics)', 'Medium', 'Lowest'],
    ],
    best: [
      { name: 'Slot swap', when: 'Web apps and APIs on App Service/Functions Standard or above. The best default.' },
      { name: 'Canary', when: 'High-risk changes or very high traffic; you have good telemetry to judge the new revision.' },
      { name: 'Rolling', when: 'Kubernetes workloads where the platform does it for you.' },
      { name: 'Recreate', when: 'Dev environments, batch jobs, or apps that cannot run two versions at once.' },
    ],
  },
  decide: {
    title: 'Which pipeline and release style?', start: 'q1',
    nodes: {
      q1: { q: 'Where is your source code?', a: [['GitHub', 'q2'], ['Azure Repos / you rely on Boards and Test Plans', 'rAdo']] },
      q2: { q: 'What are you deploying to?', a: [['App Service / Functions', 'rSlot'], ['Container Apps', 'rCanary'], ['VMs or AKS', 'rRoll']] },
      rAdo: { r: 'Azure DevOps Pipelines + service connection with workload identity federation', why: 'Stays inside your existing DevOps estate; same patterns (environments, approvals, slots).' },
      rSlot: { r: 'GitHub Actions + OIDC + slot swap', why: 'Simple, passwordless, instant rollback. Requires Standard plan or higher.' },
      rCanary: { r: 'GitHub Actions + OIDC + revision traffic split', why: 'Create a new revision with 10% traffic, watch, then promote.' },
      rRoll: { r: 'GitHub Actions + OIDC + rolling update', why: 'Let Kubernetes or scale set rolling upgrade handle it; add readiness probes.' },
    },
  },

  cost: {
    intro: 'Pipeline compute is usually small. Compare hosted runners with a small self-hosted agent. Prices are approximate USD list prices (Linux).',
    inputs: [
      { id: 'runs', label: 'Pipeline runs per month', min: 20, max: 20000, val: 400, log: true, unit: '/month' },
      { id: 'mins', label: 'Average minutes per run', min: 1, max: 60, val: 8, unit: 'min' },
    ],
    plans: [
      { name: 'GitHub-hosted runners', note: 'Free plan includes 2,000 min/month; Team plan 3,000', items: [
        { label: 'Minutes above 2,000 free', unit: 'minute', price: 0.008, qty: v => Math.max(0, v.runs * v.mins - 2000) },
      ] },
      { name: 'Azure DevOps Microsoft-hosted', note: 'one free parallel job (limited minutes); extra jobs about $40', items: [
        { label: 'Paid parallel jobs once past the free minutes', note: 'about 1 job per 20,000 min', unit: 'job-month', price: 40, qty: v => v.runs * v.mins > 1800 ? Math.max(1, Math.ceil(v.runs * v.mins / 20000)) : 0 },
      ] },
      { name: 'Self-hosted agent on a small VM', note: 'B2s Linux about $0.042 per hour, always on', items: [
        { label: 'VM hours', unit: 'hour', price: 0.042, qty: v => 730 },
        { label: 'OS disk (32 GB standard SSD)', unit: 'month', price: 2.4, qty: v => 1 },
      ] },
    ],
    tips: [
      'Hosted runners are cheapest and need no patching for most teams. Self-hosted is for private network access (databases behind private endpoints), not to save money.',
      'Cut minutes with dependency caching, parallel test jobs and <code>paths:</code> filters so docs-only commits do not run the whole build.',
      'Scale-to-zero self-hosted runners (Container Apps jobs with KEDA) avoid paying for an idle VM.',
      'Ephemeral test environments cost money only while they exist: delete them in the pipeline\'s final step.',
    ],
  },

  build: {
    intro: 'Create a passwordless GitHub Actions pipeline for a web app: OIDC login, build once, deploy to dev, approval, deploy to the prod staging slot, smoke test and swap, with Key Vault secrets and a container canary option.',
    arch: 'GitHub repo <code>contoso/shop</code> &rarr; identity <code>id-gh-shop-prod</code> (federated credential for environment <code>prod</code>) &rarr; App Service <code>app-shop-prod</code> with slot <code>staging</code> &rarr; Key Vault references for secrets.',
    steps: [
      { t: 'Create the identity and federated credential', d: 'One identity per environment; the subject is bound to the GitHub environment, so only an approved prod job can get a prod token.',
        portal: '1. <b>Microsoft Entra ID → App registrations → New registration</b>, name <code>gh-shop-prod</code>.\n2. <b>Certificates &amp; secrets → Federated credentials → Add</b>: scenario <i>GitHub Actions deploying Azure resources</i>, organisation, repository, entity type <b>Environment</b>, name <code>prod</code>.\n3. On the resource group <code>rg-shop-prod</code>: <b>Access control (IAM) → Add role assignment</b> → Contributor (or Website Contributor) → the app.',
        cli: 'APP_ID=$(az ad app create --display-name gh-shop-prod --query appId -o tsv)\naz ad sp create --id $APP_ID\n\naz ad app federated-credential create --id $APP_ID --parameters \'{\n  "name": "gh-shop-prod-env",\n  "issuer": "https://token.actions.githubusercontent.com",\n  "subject": "repo:contoso/shop:environment:prod",\n  "audiences": ["api://AzureADTokenExchange"]\n}\'\n\naz role assignment create --assignee $APP_ID --role "Website Contributor" \\\n  --scope $(az group show -n rg-shop-prod --query id -o tsv)' },
      { t: 'Create the slot and Key Vault references', d: 'App Service Standard or above. Secrets come from Key Vault by managed identity; environment-specific settings are sticky to the slot.',
        cli: 'az webapp identity assign -g rg-shop-prod -n app-shop-prod\nPID=$(az webapp identity show -g rg-shop-prod -n app-shop-prod --query principalId -o tsv)\naz role assignment create --assignee $PID --role "Key Vault Secrets User" \\\n  --scope $(az keyvault show -n kv-shop-prod --query id -o tsv)\n\naz webapp deployment slot create -g rg-shop-prod -n app-shop-prod --slot staging\n\naz webapp config appsettings set -g rg-shop-prod -n app-shop-prod --slot-settings \\\n  "DB_PASSWORD=@Microsoft.KeyVault(SecretUri=https://kv-shop-prod.vault.azure.net/secrets/db-password/)"',
        bicep: "resource app 'Microsoft.Web/sites@2023-12-01' existing = {\n  name: 'app-shop-prod'\n}\n\nresource stg 'Microsoft.Web/sites/slots@2023-12-01' = {\n  parent: app\n  name: 'staging'\n  location: resourceGroup().location\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    serverFarmId: app.properties.serverFarmId\n    httpsOnly: true\n  }\n}\n\nresource sticky 'Microsoft.Web/sites/config@2023-12-01' = {\n  parent: app\n  name: 'slotConfigNames'\n  properties: {\n    appSettingNames: [ 'ASPNETCORE_ENVIRONMENT', 'DB_PASSWORD' ]\n  }\n}" },
      { t: 'The workflow: build once, deploy many', d: 'Three jobs. The artifact is uploaded once and downloaded by each deploy job. The prod job uses the <code>prod</code> environment, which has required reviewers.',
        code: `# .github/workflows/release.yml
name: release
on:
  push:
    branches: [ main ]
permissions:
  id-token: write      # needed for OIDC
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: '8.0.x' }
      - run: dotnet test --configuration Release
      - run: dotnet publish src/Shop.Web -c Release -o out
      - uses: actions/upload-artifact@v4
        with: { name: shop-web, path: out }

  deploy-dev:
    needs: build
    runs-on: ubuntu-latest
    environment: dev
    steps:
      - uses: actions/download-artifact@v4
        with: { name: shop-web, path: out }
      - uses: azure/login@v2
        with:
          client-id: \${{ vars.AZURE_CLIENT_ID }}
          tenant-id: \${{ vars.AZURE_TENANT_ID }}
          subscription-id: \${{ vars.AZURE_SUBSCRIPTION_ID }}
      - uses: azure/webapps-deploy@v3
        with: { app-name: app-shop-dev, package: out }

  deploy-prod:
    needs: deploy-dev
    runs-on: ubuntu-latest
    environment: prod            # required reviewers are set on this environment
    steps:
      - uses: actions/download-artifact@v4
        with: { name: shop-web, path: out }
      - uses: azure/login@v2
        with:
          client-id: \${{ vars.AZURE_CLIENT_ID }}
          tenant-id: \${{ vars.AZURE_TENANT_ID }}
          subscription-id: \${{ vars.AZURE_SUBSCRIPTION_ID }}
      - uses: azure/webapps-deploy@v3
        with: { app-name: app-shop-prod, slot-name: staging, package: out }
      - name: Smoke test the staging slot
        run: curl --fail --retry 5 --retry-delay 10 https://app-shop-prod-staging.azurewebsites.net/health
      - name: Swap staging into production
        run: az webapp deployment slot swap -g rg-shop-prod -n app-shop-prod --slot staging --target-slot production
      - name: Post-release check (swap back if unhealthy)
        run: |
          sleep 120
          curl --fail https://app-shop-prod.azurewebsites.net/health || \\
            az webapp deployment slot swap -g rg-shop-prod -n app-shop-prod --slot staging --target-slot production` },
      { t: 'Azure DevOps equivalent (YAML)', d: 'Use a service connection of type <i>Workload identity federation</i>. Environments hold the approvals.',
        code: `# azure-pipelines.yml
trigger: [ main ]
pool: { vmImage: ubuntu-latest }
stages:
- stage: Build
  jobs:
  - job: build
    steps:
    - script: dotnet test -c Release && dotnet publish src/Shop.Web -c Release -o $(Build.ArtifactStagingDirectory)
    - publish: $(Build.ArtifactStagingDirectory)
      artifact: shop-web
- stage: Prod
  dependsOn: Build
  jobs:
  - deployment: deploy
    environment: prod            # approvals and checks configured on the environment
    strategy:
      runOnce:
        deploy:
          steps:
          - task: AzureWebApp@1
            inputs:
              azureSubscription: sc-shop-prod     # workload identity federation connection
              appName: app-shop-prod
              deployToSlotOrASE: true
              resourceGroupName: rg-shop-prod
              slotName: staging
              package: $(Pipeline.Workspace)/shop-web
          - task: AzureAppServiceManage@0
            inputs:
              azureSubscription: sc-shop-prod
              Action: Swap Slots
              WebAppName: app-shop-prod
              ResourceGroupName: rg-shop-prod
              SourceSlot: staging` },
      { t: 'Canary on Container Apps', d: 'For containers: keep several revisions active and move traffic in steps.',
        cli: 'az containerapp revision set-mode -n ca-shop-api -g rg-shop-prod --mode multiple\n\n# deploy new image as a new revision with a suffix\naz containerapp update -n ca-shop-api -g rg-shop-prod \\\n  --image acrshopprod.azurecr.io/shop-api:1.4.2 --revision-suffix v142\n\n# 10% canary, 90% stable\naz containerapp ingress traffic set -n ca-shop-api -g rg-shop-prod \\\n  --revision-weight ca-shop-api--v141=90 ca-shop-api--v142=10\n\n# promote, or roll back by reversing the weights\naz containerapp ingress traffic set -n ca-shop-api -g rg-shop-prod \\\n  --revision-weight ca-shop-api--v142=100' },
      { t: 'Run database migrations safely', d: 'A separate step before the swap. Additive changes only (expand); remove old columns in a later release (contract).',
        code: "# in the deploy job, before the slot swap\n- name: Apply expand-only migrations\n  run: |\n    dotnet tool install --global dotnet-ef\n    dotnet ef migrations bundle --self-contained -r linux-x64 -o efbundle\n    ./efbundle --connection \"$CONN\"      # CONN comes from Key Vault or an environment secret\n  env:\n    CONN: ${{ secrets.MIGRATION_CONNECTION }}\n\n# take a restore point first: Azure SQL point-in-time restore must cover this window" },
    ],
    verify: [
      'Pipeline run shows <b>no stored Azure secrets</b>; <code>azure/login</code> succeeds via OIDC.',
      'The prod job waits for a reviewer; a push from a feature branch cannot deploy to prod.',
      'Staging slot URL answers <code>/health</code>; after the swap production serves the new version.',
      'Swap again and confirm the old version returns within seconds.',
      'App settings show a Key Vault reference with a green check (resolved).',
    ],
  },

  pitfalls: [
    { t: 'Client secrets in repository secrets', symptom: 'Pipeline breaks every 24 months; a leaked secret grants access.', cause: 'Service principal with a stored secret.', fix: 'OIDC federated credential per environment; remove old secrets; least-privilege RBAC.' },
    { t: 'Rebuilding per environment', symptom: '"It passed in test but prod behaves differently."', cause: 'Each environment builds its own binary with different dependencies.', fix: 'Build once; deploy the same artifact; vary config only.' },
    { t: 'Federated subject too broad', symptom: 'Any branch can get a prod token.', cause: 'Subject set to a branch pattern or the whole repo.', fix: 'Bind to <code>environment:prod</code> with required reviewers and branch policy.' },
    { t: 'Slot settings not sticky', symptom: 'After the swap prod points to the test database.', cause: 'Connection strings travelled with the slot.', fix: 'Mark environment-specific settings as slot settings; verify with a pre-swap preview.' },
    { t: 'Rollback blocked by the database', symptom: 'Swapping back causes errors.', cause: 'Release dropped or renamed a column.', fix: 'Expand/contract migrations; keep code and schema compatible for one version.' },
    { t: 'No warm-up before the swap', symptom: 'First minutes after release are slow or erroring.', cause: 'Swapped cold instance.', fix: 'Smoke test and warm up the staging slot; use <code>applicationInitialization</code> in the app.' },
    { t: 'Flaky or skipped tests', symptom: 'Red builds are re-run until green; gates are bypassed.', cause: 'No ownership of test health.', fix: 'Quarantine flaky tests, track them, never bypass the gate for prod.' },
    { t: 'Pipeline can change itself', symptom: 'A PR edits the workflow to skip checks.', cause: 'Workflow files not protected.', fix: 'CODEOWNERS on <code>.github/workflows</code>, branch protection, pin actions to SHAs.' },
  ],
  checklist: [
    'OIDC workload identity federation; no client secrets in the pipeline.',
    'One identity per environment with least privilege; federated subject bound to the environment.',
    'Build once, deploy many; artifacts versioned and traceable to a commit.',
    'Prod environment has required reviewers (two or more) and only deploys from main.',
    'Quality gates: tests, security scan, IaC what-if, smoke tests.',
    'Slot or revision-based release with automated post-release health check and documented rollback.',
    'Secrets in Key Vault via managed identity; slot settings configured.',
    'Database changes follow expand/contract with a restore point.',
    'Workflow files protected by CODEOWNERS; third-party actions pinned.',
  ],
  quiz: [
    { q: 'What does OIDC federation remove from your pipeline?', a: ['The build step', 'Stored client secrets', 'The need for RBAC', 'Approvals'], c: 1, why: 'The pipeline exchanges a short-lived token; no long-lived secret exists.' },
    { q: '"Build once, deploy many" means:', a: ['Build separately for each environment', 'Deploy the same artifact to each environment with different config', 'Deploy only once a month', 'Build on production servers'], c: 1, why: 'The tested artifact must be the one that reaches production.' },
    { q: 'How do you roll back an App Service slot-swap release fastest?', a: ['Rebuild and redeploy', 'Swap the slots again', 'Restore a backup', 'Delete the app'], c: 1, why: 'The previous version is still in the other slot, warm.' },
    { q: 'Which setting should be a slot setting?', a: ['Anything', 'Environment-specific values such as connection strings', 'The runtime version', 'The app name'], c: 1, why: 'Slot settings stay with the slot during a swap.' },
    { q: 'Why use expand/contract for database changes?', a: ['It is faster', 'So old and new app versions both work and rollback stays possible', 'It avoids migrations', 'It reduces cost'], c: 1, why: 'Additive changes first, removals in a later release.' },
    { q: 'Best way to canary a new Container Apps version?', a: ['Replace the image in place', 'Multiple revision mode and a 10% traffic weight', 'Delete the app', 'Use a VM'], c: 1, why: 'Revisions are immutable; traffic can be split and reversed.' },
  ],
});






