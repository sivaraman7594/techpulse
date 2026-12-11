BOOK.add({
  id: 'key-vault', part: 9, order: 1, icon: '🔑', minutes: 40,
  title: 'Key Vault',
  tagline: 'Secrets, keys and certificates: RBAC, managed identity, references, rotation, private access and throttling.',
  summary: '<b>Azure Key Vault</b> is a hardened store for <b>secrets</b> (passwords, connection strings), <b>keys</b> (for encryption and signing) and <b>certificates</b>. Apps read them with their <b>managed identity</b>, every access is logged, and nothing needs to sit in code or app settings. Used well it removes most credential leaks; used badly it becomes a throttled single point of failure.',
  analogy: 'Key Vault is the <b>bank\'s safe-deposit room</b>. You do not carry gold home; a guard checks your ID (managed identity), looks you up on the access list (RBAC), lets you into the room, and writes it in the logbook (audit log). Deleted boxes are held for a while before destruction (soft delete). If every customer asks the guard for the same box every second, the guard slows down (throttling), so you copy the paper you need once and keep it in your pocket (caching).',
  points: [
    'Three object types: <b>secrets</b> (any text up to 25 KB), <b>keys</b> (RSA / EC, used by the vault to encrypt, sign, wrap) and <b>certificates</b> (with lifecycle and auto-renewal).',
    'Use <b>Azure RBAC</b> for access (roles like <i>Key Vault Secrets User</i>), not legacy access policies. Grant roles to <b>managed identities</b>, not people or shared keys.',
    '<b>Soft delete</b> is always on (7–90 days). Turn on <b>purge protection</b> for production and for anything used with customer-managed keys.',
    '<b>Key Vault references</b> let App Service / Functions read a secret as an app setting, with no code: <code>@Microsoft.KeyVault(SecretUri=...)</code>.',
    '<b>Rotate</b> secrets: versionless references, Event Grid <i>SecretNearExpiry</i> events, key rotation policies. A secret that never changes is a liability.',
    'Vault request limits are modest (about <b>4,000 secret reads per 10 seconds</b> per vault). <b>Cache secrets in memory</b> for 5–15 minutes and handle HTTP 429.',
    'Lock it down with a <b>private endpoint</b> and the <code>privatelink.vaultcore.azure.net</code> DNS zone; turn public access off.',
  ],
  read: [
    { h: 'What lives in a vault', p: `
      <table><tr><th>Object</th><th>What it is</th><th>Typical use</th></tr>
      <tr><td><b>Secret</b></td><td>An opaque value up to 25 KB with versions, enable/expiry dates and content type</td><td>Database passwords, API keys, connection strings, SAS tokens</td></tr>
      <tr><td><b>Key</b></td><td>A cryptographic key (RSA 2048/3072/4096, EC). Software-protected in Standard, <b>HSM-protected</b> in Premium. The private part never leaves the vault: you ask the vault to <i>sign</i>, <i>wrap</i> or <i>decrypt</i></td><td>Customer-managed keys (CMK) for Storage / SQL / disks, signing tokens, envelope encryption</td></tr>
      <tr><td><b>Certificate</b></td><td>An X.509 certificate with its private key, stored as a key + secret pair, with a policy for renewal</td><td>TLS for Application Gateway / Front Door, client auth, code signing</td></tr></table>
      <p>Each object is <b>versioned</b>: setting a secret again creates a new version, the old one stays until deleted. Address it as <code>https://kv-shop-prod.vault.azure.net/secrets/db-password/&lt;version&gt;</code>; leave out the version to mean "latest".</p>
      <p><b>Tiers:</b> <b>Standard</b> (software keys, secrets, certificates) and <b>Premium</b> (adds HSM-backed keys, FIPS 140-3 level 3 validated HSMs). <b>Managed HSM</b> is a separate service: a single-tenant, fully dedicated HSM pool you control with its own RBAC, for strict compliance. It costs thousands of dollars a month, so only choose it when regulation requires it.</p>` },
    { h: 'Access control: RBAC, not access policies', p: `
      <p>Key Vault has two permission models. Use the modern one:</p>
      <table><tr><th></th><th>Azure RBAC (recommended)</th><th>Vault access policy (legacy)</th></tr>
      <tr><td>Granularity</td><td>Per vault, per secret/key/certificate (scope on the object), per resource group, subscription</td><td>Per vault only, all secrets or none</td></tr>
      <tr><td>Audit / consistency</td><td>Same model as all Azure; PIM (just-in-time) works</td><td>Separate model; an app with "Contributor" on the vault could grant itself data access</td></tr>
      <tr><td>Limits</td><td>2,000 role assignments per subscription</td><td>1,024 access policies per vault</td></tr></table>
      <p>Common roles: <b>Key Vault Secrets User</b> (read secret values; what apps need), <b>Secrets Officer</b> (manage secrets), <b>Crypto User</b> (use keys to sign/encrypt/wrap), <b>Certificates Officer</b>, <b>Key Vault Administrator</b> (everything in the data plane), <b>Reader</b> (metadata only). Contributor on the <i>management plane</i> does <b>not</b> let you read secrets in RBAC mode: that separation is the point.</p>
      <p class="note"><b>Least privilege recipe:</b> one vault per app and environment (or per team), the app\'s managed identity gets <i>Secrets User</i> (or the scope of a single secret), humans get <i>Officer</i> only through PIM, and nobody gets Administrator except break-glass.</p>` },
    { h: 'Soft delete and purge protection', p: `
      <ul>
        <li><b>Soft delete</b> (always on): a deleted vault or object stays recoverable for a retention period of <b>7 to 90 days</b> (default 90). Names stay reserved during that time: you cannot reuse the name until the object is purged or recovered.</li>
        <li><b>Purge protection</b> (optional, <b>irreversible</b> once on): objects cannot be permanently deleted before the retention ends, even by an owner. Mandatory for customer-managed keys, and sensible for every production vault: it defeats a malicious or mistaken "delete and purge".</li>
        <li><b>Recover:</b> <code>az keyvault secret recover</code>, <code>az keyvault recover</code>. Build the recovery step into your runbook.</li>
      </ul>` },
    { h: 'Using secrets from apps', p: `
      <p><b>1. Key Vault references (no code).</b> In App Service or Functions, set an app setting to <code>@Microsoft.KeyVault(SecretUri=https://kv-shop-prod.vault.azure.net/secrets/db-password/)</code> (or <code>VaultName=kv-shop-prod;SecretName=db-password</code>). The platform reads the secret with the app\'s managed identity and injects the value. <b>Without a version</b> the reference follows the latest version and refreshes about once a day; with a version it is pinned. Check the setting\'s status in the portal (<i>Key Vault Reference</i> status green). Needs: identity enabled, <i>Secrets User</i> role, and a network path (VNet integration with route-all if the vault is private).</p>
      <p><b>2. SDK with managed identity.</b> <code>DefaultAzureCredential</code> + <code>SecretClient</code>. Read at startup or on demand, <b>cache in memory</b>, and refresh on a timer or on authentication failure. Do not call the vault on every request.</p>
      <p><b>3. Logic Apps / Container Apps / AKS.</b> Logic Apps: Key Vault connector or Standard app-setting references. Container Apps: secrets referencing Key Vault with identity. AKS: the Secrets Store CSI driver mounts secrets as files.</p>
      <p><b>Even better: no secret at all.</b> If the target supports Entra ID (Storage, SQL, Service Bus, Cosmos DB), use managed identity directly and keep nothing in the vault. Keep Key Vault for third-party API keys, legacy passwords, certificates and encryption keys.</p>` },
    { h: 'Rotation', p: `
      <ul>
        <li><b>Set expiry dates</b> on secrets and certificates. An <b>Event Grid</b> subscription on <code>Microsoft.KeyVault.SecretNearExpiry</code> / <code>CertificateNearExpiry</code> can call a Function or Logic App that rotates the value or opens a ticket.</li>
        <li><b>Keys:</b> define a <b>rotation policy</b> (rotate every N days, notify before expiry). Services using the versionless key URI pick up the new version.</li>
        <li><b>Certificates:</b> use an integrated CA (DigiCert, GlobalSign) or a self-managed policy for auto-renewal; renewals cost about $3 each for the integrated flow. Consumers (App Gateway, Front Door) must reference the versionless secret so the new cert is picked up.</li>
        <li><b>Two-key pattern for third-party keys:</b> services that issue key1 and key2 (Storage, many APIs): update the vault with key2, wait for apps to refresh, regenerate key1, repeat next cycle. Zero downtime.</li>
        <li>Prefer <b>versionless references</b> + short cache TTL so rotation needs no redeploy.</li>
      </ul>` },
    { h: 'Network: private endpoint, firewall, trusted services', p: `
      <p>By default a vault has a public endpoint protected only by identity. Reduce exposure:</p>
      <ol>
        <li><b>Private endpoint</b> (group <code>vault</code>) in your VNet plus private DNS zone <code>privatelink.vaultcore.azure.net</code> linked to every VNet that needs it. The name <code>kv-x.vault.azure.net</code> then resolves to a private IP.</li>
        <li>Set <b>public network access: Disabled</b> (or Selected networks + your IPs + "Allow trusted Microsoft services").</li>
        <li>Callers need a path: VNet integration for App Service / Functions, a self-hosted agent or Managed DevOps pool for pipelines, Bastion / jumpbox or your VPN for people.</li>
      </ol>
      <p><b>Classic failure:</b> the private endpoint exists but the DNS zone is not linked (or an on-prem DNS server does not forward <code>vault.azure.net</code>), so the name still resolves to the public IP, which is now blocked: <code>403 Forbidden</code> with "Client address is not authorized and caller is not a trusted service". Check with <code>nslookup</code> from the app.</p>` },
    { h: 'Throttling limits and caching', p: `
      <p>Key Vault is a <b>control point</b>, not a database. Limits are per vault and per region. Approximate Standard values (check the current service-limits page): about <b>4,000 GET transactions per 10 seconds</b> for secrets and for software keys operations, <b>1,000</b> for most other transactions, with lower numbers for HSM keys and certificate operations. Above the limit the vault answers <b>HTTP 429</b> with <code>Retry-After</code>, and an overloaded vault also slows down other apps that share it.</p>
      <p>What goes wrong: a web app reads the DB password from the vault <b>on every request</b>, or every instance reads all secrets at the same moment after a restart or scale-out. Fixes, in order of value:</p>
      <ol>
        <li><b>Cache in memory</b> (5–15 minutes is typical) and refresh in the background. Read secrets at startup, not per request.</li>
        <li><b>Key Vault references / environment variables</b> already cache at the platform level.</li>
        <li><b>Retry with exponential back-off</b> and honour <code>Retry-After</code> (the SDKs do this by default).</li>
        <li><b>Split vaults</b> by app or workload so one noisy app cannot starve others; do not use one vault for a whole company.</li>
        <li>For key operations at high volume, use <b>envelope encryption</b>: ask the vault to wrap a data key once, keep the unwrapped data key in memory, and encrypt locally.</li>
        <li>Monitor <b>ServiceApiHit</b>, <b>ServiceApiResult</b> (429 count), <b>ServiceApiLatency</b> and <b>Saturation</b> metrics and alert early.</li>
      </ol>` },
    { h: 'Monitoring and cost', p: `
      <p>Turn on diagnostic setting <b>AuditEvent</b> to Log Analytics: every read, write and failed attempt is recorded with caller identity and IP. Alert on unusual reads, failed authentications (403), deletes and purge attempts. Defender for Key Vault adds anomaly detection.</p>
      <p><b>Price:</b> about <b>$0.03 per 10,000 operations</b> (secrets and software keys), about $0.15 per 10,000 for advanced key operations, certificate renewals about $3 each, HSM-protected keys in Premium about $1 per key per month (RSA 2048, price falls with volume), <b>Managed HSM about $3.20 an hour (roughly $2,300 a month)</b> per pool. Vaults themselves are free; the bill is operations, which is another reason to cache.</p>` },
  ],
  terms: [
    ['Vault', 'A Key Vault instance with its own DNS name (<code>name.vault.azure.net</code>), access model and network rules.'],
    ['Secret', 'A text value up to 25 KB with versions, stored and returned as-is.'],
    ['Key', 'A cryptographic key whose private material stays inside the vault or HSM; you call it to sign, encrypt or wrap.'],
    ['Certificate', 'A certificate and private key with a renewal policy, stored in the vault.'],
    ['Managed identity', 'An Entra ID identity for an Azure resource, with no password to manage.'],
    ['RBAC for Key Vault', 'Azure role assignments (Secrets User, Crypto User ...) that authorise data-plane operations.'],
    ['Access policy', 'The legacy per-vault permission list; replaced by RBAC.'],
    ['Soft delete', 'Deleted objects stay recoverable for 7–90 days.'],
    ['Purge protection', 'Irreversible setting that blocks permanent deletion until retention ends.'],
    ['Key Vault reference', 'An app setting value of the form <code>@Microsoft.KeyVault(...)</code> that the platform resolves to the secret.'],
    ['Customer-managed key (CMK)', 'Your own key in Key Vault used by a service (Storage, SQL, disks) to encrypt data.'],
    ['Envelope encryption', 'Encrypting data with a data key, and protecting the data key with a key in the vault.'],
    ['Managed HSM', 'A dedicated, single-tenant HSM pool service for the strictest key control.'],
    ['Private endpoint', 'A private IP for the vault inside your VNet; needs the matching private DNS zone.'],
    ['Throttling (429)', 'The vault refusing requests above its rate limit and asking you to retry after a delay.'],
    ['Versionless URI', 'A secret or key URI without a version; resolves to the latest version, enabling rotation.'],
  ],
  links: [
    ['Key Vault overview', 'https://learn.microsoft.com/azure/key-vault/general/overview'],
    ['RBAC guide for Key Vault', 'https://learn.microsoft.com/azure/key-vault/general/rbac-guide'],
    ['Key Vault references for App Service', 'https://learn.microsoft.com/azure/app-service/app-service-key-vault-references'],
    ['Key Vault service limits and throttling', 'https://learn.microsoft.com/azure/key-vault/general/service-limits'],
    ['Soft delete and purge protection', 'https://learn.microsoft.com/azure/key-vault/general/soft-delete-overview'],
    ['Private link for Key Vault', 'https://learn.microsoft.com/azure/key-vault/general/private-link-service'],
    ['Automatic secret rotation', 'https://learn.microsoft.com/azure/key-vault/secrets/tutorial-rotation'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'kvpath', title: 'Apps reading secrets: cached vs not', vb: [360, 440],
      desc: 'Two services read the same secret from one vault with their managed identities. <b>Service A</b> caches it in memory (about 95% of reads never leave the process). <b>Service B</b> asks the vault on every request. The path to the vault goes through the <b>private endpoint</b> (DNS) and the <b>RBAC check</b>.',
      normal: 'Normal day: A almost never calls the vault; B calls it often but within the limit. All requests succeed.',
      zones: [{ label: 'Path to Key Vault', x: 128, y: 158, w: 224, h: 250, tone: 'sec' }],
      nodes: [
        { id: 'src', label: 'Users', sub: 'web requests', icon: '👥', x: 180, y: 34, kind: 'source', rate: 3,
          info: { what: 'Requests arrive at two services behind a load balancer.' } },
        { id: 'a', label: 'Service A', sub: 'caches secret 10 min', icon: '⚙️', x: 95, y: 110, w: 110, conc: 10, cap: 30,
          info: { what: 'Reads the secret at startup and every 10 minutes through the SDK (<code>SecretClient</code>), keeps it in memory.', how: ['About 1 vault call per 20 requests in this model', 'On 401/403 from the database, refresh the secret once (rotation)'], cost: 'Almost free: operations cost about $0.03 per 10,000.' } },
        { id: 'b', label: 'Service B', sub: 'no cache: reads each time', icon: '⚙️', x: 265, y: 110, w: 110, conc: 10, cap: 30, retries: 2, retryDelay: 1,
          info: { what: 'Calls <code>GetSecret</code> on every request.', how: ['Each request waits for a vault round trip (tens of ms)', 'All instances after a restart hit the vault together'], breaks: ['Traffic spike → vault throttles (429) → requests fail'] } },
        { id: 'mem', label: 'In-memory', sub: 'cached copy', icon: '🧠', x: 55, y: 200, w: 90, kind: 'store', conc: 20, cap: 100,
          info: { what: 'The secret held in process memory. Needs a refresh timer so rotated secrets are picked up.' } },
        { id: 'pe', label: 'Private endpoint', sub: 'DNS + private IP', icon: '🔌', x: 240, y: 200, w: 112, kind: 'sec', conc: 30, cap: 60,
          info: { what: 'Private IP of the vault inside your VNet. Works only if the private DNS zone <code>privatelink.vaultcore.azure.net</code> is linked.', breaks: ['Zone missing → name resolves to the public IP → 403 "client address not authorized"'], see: 'private-access' } },
        { id: 'rbac', label: 'Entra + RBAC', sub: 'role check', icon: '🛂', x: 240, y: 280, w: 112, kind: 'sec', conc: 30, cap: 60,
          info: { what: 'The vault validates the token and checks the caller has a role such as <i>Key Vault Secrets User</i> on the scope.', breaks: ['Role missing or assigned at the wrong scope → 403 Forbidden', 'Role assignment can take a few minutes to propagate'], see: 'rbac-mi' } },
        { id: 'kv', label: 'Key Vault', sub: 'limit ~4000 GET/10 s', icon: '🔑', x: 240, y: 358, w: 112, kind: 'store', conc: 3, cap: 2, maxWait: 2,
          info: { what: 'Serves secret reads. Per-vault limits mean an overloaded vault answers 429.', how: ['Standard: about 4,000 secret GETs per 10 s per vault (model: a small fixed rate)', 'Diagnostics: AuditEvent → Log Analytics'], cost: 'About $0.03 per 10,000 operations.', breaks: ['Shared by many apps → one noisy app slows everyone', 'Region outage → read-only paired region failover'] } },
      ],
      links: [
        { from: 'src', to: 'a', label: '50%', w: 1 },
        { from: 'src', to: 'b', label: '50%', w: 1 },
        { from: 'a', to: 'mem', label: 'cache hit', w: 19, at: 0.55 },
        { from: 'a', to: 'pe', sync: true, label: 'refresh', w: 1, at: 0.3 },
        { from: 'b', to: 'pe', sync: true, label: 'every request', at: 0.4 },
        { from: 'pe', to: 'rbac', sync: true },
        { from: 'rbac', to: 'kv', sync: true },
      ],
      scenarios: [
        { id: 'spike', label: 'Spike ×4, no cache', load: 4, desc: '<b>Traffic jumps 4×.</b> Service B sends every request to the vault, exceeds its limit and gets <b>429 throttling</b> (amber retries, red lost requests). Service A is fine because it almost never calls the vault. Fix: cache in B.' },
        { id: 'rbac', label: 'RBAC missing (403)', down: ['rbac'], desc: '<b>The identity has no Secrets User role</b> (or it is assigned on the wrong scope). Every vault call returns 403. B fails at once; A keeps working from its cache until the next refresh, then fails too. Fix: assign the role and wait for propagation.' },
        { id: 'dns', label: 'Private DNS wrong', down: ['pe'], desc: '<b>The private DNS zone is not linked.</b> The vault name resolves to its public IP, which is blocked by the firewall, so every call fails with 403. Cached A survives a while; B fails immediately. Check with <code>nslookup</code> from the app.' },
        { id: 'slowkv', label: 'Vault slow', slow: { kv: 0.2 }, desc: '<b>The vault gets slow (heavy shared use).</b> B waits on every request, its slots fill and throughput drops. A is barely affected thanks to the cache.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'How an app gets a secret with managed identity', diagram: 'kvpath',
      steps: [
        { t: 'The app asks for a token', nodes: ['a'], d: '<p>The SDK calls the identity endpoint of the host (App Service, Functions, VM) with resource <code>https://vault.azure.net</code>. Entra ID returns a short-lived access token for the app\'s <b>managed identity</b>. No password is involved.</p>' },
        { t: 'Name resolution to the private IP', links: ['a>pe'], d: '<p>The app resolves <code>kv-shop-prod.vault.azure.net</code>. With the private DNS zone linked, the answer is a private IP in your VNet. The call goes through the private endpoint, not the internet.</p>', warn: 'If the zone is not linked the name resolves to a public IP and a vault with public access disabled returns 403.' },
        { t: 'Vault validates the token and RBAC', links: ['pe>rbac'], d: '<p>The vault checks the token (issuer, audience, expiry) and the role assignments of the identity: does it have <i>Key Vault Secrets User</i> on the vault or on that one secret?</p>' },
        { t: 'The secret is returned', links: ['rbac>kv'], d: '<p>The vault returns the latest version of the secret over TLS. The access is written to the <b>AuditEvent</b> log with identity, IP and result.</p>' },
        { t: 'Cache it', links: ['a>mem'], d: '<p>The service keeps the value in memory for 5–15 minutes, so the next thousand requests do not touch the vault.</p>', tip: 'On an authentication error from the target system, refresh the secret once and retry: that handles rotation gracefully.' },
        { t: 'Rotation', nodes: ['kv'], d: '<p>An Event Grid <i>SecretNearExpiry</i> event triggers rotation: a new version is created. Versionless consumers pick it up at their next refresh. No redeployment.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Where should a secret live? Prefer "no secret", then the simplest managed store.',
    cols: ['', 'Managed identity (no secret)', 'Key Vault', 'App settings (plain)', 'Managed HSM', 'GitHub / DevOps secret'],
    rows: [
      ['Secret exists?', 'No', 'Yes, centrally', 'Yes, per app', 'Yes, HSM only', 'Yes, in the pipeline'],
      ['Rotation', 'Automatic (tokens)', 'Policy / events / manual', 'Manual redeploy', 'Policy', 'Manual'],
      ['Audit', 'Entra sign-in logs', 'AuditEvent per access', 'None', 'Per access', 'Pipeline logs'],
      ['Access control', 'RBAC on the target', 'RBAC per vault/secret', 'Anyone with app access', 'Local RBAC', 'Repo / environment permissions'],
      ['Cost', 'Free', 'About $0.03 / 10k ops', 'Free', 'About $2,300 / month / pool', 'Free'],
      ['Use for', 'Azure services that support Entra ID', 'Third-party keys, certificates, CMK', 'Non-sensitive config only', 'Regulatory key control', 'Short-lived CI tokens (prefer federation)'],
    ],
    best: [
      { name: 'Managed identity', when: 'The target supports Entra ID (Storage, SQL, Service Bus, Cosmos, Key Vault itself). Always first choice.' },
      { name: 'Key Vault (Standard)', when: 'Third-party API keys, legacy passwords, TLS certificates, CMK for Storage / SQL.' },
      { name: 'Key Vault Premium', when: 'You need HSM-backed keys (compliance, signing keys) without a dedicated HSM.' },
      { name: 'Managed HSM', when: 'Regulator or contract demands single-tenant HSM and key custody.' },
    ],
  },
  decide: {
    title: 'Where do I keep this credential?', start: 'q1',
    nodes: {
      q1: { q: 'Does the target service support Microsoft Entra ID authentication?', a: [['Yes', 'rMi'], ['No', 'q2']] },
      q2: { q: 'Is it an encryption key that must be HSM-protected?', a: [['Yes', 'q3'], ['No', 'rKv']] },
      q3: { q: 'Does regulation require a dedicated single-tenant HSM?', a: [['Yes', 'rHsm'], ['No', 'rPrem']] },
      rMi: { r: 'Managed identity, no secret', why: 'Nothing to store, rotate or leak. Grant an RBAC role on the target.' },
      rKv: { r: 'Key Vault Standard secret, read with managed identity', why: 'Central, audited, rotatable. Cache in memory.' },
      rPrem: { r: 'Key Vault Premium (HSM-backed key)', why: 'HSM protection at vault pricing, per-key monthly fee.' },
      rHsm: { r: 'Managed HSM', why: 'Dedicated pool with your own security domain. Expensive; plan for backup of the security domain.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Key Vault is cheap, until you read from it on every request. Compare caching strategies, and see the jump to HSM options. Prices are approximate list prices.',
    inputs: [
      { id: 'rps', label: 'App requests per second needing a secret', min: 1, max: 5000, val: 200, log: true, unit: '/s' },
      { id: 'hit', label: 'Cache hit ratio', min: 0, max: 99.9, val: 99, unit: '%' },
      { id: 'keys', label: 'HSM-protected keys', min: 0, max: 200, val: 10, unit: '' },
      { id: 'certs', label: 'Certificate renewals per month', min: 0, max: 100, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Standard, no cache', note: 'every request reads the vault', items: [
        { label: 'Secret operations', unit: '10k ops', price: 0.03, qty: v => v.rps * 86400 * 30 / 1e4 },
        { label: 'Certificate renewals', unit: 'renewal', price: 3, qty: v => v.certs },
      ] },
      { name: 'Standard with cache', note: 'reads reduced by the hit ratio', items: [
        { label: 'Secret operations', unit: '10k ops', price: 0.03, qty: v => v.rps * 86400 * 30 * (1 - v.hit / 100) / 1e4 },
        { label: 'Certificate renewals', unit: 'renewal', price: 3, qty: v => v.certs },
      ] },
      { name: 'Premium + HSM keys', note: 'cached secrets, HSM keys', items: [
        { label: 'Secret operations', unit: '10k ops', price: 0.03, qty: v => v.rps * 86400 * 30 * (1 - v.hit / 100) / 1e4 },
        { label: 'HSM-protected keys (RSA 2048)', note: 'about $1 per key per month', unit: 'key-month', price: 1, qty: v => v.keys },
        { label: 'Certificate renewals', unit: 'renewal', price: 3, qty: v => v.certs },
      ] },
      { name: 'Managed HSM', noBest: true, note: 'dedicated pool, compliance driven', items: [
        { label: 'HSM pool', note: 'about $3.20 per hour', unit: 'hour', price: 3.2, qty: v => 730 },
        { label: 'Secret operations in the standard vault next to it', unit: '10k ops', price: 0.03, qty: v => v.rps * 86400 * 30 * (1 - v.hit / 100) / 1e4 },
      ] },
    ],
    tips: [
      'Caching is both the cheapest and the most reliable "feature": fewer operations, no 429, lower latency.',
      'A vault is free to create; split by app and environment for blast radius and for throttling isolation.',
      'Do not move secrets "just because": if the target supports managed identity, delete the secret instead.',
      'Premium keys are priced per key; avoid creating one key per customer or per request. Use envelope encryption.',
      'Managed HSM bills hourly even if idle: choose it only for a real compliance need.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Create a hardened vault (RBAC, purge protection, private endpoint), give an app access through managed identity, use a Key Vault reference, read with a cached SDK client, and alert on throttling.',
    arch: 'App <code>app-shop-prod</code> (managed identity) → private endpoint → <code>kv-shop-prod</code> (RBAC, purge protection, public access off). Diagnostics to Log Analytics, Event Grid near-expiry rotation.',
    steps: [
      { t: 'Create the vault', d: 'RBAC authorization, soft delete with 90 days, purge protection, public access disabled.',
        portal: '1. Create a resource → <b>Key Vault</b>.\n2. Basics: name <code>kv-shop-prod</code>, region Central India, tier Standard, soft-delete retention <b>90 days</b>, <b>Enable purge protection</b>.\n3. Access configuration: <b>Azure role-based access control</b>.\n4. Networking: <b>Disable public access</b>, add a private endpoint in <code>snet-pe</code>.',
        cli: 'az group create -n rg-shop-prod -l centralindia\naz keyvault create -g rg-shop-prod -n kv-shop-prod -l centralindia --sku standard --enable-rbac-authorization true --enable-purge-protection true --retention-days 90 --public-network-access Disabled',
        bicep: "resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {\n  name: 'kv-shop-prod'\n  location: 'centralindia'\n  properties: {\n    tenantId: subscription().tenantId\n    sku: { family: 'A', name: 'standard' }\n    enableRbacAuthorization: true\n    enableSoftDelete: true\n    softDeleteRetentionInDays: 90\n    enablePurgeProtection: true\n    publicNetworkAccess: 'Disabled'\n    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }\n  }\n}" },
      { t: 'Private endpoint and DNS', d: 'Create the endpoint and link the private DNS zone to the VNets that need it.',
        cli: 'KV=$(az keyvault show -n kv-shop-prod --query id -o tsv)\naz network private-endpoint create -g rg-shop-prod -n pe-kv-shop-prod --vnet-name vnet-shop-prod --subnet snet-pe --private-connection-resource-id $KV --group-id vault --connection-name kv-conn\naz network private-dns zone create -g rg-shop-prod -n privatelink.vaultcore.azure.net\naz network private-dns link vnet create -g rg-shop-prod -n link-shop -z privatelink.vaultcore.azure.net -v vnet-shop-prod -e false\naz network private-endpoint dns-zone-group create -g rg-shop-prod --endpoint-name pe-kv-shop-prod -n default --private-dns-zone privatelink.vaultcore.azure.net --zone-name vault' },
      { t: 'Grant the app access (managed identity)', d: 'Secrets User on the single secret or the vault. Humans get Officer through PIM only.',
        cli: 'APP_PID=$(az webapp identity assign -g rg-shop-prod -n app-shop-prod --query principalId -o tsv)\naz role assignment create --assignee-object-id $APP_PID --assignee-principal-type ServicePrincipal --role "Key Vault Secrets User" --scope $KV\n# (to write secrets as yourself, temporarily: Key Vault Secrets Officer)\naz keyvault secret set --vault-name kv-shop-prod -n partner-api-key --value "<value>" --expires 2027-06-30T00:00:00Z' },
      { t: 'Use a Key Vault reference', d: 'The platform resolves the secret; your code reads an ordinary setting. Route outbound through the VNet so the private endpoint is reachable.',
        cli: 'az webapp config appsettings set -g rg-shop-prod -n app-shop-prod --settings "PARTNER_API_KEY=@Microsoft.KeyVault(VaultName=kv-shop-prod;SecretName=partner-api-key)"\naz webapp config set -g rg-shop-prod -n app-shop-prod --vnet-route-all-enabled true' },
      { t: 'Read with the SDK and cache', d: 'For secrets that need runtime access (not via settings). Keep them in memory with a timer.',
        code: "# pip install azure-identity azure-keyvault-secrets\nimport time\nfrom azure.identity import DefaultAzureCredential\nfrom azure.keyvault.secrets import SecretClient\n\n_client = SecretClient('https://kv-shop-prod.vault.azure.net', DefaultAzureCredential())\n_cache = {}   # name -> (value, expires_at)\nTTL = 600     # seconds\n\ndef get_secret(name):\n    hit = _cache.get(name)\n    if hit and hit[1] > time.time():\n        return hit[0]\n    value = _client.get_secret(name).value        # SDK retries 429 with back-off\n    _cache[name] = (value, time.time() + TTL)\n    return value\n\n# on 401/403 from the target system: _cache.pop(name, None) and retry once (rotation)" },
      { t: 'Diagnostics, alerts and rotation event', d: 'Send audit logs to Log Analytics, alert on throttling, subscribe to near-expiry events.',
        cli: 'WS=$(az monitor log-analytics workspace show -g rg-ops -n log-ops-prod --query id -o tsv)\naz monitor diagnostic-settings create -n to-law --resource $KV --workspace $WS --logs \'[{"category":"AuditEvent","enabled":true}]\' --metrics \'[{"category":"AllMetrics","enabled":true}]\'\naz monitor metrics alert create -g rg-shop-prod -n kv-throttled --scopes $KV --condition "count ServiceApiResult > 10 where StatusCode includes 429" --window-size 5m --evaluation-frequency 5m --action <action-group-id>\naz eventgrid event-subscription create --name kv-near-expiry --source-resource-id $KV --endpoint-type azurefunction --endpoint <function-resource-id> --included-event-types Microsoft.KeyVault.SecretNearExpiry' },
    ],
    verify: [
      'From the app console: <code>nslookup kv-shop-prod.vault.azure.net</code> returns a 10.x private IP.',
      'The app setting shows a green <b>Key Vault Reference</b> status and the app reads the value.',
      'Remove the role assignment: the next read returns 403; add it back and it works again (allow a few minutes).',
      'Delete a test secret: it shows in <i>Manage deleted secrets</i> and can be recovered; a purge attempt is refused.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'No caching, vault throttled', symptom: 'HTTP 429 from Key Vault and slow pages during peak or restart storms.', cause: 'Each request (or each instance at startup) reads the vault.', fix: 'Cache in memory 5–15 min, read once at startup, honour Retry-After, split vaults per app.' },
    { t: 'Role assigned on the wrong scope', symptom: '403 Forbidden even though "the app has access".', cause: 'Contributor on the vault (management plane) does not grant data access; or the role is on a different vault; or still propagating.', fix: 'Give <i>Key Vault Secrets User</i> to the app identity on the vault or secret; wait a few minutes; check the principal ID.' },
    { t: 'Private endpoint without DNS', symptom: '403 "client address is not authorized" from inside your VNet.', cause: 'Private DNS zone not linked, or custom DNS not forwarding.', fix: 'Link <code>privatelink.vaultcore.azure.net</code> to the VNet; forward <code>vault.azure.net</code> on custom DNS.' },
    { t: 'Key Vault reference shows an error', symptom: 'App setting reads as the literal text <code>@Microsoft.KeyVault(...)</code>.', cause: 'No identity, no role, wrong secret name, or no network route to a private vault.', fix: 'Check the reference status blade; enable identity, role, VNet route-all, correct URI.' },
    { t: 'No purge protection', symptom: 'An attacker or admin deletes and purges the CMK; data becomes unreadable forever.', cause: 'Purge protection off.', fix: 'Enable it for production vaults and for any vault holding CMKs (it cannot be turned off later).' },
    { t: 'One vault for everything', symptom: 'Access reviews are impossible; one app\'s traffic throttles all others.', cause: 'Shared vault with broad roles.', fix: 'Vault per app and environment; roles at secret scope where practical.' },
    { t: 'Secrets that never expire', symptom: 'A leaked key from two years ago still works.', cause: 'No expiry or rotation.', fix: 'Expiry dates, near-expiry events, two-key rotation, prefer managed identity.' },
    { t: 'Pinned secret version', symptom: 'After rotation the app still uses the old secret and fails.', cause: 'Reference or code pins a specific version.', fix: 'Use versionless URIs and a short cache TTL.' },
  ],

  checklist: [
    'Managed identity used wherever the target supports Entra ID; Key Vault only for what remains.',
    'Vaults use Azure RBAC; apps have Secrets User, humans use Officer through PIM.',
    'Soft delete 90 days and purge protection on in production.',
    'Private endpoint + linked private DNS zone; public network access disabled.',
    'Key Vault references or SDK with in-memory cache; no per-request vault reads.',
    'Versionless URIs; expiry dates and near-expiry events configured; rotation tested.',
    'One vault per application and environment; no shared company vault.',
    'AuditEvent diagnostics to Log Analytics; alerts on 429, 403 spikes and deletes.',
    'Certificates auto-renew; consumers reference the versionless secret.',
    'Break-glass access documented and monitored.',
  ],
  quiz: [
    { q: 'Which role lets an app read secret values (and nothing more)?', a: ['Contributor', 'Key Vault Secrets User', 'Key Vault Administrator', 'Reader'], c: 1, why: 'Secrets User allows reading secret values. Contributor and Reader are management-plane roles.' },
    { q: 'Your web app gets HTTP 429 from Key Vault under load. Best first fix?', a: ['Buy Premium', 'Cache the secret in memory', 'Add more instances', 'Disable logging'], c: 1, why: 'Caching removes most calls; Premium does not raise the secret read limit meaningfully, more instances make it worse.' },
    { q: 'Purge protection...', a: ['Can be turned off anytime', 'Is irreversible and blocks permanent deletion until retention ends', 'Encrypts the vault', 'Is only for HSM'], c: 1, why: 'Once enabled it cannot be disabled; required for customer-managed keys.' },
    { q: 'A private vault returns 403 from inside the VNet. The endpoint exists. Most likely?', a: ['Soft delete', 'Private DNS zone not linked, name resolves to public IP', 'Secret expired', 'Wrong region'], c: 1, why: 'Without DNS the call goes to the public IP, which is blocked.' },
    { q: 'How does a Key Vault reference pick up a rotated secret?', a: ['It cannot', 'If versionless, the platform refreshes it (about daily)', 'Only after redeploy', 'Only via Event Hubs'], c: 1, why: 'Versionless references follow the latest version; pinned versions do not.' },
    { q: 'Storage supports Entra ID. Where do you keep its access key?', a: ['In Key Vault', 'Nowhere: use managed identity and disable shared keys', 'In app settings', 'In Git'], c: 1, why: 'The best secret is the one that does not exist.' },
  ],
});


BOOK.add({
  id: 'defender-security', part: 9, order: 2, icon: '🛡️', minutes: 40,
  title: 'Defender, Sentinel & defence in depth',
  tagline: 'Zero Trust, Defender for Cloud, Sentinel, DDoS, WAF, encryption and how layers stop a real attack.',
  summary: 'Security on Azure is <b>layers</b>: identity, network, application, data, and monitoring. <b>Defender for Cloud</b> tells you what is misconfigured and detects threats, <b>Microsoft Sentinel</b> collects logs and raises incidents, <b>WAF and DDoS Protection</b> filter bad traffic, and <b>encryption plus network isolation</b> limit the damage if one layer fails. The goal is not zero attacks but <b>no single mistake that leads to a breach</b>.',
  analogy: 'A bank branch. A <b>guard at the door</b> (WAF) turns away obvious troublemakers. <b>ID and a second factor</b> at the counter (identity, MFA). A <b>locked vault inside a locked back office</b> (network isolation, private endpoints). Money in <b>sealed bags</b> (encryption). <b>CCTV and an alarm room</b> (Defender and Sentinel). A robber must beat every layer; one open door should not empty the vault.',
  points: [
    '<b>Zero Trust</b>: verify explicitly (identity + device + context), use least privilege, assume breach. Never "trust the network".',
    '<b>Defender for Cloud</b>: free <b>secure score</b> and recommendations (CSPM), plus paid <b>Defender plans</b> per resource type for threat detection.',
    '<b>Microsoft Sentinel</b> is the cloud <b>SIEM</b>: connectors bring logs, <b>analytics rules</b> create incidents, playbooks respond. Cost is mostly <b>GB ingested per day</b>.',
    '<b>DDoS Protection</b> absorbs volume attacks on public IPs; a <b>WAF</b> (Front Door / Application Gateway) stops application attacks like SQL injection.',
    'Encrypt <b>at rest</b> (platform keys by default, <b>CMK</b> when required) and <b>in transit</b> (TLS 1.2+, HTTPS only).',
    'Biggest real-world causes of breaches are boring: <b>leaked keys, missing MFA, open storage, over-broad roles</b>. Fix those first.',
    'Use <b>private endpoints</b>, disable shared keys / public network access, and monitor everything with alerts someone reads.',
  ],
  read: [
    { h: 'Zero Trust in plain words', p: `
      <p>The old model: a hard outside (the firewall) and a soft inside. Once in, an attacker could move anywhere. <b>Zero Trust</b> replaces it with three rules:</p>
      <ol>
        <li><b>Verify explicitly</b> – every request is authenticated and authorised using all signals: user, device health, location, risk, the resource being asked for. Entra ID <b>Conditional Access</b> with <b>MFA</b> is the enforcement point.</li>
        <li><b>Least privilege</b> – just enough access, just in time (PIM), for the shortest time. Managed identities with narrow RBAC roles for apps.</li>
        <li><b>Assume breach</b> – segment networks, encrypt everything, log everything, and design so one compromised credential cannot read all data.</li>
      </ol>
      <p>Practical Monday list: MFA for all admins (then everyone), block legacy authentication, no standing Owner roles, managed identities instead of keys, private endpoints for data stores, logs to one workspace with alerts.</p>` },
    { h: 'Defender for Cloud', p: `
      <p>Defender for Cloud has two jobs:</p>
      <ul>
        <li><b>CSPM (posture):</b> scans subscriptions and gives <b>recommendations</b> (storage allows public blob access, VM has no endpoint protection, MFA missing for owners) and a <b>secure score</b> (percentage). The <b>foundational CSPM</b> level is <b>free</b>. <b>Defender CSPM</b> (paid, about $5 per billable resource a month) adds attack-path analysis, cloud security explorer and agentless scanning.</li>
        <li><b>CWPP (workload protection):</b> paid <b>Defender plans</b> per resource type that detect threats and give alerts.</li>
      </ul>
      <table><tr><th>Plan</th><th>Protects</th><th>Approx. price</th></tr>
      <tr><td>Defender for Servers P1 / P2</td><td>VMs: endpoint detection (MDE), vulnerability assessment; P2 adds more (file integrity, JIT, log retention)</td><td>about $5 / $15 per server per month</td></tr>
      <tr><td>App Service</td><td>Web apps: suspicious requests, dangling DNS, web shells</td><td>about $15 per plan instance per month</td></tr>
      <tr><td>Storage</td><td>Anomalous access, malware upload scanning</td><td>about $10 per storage account per month + malware scanning per GB</td></tr>
      <tr><td>Databases (SQL, Cosmos, open-source)</td><td>SQL injection, brute force, unusual access</td><td>about $15 per server per month (SQL)</td></tr>
      <tr><td>Key Vault</td><td>Unusual secret access patterns</td><td>about $0.02 per 10,000 transactions</td></tr>
      <tr><td>Containers</td><td>Image scanning, runtime threats on AKS</td><td>about $7 per vCore per month</td></tr>
      <tr><td>Resource Manager</td><td>Suspicious management operations</td><td>about $5 per million operations</td></tr></table>
      <p><b>How to use it:</b> turn on the free level everywhere, assign owners to the top recommendations (<i>fix the high-severity ones first, not the score</i>), then enable paid plans for the <b>resource types you actually run and that hold valuable data</b> (storage and SQL with customer data, Key Vault, internet-facing App Service). Do not enable every plan on every subscription on day one. Use the 30-day trial to measure.</p>` },
    { h: 'Microsoft Sentinel: SIEM and SOAR', p: `
      <p><b>SIEM</b> = collect security logs from everywhere, correlate, alert. Sentinel runs on top of a <b>Log Analytics workspace</b>.</p>
      <ul>
        <li><b>Data connectors:</b> Entra ID sign-in and audit logs, Azure Activity, Microsoft 365, Defender for Cloud alerts, Key Vault, Storage, firewall and WAF logs, Syslog / CEF from on-prem, custom APIs.</li>
        <li><b>Analytics rules:</b> scheduled KQL queries that create <b>incidents</b> (for example "impossible travel sign-in", "bulk secret reads", "WAF blocked 500 requests from one IP"). Microsoft provides hundreds of templates. Fusion and ML rules combine weak signals.</li>
        <li><b>Workbooks, hunting queries, watchlists</b> (list of VIP users or known-bad IPs), <b>UEBA</b> (user behaviour).</li>
        <li><b>Automation (SOAR):</b> playbooks are Logic Apps run on incidents: disable a user, block an IP, post to Teams, open a ticket.</li>
      </ul>
      <p><b>Cost:</b> you pay per <b>GB ingested</b> (Log Analytics + Sentinel, about $4–5 per GB together on pay-as-you-go for analytics logs; <b>commitment tiers</b> from about 100 GB/day cut this 15–50%). Some sources are free (Azure Activity, Office 365 audit with E5, Defender alerts). Cheaper <b>Basic / Auxiliary / data lake</b> tiers exist for high-volume low-value logs you only search occasionally. Plan the budget by log source: firewall and DNS logs are the big ones.</p>
      <p class="note">A small team often starts with <b>Defender for Cloud alerts + Entra sign-in logs + Azure Activity</b> in Sentinel. That is cheap and catches most real incidents. Add verbose sources only when you have someone to look at them.</p>` },
    { h: 'DDoS and WAF', p: `
      <ul>
        <li><b>DDoS:</b> every public IP gets free <b>infrastructure-level</b> protection. <b>DDoS Network Protection</b> (about $2,944 per month for up to 100 public IPs, then extra per IP) and <b>DDoS IP Protection</b> (about $199 per public IP per month) add adaptive tuning, telemetry, alerts, rapid response support and cost protection. Front Door and Application Gateway WAF also absorb layer-7 floods. Worth it for revenue-critical public endpoints; not for every dev IP.</li>
        <li><b>WAF</b> (see the Front Door / App Gateway chapter): managed OWASP rules (Default Rule Set), bot protection, custom rules, rate limiting, geo filtering. Run in <b>Detection</b> mode first to tune false positives, then <b>Prevention</b>. A WAF in detection mode blocks nothing.</li>
        <li>Make the origin accept traffic <b>only from the front door</b> (service tags, <code>X-Azure-FDID</code> header check, private link). Otherwise an attacker simply bypasses the WAF by calling the origin directly.</li>
      </ul>` },
    { h: 'Secrets scanning and leaked credentials', p: `
      <p>Most cloud breaches start with a credential in the wrong place: a storage key in a Git repo, a connection string in app settings, a token in a log. Defences:</p>
      <ul>
        <li><b>Prevent:</b> managed identities, Key Vault, disable shared key access on storage (<code>allowSharedKeyAccess: false</code>), short-lived SAS with stored access policies, federated credentials for CI/CD instead of client secrets.</li>
        <li><b>Detect:</b> <b>GitHub secret scanning</b> + push protection, <b>GitHub Advanced Security / Defender for DevOps</b> scanning of repos and pipelines, Defender for Cloud <i>secrets scanning</i> recommendations (agentless scanning finds secrets on VMs and in containers), pre-commit hooks (gitleaks, trufflehog).</li>
        <li><b>Respond:</b> rotate the secret first, then clean history; review audit logs for what the key accessed; revoke tokens.</li>
      </ul>` },
    { h: 'Encryption: at rest, in transit, CMK', p: `
      <ul>
        <li><b>At rest:</b> Storage, SQL, Cosmos DB, managed disks and most services encrypt automatically with <b>platform-managed keys</b> (AES-256). Nothing to do. For compliance you can use <b>customer-managed keys (CMK)</b> in Key Vault (needs purge protection, managed identity and a rotation plan). CMK adds responsibility: delete the key and the data is gone. Use <b>double encryption</b> / infrastructure encryption only if mandated. <b>Encryption at host</b> covers VM temp disks and caches.</li>
        <li><b>In transit:</b> require HTTPS only, minimum TLS 1.2 (<code>minimumTlsVersion</code>), disable FTP, use private endpoints, SQL <code>Encrypt=true</code>. Terminate TLS at Front Door / App Gateway and re-encrypt to the origin (end-to-end TLS).</li>
        <li><b>In use:</b> confidential computing (Intel SGX / AMD SEV-SNP, confidential VMs and containers) for the highest sensitivity; rarely needed.</li>
      </ul>` },
    { h: 'Network isolation checklist', p: `
      <ol>
        <li>Data services (Storage, SQL, Key Vault, Service Bus, Cosmos) with <b>public network access disabled</b> and <b>private endpoints</b>.</li>
        <li><b>Private DNS zones</b> linked to the right VNets.</li>
        <li><b>NSGs</b> on every subnet: deny by default, allow only needed ports; no RDP/SSH from the internet (use Bastion or JIT).</li>
        <li>App Service / Functions with <b>VNet integration</b> and <b>access restrictions</b>.</li>
        <li><b>Azure Firewall</b> (or an NVA) for outbound filtering and egress control of spoke networks.</li>
        <li>Front the apps with <b>Front Door / App Gateway WAF</b>; lock the origin to it.</li>
        <li>Management plane: Conditional Access, PIM, no public management ports, resource locks on critical items.</li>
        <li><b>Defender for Cloud</b> network recommendations and <b>NSG flow logs / VNet flow logs</b> into Log Analytics.</li>
      </ol>` },
    { h: 'A real attack path: leaked key to data exfiltration', p: `
      <p>Story: a developer commits <code>appsettings.json</code> with a <b>storage account key</b> to a repo. The repo is public for an hour. A bot finds the key.</p>
      <table><tr><th>Step</th><th>Attacker does</th><th>Control that stops or exposes it</th></tr>
      <tr><td>1 Find the key</td><td>Scans GitHub for keys</td><td><b>Push protection / secret scanning</b> blocks the commit; no key should exist if the app uses <b>managed identity</b></td></tr>
      <tr><td>2 Use the key</td><td>Calls the storage endpoint from the internet</td><td>Storage <b>shared key access disabled</b> (the key does nothing); <b>firewall / private endpoint only</b> (call rejected, 403)</td></tr>
      <tr><td>3 List and download</td><td>Enumerates containers, downloads data</td><td><b>Defender for Storage</b> alert: unusual access, anonymous scan; <b>Sentinel</b> rule on bulk reads</td></tr>
      <tr><td>4 Escalate</td><td>Looks for more secrets in the data</td><td>Secrets are in <b>Key Vault</b> with RBAC and purge protection, not in blobs</td></tr>
      <tr><td>5 Exfiltrate</td><td>Copies data out</td><td><b>Egress filtering</b>, private networking, data classification, alerts on volume</td></tr>
      <tr><td>6 Respond</td><td>-</td><td>Rotate the key, review <b>diagnostic logs</b>, close the path, post-mortem</td></tr></table>
      <p>One missed layer is survivable when the next layer holds. The diagram tab lets you switch layers off to see what leaks.</p>` },
  ],
  terms: [
    ['Zero Trust', 'Security model: verify explicitly, least privilege, assume breach; no implicit trust from network location.'],
    ['Conditional Access', 'Entra ID policy engine that requires MFA, compliant devices or locations before granting access.'],
    ['MFA', 'Multi-factor authentication: a second proof besides the password.'],
    ['CSPM', 'Cloud security posture management: finds misconfigurations and scores them.'],
    ['Secure score', 'Percentage in Defender for Cloud showing how many recommended controls you have fulfilled.'],
    ['Defender plan', 'Paid threat-protection module for one resource type (servers, storage, SQL ...).'],
    ['SIEM', 'Security information and event management: log collection, correlation and alerting.'],
    ['Microsoft Sentinel', 'Azure\'s cloud-native SIEM and SOAR on top of Log Analytics.'],
    ['Analytics rule', 'A scheduled query in Sentinel that creates incidents when its conditions match.'],
    ['Playbook', 'A Logic App that runs automatically on a Sentinel incident or alert.'],
    ['WAF', 'Web application firewall: filters HTTP attacks like SQL injection and XSS.'],
    ['DDoS Protection', 'Service that detects and mitigates volumetric attacks against public IPs.'],
    ['CMK', 'Customer-managed key: you hold the encryption key in Key Vault rather than the platform.'],
    ['Private endpoint', 'A private IP for a PaaS service in your VNet, removing public exposure.'],
    ['PIM', 'Privileged Identity Management: just-in-time, approved, time-limited admin roles.'],
    ['Attack path', 'A chain of weaknesses (exposed VM + overpermissive identity + sensitive data) that leads to a crown-jewel resource.'],
  ],
  links: [
    ['Zero Trust guidance', 'https://learn.microsoft.com/security/zero-trust/zero-trust-overview'],
    ['Defender for Cloud overview', 'https://learn.microsoft.com/azure/defender-for-cloud/defender-for-cloud-introduction'],
    ['Defender for Cloud pricing', 'https://azure.microsoft.com/pricing/details/defender-for-cloud/'],
    ['Microsoft Sentinel overview', 'https://learn.microsoft.com/azure/sentinel/overview'],
    ['Sentinel costs and billing', 'https://learn.microsoft.com/azure/sentinel/billing'],
    ['Azure DDoS Protection', 'https://learn.microsoft.com/azure/ddos-protection/ddos-protection-overview'],
    ['Azure security best practices', 'https://learn.microsoft.com/azure/security/fundamentals/best-practices-and-patterns'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'layers', title: 'Attack through the defence layers', vb: [360, 450],
      desc: 'Customers use the app normally. An attacker tries three routes at once: a web exploit (<b>WAF</b>), a stolen password (<b>MFA / Conditional Access</b>) and a leaked storage key (<b>network firewall + no shared keys</b>). Each layer blocks its route. Switch a layer off and watch <b>stolen data</b> appear (dashed red path).',
      normal: 'Normal day: customers are served; every attack attempt is stopped by its layer; nothing is stolen.',
      zones: [{ label: 'Defence layers', x: 8, y: 78, w: 344, h: 66, tone: 'sec' }],
      nodes: [
        { id: 'atk', label: 'Attacker', sub: '3 attack routes', icon: '🕵️', x: 180, y: 34, kind: 'source', rate: 1.5,
          info: { what: 'Bots and humans try the easiest route: exploit the web app, sign in with a stolen password, or use a leaked key directly against storage.', breaks: ['They only need one layer to be missing'] } },
        { id: 'waf', label: 'WAF', sub: 'blocks exploits', icon: '🧱', x: 62, y: 112, w: 90, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Front Door / Application Gateway WAF in Prevention mode with managed rules and rate limits.', how: ['Default Rule Set + bot rules', 'Origin locked to the front door'], cost: 'Front Door Premium base about $330 / month; App Gateway WAF v2 about $320 / month plus usage.', breaks: ['Detection mode only → blocks nothing', 'Origin reachable directly → WAF bypassed'], see: 'front-door-appgw' } },
        { id: 'mfa', label: 'MFA + CA', sub: 'blocks stolen pwd', icon: '🔐', x: 180, y: 112, w: 90, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Entra ID Conditional Access requiring MFA (phishing-resistant for admins) and blocking legacy auth.', how: ['Security defaults are the free minimum', 'PIM for admin roles'], cost: 'Conditional Access needs Entra ID P1 (about $6 per user per month).', breaks: ['Excluded accounts and legacy protocols are the usual holes'], see: 'entra-id' } },
        { id: 'fw', label: 'Net firewall', sub: 'PE + no shared key', icon: '🚧', x: 298, y: 112, w: 90, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Storage with public access disabled, private endpoint only and <code>allowSharedKeyAccess = false</code>. A leaked key is useless from the internet.', cost: 'Private endpoint about $7–8 per month plus data processed.', breaks: ['Public network access "All networks" → key works from anywhere'], see: 'private-access' } },
        { id: 'loot', label: 'Stolen data', sub: 'breach', icon: '💥', x: 180, y: 214, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'What the attacker walks away with when a layer is missing. In real life you see it only if monitoring (Defender, Sentinel) raises an alert.', how: ['Defender for Storage / SQL alerts', 'Sentinel analytics rule on bulk reads'] } },
        { id: 'user', label: 'Customers', sub: 'normal traffic', icon: '👥', x: 62, y: 300, w: 90, kind: 'source', rate: 1.2,
          info: { what: 'Legitimate users, signed in with MFA, going through the front door.' } },
        { id: 'app', label: 'Web app', sub: 'managed identity', icon: '🌐', x: 180, y: 300, conc: 6, cap: 8,
          info: { what: 'Serves customers; reaches data with a managed identity, no keys in settings.', see: 'app-service' } },
        { id: 'data', label: 'Customer data', sub: 'encrypted · private', icon: '🗄️', x: 180, y: 384, kind: 'store', conc: 10, cap: 30,
          info: { what: 'Storage / SQL: encrypted at rest, TLS in transit, private endpoint, audited.', how: ['CMK optional', 'Diagnostic logs → Sentinel'] } },
      ],
      links: [
        { from: 'atk', to: 'waf', label: 'exploit', w: 1 },
        { from: 'atk', to: 'mfa', label: 'stolen pwd', w: 1 },
        { from: 'atk', to: 'fw', label: 'leaked key', w: 1 },
        { from: 'atk', to: 'loot', fail: true, label: 'layer missing', via: [[352, 34], [352, 214]] },
        { from: 'user', to: 'app', label: 'HTTPS' },
        { from: 'app', to: 'data', label: 'managed id' },
      ],
      scenarios: [
        { id: 'wafoff', label: 'WAF off', down: ['waf'], desc: '<b>The WAF is off (or only in Detection mode).</b> About a third of attacks (the web exploits) reach the data: the <b>stolen data</b> counter rises. MFA and the firewall still stop the other two routes.' },
        { id: 'mfaoff', label: 'MFA off', down: ['mfa'], desc: '<b>MFA / Conditional Access is missing for some accounts.</b> The stolen-password route succeeds and data leaks. WAF and firewall do not help against a valid login. Identity is the new perimeter.' },
        { id: 'leak', label: 'Leaked key, open net', down: ['fw'], desc: '<b>A storage key leaked and the storage account accepts shared keys from any network.</b> The attacker lists and downloads data directly, skipping the app. Fix: disable shared key access and use private endpoints and managed identity.' },
        { id: 'multi', label: 'All three missing', down: ['waf', 'mfa', 'fw'], desc: '<b>No layers.</b> Every attack route works: the breach counter climbs fast. This is what "one flat network and no MFA" looks like.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'Leaked storage key: how layers react', diagram: 'layers',
      steps: [
        { t: 'The key leaks', nodes: ['atk'], d: '<p>A key committed to a repo is found by a scanner within minutes. <b>GitHub push protection</b> would have blocked the commit; with managed identities the key would not exist.</p>' },
        { t: 'Attacker tries the key against storage', links: ['atk>fw'], d: '<p>The request goes to <code>https://stshopprod.blob.core.windows.net</code> with a valid shared-key signature.</p>' },
        { t: 'Layer 1: network and key policy', nodes: ['fw'], d: '<p>With public network access disabled the firewall rejects the call (403). With <code>allowSharedKeyAccess=false</code> even a call from inside the network with the key fails. The attack ends here.</p>', tip: 'Both settings together are cheap and remove a whole class of breaches.' },
        { t: 'If the layer is missing: data flows out', links: ['atk>loot'], d: '<p>The attacker lists containers and downloads blobs. Nothing in the app is involved, so the WAF and MFA never see it.</p>', warn: 'Controls in front of the app do not protect the data store if the store has its own public door.' },
        { t: 'Detection', nodes: ['loot'], d: '<p><b>Defender for Storage</b> raises an alert (access from an unusual location, anonymous enumeration). A <b>Sentinel</b> rule on bulk reads opens an incident. A person must be on the other end.</p>' },
        { t: 'Response', nodes: ['data'], d: '<p>Rotate/regenerate the key, disable shared key access, review the storage diagnostic logs to see exactly which blobs were read, notify as required.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Security services by job. Many are complementary, not alternatives.',
    cols: ['', 'Defender for Cloud', 'Sentinel', 'Azure Firewall', 'WAF (Front Door / AGW)', 'DDoS Protection'],
    rows: [
      ['Job', 'Posture + workload threat detection', 'Log collection, correlation, incidents, response', 'Network traffic filtering (L3–L7, FQDN, threat intel)', 'HTTP attack filtering (L7)', 'Volumetric attack mitigation (L3/L4)'],
      ['Detects or blocks', 'Detects, recommends', 'Detects, automates response', 'Blocks', 'Blocks', 'Blocks'],
      ['Needs people?', 'Review recommendations', 'Yes: someone triages incidents', 'Rule changes', 'Tuning of false positives', 'Rarely'],
      ['Free tier', 'Foundational CSPM free', 'Free trial; some free sources', 'No', 'No', 'Basic infrastructure protection free'],
      ['Pricing driver', 'Per resource per month', 'Per GB ingested', 'Per hour + per GB', 'Per hour + requests', 'Per month (or per IP)'],
      ['Start with', 'Everyone, now', 'When you have a SOC or someone on call for security', 'Hub-and-spoke estates', 'Any public web app', 'Revenue-critical public endpoints'],
    ],
    best: [
      { name: 'Defender for Cloud (free + selected plans)', when: 'Always: free score and recommendations; paid plans for storage, SQL, Key Vault, servers and public web apps.' },
      { name: 'Sentinel', when: 'You need central detection and correlation across Entra, Azure and on-prem, and have people to respond.' },
      { name: 'WAF', when: 'Any internet-facing web app or API.' },
      { name: 'DDoS Network / IP Protection', when: 'Public endpoints where downtime costs more than the plan.' },
      { name: 'Private endpoints + managed identity + MFA', when: 'Everywhere. They are the cheapest and most effective controls.' },
    ],
  },
  decide: {
    title: 'What should I turn on first?', start: 'q1',
    nodes: {
      q1: { q: 'Is MFA enforced for all admins and Conditional Access active?', a: [['Yes', 'q2'], ['No', 'rMfa']] },
      q2: { q: 'Are data stores (storage, SQL, Key Vault) reachable from the public internet?', a: [['Yes', 'rPe'], ['No', 'q3']] },
      q3: { q: 'Are Defender for Cloud recommendations reviewed and paid plans on for data-holding resources?', a: [['No', 'rDef'], ['Yes', 'q4']] },
      q4: { q: 'Do you have someone to triage security incidents and logs to correlate?', a: [['Yes', 'rSent'], ['No', 'rLog']] },
      rMfa: { r: 'Turn on MFA and Conditional Access, block legacy auth, use PIM', why: 'Identity attacks are the most common entry. This is cheap and the highest value.' },
      rPe: { r: 'Private endpoints, public access off, shared keys off', why: 'Removes the direct door to your data. Then re-check.' },
      rDef: { r: 'Defender for Cloud: fix top recommendations, enable plans for storage, SQL, Key Vault, public web apps', why: 'Posture first, detection second.' },
      rSent: { r: 'Microsoft Sentinel with Entra, Activity and Defender connectors first', why: 'Start small on ingestion cost; add sources as you can handle the alerts.' },
      rLog: { r: 'Send logs to Log Analytics with a few alert rules and an on-call person', why: 'A SIEM without responders is expensive logging.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'A security budget for a small production estate. Adjust counts to your environment. Prices are approximate list prices per month; paid Defender plans are billed per resource.',
    inputs: [
      { id: 'srv', label: 'Servers (VMs)', min: 0, max: 200, val: 6, unit: '' },
      { id: 'app', label: 'App Service plan instances', min: 0, max: 100, val: 4, unit: '' },
      { id: 'sto', label: 'Storage accounts with important data', min: 0, max: 200, val: 8, unit: '' },
      { id: 'sql', label: 'SQL servers', min: 0, max: 100, val: 3, unit: '' },
      { id: 'gb', label: 'Sentinel log ingestion', min: 1, max: 1000, val: 10, log: true, unit: 'GB/day' },
    ],
    plans: [
      { name: 'Free posture only', noBest: true, note: 'foundational CSPM: score and recommendations, no threat detection', items: [
        { label: 'Foundational CSPM', unit: 'month', price: 0, qty: v => 1 },
      ] },
      { name: 'Targeted Defender plans', note: 'for the resources that matter', items: [
        { label: 'Defender for Servers P1', unit: 'server-month', price: 5, qty: v => v.srv },
        { label: 'Defender for App Service', unit: 'instance-month', price: 15, qty: v => v.app },
        { label: 'Defender for Storage', unit: 'account-month', price: 10, qty: v => v.sto },
        { label: 'Defender for SQL', unit: 'server-month', price: 15, qty: v => v.sql },
        { label: 'Defender for Key Vault / ARM (estimate)', unit: 'month', price: 10, qty: v => 1 },
      ] },
      { name: 'Targeted plans + Sentinel', note: 'adds central SIEM', items: [
        { label: 'Defender for Servers P1', unit: 'server-month', price: 5, qty: v => v.srv },
        { label: 'Defender for App Service', unit: 'instance-month', price: 15, qty: v => v.app },
        { label: 'Defender for Storage', unit: 'account-month', price: 10, qty: v => v.sto },
        { label: 'Defender for SQL', unit: 'server-month', price: 15, qty: v => v.sql },
        { label: 'Defender for Key Vault / ARM (estimate)', unit: 'month', price: 10, qty: v => 1 },
        { label: 'Sentinel + Log Analytics ingestion', note: 'about $4.3 per GB pay-as-you-go, first 5 GB per workspace free for LA', unit: 'GB', price: 4.3, qty: v => Math.max(0, v.gb * 30 - 5) },
      ] },
      { name: '+ Sentinel + DDoS Network Protection', note: 'for revenue-critical public IPs', items: [
        { label: 'Defender plans (as above)', unit: 'month', price: 1, qty: v => v.srv * 5 + v.app * 15 + v.sto * 10 + v.sql * 15 + 10 },
        { label: 'Sentinel + Log Analytics ingestion', unit: 'GB', price: 4.3, qty: v => Math.max(0, v.gb * 30 - 5) },
        { label: 'DDoS Network Protection', note: 'about $2,944 for up to 100 public IPs', unit: 'month', price: 2944, qty: v => 1 },
      ] },
    ],
    tips: [
      'The free level gives the secure score and recommendations. Fix the high-severity items first; they cost nothing but time.',
      'Sentinel cost is ingestion: send security-relevant logs (Entra, Activity, Defender, WAF) and filter or route noisy ones to cheaper tiers.',
      'Commitment tiers for Sentinel (from about 100 GB per day) reduce cost 15–50%; check once you know your volume.',
      'For a single public site, DDoS IP Protection (per IP) or Front Door\'s built-in protection is often enough; Network Protection pays off with many IPs.',
      'Enable paid Defender plans per subscription on the resources that hold data; exclude dev/test where acceptable.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'A security baseline you can apply this week: enable Defender plans, lock down a storage account against the leaked-key path, require MFA, send logs to Log Analytics and connect Sentinel with one analytics rule.',
    arch: 'Defender plans on the subscription → storage <code>stshopprod</code> (no shared keys, no public access, private endpoint) → diagnostics to Log Analytics → Sentinel rule for bulk reads. Conditional Access requiring MFA for admins.',
    steps: [
      { t: 'Turn on Defender plans', d: 'Enable only the plans you need. Free CSPM stays on.',
        portal: '1. Defender for Cloud → <b>Environment settings</b> → your subscription → <b>Defender plans</b>.\n2. Switch <b>On</b>: Servers (Plan 1), App Service, Storage, Databases (SQL), Key Vault, Resource Manager. Leave others Off for now.\n3. Open <b>Recommendations</b> and sort by severity.',
        cli: 'az security pricing create -n VirtualMachines --tier standard --subplan P1\naz security pricing create -n AppServices --tier standard\naz security pricing create -n StorageAccounts --tier standard\naz security pricing create -n SqlServers --tier standard\naz security pricing create -n KeyVaults --tier standard\naz security pricing create -n Arm --tier standard' },
      { t: 'Harden the storage account (leaked key path)', d: 'No shared keys, no public network, TLS 1.2, private endpoint.',
        cli: 'az storage account update -g rg-shop-prod -n stshopprod --allow-shared-key-access false --public-network-access Disabled --min-tls-version TLS1_2 --allow-blob-public-access false --https-only true',
        bicep: "resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {\n  name: 'stshopprod'\n  location: 'centralindia'\n  sku: { name: 'Standard_ZRS' }\n  kind: 'StorageV2'\n  properties: {\n    allowSharedKeyAccess: false\n    allowBlobPublicAccess: false\n    publicNetworkAccess: 'Disabled'\n    minimumTlsVersion: 'TLS1_2'\n    supportsHttpsTrafficOnly: true\n    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }\n  }\n}" },
      { t: 'Require MFA with Conditional Access', d: 'Start in report-only, exclude one break-glass account, then enforce.',
        portal: '1. Entra admin center → <b>Protection → Conditional Access → New policy</b>.\n2. Users: <b>All users</b>, exclude 2 emergency-access accounts.\n3. Target resources: <b>All cloud apps</b>. Grant: <b>Require multifactor authentication</b>.\n4. Set to <b>Report-only</b>, review sign-in logs for a week, then switch <b>On</b>.\n5. Second policy: <b>Block legacy authentication</b>. Third: admins require phishing-resistant MFA.\n(No Entra P1? Turn on <b>Security defaults</b> instead.)' },
      { t: 'Send logs to Log Analytics and connect Sentinel', d: 'One workspace for security. Start with the cheap, high-value sources.',
        cli: 'az monitor log-analytics workspace create -g rg-sec -n log-sec-prod -l centralindia --retention-time 90\nST=$(az storage account show -g rg-shop-prod -n stshopprod --query id -o tsv)\nWS=$(az monitor log-analytics workspace show -g rg-sec -n log-sec-prod --query id -o tsv)\naz monitor diagnostic-settings create -n to-law --resource $ST/blobServices/default --workspace $WS --logs \'[{"category":"StorageRead","enabled":true},{"category":"StorageWrite","enabled":true},{"category":"StorageDelete","enabled":true}]\'\naz sentinel onboarding-state create -g rg-sec --workspace-name log-sec-prod -n default',
        portal: '1. Microsoft Sentinel → <b>Create</b> → choose the workspace.\n2. <b>Content hub</b>: install <i>Microsoft Entra ID</i>, <i>Azure Activity</i>, <i>Microsoft Defender for Cloud</i>, <i>Azure Storage</i> solutions.\n3. <b>Data connectors</b>: connect each; check "last log received".' },
      { t: 'Analytics rule: bulk blob reads', d: 'Scheduled KQL rule creating an incident when one caller reads an unusual number of blobs.',
        code: "// Sentinel analytics rule (scheduled every 15 min, look back 1 h)\nStorageBlobLogs\n| where TimeGenerated > ago(1h)\n| where OperationName == 'GetBlob' and StatusCode == 200\n| summarize Reads = count(), Blobs = dcount(Uri) by CallerIpAddress, AccountName, bin(TimeGenerated, 15m)\n| where Blobs > 500\n// Entity mapping: IP = CallerIpAddress; Alert threshold: results > 0\n// Add an automation rule: notify Teams and tag severity Medium" },
    ],
    verify: [
      'Defender for Cloud shows the plans On and the secure score; no high-severity recommendation on the storage account.',
      'A request with the old shared key is rejected (403 / KeyBasedAuthenticationNotPermitted).',
      'A test sign-in without MFA is blocked (or reported in report-only mode).',
      'Run the KQL query manually against test traffic and confirm it returns rows; Sentinel shows an incident from a test alert.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'WAF left in Detection mode', symptom: 'Logs show attacks but nothing is blocked.', cause: 'WAF policy mode is Detection after tuning.', fix: 'Review false positives, then switch to Prevention and alert on blocked spikes.' },
    { t: 'Origin reachable directly', symptom: 'Attackers ignore the WAF by calling the origin hostname.', cause: 'App Service / VM accepts traffic from anywhere.', fix: 'Restrict to the front door service tag and <code>X-Azure-FDID</code> or use Private Link origins.' },
    { t: 'MFA exclusions that never end', symptom: 'A breach through a service account or old admin.', cause: 'Exclusions added "temporarily".', fix: 'Review exclusions monthly; use managed identities and workload identity instead of user service accounts.' },
    { t: 'Shared key access still on', symptom: 'A leaked storage key works.', cause: 'Default setting left unchanged.', fix: 'Disable shared key access; use Entra auth and user-delegation SAS.' },
    { t: 'Ingesting everything into Sentinel', symptom: 'Monthly bill explodes; nobody reads alerts.', cause: 'All verbose logs enabled with no plan.', fix: 'Start with identity, activity and Defender alerts; use Basic / Auxiliary tiers for noisy logs; set a daily cap review.' },
    { t: 'Secure score chasing', symptom: 'Score is high, but a critical attack path remains.', cause: 'Fixing easy items, ignoring high-severity ones.', fix: 'Sort by severity and attack paths, not by points.' },
    { t: 'Alerts with no owner', symptom: 'A Defender alert sat for 3 weeks.', cause: 'Emails to a shared mailbox.', fix: 'Route to on-call (Teams/phone), define severity SLAs and an incident runbook.' },
    { t: 'CMK without purge protection or backup', symptom: 'Data unreadable after a key was deleted.', cause: 'Customer-managed key in a vault without protection.', fix: 'Purge protection, key backup, rotation policy and RBAC for few admins.' },
  ],

  checklist: [
    'MFA and Conditional Access for all admins and users; legacy authentication blocked; PIM for privileged roles.',
    'Managed identities instead of keys; shared key access disabled on storage.',
    'Data services with private endpoints and public access disabled; private DNS linked.',
    'WAF in Prevention mode in front of every public web app; origin locked to the front door.',
    'Defender for Cloud: free CSPM everywhere, paid plans on data-holding resources, high-severity recommendations owned.',
    'Logs (Entra, Activity, Defender, WAF, Key Vault, Storage) in Log Analytics; Sentinel only if someone triages.',
    'Alerts route to a person with an incident runbook and severity targets.',
    'Encryption at rest default or CMK where required; TLS 1.2+ everywhere; HTTPS only.',
    'Secrets scanning on repos and pipelines; rotation process rehearsed.',
    'DDoS protection decision documented for each internet-facing public IP.',
  ],
  quiz: [
    { q: 'What does the free level of Defender for Cloud give you?', a: ['Full threat detection on all resources', 'Secure score and recommendations (CSPM)', 'A SIEM', 'A WAF'], c: 1, why: 'Foundational CSPM is free; threat detection needs paid Defender plans.' },
    { q: 'A leaked storage key is useless if...', a: ['The key is rotated yearly', 'Shared key access is disabled and the account is private', 'A WAF is in front of the web app', 'MFA is on'], c: 1, why: 'The WAF and MFA do not protect a data endpoint reachable directly; disable shared keys and public access.' },
    { q: 'What mainly drives Sentinel cost?', a: ['Number of analysts', 'GB of logs ingested', 'Number of VMs', 'Number of incidents'], c: 1, why: 'Sentinel and Log Analytics bill per GB ingested (unless on a commitment tier).' },
    { q: 'A WAF in Detection mode...', a: ['Blocks attacks', 'Only logs them', 'Disables TLS', 'Is the default for DDoS'], c: 1, why: 'Detection mode logs matches; Prevention mode blocks.' },
    { q: 'Which is a Zero Trust principle?', a: ['Trust the corporate network', 'Assume breach and use least privilege', 'Use one shared admin account', 'Disable logging'], c: 1, why: 'Verify explicitly, least privilege, assume breach.' },
    { q: 'Where should you start with a SIEM on a small team?', a: ['Ingest all firewall logs', 'Entra sign-ins, Azure Activity and Defender alerts', 'Nothing until you have 1 TB/day', 'Only VM syslog'], c: 1, why: 'High value and low volume; expand when you can act on more.' },
  ],
});

