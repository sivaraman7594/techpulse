BOOK.add({
  id: 'storage', part: 8, order: 1, icon: '🪣', minutes: 40,
  title: 'Storage accounts',
  tagline: 'Blob, Files, Queues, Tables and Data Lake: pick redundancy and tier, lock down access, avoid throttling.',
  summary: 'An Azure <b>storage account</b> is one namespace that gives you cheap, durable, massively scalable storage: <b>Blob</b> (objects), <b>Files</b> (SMB/NFS shares), <b>Queues</b>, <b>Tables</b> and <b>Data Lake Gen2</b> (Blob with real folders). Most of the work is three decisions: how many copies in how many places (<b>redundancy</b>), how hot the data is (<b>tier</b>) and who may touch it (<b>identity, not keys</b>).',
  analogy: 'A storage account is a <b>warehouse complex</b>. Redundancy decides how many copies of each box you keep, and in which building or city. Tiers decide which shelf a box sits on: the front shelf is quick but costs rent (hot), the back racks are cheap but slow (cool, cold) and the off-site vault costs almost nothing but takes hours to fetch from (archive). Keys are a master key to the whole complex; Entra roles are named badges for each person.',
  points: [
    'One account, five services: <b>Blob, Files, Queues, Tables</b> and (with hierarchical namespace) <b>Data Lake Gen2</b>. Use <b>StorageV2 (general purpose v2)</b> for almost everything.',
    '<b>Redundancy</b>: LRS (3 copies, one datacenter) &lt; ZRS (3 zones) &lt; GRS (plus a second region) &lt; GZRS (zones plus second region). <b>RA-</b> adds read access to the secondary.',
    'Geo-replication is <b>asynchronous</b>: failing over to the secondary can lose the last few minutes of writes. Check the <i>Last Sync Time</i>.',
    '<b>Tiers</b> hot / cool / cold / archive trade storage price against access price. Automate with <b>lifecycle rules</b> instead of moving data by hand.',
    'Prefer <b>Entra ID + RBAC</b> (and user-delegation SAS) over account keys. Set <code>allowSharedKeyAccess = false</code> on new accounts.',
    'Add a <b>private endpoint</b>, turn on <b>soft delete + versioning</b>, and consider <b>immutability</b> for data that must never change.',
    'Throughput is limited <b>per account and per partition (blob name range)</b>. A busy hot range returns <code>503 ServerBusy</code>: back off, spread the names, scale out.',
    '<b>Egress</b> (data leaving Azure or crossing regions) is what surprises bills, not the storage itself.',
  ],
  read: [
    { h: 'What is inside a storage account', p: `
      <p>You create a storage account once, get a globally unique name (3–24 lowercase letters and digits) and a set of endpoints: <code>name.blob.core.windows.net</code>, <code>.file.</code>, <code>.queue.</code>, <code>.table.</code> and, with Data Lake, <code>.dfs.</code>. Capacity limits and redundancy are set at the <b>account</b>; tiers are set per blob.</p>
      <table><tr><th>Service</th><th>What it is</th><th>Use it for</th></tr>
      <tr><td><b>Blob</b></td><td>Objects in containers. Block blobs (files), append blobs (logs), page blobs (VM disks)</td><td>Uploads, images, backups, exports, data lake files</td></tr>
      <tr><td><b>Data Lake Gen2</b></td><td>Blob with <i>hierarchical namespace</i> (HNS): real folders, atomic rename, POSIX-style ACLs, <code>dfs</code> endpoint</td><td>Analytics, big data, Spark/ADF/Fabric pipelines</td></tr>
      <tr><td><b>Files</b></td><td>Managed SMB and NFS file shares. Standard (HDD) or Premium (SSD)</td><td>Lift-and-shift apps that need a drive letter, shared config, Azure File Sync</td></tr>
      <tr><td><b>Queues</b></td><td>Simple queue, messages up to 64 KB</td><td>Cheap background jobs (see the messaging chapter)</td></tr>
      <tr><td><b>Tables</b></td><td>Key-value store with PartitionKey + RowKey</td><td>Simple, cheap lookups. For global scale or richer queries consider Cosmos DB</td></tr></table>
      <p>Account types: <b>Standard general-purpose v2</b> is the default and the right answer most of the time. <b>Premium</b> accounts (block blobs, file shares, page blobs) use SSDs for low latency and high transaction rates and are priced very differently: you pay for provisioned or stored capacity, with cheap transactions.</p>` },
    { h: 'Redundancy: how many copies, where', p: `
      <table><tr><th>Option</th><th>Copies</th><th>Survives</th><th>Use when</th></tr>
      <tr><td><b>LRS</b></td><td>3 in one datacenter</td><td>Disk / rack failure</td><td>Dev/test, re-creatable data, cheapest</td></tr>
      <tr><td><b>ZRS</b></td><td>3 across availability zones in one region</td><td>One datacenter (zone) lost</td><td>Production default in zone-enabled regions such as Central India</td></tr>
      <tr><td><b>GRS</b></td><td>LRS in primary + LRS in the paired region</td><td>Whole region lost (after failover)</td><td>Region-level protection of non-critical or cost-sensitive data</td></tr>
      <tr><td><b>GZRS</b></td><td>ZRS in primary + LRS in the paired region</td><td>Zone and region</td><td>Business-critical data</td></tr>
      <tr><td><b>RA-GRS / RA-GZRS</b></td><td>Same, plus a read-only secondary endpoint (<code>name-secondary.blob...</code>)</td><td>Reads keep working during a regional outage</td><td>Apps that can serve stale reads while the primary is down</td></tr></table>
      <p><b>Geo-replication is asynchronous.</b> The secondary usually trails the primary by minutes, with no hard guarantee. If you fail over, anything not yet copied is lost. The account property <b>Last Sync Time</b> tells you the point before which everything is on the secondary. After a customer-managed failover the new primary region becomes LRS, and you must re-enable geo-redundancy and wait for it to re-sync.</p>
      <p class="note">Redundancy protects against <b>hardware and region failure, not against mistakes</b>. A deleted or overwritten blob is deleted in every copy. That is what soft delete, versioning and immutability are for.</p>` },
    { h: 'Access tiers and lifecycle rules', p: `
      <table><tr><th>Tier</th><th>Storage price</th><th>Access price</th><th>Notes</th></tr>
      <tr><td><b>Hot</b></td><td>Highest</td><td>Lowest</td><td>Online. Default for active data</td></tr>
      <tr><td><b>Cool</b></td><td>About half of hot</td><td>Higher; per-GB retrieval fee</td><td>Online. Minimum 30 days, early move or delete is charged</td></tr>
      <tr><td><b>Cold</b></td><td>Lower still</td><td>Higher again</td><td>Online. Minimum 90 days</td></tr>
      <tr><td><b>Archive</b></td><td>Cheapest (a few percent of hot)</td><td>Very high; data is <b>offline</b></td><td>Minimum 180 days. Must <i>rehydrate</i> to hot/cool first: hours (standard priority up to about 15 hours, high priority faster for small blobs)</td></tr></table>
      <p>The account has a default tier (hot or cool); archive can only be set on a blob. <b>Lifecycle management</b> is a JSON policy evaluated about once a day: <i>if a blob in <code>uploads/</code> has not been modified for 30 days move it to cool, after 90 to cold, after 180 to archive, after 7 years delete</i>. You can also base rules on <b>last access time</b> (needs access tracking turned on) and on blob versions and snapshots.</p>
      <p>Cool and archive are only cheaper if you <b>really do not read</b> the data. A "cheap" archive that you rehydrate every week costs more than hot.</p>` },
    { h: 'Who can get in: keys, SAS, or Entra ID', p: `
      <ul>
        <li><b>Account keys (shared key)</b> – two 512-bit keys that give <i>full control</i> of everything in the account. Anyone holding one is the owner. They cannot be scoped, are hard to audit and leak into config files. <b>Disable them</b> (<code>allowSharedKeyAccess: false</code>) once your apps use identity.</li>
        <li><b>Shared Access Signature (SAS)</b> – a signed URL with permissions and an expiry. Three kinds: <i>account SAS</i> and <i>service SAS</i> (signed with the account key, so they die when you disable the key) and <b>user delegation SAS</b> (signed with an Entra identity, Blob only). Use the last one when you must hand a time-limited link to a browser or a partner. Keep expiry short (minutes to hours).</li>
        <li><b>Entra ID + RBAC</b> – the best choice for apps and people. Roles: <i>Storage Blob Data Reader / Contributor / Owner</i>, <i>Storage Queue Data Message Processor</i>, <i>Storage File Data SMB Share Contributor</i>… Managed identity means there is nothing to leak.</li>
        <li><b>Anonymous public access</b> – off. Set <code>allowBlobPublicAccess: false</code> at account level unless you are intentionally hosting a public site (and then prefer a CDN or Front Door in front).</li>
      </ul>
      <p class="note">Management roles (Owner, Contributor) do <b>not</b> give access to blob <i>data</i>. Reading blobs needs a <b>data-plane</b> role such as Storage Blob Data Reader. This confuses everyone once.</p>` },
    { h: 'Network: private endpoints and firewalls', p: `
      <p>By default a storage account has a public endpoint protected by auth only. Tighten it in layers:</p>
      <ol>
        <li><b>Firewall</b>: set the default action to <i>Deny</i> and allow selected VNets (service endpoints) or IP ranges.</li>
        <li><b>Private endpoint</b>: a private IP in your VNet per sub-service (<code>blob</code>, <code>dfs</code>, <code>file</code>, <code>queue</code>, <code>table</code>). Use the private DNS zone <code>privatelink.blob.core.windows.net</code> so the normal name resolves to the private IP. Then turn public network access off.</li>
        <li><b>Minimum TLS 1.2</b> and "secure transfer required" (HTTPS only).</li>
      </ol>
      <p>Each sub-service needs its own private endpoint, and Data Lake accounts usually need both <code>blob</code> and <code>dfs</code>. A private endpoint costs about $7–8 a month plus data processed. See the private-access chapter for DNS details.</p>` },
    { h: 'Protect against mistakes: soft delete, versioning, immutability', p: `
      <table><tr><th>Feature</th><th>What it does</th></tr>
      <tr><td><b>Blob soft delete</b></td><td>Deleted or overwritten blobs stay recoverable for N days (7 by default, set 14–30). Costs storage for the retained data.</td></tr>
      <tr><td><b>Container soft delete</b></td><td>A deleted container can be restored for N days.</td></tr>
      <tr><td><b>Versioning</b></td><td>Every overwrite keeps the previous version. Pair with a lifecycle rule that deletes old versions, or cost grows silently.</td></tr>
      <tr><td><b>Point-in-time restore</b></td><td>Roll block blobs back to an earlier time. Needs versioning, change feed and soft delete.</td></tr>
      <tr><td><b>Immutability (WORM)</b></td><td>Time-based retention or legal hold: blobs cannot be modified or deleted until it ends, even by an owner. For compliance records.</td></tr>
      <tr><td><b>Resource lock</b></td><td><code>CanNotDelete</code> lock on the account stops deleting the account itself (not blobs).</td></tr></table>` },
    { h: 'Throughput, partitions and throttling', p: `
      <p>A standard account handles on the order of <b>20,000 requests per second</b> and tens of Gbps of ingress and egress (limits vary by region and can often be raised via a support request; always check the current "scalability targets" page). Inside the account, Blob spreads data over <b>partitions by blob name range</b>. A single blob handles roughly 500 requests/s and tens of MiB/s.</p>
      <p>If one name range gets too much traffic, you get <code>503 Server Busy</code> or <code>500 Operation Timeout</code> while the rest of the account is idle. The classic cause is <b>sequential names</b> such as <code>2026-12-11/10-15-01-0001.json</code>: every new write lands in the same range. Fix by putting a short hash first (<code>a3/2026-12-11/...</code>), spreading across containers or accounts.</p>
      <ul>
        <li>Azure SDKs retry <code>503</code> with exponential back-off by default. Do not add your own tight retry loop on top.</li>
        <li>Azure automatically splits hot ranges, but it takes minutes. Ramp traffic up gradually.</li>
        <li>Many tiny files are slow and expensive (cost is per operation). Batch small files into larger ones (Parquet, zip, append blob).</li>
        <li>For large transfers use <b>AzCopy</b> or SDK parallel block upload, not a single stream.</li>
      </ul>` },
    { h: 'What it really costs, and the egress trap', p: `
      <p>A bill has five parts: <b>capacity</b> (GB-month, per tier and redundancy), <b>operations</b> (per 10,000 reads/writes/lists; more expensive on cooler tiers), <b>data retrieval</b> (per GB for cool, cold, archive), <b>geo-replication transfer</b> (GRS) and <b>egress</b>.</p>
      <ul>
        <li><b>Ingress is free.</b> Reading within the same region to Azure services is free.</li>
        <li><b>Egress</b> to the internet or to another region is charged per GB after a small monthly free allowance (about 100 GB). Serving public downloads straight from Blob can cost more than the storage; put a CDN or Front Door in front.</li>
        <li><b>Listing</b> millions of blobs is an operation per page. Use blob inventory reports instead of listing in a loop.</li>
        <li><b>Early deletion</b> from cool/cold/archive before the minimum period is billed as if you had kept it.</li>
        <li>Data Lake (HNS) has slightly different operation prices, and rename/ACL operations are cheap and atomic.</li>
      </ul>` },
  ],
  terms: [
    ['Storage account', 'The top-level resource with a globally unique name, one redundancy setting, and endpoints for Blob, Files, Queues and Tables.'],
    ['Container', 'A folder-like grouping of blobs inside a storage account. Access policies and immutability can be applied here.'],
    ['Block blob', 'The normal blob type for files and objects, uploaded as blocks (up to roughly 190 TiB per blob).'],
    ['Hierarchical namespace (HNS)', 'The feature that turns Blob into Data Lake Gen2: real directories, atomic rename and ACLs.'],
    ['LRS / ZRS / GRS / GZRS', 'Local-, zone-, geo- and geo-zone-redundant storage. See the redundancy table.'],
    ['RA-GRS', 'Read-access geo-redundant storage: the secondary region can be read at <code>-secondary</code> endpoint at any time.'],
    ['Last Sync Time', 'Timestamp before which all primary writes are guaranteed to be on the secondary. Your potential data loss on failover.'],
    ['Account failover', 'Customer-initiated switch of the primary to the secondary region. May lose recent writes; the account becomes LRS afterwards.'],
    ['Access tier', 'Hot, cool, cold or archive: a per-blob trade-off between storage and access price.'],
    ['Rehydration', 'Copying or changing an archived blob back to an online tier. Takes hours.'],
    ['Lifecycle management', 'A policy that moves or deletes blobs automatically based on age or last access.'],
    ['SAS', 'Shared Access Signature: a signed URL granting limited access for a limited time.'],
    ['User delegation SAS', 'A SAS signed with Entra credentials instead of the account key. Safer; Blob only.'],
    ['Shared key', 'The account-wide access keys. Full control; best disabled.'],
    ['Private endpoint', 'A private IP inside your VNet that maps to one sub-service of the storage account.'],
    ['Immutable storage (WORM)', 'Write once, read many: blobs cannot be changed or deleted during a retention period.'],
  ],
  links: [
    ['Storage account overview', 'https://learn.microsoft.com/azure/storage/common/storage-account-overview'],
    ['Redundancy options', 'https://learn.microsoft.com/azure/storage/common/storage-redundancy'],
    ['Access tiers overview', 'https://learn.microsoft.com/azure/storage/blobs/access-tiers-overview'],
    ['Lifecycle management policies', 'https://learn.microsoft.com/azure/storage/blobs/lifecycle-management-overview'],
    ['Prevent Shared Key authorization', 'https://learn.microsoft.com/azure/storage/common/shared-key-authorization-prevent'],
    ['Performance and scalability checklist for Blob', 'https://learn.microsoft.com/azure/storage/blobs/storage-performance-checklist'],
    ['Data Lake Storage Gen2 introduction', 'https://learn.microsoft.com/azure/storage/blobs/data-lake-storage-introduction'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'ingest', title: 'Uploads, tiering and failover', vb: [360, 490],
      desc: 'An upload API writes invoices to Blob Storage (GRS). Blob raises an event to a processor, a lifecycle rule moves old files to cheaper tiers, and the data is copied asynchronously to the paired region where reports can read it (RA-GRS).',
      normal: 'Normal day: uploads are stored, replicated, processed through Event Grid and aged to cooler tiers.',
      zones: [{ label: 'Azure (Central India primary, South India secondary)', x: 8, y: 150, w: 344, h: 326, tone: 'net' }],
      nodes: [
        { id: 'up', label: 'Clients', sub: 'upload files', icon: '📤', x: 90, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'Browsers, mobile apps or partners uploading files.', how: ['Best: upload straight to Blob with a short-lived user delegation SAS so your API does not stream the bytes'], breaks: ['Long-lived SAS leaked in a URL'] } },
        { id: 'rpt', label: 'Reports', sub: 'read-only', icon: '📈', x: 270, y: 40, kind: 'source', rate: 0.6,
          info: { what: 'A read-only consumer that can tolerate slightly stale data and so reads from the secondary endpoint.', how: ['Uses <code>name-secondary.blob.core.windows.net</code> (RA-GRS)'], breaks: ['Expecting the newest file: the secondary can lag by minutes'] } },
        { id: 'api', label: 'Upload API', sub: 'issues SAS / writes', icon: '⚡', x: 90, y: 112, conc: 6, cap: 10, retries: 3, retryDelay: 1,
          info: { what: 'Authenticates the client and writes to Blob with its managed identity (or hands out a SAS).', how: ['Role: Storage Blob Data Contributor on the container', 'SDK retry policy: exponential back-off on 503 / 500'], breaks: ['Tight custom retry loops that make a 503 storm worse'], see: 'rbac-mi' } },
        { id: 'blobP', label: 'Blob · hot', sub: 'Central India · GRS', icon: '🪣', x: 90, y: 200, kind: 'store', conc: 2, cap: 3, maxWait: 1,
          info: { what: 'The primary account. Each partition (blob name range) has its own throughput limit; when too much hits one range the service answers 503 Server Busy.', how: ['Soft delete 14 days + versioning on', 'Private endpoint, shared key disabled'], cost: 'Hot LRS about $0.02 per GB-month in India; GRS roughly doubles capacity cost.', breaks: ['Sequential blob names → one hot partition', 'Sudden 10× ramp before the service splits the range'], see: 'private-access' } },
        { id: 'blobS', label: 'Secondary', sub: 'South India · read', icon: '🛰️', x: 270, y: 200, kind: 'store', conc: 4, cap: 8,
          info: { what: 'The geo-replica in the paired region. Read-only until you fail over.', how: ['Async copy: Last Sync Time shows the lag', 'Failover is a customer decision: <code>az storage account failover</code>'], breaks: ['Failing over loses writes after Last Sync Time'], see: 'ha-dr' } },
        { id: 'eg', label: 'Event Grid', sub: 'BlobCreated', icon: '⚡', x: 90, y: 282, conc: 20, cap: 40,
          info: { what: 'Pushes a small BlobCreated event (URL, not the file) to the processor.', how: ['Filter on subject prefix <code>/blobServices/default/containers/uploads/</code>', 'Dead-letter to a blob container'], cost: 'about $0.60 per million operations.', see: 'messaging' } },
        { id: 'fn', label: 'Processor', sub: 'Function', icon: 'ƒ', x: 90, y: 360, conc: 3, cap: 3.5,
          info: { what: 'Reads the new blob with its managed identity, extracts data and writes a row.', how: ['Idempotent: the same event may arrive twice'], see: 'functions' } },
        { id: 'db', label: 'Results DB', sub: 'SQL / Cosmos', icon: '🗄️', x: 90, y: 435, kind: 'store', conc: 8, cap: 20, info: { what: 'Where extracted metadata lands.', see: 'sql' } },
        { id: 'life', label: 'Lifecycle', sub: 'daily policy', icon: '🧹', x: 270, y: 282, conc: 4, cap: 6,
          info: { what: 'A management policy evaluated about once a day. It moves blobs to cooler tiers by age and deletes old versions.', how: ['30 d → cool, 90 d → cold, 180 d → archive, 7 y → delete'], breaks: ['A rule that archives data you still read: rehydration delays and fees'] } },
        { id: 'cool', label: 'Cool / Archive', sub: 'cheap, slow', icon: '❄️', x: 270, y: 360, kind: 'store', conc: 6, cap: 12,
          info: { what: 'The cheap long-term shelf.', cost: 'Cool about half of hot; archive a few percent of hot but archived blobs are offline.', breaks: ['Early deletion fee before 30/90/180 days'] } },
      ],
      links: [
        { from: 'up', to: 'api', label: 'HTTPS' },
        { from: 'api', to: 'blobP', label: 'PutBlob', sync: true },
        { from: 'blobP', to: 'blobS', label: 'async copy', dash: true },
        { from: 'rpt', to: 'blobS', label: 'RA-GRS read' },
        { from: 'blobP', to: 'eg', label: 'event' },
        { from: 'eg', to: 'fn' },
        { from: 'fn', to: 'db' },
        { from: 'blobP', to: 'life', dash: true, label: 'policy', bend: 0 },
        { from: 'life', to: 'cool', label: 'tier down' },
      ],
      scenarios: [
        { id: 'region', label: 'Primary region down', down: ['blobP'], desc: '<b>The primary region is unavailable.</b> Writes fail (red ✕ after the SDK retries) until you <b>fail over</b> the account, which takes a decision and some time and can lose writes after the Last Sync Time. Meanwhile <b>Reports keep reading</b> from the RA-GRS secondary, which is why you read secondaries for non-critical reads.' },
        { id: 'hot', label: 'Hot partition 503', load: 5, desc: '<b>Upload burst ×5 on sequential names.</b> One partition cannot absorb it: the service answers <code>503 ServerBusy</code> (throttled), the SDK retries with back-off (amber) and some writes still fail. Fix: hash prefix, ramp gradually, smaller bursts, scale out across accounts.' },
        { id: 'proc', label: 'Processor slow', slow: { fn: 0.15 }, desc: '<b>The processor is slow.</b> Uploads are still safe in Blob; Event Grid retries delivery and the Function backs up. Storage is the durable buffer, so nothing is lost, only delayed.' },
        { id: 'busy', label: 'Upload burst ×3', load: 3, desc: '<b>A 3× rush.</b> Even this already exceeds what one partition takes, so you see amber retries and a few failures. Compare with the ×5 case: the SDK retry/back-off absorbs small bursts, not large ones.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'A file from upload to cold storage', diagram: 'ingest',
      steps: [
        { t: 'Client asks for permission', links: ['up>api'], d: '<p>The client calls the API over HTTPS. The API checks the user and either writes the file itself or returns a <b>user delegation SAS</b> URL valid for 10–15 minutes and limited to one blob path and the <i>create/write</i> permission.</p>', tip: 'Direct-to-blob upload keeps large bytes off your web tier and saves compute.' },
        { t: 'The write hits the primary', links: ['api>blobP'], d: '<p>A <code>PUT Blob</code> (or Put Block + Put Block List for large files) goes to the primary endpoint. With ZRS/GZRS the service returns success only after the data is stored in all zones of the primary region.</p>' },
        { t: 'Async copy to the paired region', links: ['blobP>blobS'], d: '<p>With GRS the data is copied to the secondary region <b>after</b> the write is acknowledged. That is why failover can lose recent data. Watch the <code>Last Sync Time</code> property.</p>', warn: 'There is no synchronous cross-region option for storage accounts. Need zero data loss across regions? Write twice at the app level.' },
        { t: 'Event Grid raises BlobCreated', links: ['blobP>eg', 'eg>fn'], d: '<p>The storage account is the event source. The event carries the blob URL and metadata. Event Grid retries delivery with back-off if the Function is down.</p>' },
        { t: 'The processor reads and records', links: ['fn>db'], d: '<p>The Function reads the blob with its managed identity and writes one row. If the same event arrives twice, the upsert makes it harmless.</p>' },
        { t: 'Lifecycle moves the file as it ages', links: ['blobP>life', 'life>cool'], d: '<p>Once a day the policy engine checks the rules. After 30 days without modification the blob moves to cool, after 90 to cold, after 180 to archive. Tier changes happen in the background; they cost a write-class operation per blob.</p>', tip: 'Rules can be scoped by prefix, so <code>uploads/</code> ages and <code>exports/</code> is deleted after 30 days.' },
      ],
    },
    {
      title: 'Regional outage: what you can and cannot do', diagram: 'ingest',
      steps: [
        { t: 'The primary region degrades', nodes: ['blobP'], d: '<p>Requests to the primary endpoint time out or return 5xx. SDK retry policies back off. Your monitoring shows availability falling.</p>' },
        { t: 'Reads continue from the secondary (RA-GRS)', links: ['rpt>blobS'], d: '<p>Clients that implement <b>secondary-host retry</b> (built into SDKs) read the possibly stale replica. Writes are not possible there.</p>' },
        { t: 'Decide: wait or fail over', nodes: ['blobS'], d: '<p>Check <b>Last Sync Time</b> and the Azure status page. Failover can lose writes made after that time and takes a while (often an hour or so). Waiting is correct for short outages; failing over is a business decision.</p>', warn: 'Failover is not a cheap "test button". The account becomes LRS in the new region and needs time to re-replicate.' },
        { t: 'Fail over, repoint, recover', links: ['api>blobP'], d: '<p>Run <code>az storage account failover</code>. The endpoint names stay the same, so apps usually need no config change. Afterwards re-enable GRS/GZRS, reconcile data written during the gap and rehearse this at least once a year.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Choose the <b>redundancy</b> first, then let <b>lifecycle rules</b> choose the tier. Prices are approximate pay-as-you-go ratios for hot capacity; compare them in the calculator.',
    cols: ['', 'LRS', 'ZRS', 'GRS', 'GZRS', 'RA-GZRS'],
    rows: [
      ['Copies', '3, one datacenter', '3, across zones', '3 + 3 (two regions)', '3 across zones + 3', 'Same as GZRS'],
      ['Survives zone loss', 'No', 'Yes', 'No (until failover)', 'Yes', 'Yes'],
      ['Survives region loss', 'No', 'No', 'After failover', 'After failover', 'Reads continue, writes after failover'],
      ['Durability (design)', '11 nines', '12 nines', '16 nines', '16 nines', '16 nines'],
      ['Capacity price', '1× (base)', 'about 1.25×', 'about 2×', 'about 2.2×', 'about 2.4×'],
      ['Possible data loss on region failover', 'n/a', 'n/a', 'Writes after Last Sync Time', 'Same', 'Same'],
      ['Typical use', 'Dev, re-creatable', 'Production default', 'Cost-conscious DR', 'Critical production', 'Critical + stale-read tolerant'],
    ],
    best: [
      { name: 'LRS', when: 'Test data, temporary files, or data you can rebuild from another system.' },
      { name: 'ZRS', when: 'Production data in a zone-enabled region where a regional disaster is covered by other means (backups elsewhere). A very good default.' },
      { name: 'GZRS', when: 'Data you cannot lose and cannot rebuild, with a documented regional recovery plan.' },
      { name: 'Hot + lifecycle to cool/archive', when: 'Logs, exports, invoices and anything whose access drops sharply with age.' },
      { name: 'Data Lake Gen2 (HNS)', when: 'The data will be processed by Spark, ADF, Synapse or Fabric and you want folders, ACLs and atomic renames.' },
    ],
  },
  decide: {
    title: 'Which storage design?', start: 'q1',
    nodes: {
      q1: { q: 'What shape is the data?', a: [['Files / objects (images, PDFs, backups, exports)', 'q2'], ['A drive letter / SMB share for an existing app', 'rFiles'], ['Small background messages', 'rQueue'], ['Rows I query by key or filter', 'rDb']] },
      q2: { q: 'Will analytics engines (Spark, ADF, Fabric) process this data?', a: [['Yes', 'rLake'], ['No, plain app storage', 'q3']] },
      q3: { q: 'Would losing the whole region for hours be acceptable?', a: [['Yes, I can rebuild or wait', 'rZrs'], ['No, it must survive a regional disaster', 'rGzrs']] },
      rFiles: { r: 'Azure Files (Premium for databases / latency, Standard for general shares)', why: 'Managed SMB/NFS. Add Azure File Sync if you need a cache on-premises.' },
      rQueue: { r: 'Storage queue or Service Bus', why: 'Storage queue for cheap simple jobs; Service Bus when you need topics, sessions, DLQ. See the messaging chapter.' },
      rDb: { r: 'Azure SQL or Cosmos DB', why: 'Tables are fine for trivial key lookups, but a database gives indexes, transactions and queries.' },
      rLake: { r: 'Storage account with hierarchical namespace (Data Lake Gen2), ZRS or GZRS', why: 'Real folders, ACLs and atomic rename make pipelines faster and safer. Use bronze/silver/gold folders.' },
      rZrs: { r: 'StorageV2, ZRS, hot with lifecycle rules', why: 'Cheapest zone-resilient setup. Add soft delete, versioning and a private endpoint.' },
      rGzrs: { r: 'StorageV2, GZRS (or RA-GZRS), hot with lifecycle rules', why: 'Zone and region protection. Document the failover decision and rehearse it.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monthly storage cost for the same data under four strategies. Prices are approximate list prices for Central India in USD and vary by region, so edit them. Retrieval fees for cooler tiers are not included; they matter only if you read old data a lot.',
    inputs: [
      { id: 'gb', label: 'Data stored', min: 100, max: 1000000, val: 10000, log: true, unit: 'GB' },
      { id: 'hot', label: 'Share that stays hot (recent data)', min: 5, max: 100, val: 15, unit: '%' },
      { id: 'wr', label: 'Write operations', min: 0.1, max: 500, val: 5, log: true, unit: 'million/month' },
      { id: 'rd', label: 'Read operations', min: 0.1, max: 2000, val: 20, log: true, unit: 'million/month' },
      { id: 'eg', label: 'Data served to internet', min: 0, max: 100000, val: 500, unit: 'GB/month' },
    ],
    plans: [
      { name: 'All hot, LRS', note: 'simplest, cheapest redundancy', items: [
        { label: 'Hot capacity', unit: 'GB-month', price: 0.02, qty: v => v.gb },
        { label: 'Write operations', unit: 'million', price: 5.5, qty: v => v.wr },
        { label: 'Read operations', unit: 'million', price: 0.44, qty: v => v.rd },
        { label: 'Egress above 100 GB', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.eg - 100) },
      ] },
      { name: 'All hot, GZRS', note: 'zone + region protection, no tiering', items: [
        { label: 'Hot capacity (GZRS about 2.2×)', unit: 'GB-month', price: 0.044, qty: v => v.gb },
        { label: 'Write operations (about 2×)', unit: 'million', price: 11, qty: v => v.wr },
        { label: 'Read operations', unit: 'million', price: 0.44, qty: v => v.rd },
        { label: 'Egress above 100 GB', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.eg - 100) },
      ] },
      { name: 'Lifecycle: hot + cool, ZRS', note: 'old data on cool', items: [
        { label: 'Hot capacity (ZRS about 1.25×)', unit: 'GB-month', price: 0.025, qty: v => v.gb * v.hot / 100 },
        { label: 'Cool capacity (ZRS)', unit: 'GB-month', price: 0.0145, qty: v => v.gb * (1 - v.hot / 100) },
        { label: 'Write operations', unit: 'million', price: 6.9, qty: v => v.wr },
        { label: 'Read operations', unit: 'million', price: 0.55, qty: v => v.rd },
        { label: 'Egress above 100 GB', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.eg - 100) },
      ] },
      { name: 'Lifecycle: hot + cool + archive, GZRS', note: 'old data archived (offline)', items: [
        { label: 'Hot capacity (GZRS)', unit: 'GB-month', price: 0.044, qty: v => v.gb * v.hot / 100 },
        { label: 'Cool capacity (30% of old data)', unit: 'GB-month', price: 0.025, qty: v => v.gb * (1 - v.hot / 100) * 0.3 },
        { label: 'Archive capacity (70% of old data)', note: 'offline, rehydrate to read', unit: 'GB-month', price: 0.003, qty: v => v.gb * (1 - v.hot / 100) * 0.7 },
        { label: 'Write operations (about 2×)', unit: 'million', price: 11, qty: v => v.wr },
        { label: 'Read operations', unit: 'million', price: 0.44, qty: v => v.rd },
        { label: 'Egress above 100 GB', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.eg - 100) },
      ] },
    ],
    tips: [
      'Lifecycle rules are the single biggest saver for logs, exports and invoices. Start with: 30 days cool, 180 days archive or delete.',
      'Do not archive data you read monthly. Archive suits compliance copies you hope never to open.',
      'Delete old <b>versions</b> and soft-deleted data with lifecycle rules, or versioning silently doubles the bill.',
      'Merge millions of tiny files. Operations cost more than capacity for small-object workloads.',
      'Serve public downloads through a CDN or Front Door: cheaper egress and cache hits do not even touch storage.',
      'Use reservations (1 or 3 year capacity commitment) when you store 100 TB or more and the size is predictable.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build a production-style storage account for invoice uploads: zone and geo redundant, no keys, no public access, private endpoint, soft delete, versioning and lifecycle tiering, with an event to a processor.',
    arch: 'Account <code>stcontosoinv01</code> (GZRS) → container <code>uploads</code> → lifecycle (30/90/180 days) → BlobCreated event to a Function. Apps use managed identity; shared key disabled.',
    steps: [
      { t: 'Create the account with safe defaults', d: 'StorageV2, GZRS, TLS 1.2, no public blob access and <b>no shared key</b>. Account names are lowercase letters and digits only.',
        portal: '1. Portal → Create a resource → <b>Storage account</b>.\n2. Basics: pick the resource group, a unique name, region <b>Central India</b>, performance <b>Standard</b>, redundancy <b>GZRS</b>.\n3. Advanced: untick <b>Allow storage account key access</b>, untick <b>Allow anonymous access</b>, minimum TLS <b>1.2</b>. Enable hierarchical namespace only if this is a data lake.\n4. Review + create.',
        cli: `az group create -n rg-inv-prod -l centralindia
az storage account create -n stcontosoinv01 -g rg-inv-prod -l centralindia \\
  --sku Standard_GZRS --kind StorageV2 --min-tls-version TLS1_2 \\
  --allow-blob-public-access false --allow-shared-key-access false \\
  --default-action Deny
az storage container create --account-name stcontosoinv01 -n uploads --auth-mode login`,
        bicep: `param location string = resourceGroup().location

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stcontosoinv01'
  location: location
  sku: { name: 'Standard_GZRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}` },
      { t: 'Turn on data protection', d: 'Soft delete and versioning protect against mistakes; a container is created for uploads.',
        portal: '1. Storage account → <b>Data management → Data protection</b>.\n2. Enable <b>soft delete for blobs</b> (14 days) and <b>containers</b> (14 days).\n3. Enable <b>Versioning</b>.',
        cli: `az storage account blob-service-properties update -n stcontosoinv01 -g rg-inv-prod \\
  --enable-delete-retention true --delete-retention-days 14 \\
  --enable-container-delete-retention true --container-delete-retention-days 14 \\
  --enable-versioning true`,
        bicep: `resource blobSvc 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: st
  name: 'default'
  properties: {
    deleteRetentionPolicy: { enabled: true, days: 14 }
    containerDeleteRetentionPolicy: { enabled: true, days: 14 }
    isVersioningEnabled: true
  }
}

resource uploads 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobSvc
  name: 'uploads'
}` },
      { t: 'Add the lifecycle policy', d: 'Age data to cheaper tiers and clean old versions.',
        portal: '1. Storage account → <b>Data management → Lifecycle management → Add a rule</b>.\n2. Name <code>age-uploads</code>, scope: limit with filters, blob prefix <code>uploads/</code>.\n3. Base blobs: move to cool after 30 days, cold after 90, archive after 180, delete after 2555 days.\n4. Versions: delete after 60 days.',
        cli: `cat > policy.json <<'EOF'
{ "rules": [ { "name": "age-uploads", "enabled": true, "type": "Lifecycle",
  "definition": {
    "filters": { "blobTypes": ["blockBlob"], "prefixMatch": ["uploads/"] },
    "actions": {
      "baseBlob": {
        "tierToCool":    { "daysAfterModificationGreaterThan": 30 },
        "tierToCold":    { "daysAfterModificationGreaterThan": 90 },
        "tierToArchive": { "daysAfterModificationGreaterThan": 180 },
        "delete":        { "daysAfterModificationGreaterThan": 2555 } },
      "version": { "delete": { "daysAfterCreationGreaterThan": 60 } } } } } ] }
EOF
az storage account management-policy create --account-name stcontosoinv01 \\
  -g rg-inv-prod --policy @policy.json`,
        bicep: `resource lifecycle 'Microsoft.Storage/storageAccounts/managementPolicies@2023-05-01' = {
  parent: st
  name: 'default'
  properties: {
    policy: {
      rules: [
        {
          name: 'age-uploads'
          enabled: true
          type: 'Lifecycle'
          definition: {
            filters: { blobTypes: [ 'blockBlob' ], prefixMatch: [ 'uploads/' ] }
            actions: {
              baseBlob: {
                tierToCool: { daysAfterModificationGreaterThan: 30 }
                tierToCold: { daysAfterModificationGreaterThan: 90 }
                tierToArchive: { daysAfterModificationGreaterThan: 180 }
                delete: { daysAfterModificationGreaterThan: 2555 }
              }
              version: { delete: { daysAfterCreationGreaterThan: 60 } }
            }
          }
        }
      ]
    }
  }
}` },
      { t: 'Give apps identity-based access', d: 'The upload API gets <i>Storage Blob Data Contributor</i> on the container; the processor gets <i>Reader</i>. No keys anywhere.',
        portal: '1. Container <code>uploads</code> → <b>Access control (IAM) → Add role assignment</b>.\n2. Role <b>Storage Blob Data Contributor</b> → Managed identity → the upload API app.\n3. Repeat with <b>Storage Blob Data Reader</b> for the processor.',
        cli: `SCOPE=$(az storage account show -n stcontosoinv01 -g rg-inv-prod --query id -o tsv)/blobServices/default/containers/uploads
API_PID=$(az webapp identity assign -g rg-inv-prod -n app-inv-api --query principalId -o tsv)
az role assignment create --assignee-object-id $API_PID --assignee-principal-type ServicePrincipal \\
  --role "Storage Blob Data Contributor" --scope $SCOPE`,
        code: `# pip install azure-storage-blob azure-identity
from datetime import datetime, timedelta, timezone
from azure.identity import DefaultAzureCredential
from azure.storage.blob import BlobServiceClient, BlobSasPermissions, generate_blob_sas

ACCOUNT = 'stcontosoinv01'
svc = BlobServiceClient(f'https://{ACCOUNT}.blob.core.windows.net', credential=DefaultAzureCredential())

# 1) server-side upload with managed identity (SDK retries 503 with back-off)
svc.get_blob_client('uploads', 'a3/2026-12-11/inv-0001.pdf').upload_blob(open('inv.pdf', 'rb'), overwrite=True)

# 2) short-lived user delegation SAS so the browser uploads directly
start, expiry = datetime.now(timezone.utc), datetime.now(timezone.utc) + timedelta(minutes=10)
key = svc.get_user_delegation_key(start, expiry)
sas = generate_blob_sas(ACCOUNT, 'uploads', 'a3/2026-12-11/inv-0002.pdf', user_delegation_key=key,
                        permission=BlobSasPermissions(create=True, write=True), expiry=expiry)
print(f'https://{ACCOUNT}.blob.core.windows.net/uploads/a3/2026-12-11/inv-0002.pdf?{sas}')` },
      { t: 'Private endpoint and DNS', d: 'Create a private endpoint for the <code>blob</code> sub-resource and link the private DNS zone to your VNet.',
        portal: '1. Storage account → <b>Security + networking → Networking → Private endpoint connections → + Private endpoint</b>.\n2. Target sub-resource <b>blob</b>, choose the VNet and subnet.\n3. Accept <b>Integrate with private DNS zone</b> (<code>privatelink.blob.core.windows.net</code>).\n4. Back in Networking, set public network access to <b>Disabled</b>.',
        cli: `ST_ID=$(az storage account show -n stcontosoinv01 -g rg-inv-prod --query id -o tsv)
az network private-endpoint create -g rg-inv-prod -n pe-inv-blob -l centralindia \\
  --vnet-name vnet-app --subnet snet-pe --private-connection-resource-id $ST_ID \\
  --group-id blob --connection-name inv-blob
az network private-dns zone create -g rg-inv-prod -n privatelink.blob.core.windows.net
az network private-dns link vnet create -g rg-inv-prod -z privatelink.blob.core.windows.net \\
  -n link-app --virtual-network vnet-app --registration-enabled false
az network private-endpoint dns-zone-group create -g rg-inv-prod --endpoint-name pe-inv-blob \\
  -n default --private-dns-zone privatelink.blob.core.windows.net --zone-name blob` },
      { t: 'Event to a processor and alerts', d: 'Send BlobCreated events to a Function and alert on availability and throttling.',
        cli: `az eventgrid system-topic create -g rg-inv-prod -n evgt-inv --location centralindia \\
  --topic-type microsoft.storage.storageaccounts --source $ST_ID
FN_ID=$(az functionapp function show -g rg-inv-prod -n func-inv-proc --function-name onBlob --query id -o tsv)
az eventgrid system-topic event-subscription create -g rg-inv-prod --system-topic-name evgt-inv \\
  -n on-upload --endpoint-type azurefunction --endpoint $FN_ID \\
  --included-event-types Microsoft.Storage.BlobCreated \\
  --subject-begins-with /blobServices/default/containers/uploads/

az monitor metrics alert create -g rg-inv-prod -n st-availability --scopes $ST_ID \\
  --condition "avg Availability < 99" --window-size 5m --evaluation-frequency 5m \\
  --action <action-group-id>` },
    ],
    verify: [
      'Upload a file with your user (after granting yourself Storage Blob Data Contributor): it works. With an old account key: it is rejected.',
      'From a machine outside the VNet, <code>nslookup stcontosoinv01.blob.core.windows.net</code> resolves privately only inside the VNet; the public access attempt fails with 403.',
      'Delete a blob and restore it with soft delete; overwrite one and list its versions.',
      'Portal → Lifecycle management shows the rule; after a day a test blob dated 31+ days ago shows tier Cool.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Account key in a config file', symptom: 'A key shows up in a repo or a security scan, and cannot be tied to any user in audit logs.', cause: 'Keys are full-control and shared by everyone who copied them.', fix: 'Managed identity + RBAC, user delegation SAS, disable shared key, rotate the keys once after migrating.' },
    { t: '503 ServerBusy on one range', symptom: 'Intermittent 503/timeouts while account-level metrics look low.', cause: 'Sequential blob names or all traffic on one container prefix create a hot partition.', fix: 'Hash prefix, ramp up gradually, rely on SDK exponential back-off, spread across accounts only if truly needed.' },
    { t: 'GRS mistaken for backup', symptom: 'A bad script deleted data and it was gone from both regions.', cause: 'Replication copies deletes and overwrites too.', fix: 'Soft delete, versioning, point-in-time restore, immutability and (for critical data) a separate backup copy.' },
    { t: 'Failing over without checking Last Sync Time', symptom: 'After failover recent files are missing.', cause: 'Geo-replication is asynchronous.', fix: 'Know your RPO. Check the sync time, reconcile after failover and keep source events replayable.' },
    { t: 'Archive tier surprise', symptom: 'Reads fail with "blob is archived" or a bill spikes with retrieval fees.', cause: 'Lifecycle moved data that is still used, or a job reads the whole container.', fix: 'Base rules on last access time, exclude hot prefixes, test rules on a copy and plan rehydration (hours).' },
    { t: 'Versioning without cleanup', symptom: 'Capacity and cost double with no new data.', cause: 'Every overwrite keeps a full old version forever.', fix: 'Lifecycle rule that deletes versions after N days; avoid rewriting large blobs in place.' },
    { t: 'Owner role but 403 on blobs', symptom: 'A subscription Owner gets AuthorizationPermissionMismatch.', cause: 'Control-plane roles do not grant data-plane access.', fix: 'Assign Storage Blob Data Reader/Contributor, and wait a few minutes for propagation.' },
    { t: 'Private endpoint but public DNS answers', symptom: 'Connections time out or still go public after adding the private endpoint.', cause: 'Private DNS zone not linked to the VNet, or on-premises DNS does not forward the zone.', fix: 'Link <code>privatelink.blob.core.windows.net</code> to every VNet; add conditional forwarders for on-prem; test with nslookup.' },
    { t: 'Millions of tiny files', symptom: 'Slow jobs and operation charges larger than capacity charges.', cause: 'Per-operation billing and per-request latency dominate.', fix: 'Batch into Parquet, archives or append blobs; use blob inventory instead of listing.' },
  ],

  checklist: [
    'StorageV2 account, redundancy chosen against the real recovery need (ZRS default, GZRS for critical).',
    'Shared key access disabled; apps use managed identity and Storage Blob Data roles; SAS only user-delegation and short-lived.',
    'Anonymous public access disabled; TLS 1.2 minimum; HTTPS only.',
    'Private endpoint(s) with DNS tested from every network that needs access; public network access off or firewall default Deny.',
    'Soft delete (blobs and containers), versioning and a version-cleanup rule are enabled.',
    'Lifecycle policy exists and is scoped by prefix; archive used only for data you will not read.',
    'Alerts on availability, throttling (ServerBusy / transactions) and capacity growth; diagnostic logs sent to Log Analytics.',
    'Blob names spread to avoid hot ranges; retries use SDK back-off.',
    'Failover procedure written and rehearsed; RPO (Last Sync Time) understood by the business.',
  ],
  quiz: [
    { q: 'What does GRS protect you from?', a: ['A user deleting a blob by mistake', 'Loss of the whole primary region (after failover)', 'Slow reads', 'Throttling'], c: 1, why: 'GRS keeps an asynchronous copy in the paired region. It replicates deletes too, so it is not a backup.' },
    { q: 'Which authentication should new apps use against Blob Storage?', a: ['Account key in app settings', 'Anonymous access', 'Managed identity with a Storage Blob Data role', 'A SAS valid for one year'], c: 2, why: 'Entra ID with RBAC leaves no secret to leak and is auditable per identity.' },
    { q: 'You get intermittent 503 ServerBusy when uploading files named by timestamp. Most likely cause?', a: ['The account is full', 'A hot partition caused by sequential names', 'Soft delete is on', 'Archive tier'], c: 1, why: 'Sequential names land in one partition range. Add a hash prefix and let the SDK back off.' },
    { q: 'What is the minimum time an archived blob should stay to avoid early deletion fees?', a: ['1 day', '30 days', '90 days', '180 days'], c: 3, why: 'Archive has a 180-day minimum; cool is 30 and cold is 90.' },
    { q: 'A subscription Owner cannot read blobs. Why?', a: ['Owner expired', 'Owner is a control-plane role without data access', 'Blobs are encrypted', 'Soft delete'], c: 1, why: 'Data-plane roles such as Storage Blob Data Reader are required.' },
    { q: 'Which gives a browser a time-limited upload link without exposing the account key?', a: ['Account SAS signed with key 1', 'User delegation SAS', 'Public container', 'Shared key in JavaScript'], c: 1, why: 'A user delegation SAS is signed by Entra credentials and can be short-lived and tightly scoped.' },
    { q: 'What is the data-loss risk when failing over a GRS account?', a: ['None, replication is synchronous', 'Writes made after Last Sync Time may be lost', 'All data is lost', 'Only reads are lost'], c: 1, why: 'Geo-replication is asynchronous. Check Last Sync Time first.' },
  ],
});

BOOK.add({
  id: 'sql', part: 8, order: 2, icon: '🗄️', minutes: 40,
  title: 'Azure SQL',
  tagline: 'SQL Database, Managed Instance or SQL on a VM: sizing, failover groups, retries and slow-query basics.',
  summary: 'Azure offers SQL Server in three shapes: <b>Azure SQL Database</b> (fully managed, one database at a time), <b>SQL Managed Instance</b> (a managed, nearly 100% SQL Server instance inside your VNet) and <b>SQL Server on a VM</b> (you run everything). For most new apps SQL Database is the right start. The real-world problems are not creating it, but <b>connections, transient errors, throttling and slow queries</b>.',
  analogy: 'A database is a <b>restaurant kitchen</b>. The tier is the size of the kitchen (cooks and stoves). Connection pooling is a fixed set of waiters carrying orders in and out: too few and customers queue, too many and they crowd the pass. A failover group is a <b>second kitchen in another city</b> that copies every order a few seconds late and can take over when the first one burns down.',
  points: [
    'Start with <b>Azure SQL Database</b>. Choose <b>Managed Instance</b> only for features DB does not have (SQL Agent, cross-database queries, linked servers, CLR…). Use <b>SQL on VM</b> only for what neither supports.',
    '<b>vCore</b> model for new work (clear CPU/memory, serverless option, Azure Hybrid Benefit). <b>DTU</b> is a simple bundle that is fine for small, steady databases.',
    '<b>General Purpose</b> = remote storage, cheapest. <b>Business Critical</b> = local SSD + built-in readable replica, lowest latency. <b>Hyperscale</b> = very large (to 128 TB), fast backups, scale-out replicas.',
    '<b>Serverless</b> scales CPU automatically and can <b>auto-pause</b>, great for dev and spiky apps. The first connection after a pause fails or waits while it resumes: retry.',
    'Every cloud database throws <b>transient errors</b>. Use a retry policy with back-off and a <b>connection pool</b>; never open a connection per request without pooling.',
    '<b>Failover groups</b> give two stable DNS names (read-write and read-only) that follow the primary across regions. RPO is seconds, but failover is not instant, and it is asynchronous.',
    'Use <b>Entra ID authentication</b> with managed identity, plus a <b>private endpoint</b>. Avoid SQL logins with passwords in configuration.',
    'Slow? Look at <b>Query Store</b>, missing indexes and <b>blocking</b> before you buy a bigger tier.',
  ],
  read: [
    { h: 'Three ways to run SQL Server on Azure', p: `
      <table><tr><th></th><th>SQL Database</th><th>SQL Managed Instance</th><th>SQL Server on VM</th></tr>
      <tr><td>You manage</td><td>Schema, queries, indexes</td><td>Plus instance-level settings, jobs</td><td>Everything: OS, patching, backups, HA</td></tr>
      <tr><td>Compatibility</td><td>High; no SQL Agent, no cross-DB queries (use elastic query)</td><td>Near 100% (SQL Agent, linked servers, CLR, cross-DB, Service Broker)</td><td>100%, any version/feature</td></tr>
      <tr><td>Network</td><td>Public endpoint or private endpoint</td><td>Lives <b>inside your VNet</b> subnet (needs a dedicated subnet)</td><td>Your VNet</td></tr>
      <tr><td>HA / backups</td><td>Built in, automatic</td><td>Built in, automatic</td><td>You build (Always On, backups to Blob)</td></tr>
      <tr><td>Create time</td><td>Seconds to minutes</td><td>Hours for the first instance</td><td>Minutes</td></tr>
      <tr><td>Typical use</td><td>New and modern apps, SaaS, many small DBs</td><td>Migrating existing SQL Server apps with minimal change</td><td>Unsupported versions or features, third-party apps with OS needs</td></tr></table>` },
    { h: 'Purchasing model and service tier', p: `
      <p><b>DTU</b> (Basic, Standard S0–S12, Premium P1–P15): one blended unit of CPU, memory and IO. Easy, fixed price, but you cannot see or tune the parts. When CPU or IO hits the tier limit queries simply get slower (throttled).</p>
      <p><b>vCore</b>: you choose CPU count, memory comes with it, storage is billed separately. Three tiers:</p>
      <table><tr><th>Tier</th><th>Architecture</th><th>Pick when</th></tr>
      <tr><td><b>General Purpose</b></td><td>Compute separated from remote storage, a few ms of IO latency, one replica plus fast restart</td><td>Most business apps. Serverless available</td></tr>
      <tr><td><b>Business Critical</b></td><td>Local SSD, Always On with 3 replicas, one <b>readable secondary included free</b> (read scale-out)</td><td>Low IO latency, heavy OLTP, offload reporting without extra cost</td></tr>
      <tr><td><b>Hyperscale</b></td><td>Distributed page servers, up to 128 TB, near-instant backups and restores, named/HA replicas</td><td>Large or fast-growing databases, need quick scale and restore</td></tr></table>
      <p><b>Zone redundancy</b> is an option on GP, BC and Hyperscale in regions with zones: replicas spread across zones so a datacenter failure is invisible.</p>
      <p><b>Serverless</b> (General Purpose and Hyperscale): you set min and max vCores. It scales between them within seconds, bills per second for compute used, and can <b>auto-pause</b> after an idle delay (minimum around 15 minutes) so you pay for storage only. Resume takes about a minute, during which connections fail with a transient error. Never enable auto-pause on a database with a 24x7 caller that cannot retry.</p>
      <p><b>Elastic pools</b> share one vCore/eDTU budget between many databases. Ideal for SaaS with a database per tenant: each tenant is idle most of the time, the pool is sized for the combined peak.</p>` },
    { h: 'Connections: pooling and transient faults', p: `
      <p>Opening a SQL connection involves DNS, TCP, TLS and login: tens of milliseconds and real server work. <b>Connection pooling</b> (on by default in ADO.NET, JDBC pools, SQLAlchemy, pyodbc with ODBC pooling) reuses open connections. Remember three things:</p>
      <ul>
        <li>The default <b>Max Pool Size is 100 per connection string per process</b>. 20 app instances x 100 = 2,000 possible connections. Each database tier has a maximum number of concurrent workers and sessions; exceed it and you get errors <code>10928/10929</code> or login failures.</li>
        <li>Always <b>close/dispose</b> connections quickly (use <code>using</code> / context managers). A leaked connection means a drained pool, and then "timeout expired: all pooled connections were in use".</li>
        <li>Keep transactions short and do not hold a connection while calling slow external APIs.</li>
      </ul>
      <p><b>Transient errors</b> are normal during failovers, scale operations, auto-pause resume and planned maintenance. Typical numbers: <code>40613</code> (database not currently available), <code>40501</code> (service busy), <code>40197</code>, <code>49918-49920</code> (not enough resources), <code>10928/10929</code> (resource limit), <code>4060</code>. Handle them with <b>retry + exponential back-off + jitter</b>, a small number of attempts (3–5), and only retry safe or idempotent operations. Modern drivers (Microsoft.Data.SqlClient 5.x with configurable retry logic) and libraries like Polly help.</p>
      <p>Connection policy: inside Azure the default is <b>Redirect</b> (client connects straight to the node, needs ports 11000–11999 open too); from outside Azure it is <b>Proxy</b> via the gateway on port 1433. Firewalls on a private network must allow the right ports.</p>` },
    { h: 'High availability and disaster recovery', p: `
      <ul>
        <li><b>Built-in HA</b> inside a region (99.99% SLA; zone redundancy raises resilience). Failures are handled automatically and look like a short transient error.</li>
        <li><b>Automatic backups</b>: full weekly, differential every 12 or 24 hours, log every 5–10 minutes. <b>Point-in-time restore (PITR)</b> to any second within retention (1–35 days, default 7). Restore always creates a <b>new</b> database. <b>Long-term retention (LTR)</b> keeps weekly/monthly/yearly copies up to 10 years. Backup storage redundancy: LRS, ZRS, GRS (default) or GZRS.</li>
        <li><b>Active geo-replication</b>: up to four readable asynchronous secondaries in any region, per database. You fail over each database yourself.</li>
        <li><b>Auto-failover groups</b>: a group of databases (and for MI, an instance) replicated to a partner server. Two listener names stay constant: <code>&lt;group&gt;.database.windows.net</code> (read-write) and <code>&lt;group&gt;.secondary.database.windows.net</code> (read-only). Clients keep the same connection string after failover. Automatic policy fails over after a <b>grace period</b> (at least one hour is recommended, so small blips do not cause data loss).</li>
      </ul>
      <p class="note">Replication is asynchronous: a <b>forced failover can lose the last seconds of transactions</b>. A planned (friendly) failover waits to synchronise and loses nothing. Typical targets: RPO about 5 seconds, RTO around 30 seconds once failover starts. Test it, including your app's reconnect logic.</p>` },
    { h: 'Identity and network', p: `
      <ul>
        <li><b>Microsoft Entra authentication</b>: set an Entra group as server admin, then inside each database <code>CREATE USER [app-shop-api] FROM EXTERNAL PROVIDER;</code> and add the user to roles such as <code>db_datareader</code>. Connect with a managed identity (<code>Authentication=Active Directory Managed Identity</code>). You can turn on <b>Entra-only authentication</b> to disable SQL logins entirely.</li>
        <li><b>Private endpoint</b> (sub-resource <code>sqlServer</code>, DNS zone <code>privatelink.database.windows.net</code>) and set <b>public network access</b> to disabled. Managed Instance is already private in its own subnet.</li>
        <li><b>Encryption</b>: TLS 1.2 in transit, Transparent Data Encryption (TDE) at rest on by default. Use <b>Always Encrypted</b> or ledger for specific sensitive columns/tamper evidence.</li>
        <li>Turn on <b>Microsoft Defender for SQL</b> and auditing to a Log Analytics workspace.</li>
      </ul>` },
    { h: 'Query performance: what to check first', p: `
      <ol>
        <li><b>Is it a resource limit?</b> Metrics <code>cpu_percent</code>, <code>dtu_consumption_percent</code>, <code>workers_percent</code>, <code>sessions_percent</code>, <code>log_write_percent</code>. Near 100% for long periods = throttling or time to scale. Wait types such as <code>LOG_RATE_GOVERNOR</code> mean the log-rate limit of your tier.</li>
        <li><b>Query Store</b> (on by default) records every query's runtime stats and plans. Find top consumers by CPU or duration; spot a <b>plan regression</b> and force the last good plan. <b>Automatic tuning</b> can do that and create/drop indexes for you.</li>
        <li><b>Indexes</b>: check missing-index suggestions and avoid duplicates. Parameter sniffing, implicit conversions (comparing <code>nvarchar</code> to <code>varchar</code> columns) and <code>SELECT *</code> are the classic causes.</li>
        <li><b>Blocking</b>: one long transaction holding locks makes everyone else wait. Azure SQL Database uses <b>read committed snapshot (RCSI)</b> by default so readers do not block writers, but writer-writer and schema locks still do. Find the head blocker in <code>sys.dm_exec_requests</code> (<code>blocking_session_id</code>) and fix the transaction (shorter, indexed, no user think-time inside).</li>
        <li>Only then scale up. A bigger tier hides a missing index for a while, at a high price.</li>
      </ol>` },
    { h: 'When is SQL Database the wrong tool?', p: `
      <p>Huge write rates with a global footprint and simple access patterns fit Cosmos DB better. Large analytical scans belong in a warehouse or lakehouse. Files and blobs belong in storage, not in <code>varbinary(max)</code> columns. A cache in front (Redis) can take read load off the database. But for transactional business data with relations and reporting, SQL is hard to beat.</p>` },
  ],
  terms: [
    ['DTU', 'Database Transaction Unit: a blended bundle of CPU, memory and IO used by the DTU purchasing model.'],
    ['vCore', 'Virtual core: you pick CPU count explicitly; memory scales with it. Storage is billed separately.'],
    ['Serverless', 'Compute that auto-scales between min and max vCores, bills per second and can auto-pause.'],
    ['Auto-pause', 'Serverless feature that stops compute after idle time. The next connection triggers a resume of about a minute.'],
    ['Elastic pool', 'A shared resource budget for many databases whose peaks occur at different times.'],
    ['Managed Instance (MI)', 'A managed SQL Server instance inside your VNet with near-complete compatibility.'],
    ['Hyperscale', 'Tier with distributed storage, up to 128 TB, fast backups and many replicas.'],
    ['PITR', 'Point-in-time restore from automatic backups, into a new database.'],
    ['LTR', 'Long-term retention of backups for up to 10 years.'],
    ['Failover group', 'Replicated databases with read-write and read-only listener DNS names that follow a failover.'],
    ['Active geo-replication', 'Per-database asynchronous readable replicas in other regions.'],
    ['Connection pool', 'A cache of open connections reused by the app so it does not log in for every query.'],
    ['Transient fault', 'A temporary error (failover, throttle, resume) that succeeds if retried shortly after.'],
    ['Query Store', 'Built-in history of query plans and runtime stats used to find regressions and top consumers.'],
    ['RCSI', 'Read Committed Snapshot Isolation: readers see the last committed version and do not block on writers. Default in Azure SQL Database.'],
    ['Entra-only authentication', 'A server setting that disables SQL logins so only Entra identities can connect.'],
  ],
  links: [
    ['What is Azure SQL?', 'https://learn.microsoft.com/azure/azure-sql/azure-sql-iaas-vs-paas-what-is-overview'],
    ['vCore purchasing model', 'https://learn.microsoft.com/azure/azure-sql/database/service-tiers-sql-database-vcore'],
    ['Serverless compute tier', 'https://learn.microsoft.com/azure/azure-sql/database/serverless-tier-overview'],
    ['Failover groups overview', 'https://learn.microsoft.com/azure/azure-sql/database/failover-group-sql-db'],
    ['Transient fault guidance', 'https://learn.microsoft.com/azure/azure-sql/database/troubleshoot-common-connectivity-issues'],
    ['Automated backups and PITR', 'https://learn.microsoft.com/azure/azure-sql/database/automated-backups-overview'],
    ['Query Store best practices', 'https://learn.microsoft.com/sql/relational-databases/performance/best-practices-with-query-store'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'sqlfog', title: 'App, pool and failover group', vb: [360, 440],
      desc: 'Web instances send queries through a connection pool to the primary database in Central India. A readable secondary in South India receives asynchronous replication through the failover group, serves reports, and takes over writes if the primary region fails.',
      normal: 'Normal day: writes go to the primary, reports read the secondary, backups run silently.',
      zones: [
        { label: 'Central India', x: 8, y: 150, w: 168, h: 200, tone: 'net' },
        { label: 'South India', x: 190, y: 150, w: 162, h: 200, tone: 'ext' },
      ],
      nodes: [
        { id: 'web', label: 'Web instances', sub: 'orders API', icon: '🌐', x: 90, y: 40, kind: 'source', rate: 2,
          info: { what: 'Several app instances (App Service / Container Apps) sharing one database.', how: ['Each instance has its own pool: total connections = instances x pool size'], breaks: ['Scale-out to 20 instances multiplies connection count'], see: 'scaling' } },
        { id: 'rpt', label: 'Reports', sub: 'read-only', icon: '📊', x: 270, y: 40, kind: 'source', rate: 0.7,
          info: { what: 'BI and reporting queries that can read slightly old data.', how: ['Connect to <code>fog.secondary.database.windows.net</code> or use <code>ApplicationIntent=ReadOnly</code>'], breaks: ['Reporting on the primary competes with orders'] } },
        { id: 'pool', label: 'Conn pool', sub: 'max 6 · retry', icon: '🔌', x: 90, y: 112, conc: 6, cap: 12, maxWait: 6,
          info: { what: 'Hands out reusable connections. When all are busy, new requests wait for a connection and eventually time out.', how: ['Max Pool Size sized from DB worker limit / instances', 'Connect timeout 30 s, retry with back-off'], breaks: ['Leaked connections drain the pool', 'Pool size x instances larger than the tier session limit'] } },
        { id: 'pri', label: 'SQL primary', sub: 'GP · 4 vCore', icon: '🗄️', x: 90, y: 215, kind: 'store', conc: 4, cap: 8,
          info: { what: 'The read-write database. Throughput is bounded by the tier (CPU, workers, log rate). When near limits, queries slow down first, then fail with resource errors.', how: ['Entra auth with managed identity', 'Private endpoint, Query Store on', 'Zone redundant'], cost: 'General Purpose 4 vCore provisioned about $740 per month (license included, before reservation).', breaks: ['Missing index → CPU 100%', 'Long transaction → blocking chain'] } },
        { id: 'sec', label: 'Secondary', sub: 'readable · async', icon: '🛰️', x: 270, y: 215, kind: 'store', conc: 4, cap: 8,
          info: { what: 'Failover-group partner. Readable, kept a few seconds behind. Becomes primary on failover.', how: ['Same tier as primary (or it cannot keep up)', 'Read-only listener name'], cost: 'Costs about as much as the primary compute (Hybrid Benefit can waive the license part for a passive replica).', breaks: ['Smaller tier than primary → replication lag'], see: 'ha-dr' } },
        { id: 'bk', label: 'Backups', sub: 'PITR 14 d · LTR', icon: '💾', x: 90, y: 315, kind: 'store', conc: 6, cap: 20,
          info: { what: 'Automatic full, differential and log backups to storage with the chosen redundancy. Restore creates a new database.', cost: 'Backup storage up to 100% of the database size is included; extra is billed per GB.' } },
      ],
      links: [
        { from: 'web', to: 'pool', label: 'queries' },
        { from: 'pool', to: 'pri', label: 'TDS 1433', sync: true },
        { from: 'pool', to: 'sec', fail: true, label: 'after failover', via: [[180, 112], [180, 215]] },
        { from: 'pri', to: 'sec', label: 'async replication', dash: true },
        { from: 'rpt', to: 'sec', label: 'read-only', sync: true },
        { from: 'pri', to: 'bk', label: 'log backup', dash: true },
      ],
      scenarios: [
        { id: 'regdown', label: 'Primary region down', down: ['pri'], desc: '<b>The primary is unavailable.</b> Calls to it fail; the failover group promotes the secondary (automatic after the grace period, or by hand) and the same <b>read-write listener name</b> now points there. The dashed red path models traffic reaching the new primary. Without a failover group every write would fail. Reports keep working throughout.' },
        { id: 'storm', label: 'Connection storm', load: 5, desc: '<b>Traffic ×5 after a restart or deploy.</b> Every instance opens connections at once. The pool is full, extra requests wait and then fail (red ✕, "pool exhausted"), and the database hits its worker limit. Fix: cap pool size, add retry with jitter, ramp slowly, scale the tier or add a read replica for reads.' },
        { id: 'block', label: 'Long blocking query', slow: { pri: 0.12 }, desc: '<b>One long transaction holds locks.</b> Other queries wait behind it: the primary finishes far fewer per second, each pool slot is held longer, and the pool backs up and starts rejecting requests. Look for the head blocker in <code>sys.dm_exec_requests</code>; scaling the tier does not remove a lock.' },
        { id: 'secdown', label: 'Secondary down', down: ['sec'], desc: '<b>The secondary is unavailable.</b> Reports fail but orders are unaffected. You temporarily lose your DR copy, so alert on replication state.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'One query, with a transient error', diagram: 'sqlfog',
      steps: [
        { t: 'Borrow a connection from the pool', links: ['web>pool'], d: '<p>The app asks the pool for an open connection. If one is idle, it is returned in microseconds. If none is idle and the pool is below Max Pool Size, a new connection is opened. Otherwise the call <b>waits</b> up to the connect timeout.</p>' },
        { t: 'Login and TLS (only for new connections)', links: ['pool>pri'], d: '<p>DNS resolves the server or listener name, TCP connects to the gateway on 1433 (and then to the node via redirect), TLS 1.2 is negotiated, the Entra token is validated and the session starts.</p>', tip: 'Prefer the failover group listener name, not the individual server name.' },
        { t: 'Execute and return the connection', links: ['pool>pri'], d: '<p>The query runs on a worker thread. When the app disposes the connection it goes back to the pool; it is not closed. Leaked connections never return.</p>' },
        { t: 'A transient error appears', nodes: ['pool', 'pri'], d: '<p>During a failover or scale operation you may see <code>40613</code> or a dropped connection. The pool discards the broken connection. Your retry policy waits (for example 1 s, 2 s, 4 s plus jitter) and tries a new connection.</p>', warn: 'Do not retry non-idempotent writes blindly: a timeout does not tell you whether the commit happened. Use idempotency keys or check state.' },
        { t: 'Replication to the secondary', links: ['pri>sec'], d: '<p>Transaction log records stream to the partner asynchronously. The commit is acknowledged <i>before</i> they arrive, which is why a forced failover may lose the last few seconds.</p>' },
        { t: 'Failover: the listener moves', links: ['pool>sec'], d: '<p>After a failover the read-write listener DNS (<code>fog.database.windows.net</code>) points to the new primary. Existing connections break, new ones go to the new primary. Keep DNS caching short in the client (TTL about 30 s).</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'The three SQL products and the main Database tiers side by side. Prices are about, for orientation only.',
    cols: ['', 'DB: General Purpose', 'DB: Serverless', 'DB: Business Critical', 'DB: Hyperscale', 'Managed Instance', 'SQL on VM'],
    rows: [
      ['Best for', 'Most apps', 'Dev/test, spiky, idle most of the day', 'Low latency OLTP', 'Very large / fast restore', 'Lift-and-shift of SQL Server', 'Full control or old versions'],
      ['Storage', 'Remote', 'Remote', 'Local SSD', 'Distributed pages', 'Remote or local', 'Your disks'],
      ['Built-in read replica', 'No (add geo)', 'No', 'Yes, included', 'Optional HA/named replicas', 'BC tier yes', 'You build'],
      ['Max size', 'about 4 TB', 'about 4 TB', 'about 4 TB', '128 TB', 'up to ~16 TB', 'Disk limits'],
      ['Scale time', 'Minutes', 'Seconds (auto)', 'Minutes', 'Minutes / fast', 'Hours', 'Minutes (VM resize)'],
      ['Price (4 vCore, India, approx)', '$740 / mo', 'about $0.52 per vCore-hour used', 'about $2,000 / mo', 'about $1,000 / mo', 'about $1,000+ / mo', 'VM + license, about $1,000 / mo'],
      ['Patching / HA / backups', 'Microsoft', 'Microsoft', 'Microsoft', 'Microsoft', 'Microsoft', 'You'],
    ],
    best: [
      { name: 'Azure SQL Database General Purpose', when: 'The default for a new business app. Add zone redundancy for production.' },
      { name: 'Serverless', when: 'Dev, test, internal tools, anything idle for hours. Ensure clients retry on resume.' },
      { name: 'Elastic pool', when: 'Many small databases (for example a database per customer).' },
      { name: 'Business Critical', when: 'You need very low IO latency or a free readable replica for reports.' },
      { name: 'Hyperscale', when: 'More than a few TB, or you need fast restore and scale-out reads.' },
      { name: 'Managed Instance', when: 'Migrating existing SQL Server estates with SQL Agent, linked servers or cross-database queries.' },
      { name: 'SQL on VM', when: 'You need OS access, an unsupported version or a third-party app with strict requirements.' },
    ],
  },
  decide: {
    title: 'Which SQL option?', start: 'q1',
    nodes: {
      q1: { q: 'Does the app depend on SQL Server features Azure SQL Database lacks (SQL Agent jobs, linked servers, cross-database queries, CLR, Service Broker)?', a: [['Yes', 'q2'], ['No', 'q3']] },
      q2: { q: 'Do you need OS-level access or an unsupported SQL Server version?', a: [['Yes', 'rVm'], ['No', 'rMi']] },
      q3: { q: 'Is the database much bigger than 4 TB or will it grow very fast?', a: [['Yes', 'rHyper'], ['No', 'q4']] },
      q4: { q: 'Is the load idle for hours at a time (dev, test, small internal app)?', a: [['Yes', 'rServerless'], ['No', 'q5']] },
      q5: { q: 'Do you need very low IO latency, or heavy reporting offloaded without extra cost?', a: [['Yes', 'rBc'], ['No', 'rGp']] },
      rVm: { r: 'SQL Server on an Azure VM', why: 'Full control. You own patching, backups and HA. Use the SQL IaaS extension and Azure Hybrid Benefit.' },
      rMi: { r: 'SQL Managed Instance', why: 'Nearly complete compatibility, managed, in your VNet. Plan for a dedicated subnet and a long first deploy.' },
      rHyper: { r: 'Azure SQL Database Hyperscale', why: 'Up to 128 TB, fast backup/restore, scale-out replicas.' },
      rServerless: { r: 'Azure SQL Database serverless (General Purpose)', why: 'Pays per second of CPU, auto-pauses. Retry on resume.' },
      rBc: { r: 'Azure SQL Database Business Critical', why: 'Local SSD, three replicas and a free readable secondary.' },
      rGp: { r: 'Azure SQL Database General Purpose (zone redundant)', why: 'Best price/performance for most apps. Add a failover group if the business needs regional DR.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monthly estimate for one database. Serverless assumes the database runs at the max vCores while busy and is paused the rest of the time. Prices are approximate pay-as-you-go list prices (license included) and vary by region; edit them. Reservations or Hybrid Benefit lower compute by 30–55%.',
    inputs: [
      { id: 'vc', label: 'vCores needed at peak', min: 1, max: 32, val: 4, unit: 'vCores' },
      { id: 'gb', label: 'Data size', min: 10, max: 4000, val: 200, log: true, unit: 'GB' },
      { id: 'busy', label: 'Share of the month the database is busy', min: 2, max: 100, val: 30, unit: '%' },
      { id: 'dr', label: 'Add a geo-secondary (1 = yes)', min: 0, max: 1, val: 0, unit: '' },
    ],
    plans: [
      { name: 'General Purpose provisioned', note: 'always on', items: [
        { label: 'Compute', unit: 'vCore-month', price: 185, qty: v => v.vc * (1 + v.dr) },
        { label: 'Data storage', unit: 'GB-month', price: 0.115, qty: v => v.gb * (1 + v.dr) },
        { label: 'Backup storage above included', note: 'usually small', unit: 'GB-month', price: 0.20, qty: v => v.gb * 0.2 },
      ] },
      { name: 'General Purpose serverless', note: 'billed per second of use, auto-pause', items: [
        { label: 'Compute used', unit: 'vCore-hour', price: 0.52, qty: v => v.vc * 730 * v.busy / 100 * (1 + v.dr) },
        { label: 'Data storage (always billed)', unit: 'GB-month', price: 0.115, qty: v => v.gb * (1 + v.dr) },
        { label: 'Backup storage above included', unit: 'GB-month', price: 0.20, qty: v => v.gb * 0.2 },
      ] },
      { name: 'Business Critical', note: 'local SSD, free readable replica', items: [
        { label: 'Compute', unit: 'vCore-month', price: 500, qty: v => v.vc * (1 + v.dr) },
        { label: 'Data storage', unit: 'GB-month', price: 0.25, qty: v => v.gb * (1 + v.dr) },
        { label: 'Backup storage above included', unit: 'GB-month', price: 0.20, qty: v => v.gb * 0.2 },
      ] },
      { name: 'SQL Server on VM', note: 'you manage it; excludes your admin time', items: [
        { label: 'VM (Windows, memory optimised) per vCore', unit: 'vCore-month', price: 90, qty: v => v.vc * (1 + v.dr) },
        { label: 'SQL Server Standard license per vCore', note: 'about; less with Hybrid Benefit', unit: 'vCore-month', price: 100, qty: v => v.vc * (1 + v.dr) },
        { label: 'Premium SSD data + log disks', unit: 'GB-month', price: 0.15, qty: v => v.gb * 2 * (1 + v.dr) },
        { label: 'Backup to blob', unit: 'GB-month', price: 0.02, qty: v => v.gb * 3 },
      ] },
    ],
    tips: [
      'Serverless wins when busy time is below roughly 30–40%. Above that, provisioned is cheaper. Check the break-even in this calculator.',
      'Azure Hybrid Benefit (bring your SQL Server licenses) cuts vCore compute by about 30–55% and applies to DB, MI and VMs. A 1 or 3 year reservation cuts it further.',
      'Use an elastic pool instead of many separately provisioned small databases.',
      'Pause dev/test or use serverless; scale production down outside business hours if the app allows.',
      'A geo-secondary doubles compute. Use Hybrid Benefit "passive DR replica" rights and size it the same as the primary or it will lag.',
      'Do not pay for Business Critical just for HA: General Purpose with zone redundancy is highly available too.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Create a production-minded Azure SQL setup: server with Entra-only auth, a General Purpose zone-redundant database, a partner server in the paired region with a failover group, a private endpoint, and an app that connects with managed identity and retries.',
    arch: 'Servers <code>sql-shop-cin</code> (Central India) and <code>sql-shop-sin</code> (South India), database <code>shopdb</code>, failover group <code>fog-shop</code>. App connects to <code>fog-shop.database.windows.net</code> with its managed identity.',
    steps: [
      { t: 'Create the logical server with Entra-only auth', d: 'No SQL password at all. An Entra group is the admin.',
        portal: '1. Portal → Create a resource → <b>SQL Database</b> → create new server.\n2. Authentication method: <b>Use only Microsoft Entra authentication</b>; set an Entra group as admin.\n3. Region <b>Central India</b>.',
        cli: `az group create -n rg-shop-prod -l centralindia
az sql server create -g rg-shop-prod -n sql-shop-cin -l centralindia \\
  --enable-ad-only-auth --external-admin-principal-type Group \\
  --external-admin-name sg-sql-admins --external-admin-sid <group-object-id>`,
        bicep: `param location string = resourceGroup().location
param adminGroupId string

resource sql 'Microsoft.Sql/servers@2023-08-01-preview' = {
  name: 'sql-shop-cin'
  location: location
  properties: {
    minimalTlsVersion: '1.2'
    publicNetworkAccess: 'Disabled'
    administrators: {
      administratorType: 'ActiveDirectory'
      principalType: 'Group'
      login: 'sg-sql-admins'
      sid: adminGroupId
      tenantId: tenant().tenantId
      azureADOnlyAuthentication: true
    }
  }
}` },
      { t: 'Create the database', d: 'General Purpose, 2 vCore, zone redundant, backups in zone-redundant storage, 14 day PITR.',
        portal: '1. On the server: <b>Create database</b> named <code>shopdb</code>.\n2. Compute + storage → <b>General Purpose</b>, provisioned, 2 vCores, tick <b>Zone redundant</b>.\n3. Backup storage redundancy: <b>Zone-redundant</b>.',
        cli: `az sql db create -g rg-shop-prod -s sql-shop-cin -n shopdb \\
  --edition GeneralPurpose --family Gen5 --capacity 2 --zone-redundant true \\
  --backup-storage-redundancy Zone
az sql db str-policy set -g rg-shop-prod -s sql-shop-cin -n shopdb --retention-days 14`,
        bicep: `resource db 'Microsoft.Sql/servers/databases@2023-08-01-preview' = {
  parent: sql
  name: 'shopdb'
  location: location
  sku: { name: 'GP_Gen5', tier: 'GeneralPurpose', family: 'Gen5', capacity: 2 }
  properties: {
    zoneRedundant: true
    requestedBackupStorageRedundancy: 'Zone'
    maxSizeBytes: 107374182400
  }
}` },
      { t: 'Add the partner server and a failover group', d: 'Same tier on the partner. The grace period of 1 hour avoids failing over for short blips.',
        portal: '1. Create a second server <code>sql-shop-sin</code> in <b>South India</b>.\n2. On the primary server → <b>Failover groups → Add group</b>: name <code>fog-shop</code>, secondary server, policy <b>Automatic</b>, grace period <b>1 hour</b>, add <code>shopdb</code>.',
        cli: `az sql server create -g rg-shop-prod -n sql-shop-sin -l southindia \\
  --enable-ad-only-auth --external-admin-principal-type Group \\
  --external-admin-name sg-sql-admins --external-admin-sid <group-object-id>
az sql failover-group create -g rg-shop-prod -s sql-shop-cin -n fog-shop \\
  --partner-server sql-shop-sin --add-db shopdb --failover-policy Automatic --grace-period 1`,
        bicep: `resource fog 'Microsoft.Sql/servers/failoverGroups@2023-08-01-preview' = {
  parent: sql
  name: 'fog-shop'
  properties: {
    readWriteEndpoint: { failoverPolicy: 'Automatic', failoverWithDataLossGracePeriodMinutes: 60 }
    readOnlyEndpoint: { failoverPolicy: 'Disabled' }
    partnerServers: [ { id: resourceId('Microsoft.Sql/servers', 'sql-shop-sin') } ]
    databases: [ db.id ]
  }
}` },
      { t: 'Private endpoint and no public access', d: 'Create a private endpoint (sub-resource <code>sqlServer</code>) for each server and link <code>privatelink.database.windows.net</code>.',
        cli: `SQL_ID=$(az sql server show -g rg-shop-prod -n sql-shop-cin --query id -o tsv)
az network private-endpoint create -g rg-shop-prod -n pe-sql-cin -l centralindia \\
  --vnet-name vnet-app --subnet snet-pe --private-connection-resource-id $SQL_ID \\
  --group-id sqlServer --connection-name sql-cin
az network private-endpoint dns-zone-group create -g rg-shop-prod --endpoint-name pe-sql-cin \\
  -n default --private-dns-zone privatelink.database.windows.net --zone-name sql
az sql server update -g rg-shop-prod -n sql-shop-cin --enable-public-network false`,
        portal: '1. Server → <b>Security → Networking → Private access → Create a private endpoint</b>.\n2. Integrate with private DNS zone <code>privatelink.database.windows.net</code>.\n3. Public access tab: <b>Disable</b>.' },
      { t: 'Grant the app identity and connect with retries', d: 'Create a contained user for the app\'s managed identity, then connect with a retry wrapper.',
        code: `-- run as the Entra admin, in database shopdb
CREATE USER [app-shop-api] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [app-shop-api];
ALTER ROLE db_datawriter ADD MEMBER [app-shop-api];

# ---------- Python: pyodbc + retry with back-off ----------
import time, random, pyodbc

CONN = ('Driver={ODBC Driver 18 for SQL Server};Server=tcp:fog-shop.database.windows.net,1433;'
        'Database=shopdb;Authentication=ActiveDirectoryMsi;Encrypt=yes;Connection Timeout=30;')
TRANSIENT = ('40613', '40501', '40197', '49918', '49919', '49920', '10928', '10929', '10053', '10054', '08S01')

def run(sql, params=(), tries=5):
    for attempt in range(tries):
        try:
            with pyodbc.connect(CONN) as cn:          # ODBC pooling reuses the connection
                cur = cn.cursor(); cur.execute(sql, params)
                return cur.fetchall() if cur.description else cur.rowcount
        except pyodbc.Error as e:
            if attempt == tries - 1 or not any(c in str(e) for c in TRANSIENT):
                raise
            time.sleep(min(30, 2 ** attempt) + random.random())   # exponential back-off + jitter

print(run('SELECT TOP 5 name FROM sys.tables'))` },
      { t: 'Monitor, and know your slow-query tools', d: 'Alerts on CPU, workers, deadlocks and failovers; a few T-SQL queries on hand.',
        cli: `DB_ID=$(az sql db show -g rg-shop-prod -s sql-shop-cin -n shopdb --query id -o tsv)
az monitor metrics alert create -g rg-shop-prod -n sql-cpu-high --scopes $DB_ID \\
  --condition "avg cpu_percent > 85" --window-size 15m --evaluation-frequency 5m --action <action-group-id>
az monitor metrics alert create -g rg-shop-prod -n sql-workers-high --scopes $DB_ID \\
  --condition "max workers_percent > 80" --window-size 5m --evaluation-frequency 5m --action <action-group-id>`,
        code: `-- who is blocked and by whom
SELECT r.session_id, r.blocking_session_id, r.wait_type, r.wait_time, t.text
FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
WHERE r.blocking_session_id <> 0;

-- top CPU queries from Query Store, last day
SELECT TOP 10 qt.query_sql_text, SUM(rs.count_executions * rs.avg_cpu_time) AS total_cpu
FROM sys.query_store_query_text qt
JOIN sys.query_store_query q ON q.query_text_id = qt.query_text_id
JOIN sys.query_store_plan p ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats rs ON rs.plan_id = p.plan_id
WHERE rs.last_execution_time > DATEADD(day, -1, SYSUTCDATETIME())
GROUP BY qt.query_sql_text ORDER BY total_cpu DESC;` },
    ],
    verify: [
      'Connecting with a SQL login fails (Entra-only). Connecting as the app identity through <code>fog-shop.database.windows.net</code> works from inside the VNet only.',
      'Run a planned failover (<code>az sql failover-group set-primary</code> on the partner) in a test environment: the app reconnects within a minute with no config change.',
      'Kill the pool test: run 200 parallel queries and confirm the retry wrapper and pool limit behave (no unbounded connections).',
      'Restore <code>shopdb</code> to a point 10 minutes ago into a new database and check the data.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'No retry on transient errors', symptom: 'Short bursts of "database not currently available" during maintenance or failover.', cause: 'The app treats every error as fatal.', fix: 'Retry with back-off and jitter on the documented transient codes; make writes idempotent.' },
    { t: 'Connection leak', symptom: '"Timeout expired. The timeout period elapsed prior to obtaining a connection from the pool."', cause: 'Connections are not disposed on error paths, or held across slow external calls.', fix: 'Always use <code>using</code>/<code>with</code>; keep connections open for the query only; log pool usage.' },
    { t: 'Pool size x instances > tier limits', symptom: 'Errors 10928/10929 after autoscaling the web tier.', cause: 'Each new instance opens up to 100 connections.', fix: 'Cap Max Pool Size, size by worker limit, and use a smaller number of busier connections.' },
    { t: 'Auto-pause on a 24x7 workload', symptom: 'First morning request fails or takes a minute.', cause: 'The serverless database paused overnight and resumes on the first login.', fix: 'Disable auto-pause for production or retry and warm up; use provisioned if always busy.' },
    { t: 'Scaling up instead of tuning', symptom: 'The bill triples and CPU is still high after a month.', cause: 'A missing index or plan regression makes a few queries expensive.', fix: 'Query Store top consumers, add the right index, enable automatic plan correction, then right-size.' },
    { t: 'Failover group with a smaller secondary', symptom: 'Replication lag grows under load; after failover the app is slow.', cause: 'The partner cannot keep up with log apply or serve production load.', fix: 'Same tier and size on both sides; monitor <code>replication_lag_sec</code>.' },
    { t: 'Using server names instead of the listener', symptom: 'After failover the app still points at the old region.', cause: 'Connection strings contain the individual server name.', fix: 'Use the failover group listener name and short DNS cache lifetime.' },
    { t: 'Long transactions and lock escalation', symptom: 'Everything freezes behind one batch job.', cause: 'A big update runs in one transaction holding locks for minutes.', fix: 'Batch the work (5,000 rows at a time), index the filter columns, run at off-peak.' },
    { t: 'Treating PITR as a drop-in', symptom: 'Someone restores and expects the same database name.', cause: 'Restores always produce a new database.', fix: 'Rehearse: restore, validate, then rename/swap or copy back the needed rows.' },
  ],

  checklist: [
    'Right product chosen (Database by default); tier and compute model justified with metrics.',
    'Entra-only authentication, app identities as contained users with least privilege; no SQL passwords in config.',
    'Private endpoint in place, public network access disabled, TLS 1.2 minimum.',
    'Zone redundancy and a failover group (or documented backup-restore plan) matching the business RPO/RTO; failover rehearsed.',
    'Backup retention, redundancy and LTR chosen on purpose; a restore has been tested.',
    'Retry with back-off on transient errors; pool size, timeouts and idempotency reviewed.',
    'Alerts on CPU, workers, log write percent, storage, deadlocks and replication lag; auditing and Defender for SQL on.',
    'Query Store on and automatic tuning decided; top queries reviewed monthly.',
    'Cost levers applied: reservation or Hybrid Benefit, serverless or pools for spiky and small databases.',
  ],
  quiz: [
    { q: 'Which tier includes a free readable secondary replica built in?', a: ['General Purpose', 'Business Critical', 'Basic', 'Serverless'], c: 1, why: 'Business Critical runs Always On with replicas, and one readable replica is included for read scale-out.' },
    { q: 'Your serverless database auto-paused overnight. What happens to the first connection in the morning?', a: ['Works instantly', 'May fail while resuming, so the client must retry', 'The database is deleted', 'It switches to DTU'], c: 1, why: 'Resume takes about a minute; the login gets a transient error unless retried.' },
    { q: 'How do apps keep the same connection string after a regional failover?', a: ['Hard-code the secondary', 'Use the failover group listener DNS name', 'Restore a backup', 'Use IP addresses'], c: 1, why: 'The read-write listener moves to the new primary.' },
    { q: 'Errors 10928/10929 after scaling out the web tier suggest...', a: ['Disk is full', 'Too many connections/workers vs. the tier limit', 'Wrong collation', 'Expired token'], c: 1, why: 'Connection count = instances x pool size can exceed worker/session limits.' },
    { q: 'You need SQL Agent jobs and linked servers with minimum code change. Which?', a: ['Azure SQL Database', 'SQL Managed Instance', 'Cosmos DB', 'Storage Tables'], c: 1, why: 'MI has near-complete SQL Server compatibility.' },
    { q: 'First step when queries are slow and CPU is 95%?', a: ['Move to Hyperscale', 'Look at Query Store top consumers, indexes and blocking', 'Add more web instances', 'Disable TLS'], c: 1, why: 'Fix the cause before buying capacity.' },
    { q: 'A forced failover of a failover group can...', a: ['Never lose data', 'Lose the last seconds of committed transactions', 'Delete backups', 'Change the DNS name'], c: 1, why: 'Replication is asynchronous; a planned failover is lossless, a forced one is not.' },
  ],
});

BOOK.add({
  id: 'cosmos', part: 8, order: 3, icon: '🌍', minutes: 40,
  title: 'Cosmos DB',
  tagline: 'Globally distributed NoSQL: partition keys, RU/s, consistency, change feed and handling 429s.',
  summary: 'Azure Cosmos DB is a managed, globally distributed database that stores JSON documents (NoSQL API; also MongoDB, Cassandra, Gremlin, Table and PostgreSQL APIs). You pay for <b>throughput in Request Units per second (RU/s)</b> and storage. Everything depends on one early decision: the <b>partition key</b>. Choose it well and you get single-digit-millisecond reads at any scale; choose badly and you get a <b>hot partition</b> and <code>429</code> errors.',
  analogy: 'Imagine a post office with <b>sorting bins</b>. The partition key is the rule that decides which bin a letter goes into (for example, the customer ID). Each bin has one clerk who can handle a fixed number of letters per second. If every letter has the same address, they all go to one bin and one clerk is flooded while the others stand idle. The RU/s you pay for is the total clerk capacity, but it is divided between bins.',
  points: [
    'Hierarchy: <b>account → database → container → items</b>. The container is the unit of scale and has a <b>partition key</b> and a throughput setting.',
    '<b>Partition key</b> = the property whose value decides where an item lives. It must have <b>many distinct values</b>, spread reads and writes evenly, and be present in your common queries. You cannot change it later without migrating.',
    'A logical partition (all items with one key value) holds at most <b>20 GB</b> and about <b>10,000 RU/s</b>. A hot key can never use more than that, however many RU/s you buy.',
    '<b>RU/s</b> is the currency: a 1 KB point read costs about 1 RU, a write about 5–6 RU, queries cost more. Throughput modes: <b>provisioned</b>, <b>autoscale</b>, <b>serverless</b>.',
    'Over budget = <b>HTTP 429</b> with a <code>retry-after</code> hint. SDKs retry automatically; if you still see 429s, look for a hot partition or raise RU/s.',
    '<b>Five consistency levels</b> from strong to eventual. <b>Session</b> (the default) is right for most apps.',
    '<b>Change feed</b> is an ordered log of changes you read to build views, trigger functions or sync systems.',
    'Prefer <b>point reads by id + partition key</b>; avoid cross-partition scans. Disable key auth and use Entra RBAC.',
  ],
  read: [
    { h: 'When Cosmos DB is the right choice', p: `
      <p>Cosmos DB shines for <b>high-volume, low-latency, key-based access</b>: shopping carts, user profiles, device state, catalogs, session data, event/IoT stores, multi-tenant SaaS data, and workloads that must be <b>available in several regions</b> with local reads and writes. It has a 99.999% availability SLA for multi-region accounts and automatic indexing of every property.</p>
      <p>It is <b>not</b> a drop-in relational database: no joins across containers, limited multi-item transactions (only inside one logical partition), and cost scales with how you query. If your data is relational and reports are SQL-heavy, use Azure SQL (see the <b>sql</b> chapter). If you need caching only, use Redis.</p>
      <table><tr><th>API</th><th>Use when</th></tr>
      <tr><td><b>NoSQL</b></td><td>New apps. Richest features, first to get new capabilities</td></tr>
      <tr><td><b>MongoDB</b> (RU or vCore)</td><td>Existing MongoDB apps and drivers</td></tr>
      <tr><td><b>Cassandra</b>, <b>Gremlin</b>, <b>Table</b></td><td>Migrating from those stores</td></tr>
      <tr><td><b>PostgreSQL</b> (distributed)</td><td>Sharded Postgres for multi-tenant SaaS</td></tr></table>` },
    { h: 'Partitions: the part that matters most', p: `
      <p>Items are grouped by partition key value into <b>logical partitions</b>. Azure maps logical partitions onto <b>physical partitions</b> (servers). Each physical partition holds up to about 50 GB and serves about 10,000 RU/s. Your container's total RU/s is spread over its physical partitions. A container with 30,000 RU/s and 3 physical partitions gives each about 10,000 RU/s <i>if traffic is even</i>.</p>
      <p><b>A good key</b>: high cardinality (customer ID, device ID, order ID; a tenant ID if tenants are many and similar), evenly accessed, and used in the <code>WHERE</code> of the most frequent queries. <b>A bad key</b>: a date (all today's writes go to one partition), a status like <code>"open"</code>, a boolean, a country with one huge value, or a tenant ID where one tenant is 70% of traffic.</p>
      <ul>
        <li><b>Synthetic key</b>: combine properties (<code>tenantId_yyyyMM</code>) or add a random suffix to spread writes for one very busy tenant.</li>
        <li><b>Hierarchical partition keys</b> (up to three levels, e.g. tenant → user → session) let you keep tenant locality but spread a large tenant across many partitions.</li>
        <li><b>Cross-partition queries</b> fan out to every partition and cost RUs on each. Fine occasionally, a disaster at high frequency.</li>
        <li>The partition key path (for example <code>/tenantId</code>) is fixed when the container is created. Changing it means creating a new container and copying data.</li>
      </ul>
      <p class="note">Spot a hot partition in <b>Metrics → Normalized RU Consumption</b>, split by <code>PartitionKeyRangeId</code>: one range at 100% while the average is low means a hot key, not too little throughput.</p>` },
    { h: 'Request Units and throughput modes', p: `
      <p>An <b>RU</b> is a blended measure of CPU, memory and IO. Rough costs for a 1 KB item with default indexing: point read ≈ 1 RU, insert ≈ 5–6 RU, replace ≈ 10 RU, a simple indexed query a few RU, a cross-partition scan hundreds or more. Every response carries the charge in the <code>x-ms-request-charge</code> header. <b>Measure, do not guess.</b></p>
      <table><tr><th>Mode</th><th>How it works</th><th>Pick when</th></tr>
      <tr><td><b>Provisioned (manual)</b></td><td>You set RU/s (min 400 per container; billed hourly per 100 RU/s). Flat predictable price</td><td>Steady, predictable load; best with reservations</td></tr>
      <tr><td><b>Autoscale</b></td><td>You set a <i>max</i> RU/s; it scales between 10% and 100% of max automatically. Rate is about 1.5× manual per RU, but you only pay for what each hour used</td><td>Spiky or business-hours traffic; unknown load</td></tr>
      <tr><td><b>Serverless</b></td><td>No provisioning; pay per million RUs consumed. Single region, limited per-container throughput and size</td><td>Dev/test, small or very intermittent apps</td></tr></table>
      <p>Also available: a <b>free tier</b> (about 1,000 RU/s and 25 GB per account, one per subscription), shared database throughput across containers, and dedicated throughput per container for noisy ones.</p>` },
    { h: 'Consistency levels', p: `
      <table><tr><th>Level</th><th>Guarantee</th><th>Cost / use</th></tr>
      <tr><td><b>Strong</b></td><td>Always the latest committed write (linearizable)</td><td>Reads cost about 2× RU, higher latency, not available with multi-region writes. Rare</td></tr>
      <tr><td><b>Bounded staleness</b></td><td>Reads lag by at most K versions or T time</td><td>Ordered, predictable lag across regions</td></tr>
      <tr><td><b>Session</b> (default)</td><td>Within a session you read your own writes and see them in order</td><td>The right default for web and mobile apps</td></tr>
      <tr><td><b>Consistent prefix</b></td><td>Never see out-of-order writes</td><td>Rarely needed</td></tr>
      <tr><td><b>Eventual</b></td><td>No ordering guarantee, replicas converge</td><td>Cheapest and fastest; counts, likes, non-critical feeds</td></tr></table>
      <p>You set a default at the account and may <b>relax</b> it per request, never make it stronger than the account default.</p>` },
    { h: 'Global distribution, failover and backup', p: `
      <ul>
        <li><b>Add regions</b> with a click: data is replicated and each region has its own endpoint. With <b>single-write region</b>, other regions are read replicas. Reads become local and fast.</li>
        <li><b>Service-managed failover</b>: if the write region fails, Azure promotes the next region in your <b>failover priority</b> list (you can also fail over manually to test). With multi-region writes there is no failover step, the SDK just routes to another region.</li>
        <li><b>Multi-region writes</b> (multi-master): every region accepts writes. Concurrent updates to the same item need <b>conflict resolution</b> (default last-writer-wins on <code>_ts</code>, or a custom path/procedure). Costs more and cannot use strong consistency.</li>
        <li>Use <b>availability zones</b> in each region for in-region resilience.</li>
        <li><b>Backup</b>: periodic (default; automatic snapshots every few hours) or <b>continuous</b> (point-in-time restore for 7 or 30 days). Restores create a new account. Decide this at design time; deleted containers are not recoverable without a backup.</li>
        <li>Clients should list <b>preferred regions</b> in the SDK so failover and nearest-region reads happen automatically.</li>
      </ul>` },
    { h: 'Change feed, TTL and indexing', p: `
      <p><b>Change feed</b>: a persistent, ordered (per partition) record of inserts and updates of a container. (The default "latest version" mode does not show deletes; use soft-delete flags, or the all-versions-and-deletes mode where available.) Typical uses: update a search index or read model, send events, replicate to another store, trigger an Azure Function (the <i>Cosmos DB trigger</i>). Consumers keep their position in a <b>lease container</b>, so several independent processors can read the same feed at different speeds. Parallelism is limited by the number of physical partitions; reading the feed costs RUs, so a slow or under-provisioned consumer simply falls behind (lag), it does not slow the writers.</p>
      <p><b>TTL</b>: set <code>defaultTtl</code> on the container and/or a <code>ttl</code> (seconds) on items; expired items are removed in the background using spare RUs. Great for sessions, logs and caches, and it saves storage cost.</p>
      <p><b>Indexing</b>: by default every property is indexed, which makes writes cost more. For write-heavy containers, <b>exclude paths</b> you never filter on (<code>"/*"</code> excluded, then include the few you query), and add <b>composite indexes</b> for queries that <code>ORDER BY</code> several fields or filter plus sort.</p>` },
    { h: 'Retries, 429 and good client habits', p: `
      <p>When you exceed the provisioned RU/s of a partition, Cosmos returns <code>429 Too Many Requests</code> with <code>x-ms-retry-after-ms</code>. The official SDKs retry automatically (by default up to 9 times or 30 seconds in total) and honor the hint. So occasional 429s are normal and harmless. Worry when you see <b>lots of 429s, rising latency or failures after retries</b>. Then:</p>
      <ol>
        <li>Check normalized RU consumption per partition range. One at 100% → hot key → fix the data model or partition key.</li>
        <li>All ranges high → raise RU/s or turn on autoscale.</li>
        <li>Look at expensive queries (RU charge in diagnostics), missing partition key in queries, unneeded indexes.</li>
        <li>Use <b>direct mode</b>, one long-lived <code>CosmosClient</code> per application (singleton), bulk mode for loads, and set preferred regions.</li>
      </ol>
      <p>Security: turn off key-based authentication (<code>disableLocalAuth</code>), use <b>Cosmos DB built-in data roles</b> with managed identity, and a private endpoint (<code>Sql</code> sub-resource).</p>` },
  ],
  terms: [
    ['Container', 'The unit of scale in Cosmos DB: holds items, has a partition key, throughput and indexing policy.'],
    ['Partition key', 'The item property whose value decides which logical partition holds the item.'],
    ['Logical partition', 'All items sharing a partition key value. Limit about 20 GB and 10,000 RU/s.'],
    ['Physical partition', 'The server-side unit of storage and throughput that hosts one or more logical partitions.'],
    ['Hot partition', 'A partition receiving far more traffic than others, causing 429s while total RU/s looks sufficient.'],
    ['Request Unit (RU)', 'The normalized cost of an operation. You provision RU per second.'],
    ['Autoscale', 'Throughput mode that scales between 10% and 100% of a configured max RU/s.'],
    ['Serverless', 'Pay-per-request mode without provisioned throughput.'],
    ['429 / retry-after', 'Rate-limit response; the header says how long to wait before retrying.'],
    ['Consistency level', 'Trade-off between read freshness and latency/cost: strong, bounded staleness, session, consistent prefix, eventual.'],
    ['Session consistency', 'Default level: a client reads its own writes in order.'],
    ['Change feed', 'Ordered log of changes in a container, consumed via the SDK, the change feed processor or a Function trigger.'],
    ['Lease container', 'A helper container where change feed consumers store their progress.'],
    ['TTL', 'Time to live: seconds after which an item is automatically deleted.'],
    ['Composite index', 'An index on several properties to support multi-field ORDER BY or filter+sort queries.'],
    ['Multi-region writes', 'Every replica region accepts writes; conflicts are resolved by a policy.'],
  ],
  links: [
    ['Cosmos DB for NoSQL overview', 'https://learn.microsoft.com/azure/cosmos-db/nosql/'],
    ['Partitioning and horizontal scaling', 'https://learn.microsoft.com/azure/cosmos-db/partitioning-overview'],
    ['Request Units', 'https://learn.microsoft.com/azure/cosmos-db/request-units'],
    ['Consistency levels', 'https://learn.microsoft.com/azure/cosmos-db/consistency-levels'],
    ['Change feed', 'https://learn.microsoft.com/azure/cosmos-db/change-feed'],
    ['Diagnose 429 errors', 'https://learn.microsoft.com/azure/cosmos-db/nosql/troubleshoot-request-rate-too-large'],
    ['Configure role-based access control', 'https://learn.microsoft.com/azure/cosmos-db/nosql/how-to-grant-data-plane-access'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'cosmosmap', title: 'Partitions, change feed, regions', vb: [360, 470],
      desc: 'An orders API reads and writes a Cosmos container spread over three physical partitions. The change feed drives a Function that maintains a search view. The account is replicated to a second region that also accepts writes.',
      normal: 'Normal day: requests spread evenly over three partitions and the second region; the change feed is drained quickly.',
      zones: [
        { label: 'Region 1: Central India', x: 8, y: 150, w: 344, h: 62, tone: 'net' },
        { label: 'Region 2', x: 214, y: 396, w: 138, h: 68, tone: 'ext' },
      ],
      nodes: [
        { id: 'cl', label: 'Clients', sub: 'web / mobile', icon: '📱', x: 180, y: 40, kind: 'source', rate: 2.4,
          info: { what: 'Users placing and reading orders.', how: ['Requests carry the tenant/customer id used as partition key'] } },
        { id: 'api', label: 'Orders API', sub: 'SDK · retry 429', icon: '⚡', x: 180, y: 105, conc: 20, cap: 40, retries: 3, retryDelay: 0.8,
          info: { what: 'Uses one long-lived CosmosClient with preferred regions. The SDK retries 429 using the retry-after hint.', how: ['Point read by id + partition key ≈ 1 RU', 'Managed identity with the Cosmos DB data contributor role'], breaks: ['Creating a new client per request', 'Queries without the partition key'], see: 'rbac-mi' } },
        { id: 'p1', label: 'Partition 1', sub: 'keys A–H', icon: '🧩', x: 65, y: 190, w: 96, conc: 2, cap: 0.8, maxWait: 1,
          info: { what: 'A physical partition: about 10,000 RU/s and 50 GB. Its slice of the total RU/s is shared by every logical key it holds.', how: ['429 when its share is exhausted'], breaks: ['One very busy key lives here: that key cannot use other partitions\' spare capacity'] } },
        { id: 'p2', label: 'Partition 2', sub: 'keys I–Q', icon: '🧩', x: 180, y: 190, w: 96, conc: 2, cap: 0.8, maxWait: 1, info: { what: 'Second physical partition.' } },
        { id: 'p3', label: 'Partition 3', sub: 'keys R–Z', icon: '🧩', x: 295, y: 190, w: 96, conc: 2, cap: 0.8, maxWait: 1, info: { what: 'Third physical partition.' } },
        { id: 'cf', label: 'Change feed', sub: 'ordered log', icon: '📜', x: 180, y: 270, kind: 'queue', queue: true, cap: 8, qmax: 40,
          info: { what: 'Every insert and update is appended per partition. Consumers keep their own position in the lease container.', how: ['Reading costs RUs', 'Latest-version mode does not emit deletes'], breaks: ['Consumer too slow → lag grows, but writers are never blocked'] } },
        { id: 'fn', label: 'Function', sub: 'Cosmos trigger', icon: 'ƒ', x: 180, y: 345, conc: 3, cap: 4,
          info: { what: 'Runs when documents change. Updates a read model or search index and must be idempotent (batches can repeat).', how: ['Leases in a separate container', 'Scales out up to the number of physical partitions'], see: 'functions' } },
        { id: 'view', label: 'Search view', sub: 'AI Search / SQL', icon: '🔎', x: 70, y: 420, kind: 'store', conc: 8, cap: 20, info: { what: 'A query-optimised copy of the data, built from the change feed.' } },
        { id: 'rb', label: 'Region 2', sub: 'also accepts writes', icon: '🌏', x: 283, y: 428, w: 110, kind: 'store', conc: 4, cap: 6,
          info: { what: 'A replica region. With multi-region writes it takes its share of writes and serves local reads; the SDK sends clients to the nearest region listed in preferred regions.', how: ['Conflict resolution policy for concurrent writes', 'Each added region bills RU/s again'], see: 'ha-dr' } },
      ],
      links: [
        { from: 'cl', to: 'api', label: 'HTTPS' },
        { from: 'api', to: 'p1', w: 1, sync: true },
        { from: 'api', to: 'p2', w: 1, sync: true, label: 'by key' },
        { from: 'api', to: 'p3', w: 1, sync: true },
        { from: 'api', to: 'rb', w: 3, sync: true, via: [[345, 105], [345, 428]] },
        { from: 'p1', to: 'cf' }, { from: 'p2', to: 'cf' }, { from: 'p3', to: 'cf' },
        { from: 'cf', to: 'fn', label: 'trigger' },
        { from: 'fn', to: 'view', label: 'upsert' },
      ],
      scenarios: [
        { id: 'hot', label: 'Hot partition 429', slow: { p1: 0.2 }, desc: '<b>One tenant\'s key lives in partition 1 and drains its RU budget.</b> Requests to it get <code>429</code>, the SDK retries after the hint (amber) and some still fail (red ✕). Partitions 2 and 3 are nearly idle. Adding RU/s helps only a little; the fix is a better key (add a suffix, hierarchical key) or a cache.' },
        { id: 'reg', label: 'Region 1 outage', down: ['p1', 'p2', 'p3'], desc: '<b>Region 1 is down.</b> Requests routed there fail; the SDK retries and, with preferred regions and multi-region writes, requests move to Region 2 (these are the green deliveries). The share that still picked Region 1 shows up as retries or failures in this simple model. With single-write accounts you would wait for (or trigger) a failover instead.' },
        { id: 'cfslow', label: 'Feed consumer slow', slow: { fn: 0.15 }, desc: '<b>The change feed consumer is slow</b> (for example a slow search index). The change feed backlog grows: lag. The API and all partitions are unaffected. Fix: scale the Function out, batch, or fix the slow dependency, before lag exceeds your business tolerance.' },
        { id: 'peak', label: 'Peak ×3', load: 3, desc: '<b>Traffic ×3.</b> Even with an even key, the total RU budget of the partitions is exceeded: all three throttle (retries and some failures) while Region 2 still has room. Turn on <b>autoscale</b> so RU/s follows the load, and keep SDK retries on.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'A write, a read, and a change', diagram: 'cosmosmap',
      steps: [
        { t: 'The API builds the request', links: ['cl>api'], d: '<p>The request carries the item and its partition key value (for example <code>tenantId</code>). The SDK hashes the key to find the right physical partition, and picks the closest region from the preferred-regions list.</p>' },
        { t: 'Write to a partition', links: ['api>p2'], d: '<p>The write costs about 5–6 RU for a 1 KB item. The item is committed to the replicas of that partition (quorum inside the region). The response includes <code>x-ms-request-charge</code> and, depending on consistency, a session token.</p>', tip: 'Log the request charge of expensive operations. It is your cost meter.' },
        { t: 'Budget exceeded: 429', nodes: ['p1', 'api'], d: '<p>If the partition has no RU left in this second, the response is <code>429</code> with <code>x-ms-retry-after-ms</code>. The SDK waits that long and tries again (up to 9 times / 30 s by default). Your code sees nothing unless retries are exhausted.</p>', warn: 'Many 429s with one partition at 100% normalized RU is a data-modelling problem, not a capacity problem.' },
        { t: 'Replication and multi-region writes', links: ['api>rb'], d: '<p>Every write is replicated to other regions asynchronously (except strong consistency). With multi-region writes each region also accepts writes; conflicts are resolved by last writer wins or your own logic.</p>' },
        { t: 'The change feed records the change', links: ['p1>cf', 'p2>cf', 'p3>cf'], d: '<p>Each change is appended in order per partition. Consumers read it at their own pace and store a continuation in the lease container.</p>' },
        { t: 'The Function updates the view', links: ['cf>fn', 'fn>view'], d: '<p>The trigger hands batches of changed documents to the Function, which upserts them in the search index. Make it idempotent: after a crash, a batch can be delivered again.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Pick the <b>capacity mode</b> by how steady the load is, and the <b>consistency level</b> by how fresh reads must be.',
    cols: ['', 'Provisioned', 'Autoscale', 'Serverless', 'Free tier'],
    rows: [
      ['Billing', 'Per 100 RU/s per hour set', 'Per 100 RU/s of the highest scale used each hour (about 1.5× rate)', 'Per million RU consumed', 'First ~1,000 RU/s and 25 GB free'],
      ['Scales automatically', 'No (manual or script)', 'Yes, 10% to 100% of max', 'Yes, within limits', 'No'],
      ['Min throughput', '400 RU/s per container', '1,000 RU/s max (scales 100 to 1,000)', 'None', '400'],
      ['Regions', 'Many', 'Many', 'One', 'Many'],
      ['Best for', 'Steady 24x7 load, reservations', 'Spiky, unknown or office-hours load', 'Dev/test, tiny or rare workloads', 'Learning and small apps'],
      ['Risk', 'Over-pay at idle, 429 at spikes', 'Pays 1.5× if load is flat all day', 'Throughput and size caps', 'One per subscription'],
    ],
    best: [
      { name: 'Autoscale', when: 'The default for new production containers when you do not know the peak. Cost follows the load.' },
      { name: 'Provisioned + reservation', when: 'A flat, well-known load running all day. Reserved capacity can cut cost by up to about 60%.' },
      { name: 'Serverless', when: 'Prototypes, tests, or apps with a few thousand requests per day.' },
      { name: 'Session consistency', when: 'Almost all apps. Use eventual for non-critical counters and strong only with a proven need.' },
      { name: 'Multi-region writes', when: 'Users in several continents need local writes and you can handle conflicts. Otherwise single write region plus read replicas is simpler and cheaper.' },
    ],
  },
  decide: {
    title: 'Cosmos DB or something else, and which mode?', start: 'q1',
    nodes: {
      q1: { q: 'Is the access mostly "get or write an item by a key", at high volume or low latency?', a: [['Yes', 'q2'], ['No, I need joins, complex reports and relational integrity', 'rSql']] },
      q2: { q: 'Is the data tiny and only a cache of other data?', a: [['Yes', 'rRedis'], ['No', 'q3']] },
      q3: { q: 'Do you have a partition key with many distinct values that spreads traffic evenly?', a: [['Yes', 'q4'], ['Not sure / one value dominates', 'rModel']] },
      q4: { q: 'How predictable is the load?', a: [['Flat all day', 'rProv'], ['Spiky or unknown', 'rAuto'], ['Tiny, dev or test', 'rServerless']] },
      rSql: { r: 'Azure SQL Database', why: 'Relational model, joins and reporting. See the sql chapter.' },
      rRedis: { r: 'Azure Cache for Redis / Managed Redis', why: 'In-memory cache with TTL. Not a system of record.' },
      rModel: { r: 'Redesign the key first', why: 'Use a synthetic or hierarchical partition key. A wrong key cannot be fixed with more RU/s.' },
      rProv: { r: 'Provisioned throughput (with a reservation)', why: 'Predictable cost, flat load.' },
      rAuto: { r: 'Autoscale throughput', why: 'Scales to load and prevents 429s on spikes; set the max to the real peak.' },
      rServerless: { r: 'Serverless', why: 'Pay only for requests; single region; small scale.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monthly cost for one container workload. Peak RU/s is what you need at busiest; the rest of the time the load is about 10% of that. Prices are approximate list prices per region and editable. Serverless is single-region only, so it ignores the region count.',
    inputs: [
      { id: 'peak', label: 'Peak throughput needed', min: 400, max: 200000, val: 3000, log: true, unit: 'RU/s' },
      { id: 'busy', label: 'Share of the month at peak', min: 1, max: 100, val: 20, unit: '%' },
      { id: 'gb', label: 'Data stored', min: 1, max: 5000, val: 100, log: true, unit: 'GB' },
      { id: 'reg', label: 'Regions', min: 1, max: 3, val: 1, unit: '' },
    ],
    plans: [
      { name: 'Provisioned (set to peak)', note: 'flat cost 24x7', items: [
        { label: 'Throughput', note: 'per 100 RU/s per hour about $0.008', unit: '100 RU/s-month', price: 5.84, qty: v => v.peak / 100 * v.reg },
        { label: 'Storage', unit: 'GB-month', price: 0.25, qty: v => v.gb * v.reg },
      ] },
      { name: 'Autoscale (max = peak)', note: 'billed on hourly highest scale, min 10%', items: [
        { label: 'Hours at peak', note: 'per 100 RU/s per hour about $0.012', unit: '100 RU/s-hours', price: 0.012, qty: v => v.peak / 100 * 730 * v.busy / 100 * v.reg },
        { label: 'Hours at the 10% floor', unit: '100 RU/s-hours', price: 0.012, qty: v => v.peak / 100 * 0.1 * 730 * (1 - v.busy / 100) * v.reg },
        { label: 'Storage', unit: 'GB-month', price: 0.25, qty: v => v.gb * v.reg },
      ] },
      { name: 'Serverless', note: 'single region; assumes half of peak used while busy', items: [
        { label: 'RUs consumed', note: 'about $0.25 per million RU', unit: 'million RU', price: 0.25, qty: v => v.peak * 0.5 * (v.busy / 100) * 2.63 },
        { label: 'Storage', unit: 'GB-month', price: 0.25, qty: v => v.gb },
      ] },
    ],
    tips: [
      'Autoscale usually wins when you are at peak less than about two thirds of the time; manual wins for flat load, especially with a 1 or 3-year reservation.',
      'Every extra region multiplies the RU/s bill. Add regions for a reason (latency or DR), not by habit.',
      'Cut RUs, not just prices: point reads instead of queries, fewer indexed paths, smaller items, projections instead of <code>SELECT *</code>.',
      'Use TTL to age out sessions and logs, and keep big blobs in Storage with a reference in the item.',
      'Watch cross-partition queries in the RU diagnostics; they are the usual source of surprise bills.',
      'The free tier (about 1,000 RU/s + 25 GB) covers many small apps entirely.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build an orders container with a sensible partition key, autoscale throughput, identity-only access, TTL, a second region and a Function reading the change feed.',
    arch: 'Account <code>cosmos-shop-prod</code> (Central India + South India) → database <code>shop</code> → container <code>orders</code> (partition key <code>/customerId</code>, autoscale max 4,000 RU/s) → change feed → Function.',
    steps: [
      { t: 'Create the account', d: 'Session consistency, zone redundancy, two regions, automatic failover, and <b>local (key) auth disabled</b>.',
        portal: '1. Create a resource → <b>Azure Cosmos DB</b> → <b>Azure Cosmos DB for NoSQL</b>.\n2. Capacity mode <b>Provisioned throughput</b>. Region <b>Central India</b>, availability zones <b>Enable</b>.\n3. Global distribution: <b>Geo-redundancy</b> enable; add <b>South India</b>.\n4. Networking: private endpoint later. Security: disable key-based authentication after creation.',
        cli: `az cosmosdb create -g rg-shop-prod -n cosmos-shop-prod --kind GlobalDocumentDB \\
  --default-consistency-level Session --enable-automatic-failover true \\
  --locations regionName=centralindia failoverPriority=0 isZoneRedundant=True \\
  --locations regionName=southindia failoverPriority=1 isZoneRedundant=False
az cosmosdb sql database create -g rg-shop-prod -a cosmos-shop-prod -n shop`,
        bicep: `param location string = resourceGroup().location

resource acct 'Microsoft.DocumentDB/databaseAccounts@2024-05-15' = {
  name: 'cosmos-shop-prod'
  location: location
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    consistencyPolicy: { defaultConsistencyLevel: 'Session' }
    enableAutomaticFailover: true
    disableLocalAuth: true
    publicNetworkAccess: 'Disabled'
    locations: [
      { locationName: 'centralindia', failoverPriority: 0, isZoneRedundant: true }
      { locationName: 'southindia', failoverPriority: 1, isZoneRedundant: false }
    ]
  }
}

resource db 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-05-15' = {
  parent: acct
  name: 'shop'
  properties: { resource: { id: 'shop' } }
}` },
      { t: 'Create the container with a good key, autoscale and TTL', d: 'Partition by <code>/customerId</code> (many values, in most queries). Autoscale 400–4,000 RU/s. Optimised indexing policy.',
        portal: '1. Data Explorer → <b>New Container</b>: database <code>shop</code>, id <code>orders</code>, partition key <code>/customerId</code>.\n2. Throughput: <b>Autoscale</b>, max <b>4000</b> RU/s.\n3. Container → Settings: Time to Live <b>On (no default)</b> so items can carry their own <code>ttl</code>.',
        cli: `az cosmosdb sql container create -g rg-shop-prod -a cosmos-shop-prod -d shop -n orders \\
  --partition-key-path "/customerId" --max-throughput 4000 --ttl -1`,
        bicep: `resource orders 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: db
  name: 'orders'
  properties: {
    resource: {
      id: 'orders'
      partitionKey: { paths: [ '/customerId' ], kind: 'Hash', version: 2 }
      defaultTtl: -1
      indexingPolicy: {
        indexingMode: 'consistent'
        includedPaths: [ { path: '/customerId/?' }, { path: '/status/?' }, { path: '/createdAt/?' } ]
        excludedPaths: [ { path: '/*' } ]
        compositeIndexes: [ [ { path: '/customerId', order: 'ascending' }, { path: '/createdAt', order: 'descending' } ] ]
      }
    }
    options: { autoscaleSettings: { maxThroughput: 4000 } }
  }
}` },
      { t: 'Give the app identity data access', d: 'Cosmos DB data roles are separate from Azure RBAC. Built-in role id <code>00000000-0000-0000-0000-000000000002</code> is <i>Cosmos DB Built-in Data Contributor</i>.',
        cli: `API_PID=$(az webapp identity assign -g rg-shop-prod -n app-shop-api --query principalId -o tsv)
az cosmosdb sql role assignment create -g rg-shop-prod -a cosmos-shop-prod \\
  --role-definition-id 00000000-0000-0000-0000-000000000002 \\
  --principal-id $API_PID --scope "/dbs/shop"`,
        portal: '1. Portal does not manage data roles in IAM; use the CLI or Bicep (<code>sqlRoleAssignments</code>).\n2. Remove any use of account keys from app settings.' },
      { t: 'Write and read with the SDK', d: 'One long-lived client, point reads, partition key on every query.',
        code: `# pip install azure-cosmos azure-identity
from azure.identity import DefaultAzureCredential
from azure.cosmos import CosmosClient, PartitionKey

client = CosmosClient('https://cosmos-shop-prod.documents.azure.com:443/',
                      credential=DefaultAzureCredential(),
                      preferred_locations=['Central India', 'South India'])   # create ONCE, reuse
container = client.get_database_client('shop').get_container_client('orders')

item = {'id': 'ord-1001', 'customerId': 'cust-42', 'status': 'new', 'total': 1999,
        'createdAt': '2026-12-11T10:15:00Z', 'ttl': 60 * 60 * 24 * 365}      # delete after 1 year
container.upsert_item(item)

# point read: cheapest operation (about 1 RU for 1 KB)
o = container.read_item(item='ord-1001', partition_key='cust-42')

# query inside one partition (no fan-out)
rows = list(container.query_items(
    query='SELECT c.id, c.total FROM c WHERE c.customerId = @c ORDER BY c.createdAt DESC',
    parameters=[{'name': '@c', 'value': 'cust-42'}], partition_key='cust-42'))
print(o['status'], len(rows), container.client_connection.last_response_headers.get('x-ms-request-charge'))` },
      { t: 'React to changes with a Function', d: 'The Cosmos DB trigger uses a lease container and managed identity.',
        code: `# function_app.py  (Python v2 model)
import logging, azure.functions as func
app = func.FunctionApp()

@app.cosmos_db_trigger(arg_name='docs', connection='CosmosConn', database_name='shop',
    container_name='orders', lease_container_name='leases', create_lease_container_if_not_exists=True)
def on_orders_changed(docs: func.DocumentList):
    for d in docs:                                  # batches can repeat: upsert, never insert
        logging.info('changed %s status=%s', d['id'], d.get('status'))
        upsert_into_search(d)

# App settings (identity based, no key):
#   CosmosConn__accountEndpoint = https://cosmos-shop-prod.documents.azure.com:443/
# The identity needs the data contributor role on the database AND on the leases container.`,
        cli: `az cosmosdb sql container create -g rg-shop-prod -a cosmos-shop-prod -d shop -n leases \\
  --partition-key-path "/id" --throughput 400` },
      { t: 'Alert on throttling and hot partitions', d: 'Alert on the rate of 429s and on normalized RU consumption.',
        cli: `COSMOS_ID=$(az cosmosdb show -g rg-shop-prod -n cosmos-shop-prod --query id -o tsv)
az monitor metrics alert create -g rg-shop-prod -n cosmos-ru-high --scopes $COSMOS_ID \\
  --condition "max NormalizedRUConsumption > 80" --window-size 15m --evaluation-frequency 5m \\
  --action <action-group-id>
az monitor metrics alert create -g rg-shop-prod -n cosmos-429 --scopes $COSMOS_ID \\
  --condition "total TotalRequests > 100 where StatusCode includes 429" \\
  --window-size 5m --evaluation-frequency 5m --action <action-group-id>`,
        portal: '1. Cosmos account → <b>Monitoring → Insights → Throughput</b>: view <b>Normalized RU Consumption by PartitionKeyRangeId</b>.\n2. <b>Alerts → New rule</b>: Normalized RU Consumption max &gt; 80 for 15 minutes, and Total Requests split by StatusCode = 429.' },
    ],
    verify: [
      'A call with an account key fails (local auth disabled); the managed identity works.',
      'Insert 100 items with different <code>customerId</code>; Insights shows load spread across partition key ranges.',
      'Write items with TTL 60: they disappear after about a minute (plus background delay).',
      'Fail over manually in a test account: the SDK keeps working using preferred regions.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Low-cardinality or time-based partition key', symptom: '429 on one partition while the container looks idle; 20 GB logical partition limit errors.', cause: 'Key such as <code>/status</code>, <code>/country</code> or a date concentrates traffic.', fix: 'Choose a high-cardinality key, a synthetic key or a hierarchical key; migrate to a new container.' },
    { t: 'Cross-partition queries everywhere', symptom: 'High RU charges and latency that grows with data size.', cause: 'Queries without the partition key fan out to every partition.', fix: 'Include the key, create a second container (or use the change feed) keyed for the other access pattern.' },
    { t: 'New CosmosClient per request', symptom: 'Slow calls, socket exhaustion, connection errors.', cause: 'Clients are expensive and should be singletons.', fix: 'Create one client at startup, share it, and set preferred regions.' },
    { t: 'Fixing 429 by only adding RU/s', symptom: 'Doubling RU/s barely changes throttling.', cause: 'A hot key is limited to one partition (about 10,000 RU/s).', fix: 'Check normalized RU per range; remodel the key; cache hot items.' },
    { t: 'Default indexing on write-heavy data', symptom: 'Writes cost 10+ RU and the bill grows.', cause: 'Every property is indexed.', fix: 'Exclude unused paths, index only what you filter or sort on, add composite indexes.' },
    { t: 'Change feed consumer not idempotent', symptom: 'Duplicate rows in the view after a restart.', cause: 'Batches are delivered at least once.', fix: 'Upsert by id; keep the Function stateless; monitor change feed lag.' },
    { t: 'Strong consistency or multi-write by default', symptom: 'Higher latency and cost; strong cannot be combined with multi-region writes.', cause: 'Over-engineering for correctness that session would give.', fix: 'Start with session consistency and a single write region; justify each upgrade.' },
    { t: 'No backup decision', symptom: 'A deleted container cannot be recovered.', cause: 'Periodic backup with short retention or none restored in practice.', fix: 'Pick continuous backup (7 or 30 days) for important data and test a restore.' },
    { t: 'Keys in configuration', symptom: 'Primary keys appear in app settings and scripts.', cause: 'Copied from the portal.', fix: 'Disable local auth; use Cosmos data roles with managed identity; private endpoint.' },
  ],

  checklist: [
    'Partition key chosen from the main access patterns, with high cardinality and even traffic; hot-key risk reviewed.',
    'Point reads and single-partition queries for the hot paths; cross-partition queries measured.',
    'Throughput mode matches load shape (autoscale by default); max RU/s sized from measured peaks.',
    'Indexing policy trimmed and composite indexes added where needed.',
    'Session consistency unless a documented need; preferred regions set in the SDK.',
    'Local (key) authentication disabled; data-plane RBAC with managed identity; private endpoint and DNS in place.',
    'Single CosmosClient instance; SDK retry defaults left on; 429 rate and normalized RU alerted.',
    'Change feed consumers idempotent, with lag monitored and a lease container sized.',
    'Backup mode chosen (continuous for critical data); regional failover tested.',
  ],
  quiz: [
    { q: 'What makes a good partition key?', a: ['A date', 'A boolean flag', 'A high-cardinality property used in most queries', 'The item id only, always'], c: 2, why: 'Many distinct values, evenly accessed and present in common filters.' },
    { q: 'You get many 429s but total RU/s looks sufficient. Most likely cause?', a: ['Wrong region', 'A hot partition', 'TLS version', 'TTL'], c: 1, why: 'One physical partition ran out of its share while others are idle.' },
    { q: 'Which consistency level is the default and suits most apps?', a: ['Strong', 'Session', 'Eventual', 'Consistent prefix'], c: 1, why: 'Session gives read-your-own-writes within a client session at low cost.' },
    { q: 'What does the SDK do on a 429?', a: ['Fails immediately', 'Waits for the retry-after hint and retries automatically', 'Switches to strong consistency', 'Deletes the item'], c: 1, why: 'Default retries up to 9 times / 30 seconds, honoring x-ms-retry-after-ms.' },
    { q: 'Spiky workload, unknown peak, production. Which mode?', a: ['Autoscale', 'Serverless always', 'Manual at the minimum', 'Free tier'], c: 0, why: 'Autoscale follows load between 10% and 100% of the max.' },
    { q: 'The change feed consumer is slow. What happens to writers?', a: ['They are blocked', 'Nothing; the consumer\'s lag grows', 'The container is locked', 'Writes are rejected'], c: 1, why: 'Readers progress independently; only that reader falls behind.' },
    { q: 'What do you need to access Cosmos data with a managed identity?', a: ['Azure Owner role', 'A Cosmos DB data-plane role assignment', 'The primary key', 'A SAS token'], c: 1, why: 'Cosmos has its own data roles (for example Built-in Data Contributor).' },
  ],
});

BOOK.add({
  id: 'analytics-data', part: 8, order: 4, icon: '📊', minutes: 40,
  title: 'Data movement & analytics',
  tagline: 'Data Factory, Fabric, Synapse, Databricks, the medallion lake and Power BI, and when plain SQL is enough.',
  summary: 'Analytics on Azure is a pipeline: <b>copy data from sources</b> (Data Factory, with a <b>self-hosted integration runtime</b> for on-premises systems), <b>land it in a lake</b> (bronze), <b>clean it</b> (silver), <b>model it for business</b> (gold), serve it from a <b>warehouse or lakehouse</b> and show it in <b>Power BI</b>. The big choice today is <b>Microsoft Fabric</b> (one SaaS platform) versus assembling Synapse, Databricks and storage yourself. And often the right answer is much simpler: <b>one Azure SQL database and Power BI</b>.',
  analogy: 'Think of a <b>water supply</b>. Sources are rivers and wells (ERP, SaaS apps, files). Pipes and pumps (Data Factory, self-hosted runtime) bring the water to a reservoir (the lake) in its raw form (bronze). A filtration plant cleans it (silver), a bottling plant packages exactly what shops need (gold), and the tap in your kitchen is the report (Power BI). If the pump near the well fails, the town still has water from the reservoir, just not fresh.',
  points: [
    '<b>Azure Data Factory (ADF)</b> orchestrates and copies data: <b>pipelines</b> of <b>activities</b>, started by <b>triggers</b>, running on an <b>integration runtime (IR)</b>.',
    'The <b>Azure IR</b> is managed by Microsoft. The <b>self-hosted IR</b> is software you install on your own machines to reach on-premises or private-network sources over <b>outbound HTTPS only</b>. Install it on at least two nodes.',
    '<b>Medallion architecture</b>: <b>bronze</b> = raw, as received; <b>silver</b> = cleaned, de-duplicated, typed; <b>gold</b> = business-ready tables. Keep raw data so you can always rebuild.',
    '<b>Microsoft Fabric</b> bundles Data Factory, lakehouse, warehouse, real-time analytics and Power BI over one lake (<b>OneLake</b>) with capacity pricing. It is the default for new projects. <b>Synapse</b> and <b>Databricks</b> remain valid in some situations.',
    '<b>Batch</b> (hourly/daily) is simpler and cheaper and enough for most reporting. Use <b>streaming</b> only when minutes of delay really cost money.',
    '<b>Do you need any of this?</b> For one or two sources and under a few hundred GB, <b>Azure SQL + Power BI</b> is simpler, cheaper and easier to run.',
    'Design loads to be <b>incremental</b> (watermarks, change tracking) and <b>idempotent</b> (rerun without duplicates). Plan the one-time <b>backfill</b> separately.',
  ],
  read: [
    { h: 'The shape of an analytics platform', p: `
      <p>Almost every analytics system, whatever the product names, has the same five stages:</p>
      <ol>
        <li><b>Ingest</b> – pull data from operational systems (databases, files, APIs, events) on a schedule or on change.</li>
        <li><b>Store</b> – put it in cheap, durable storage (a <b>data lake</b>: files in Blob/ADLS Gen2, usually Parquet or Delta).</li>
        <li><b>Transform</b> – clean and reshape it (SQL, Spark, dataflows).</li>
        <li><b>Serve</b> – expose modelled tables to fast query engines (a lakehouse SQL endpoint or a warehouse).</li>
        <li><b>Visualise</b> – dashboards and reports (Power BI), or feed ML and APIs.</li>
      </ol>
      <p>Why not just report on the live ERP database? Because reports scan big ranges and slow down the system that takes orders, because source data is messy and changes, and because you want history and many sources joined together. The analytics copy isolates that load.</p>` },
    { h: 'Azure Data Factory: pipelines, triggers, runtimes', p: `
      <p>ADF is a managed orchestration and data-movement service with a drag-and-drop designer (and JSON/Git underneath).</p>
      <ul>
        <li><b>Linked service</b> = a connection (like a connection string with credentials, preferably Key Vault or managed identity). <b>Dataset</b> = a named shape of data inside it.</li>
        <li><b>Pipeline</b> = a graph of <b>activities</b>: Copy, Lookup, ForEach, If, Web, Stored procedure, Notebook, Data Flow. Activities can have retry count, timeout and on-failure paths.</li>
        <li><b>Triggers</b>: schedule, <b>tumbling window</b> (fixed back-to-back windows, good for incremental loads and backfills), storage events (new blob) and custom events.</li>
        <li><b>Integration runtime (IR)</b> – the compute that actually runs copies and connects to sources:
          <table><tr><th>IR</th><th>Where it runs</th><th>Use for</th></tr>
          <tr><td>Azure IR</td><td>Microsoft-managed, auto-scaled; optional managed VNet with private endpoints</td><td>Cloud sources: Azure services, SaaS, public endpoints</td></tr>
          <tr><td>Self-hosted IR (SHIR)</td><td>Your Windows machine(s), on-premises or in a VNet</td><td>On-prem databases and file shares, sources behind a firewall or private network</td></tr>
          <tr><td>Azure-SSIS IR</td><td>Managed cluster for SSIS packages</td><td>Lift-and-shift of existing SSIS</td></tr></table></li>
      </ul>
      <p><b>Self-hosted IR in practice:</b> the agent opens <i>outbound</i> connections to Azure (port 443); no inbound firewall hole is needed. One logical IR can have up to four <b>nodes</b>: with two or more, work is balanced and the loss of one machine does not stop the pipelines. Size it (CPU, RAM, network) for your parallel copies, keep it patched and monitored, and keep it close to the source, not on the source database server itself. A single-node SHIR is the most common cause of "the nightly load did not run".</p>` },
    { h: 'Lakehouse and the medallion layers', p: `
      <p>A <b>lakehouse</b> keeps data as open files (Parquet inside <b>Delta Lake</b> tables, which add transactions, updates and time travel) on a lake, and lets SQL and Spark engines query them directly. The common folder convention is the <b>medallion architecture</b>:</p>
      <table><tr><th>Layer</th><th>Contents</th><th>Rules</th></tr>
      <tr><td><b>Bronze</b></td><td>Raw copy of source data, same shape, plus load time and source file</td><td>Append-only. No business logic. Keep forever (or per policy) so you can reprocess</td></tr>
      <tr><td><b>Silver</b></td><td>Cleaned and conformed: types fixed, duplicates removed, bad rows quarantined, keys standardised</td><td>One table per entity (customer, order). Reusable by many consumers</td></tr>
      <tr><td><b>Gold</b></td><td>Business-ready: star schema, aggregates, KPIs</td><td>Designed for a use case. Fast, simple, documented. This is what Power BI reads</td></tr></table>
      <p>Why layers? If a rule changes you re-run silver and gold from bronze, never re-extract from the (slow, fragile) source. Use a storage account with hierarchical namespace (see the <b>storage</b> chapter), separate containers or folders per layer, and ACLs so only pipelines write.</p>` },
    { h: 'Fabric vs Synapse vs Databricks', p: `
      <table><tr><th></th><th>Microsoft Fabric</th><th>Azure Synapse Analytics</th><th>Azure Databricks</th></tr>
      <tr><td>Model</td><td>SaaS: one capacity, everything included</td><td>PaaS workspace: SQL pools, Spark pools, pipelines</td><td>PaaS Spark platform (partner, first-party on Azure)</td></tr>
      <tr><td>Storage</td><td><b>OneLake</b>: one logical lake per tenant, Delta/Parquet, <i>shortcuts</i> to other lakes</td><td>Your ADLS Gen2</td><td>Your ADLS Gen2 + Unity Catalog</td></tr>
      <tr><td>SQL warehouse</td><td>Warehouse and lakehouse SQL endpoint</td><td>Dedicated SQL pool, serverless SQL</td><td>Databricks SQL</td></tr>
      <tr><td>Pipelines</td><td>Data Factory built in</td><td>Synapse pipelines (ADF engine)</td><td>Workflows / use ADF</td></tr>
      <tr><td>BI</td><td>Power BI built in, <b>Direct Lake</b> mode</td><td>Power BI separate</td><td>Power BI separate</td></tr>
      <tr><td>Billing</td><td>Capacity (F SKUs), can pause; storage extra</td><td>Per DWU, per TB scanned, per Spark vCore-hour</td><td>DBU + VM hours</td></tr>
      <tr><td>Strength</td><td>Fast to start, little infrastructure, integrated governance</td><td>Existing estates, T-SQL dedicated pools</td><td>Advanced data engineering, ML, very large Spark, multi-cloud</td></tr></table>
      <p><b>Guidance:</b> for a new Azure-centric project start with <b>Fabric</b>. Stay on <b>Synapse</b> if you already run it and it works; plan a migration rather than starting new there. Choose <b>Databricks</b> when your team lives in Spark/notebooks and ML, or has multi-cloud needs. <b>Data Factory</b> remains the standalone orchestrator and copy engine for all of them (Fabric includes its own version).</p>` },
    { h: 'Batch vs streaming', p: `
      <ul>
        <li><b>Batch</b>: run every hour, night or on file arrival. Simple, restartable, cheapest. Right for finance, sales and operational reporting.</li>
        <li><b>Micro-batch / streaming</b>: events flow continuously through <b>Event Hubs</b> (see the messaging chapter) into Stream Analytics, Spark Structured Streaming or Fabric Eventstream/Real-Time Intelligence, with results in seconds. Right for live monitoring, fraud and IoT alerting.</li>
        <li>A useful middle: <b>change data capture</b> (CDC) into the lake every few minutes, then batch transform.</li>
      </ul>
      <p class="note">Ask the business: "what decision changes if this number is 15 minutes old instead of 15 seconds?" Usually the answer is none, and batch is correct.</p>` },
    { h: 'Loading well: incremental, idempotent, backfill', p: `
      <ul>
        <li><b>Full load</b> every night is easy but expensive and slow as data grows. <b>Incremental load</b> copies only rows changed since the last <b>watermark</b> (a <code>modified_at</code> column, a rowversion, SQL change tracking/CDC). Store the watermark in a control table.</li>
        <li><b>Idempotent</b>: a re-run of the same window must not duplicate rows. Write into a staging path and <b>MERGE/upsert</b> by key, or overwrite a partition.</li>
        <li><b>Backfill</b> (first historic load of years of data) behaves differently from daily loads: split it into windows (tumbling window by month), limit parallelism so you do not crush the source system, and run off-hours. Do not use the same pipeline settings as the daily load.</li>
        <li><b>Source slowness</b> is the main bottleneck. Throttle parallel copies, read from a replica or backup copy, and set timeouts and retries on activities.</li>
        <li><b>Data quality</b>: reject or quarantine bad rows into a side folder with a reason; count rows in and out and alert on big differences.</li>
        <li>Monitor: pipeline failures, duration trends, rows copied, SHIR node status and CPU. Send ADF diagnostics to Log Analytics and alert.</li>
      </ul>` },
    { h: 'Power BI in one page', p: `
      <ul>
        <li>A <b>semantic model</b> (dataset) holds tables, relationships and measures (DAX). Reports and dashboards sit on top.</li>
        <li><b>Import</b> mode copies data into the model (fastest, scheduled refresh). <b>DirectQuery</b> queries the source live (fresher, slower, load on the source). <b>Direct Lake</b> (Fabric) reads Delta files in OneLake directly with import-like speed.</li>
        <li>Sources behind a firewall need an <b>on-premises data gateway</b> (a different thing from the ADF self-hosted IR, though they look similar).</li>
        <li>Licences: <b>Pro</b> (about $14 per user per month) or <b>Premium Per User</b> (about $24) for creators and consumers; with Fabric capacity F64 or larger, viewers can read reports with a free licence.</li>
        <li><b>Row-level security</b> restricts what each user sees. Model for a <b>star schema</b> (facts and dimensions); it keeps measures simple and fast.</li>
      </ul>` },
    { h: 'When plain Azure SQL is enough', p: `
      <p>A lake, pipelines and Spark are real engineering and operating cost. Skip them when <b>all</b> of these hold: a few sources, a total size under a few hundred GB (up to about 1 TB is fine), reports need data a few times a day, and your team knows SQL. Then:</p>
      <ul>
        <li>Replicate or copy source data into <b>an Azure SQL database</b> (or use a readable geo-secondary / read scale-out replica of the production DB for reporting).</li>
        <li>Build views or a small star schema; run T-SQL in ADF or Logic Apps on a schedule.</li>
        <li>Connect Power BI in import mode with a scheduled refresh.</li>
      </ul>
      <p>Move to a lake/Fabric when you cross about 1–2 TB, need many heterogeneous sources, semi-structured data, data science, or multiple teams reusing the same curated data.</p>` },
  ],
  terms: [
    ['Pipeline', 'In ADF, a group of activities that together perform a task, such as copy then transform then notify.'],
    ['Activity', 'One step in a pipeline: copy, lookup, data flow, notebook, web call…'],
    ['Linked service', 'A saved connection to a data store or compute (with credentials or identity).'],
    ['Integration runtime (IR)', 'The compute infrastructure ADF uses to move data and run activities. Azure, self-hosted or Azure-SSIS.'],
    ['Self-hosted IR (SHIR)', 'An IR installed on your machines to reach on-premises or private sources via outbound HTTPS.'],
    ['Tumbling window trigger', 'A trigger that runs for consecutive fixed-size time windows, each with its own state; good for backfills.'],
    ['Data lake', 'Cheap storage of files in open formats (Parquet, Delta, CSV) for analytics.'],
    ['Delta Lake', 'An open table format on Parquet with ACID transactions, upserts and time travel.'],
    ['Medallion architecture', 'Bronze (raw), silver (clean) and gold (business) layers in a lake.'],
    ['OneLake', 'Fabric\'s single logical data lake for the whole organisation, built on ADLS Gen2.'],
    ['Lakehouse', 'A lake with tables and SQL/Spark access, combining lake flexibility with warehouse features.'],
    ['Data warehouse', 'A relational, modelled store (star schema) optimised for analytical queries.'],
    ['Fabric capacity (F SKU)', 'The pool of compute units (CU) you buy for all Fabric workloads; can be paused or scaled.'],
    ['Watermark', 'A stored value (such as the last modified time) that marks how far an incremental load has read.'],
    ['CDC', 'Change data capture: capturing inserts, updates and deletes from a source as they happen.'],
    ['Semantic model', 'The Power BI model of tables, relationships and measures that reports use.'],
  ],
  links: [
    ['Azure Data Factory introduction', 'https://learn.microsoft.com/azure/data-factory/introduction'],
    ['Integration runtime in Data Factory', 'https://learn.microsoft.com/azure/data-factory/concepts-integration-runtime'],
    ['Create and configure a self-hosted IR', 'https://learn.microsoft.com/azure/data-factory/create-self-hosted-integration-runtime'],
    ['What is Microsoft Fabric?', 'https://learn.microsoft.com/fabric/get-started/microsoft-fabric-overview'],
    ['Medallion lakehouse architecture', 'https://learn.microsoft.com/azure/databricks/lakehouse/medallion'],
    ['Azure Databricks documentation', 'https://learn.microsoft.com/azure/databricks/'],
    ['Power BI implementation planning', 'https://learn.microsoft.com/power-bi/guidance/powerbi-implementation-planning-introduction'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'pipeline', title: 'Sources to Power BI', vb: [360, 600],
      desc: 'A scheduled Data Factory pipeline copies from an on-premises ERP database (through a self-hosted integration runtime) and from a SaaS API into the lake, then refines the data through bronze, silver and gold, into a warehouse and Power BI.',
      normal: 'Normal day: both sources are copied, the layers keep up and the report is fresh.',
      zones: [
        { label: 'On-premises', x: 14, y: 150, w: 152, h: 150, tone: 'onprem' },
        { label: 'Data lake (ADLS Gen2)', x: 110, y: 318, w: 140, h: 190, tone: 'net' },
      ],
      nodes: [
        { id: 'trig', label: 'Schedule', sub: 'trigger · hourly', icon: '⏰', x: 180, y: 38, kind: 'source', rate: 0.8,
          info: { what: 'A schedule or tumbling-window trigger starts the pipeline.', how: ['Use tumbling windows for incremental loads with dependency and backfill support'] } },
        { id: 'adf', label: 'Pipeline', sub: 'Data Factory', icon: '🏭', x: 180, y: 108, fanout: true, conc: 8, cap: 12, retries: 2, retryDelay: 1.5,
          info: { what: 'Runs the Copy activities in parallel, with retry and failure handling per activity.', how: ['Activity retry 2, retry interval 60 s, timeout 1 h', 'Alerts to Azure Monitor on failure'], cost: 'Orchestration about $1 per 1,000 activity runs; data movement about $0.25 per DIU-hour (cloud).', breaks: ['No timeout → a hung copy blocks the next run', 'Retry on a non-idempotent sink duplicates rows'] } },
        { id: 'ir', label: 'Self-hosted IR', sub: '2 nodes recommended', icon: '🖥️', x: 90, y: 190, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'Agent on your own machines. It opens outbound HTTPS to Azure, reads from the ERP and uploads to the lake.', how: ['Install on 2+ nodes for HA', 'Windows Server, enough CPU/RAM/network for parallel copies', 'Keep it close to the source'], cost: 'ADF charges about $0.10 per hour of data movement on a self-hosted IR, plus your own server.', breaks: ['Single node reboots for patching → nightly load fails', 'Machine out of disk or memory'], see: 'hybrid' } },
        { id: 'erp', label: 'ERP database', sub: 'on-prem SQL', icon: '🏭', x: 90, y: 262, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'The operational database. Often slow, shared with live users and locked down.', how: ['Read from a replica or restored copy if possible', 'Incremental with a watermark column'], breaks: ['Heavy parallel extraction slows the live ERP', 'Month-end load makes the source slow'] } },
        { id: 'saas', label: 'SaaS API', sub: 'REST · cloud', icon: '☁️', x: 270, y: 190, kind: 'ext', conc: 3, cap: 3.5,
          info: { what: 'A cloud application read through its REST API using the Azure IR.', how: ['Paging and rate limits; use retry with back-off'], breaks: ['API quota exceeded → 429'] } },
        { id: 'bronze', label: 'Bronze', sub: 'raw files', icon: '🥉', x: 180, y: 352, conc: 8, cap: 12,
          info: { what: 'Raw data exactly as received, partitioned by load date. Append-only.', how: ['Parquet or original format', 'Keeps load time and source name'], cost: 'ADLS Gen2 hot about $0.02 per GB-month; lifecycle old bronze to cool.', see: 'storage' } },
        { id: 'silver', label: 'Silver (Spark)', sub: 'clean · dedupe', icon: '🥈', x: 180, y: 422, kind: 'queue', queue: true, cap: 2.5, qmax: 40,
          info: { what: 'A transform job (Fabric notebook, Databricks job or dataflow) reads new bronze data, fixes types, removes duplicates and quarantines bad rows. The bar shows work waiting for the job.', how: ['MERGE by business key (idempotent)', 'Delta tables'], breaks: ['Under-sized Spark pool → backlog', 'Schema change in the source breaks the job'] } },
        { id: 'gold', label: 'Gold', sub: 'star schema', icon: '🥇', x: 180, y: 485, conc: 4, cap: 5,
          info: { what: 'Facts and dimensions built for reporting: sales, customer, product, date.', how: ['Documented measures and grain'] } },
        { id: 'wh', label: 'Warehouse', sub: 'SQL endpoint', icon: '🏛️', x: 90, y: 548, kind: 'store', conc: 6, cap: 12,
          info: { what: 'The SQL endpoint or warehouse that serves gold tables to many users.', how: ['Fabric warehouse / lakehouse endpoint, Synapse SQL pool, or Azure SQL for small data'], cost: 'Fabric capacity F8 about $1,050 per month if run 24x7; pause out of hours.' } },
        { id: 'pbi', label: 'Power BI', sub: 'reports', icon: '📈', x: 270, y: 548, kind: 'store', conc: 8, cap: 16,
          info: { what: 'Semantic model and reports. Direct Lake or scheduled import refresh.', how: ['Row-level security', 'Refresh after the gold load finishes'], breaks: ['Refresh scheduled before the pipeline ends → yesterday\'s numbers'] } },
      ],
      links: [
        { from: 'trig', to: 'adf', label: 'start' },
        { from: 'adf', to: 'ir', label: 'copy #1', sync: true },
        { from: 'adf', to: 'saas', label: 'copy #2', sync: true },
        { from: 'ir', to: 'erp', label: 'read', sync: true },
        { from: 'erp', to: 'bronze', label: 'HTTPS upload', via: [[180, 262]] },
        { from: 'saas', to: 'bronze', via: [[270, 262], [270, 310], [180, 310]] },
        { from: 'bronze', to: 'silver' },
        { from: 'silver', to: 'gold' },
        { from: 'gold', to: 'wh' },
        { from: 'wh', to: 'pbi', label: 'refresh' },
      ],
      scenarios: [
        { id: 'irdown', label: 'Self-hosted IR down', down: ['ir'], desc: '<b>The only IR node is offline.</b> The on-premises copy fails (amber retries, then red ✕), while the SaaS copy keeps flowing: the report is missing ERP data. With <b>two IR nodes</b> the work moves to the other node. Alert on IR node status and test patching one node at a time.' },
        { id: 'slowsrc', label: 'Source slow', slow: { erp: 0.12 }, desc: '<b>The ERP answers very slowly</b> (month-end). Each copy holds a slot much longer and the on-premises branch delivers far less (activity timeouts and retries would start in real life). Reduce parallel copies, read from a replica, schedule off-hours, set timeouts.' },
        { id: 'backfill', label: 'Big backfill ×5', load: 5, desc: '<b>A historic reload runs at 5× the normal pace.</b> Copies saturate the IR and the source, and the <b>silver job backs up</b> (the bar fills): downstream layers can only go as fast as their slowest stage. Split the backfill into monthly windows, limit parallelism and run it away from the daily schedule.' },
        { id: 'sparkslow', label: 'Silver job slow', slow: { silver: 0.2 }, desc: '<b>Silver transform is under-sized.</b> Bronze keeps filling, but silver waits: gold and Power BI show stale data although ingestion looks healthy. Check the end-to-end freshness, not only pipeline success.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'One nightly run, source to report', diagram: 'pipeline',
      steps: [
        { t: 'The trigger fires', links: ['trig>adf'], d: '<p>A schedule (or tumbling window for window <code>00:00-01:00</code>) starts a pipeline run with a run id. Pipeline parameters carry the window start and end for incremental loading.</p>' },
        { t: 'Look up the watermark, then copy in parallel', links: ['adf>ir', 'adf>saas'], d: '<p>A Lookup activity reads the last watermark from a control table. Then two Copy activities run in parallel: one on the self-hosted IR (for the ERP) and one on the Azure IR (for the SaaS API).</p>' },
        { t: 'The self-hosted IR reads the ERP', links: ['ir>erp'], d: '<p>The agent, already connected outbound to Azure, receives the job, runs the query <code>WHERE modified_at &gt; @watermark</code> against the ERP and compresses the result.</p>', tip: 'Read from a replica so reporting never slows order entry.', warn: 'A single IR node means a single point of failure for every on-prem pipeline.' },
        { t: 'Data lands in bronze', links: ['erp>bronze', 'saas>bronze'], d: '<p>Files are written to <code>bronze/erp/orders/load_date=2026-12-11/</code> as Parquet. Nothing is changed: raw is raw. The pipeline records the new watermark only after the copy succeeds.</p>' },
        { t: 'Silver cleans and merges', links: ['bronze>silver'], d: '<p>A Spark/notebook job reads only the new partitions, fixes types, drops duplicates, quarantines bad rows and <code>MERGE</code>s into the silver Delta table by business key. A re-run gives the same result.</p>' },
        { t: 'Gold builds the model', links: ['silver>gold', 'gold>wh'], d: '<p>Facts and dimensions are rebuilt or incrementally updated and exposed through the warehouse or lakehouse SQL endpoint.</p>' },
        { t: 'Power BI refreshes', links: ['wh>pbi'], d: '<p>On success the pipeline triggers a semantic-model refresh (or Direct Lake picks up the new files). Users open yesterday\'s complete numbers in the morning. Failures notify the on-call group.</p>', tip: 'Add a "last refreshed" tile to every report so people trust it.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Four ways to build the same analytics: the simple one and three lake-based platforms. Costs are for orientation; use the calculator for your numbers.',
    cols: ['', 'Azure SQL + Power BI', 'Microsoft Fabric', 'Synapse (serverless + pipelines)', 'Databricks + ADLS'],
    rows: [
      ['Best data size', 'Up to ~1 TB', '100 GB to petabytes', '100 GB to PB', '1 TB to PB'],
      ['Sources', '1–3, mostly relational', 'Many, any shape', 'Many', 'Many, incl. streaming'],
      ['Skills needed', 'SQL', 'SQL, some Spark/Power Query', 'SQL, Spark, ADF', 'Spark/Python, platform engineering'],
      ['Ingest tool', 'ADF or Logic Apps', 'Fabric pipelines / Dataflow Gen2', 'Synapse pipelines / ADF', 'ADF or Databricks workflows'],
      ['Operations effort', 'Low', 'Low to medium (SaaS)', 'Medium', 'Medium to high'],
      ['Pricing model', 'DB tier + Pro licences', 'Capacity (pausable) + storage', 'Pay per query/TB, per vCore-hour', 'DBU + VM hours'],
      ['Typical start cost / month', '$150–$900', 'From about $263 (F2) up', '$100–$1,500', '$500–$5,000'],
    ],
    best: [
      { name: 'Azure SQL + Power BI', when: 'Small and medium data, few sources, SQL team, quick delivery. Often the correct answer.' },
      { name: 'Microsoft Fabric', when: 'New analytics platform: many sources, multiple teams, Power BI-centric, minimal infrastructure work.' },
      { name: 'Synapse', when: 'You already run it, or need dedicated SQL pools with existing T-SQL warehouse code.' },
      { name: 'Databricks', when: 'Heavy data engineering, ML, streaming or multi-cloud, with a Spark-skilled team.' },
      { name: 'Data Factory (standalone)', when: 'You need to move data between systems on a schedule even without a full analytics platform.' },
    ],
  },
  decide: {
    title: 'Which analytics approach?', start: 'q1',
    nodes: {
      q1: { q: 'Is the total data under about 1 TB with one to three main sources and reporting a few times a day?', a: [['Yes', 'rSql'], ['No, bigger / many sources', 'q2']] },
      q2: { q: 'Do you need second-level latency (live dashboards, alerts on streams)?', a: [['Yes', 'rStream'], ['No, hourly or daily is fine', 'q3']] },
      q3: { q: 'Is the team strongly Spark/Python and needs ML or very large transformations?', a: [['Yes', 'rDbx'], ['No', 'q4']] },
      q4: { q: 'Do you already have a working Synapse workspace?', a: [['Yes', 'rSyn'], ['No, starting fresh', 'rFabric']] },
      rSql: { r: 'Azure SQL Database + Data Factory + Power BI', why: 'Fewest moving parts. Revisit if data or sources grow a lot.' },
      rStream: { r: 'Event Hubs + Fabric Real-Time Intelligence (or Stream Analytics / Spark streaming)', why: 'Stream into a lake or KQL store, keep batch for history. See the messaging chapter.' },
      rDbx: { r: 'Azure Databricks on ADLS Gen2 with Unity Catalog', why: 'Best Spark and ML experience. Orchestrate with Workflows or ADF.' },
      rSyn: { r: 'Keep Synapse, plan the move to Fabric', why: 'No big-bang rewrite; stabilise, then migrate pipelines and warehouses gradually.' },
      rFabric: { r: 'Microsoft Fabric (lakehouse + warehouse + pipelines + Power BI)', why: 'One platform, one capacity, OneLake storage, fastest to value for new projects.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Rough monthly cost to run the same analytics for a mid-size company. Prices are approximate USD list prices and editable. Fabric is shown at the capacity size you choose; pause it outside working hours to save. Power BI licences assume Pro for every user (viewers are free only on F64 and above).',
    inputs: [
      { id: 'tb', label: 'Data in the platform', min: 0.1, max: 100, val: 2, log: true, unit: 'TB' },
      { id: 'users', label: 'Report users', min: 5, max: 2000, val: 60, log: true, unit: 'users' },
      { id: 'runs', label: 'Pipeline runs per day', min: 10, max: 5000, val: 200, log: true, unit: '/day' },
      { id: 'hrs', label: 'Heavy transform compute', min: 10, max: 2000, val: 120, log: true, unit: 'hours/month' },
      { id: 'cu', label: 'Fabric capacity size (F2 = 2 CU)', min: 2, max: 64, val: 8, unit: 'CU' },
    ],
    plans: [
      { name: 'Azure SQL + ADF + Power BI', note: 'simplest; suits up to ~1 TB', items: [
        { label: 'Azure SQL General Purpose 4 vCore', unit: 'month', price: 740, qty: v => Math.max(1, Math.ceil(v.tb / 1.5)) },
        { label: 'SQL storage', unit: 'GB-month', price: 0.115, qty: v => v.tb * 1000 },
        { label: 'ADF activity runs (5 per pipeline run)', unit: '1,000 runs', price: 1, qty: v => v.runs * 30 * 5 / 1000 },
        { label: 'ADF data movement', note: 'about 0.1 DIU-hour per run', unit: 'DIU-hour', price: 0.25, qty: v => v.runs * 30 * 0.1 },
        { label: 'Power BI Pro licences', unit: 'user-month', price: 14, qty: v => v.users },
      ] },
      { name: 'Microsoft Fabric', note: 'capacity includes pipelines, Spark, warehouse', items: [
        { label: 'Fabric capacity (F SKU), 24x7', note: 'about $131 per CU-month; pause to save', unit: 'CU-month', price: 131, qty: v => v.cu },
        { label: 'OneLake storage', unit: 'GB-month', price: 0.023, qty: v => v.tb * 1000 },
        { label: 'Power BI Pro for viewers (below F64)', unit: 'user-month', price: 14, qty: v => v.cu >= 64 ? 0 : v.users },
      ] },
      { name: 'Synapse serverless + ADLS + ADF', note: 'pay per query and per run', items: [
        { label: 'ADLS Gen2 storage (hot)', unit: 'GB-month', price: 0.02, qty: v => v.tb * 1000 },
        { label: 'Serverless SQL: data scanned', note: 'assumes 15 full-data scans a month', unit: 'TB scanned', price: 5, qty: v => v.tb * 15 },
        { label: 'Spark pool', note: 'about $0.14 per vCore-hour, 8 vCores', unit: 'vCore-hour', price: 0.14, qty: v => v.hrs * 8 },
        { label: 'ADF activity runs', unit: '1,000 runs', price: 1, qty: v => v.runs * 30 * 5 / 1000 },
        { label: 'ADF data movement', unit: 'DIU-hour', price: 0.25, qty: v => v.runs * 30 * 0.1 },
        { label: 'Power BI Pro licences', unit: 'user-month', price: 14, qty: v => v.users },
      ] },
      { name: 'Databricks + ADLS + ADF', note: 'Spark jobs cluster, jobs compute', items: [
        { label: 'Databricks jobs compute: DBUs', note: '4-node cluster about 3 DBU/hour at $0.30', unit: 'DBU', price: 0.30, qty: v => v.hrs * 3 },
        { label: 'Cluster VMs', note: '4 x about $0.25/hour', unit: 'VM-hour', price: 0.25, qty: v => v.hrs * 4 },
        { label: 'ADLS Gen2 storage (hot)', unit: 'GB-month', price: 0.02, qty: v => v.tb * 1000 },
        { label: 'ADF activity runs', unit: '1,000 runs', price: 1, qty: v => v.runs * 30 * 5 / 1000 },
        { label: 'Power BI Pro licences', unit: 'user-month', price: 14, qty: v => v.users },
      ] },
    ],
    tips: [
      'Licences often cost more than compute: 500 Pro users is $7,000 a month. Check Premium/Fabric F64 or per-user options before scaling users.',
      'Pause Fabric capacity (or scale it down) outside working hours and on weekends if nothing needs it.',
      'Lakes cost little to store; lifecycle old bronze data to cool/archive (see the storage chapter).',
      'Auto-terminate Spark clusters and use job clusters, never an always-on all-purpose cluster for scheduled work.',
      'Incremental loads are the biggest cost saver in ADF and for source load: copy changes, not whole tables.',
      'Start small: Azure SQL + Power BI for the first dashboards, grow to a lake when the pain is real.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build the foundation: a Data Lake Gen2 account with bronze/silver/gold, a Data Factory with managed identity, a self-hosted IR registered on a VM, and an incremental copy pipeline from an on-premises SQL Server to bronze.',
    arch: 'Storage <code>stcontosolake01</code> (HNS) with containers bronze/silver/gold; ADF <code>adf-contoso-prod</code> with managed identity; self-hosted IR <code>shir-onprem</code> on two machines; pipeline <code>pl_erp_orders_incremental</code> every hour.',
    steps: [
      { t: 'Create the lake with layers', d: 'Hierarchical namespace on, shared key off, one container per layer (see the storage chapter for network hardening).',
        cli: `az storage account create -n stcontosolake01 -g rg-data-prod -l centralindia \\
  --sku Standard_ZRS --kind StorageV2 --enable-hierarchical-namespace true \\
  --allow-shared-key-access false --allow-blob-public-access false --min-tls-version TLS1_2
for c in bronze silver gold; do az storage container create --account-name stcontosolake01 -n $c --auth-mode login; done`,
        bicep: `resource lake 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stcontosolake01'
  location: resourceGroup().location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: {
    isHnsEnabled: true
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
  }
}` },
      { t: 'Create Data Factory and give it lake access', d: 'The factory\'s system-assigned identity gets <i>Storage Blob Data Contributor</i> on the lake.',
        cli: `az extension add --name datafactory
az datafactory create -g rg-data-prod -n adf-contoso-prod -l centralindia
ADF_PID=$(az datafactory show -g rg-data-prod -n adf-contoso-prod --query identity.principalId -o tsv)
LAKE_ID=$(az storage account show -n stcontosolake01 -g rg-data-prod --query id -o tsv)
az role assignment create --assignee-object-id $ADF_PID --assignee-principal-type ServicePrincipal \\
  --role "Storage Blob Data Contributor" --scope $LAKE_ID`,
        bicep: `resource adf 'Microsoft.DataFactory/factories@2018-06-01' = {
  name: 'adf-contoso-prod'
  location: resourceGroup().location
  identity: { type: 'SystemAssigned' }
  properties: { publicNetworkAccess: 'Enabled' }
}`,
        portal: '1. Create a resource → <b>Data Factory</b> (V2), region Central India, Git integration on (Azure DevOps or GitHub).\n2. After creation: <b>Manage → Linked services → New</b> → Azure Data Lake Storage Gen2 → authentication <b>System-assigned managed identity</b>.' },
      { t: 'Register the self-hosted integration runtime', d: 'Create the IR in ADF, install the agent on <b>two</b> Windows machines near the source, and register both with the same key.',
        cli: `az datafactory integration-runtime self-hosted create -g rg-data-prod --factory-name adf-contoso-prod \\
  --name shir-onprem --description "On-prem SQL access"
az datafactory integration-runtime list-auth-key -g rg-data-prod --factory-name adf-contoso-prod --integration-runtime-name shir-onprem`,
        portal: '1. ADF Studio → <b>Manage → Integration runtimes → New → Azure, Self-Hosted</b> → Self-Hosted → name <code>shir-onprem</code>.\n2. Copy the authentication key.\n3. On each machine install the <b>Microsoft Integration Runtime</b> MSI and paste the key. Repeat on the second machine (it joins as another node).\n4. Allow outbound 443 to the Azure endpoints; no inbound rule is needed.\n5. Check both nodes show <b>Running</b> and set alerts on node status.' },
      { t: 'Build the incremental copy pipeline', d: 'Lookup the old watermark, copy changed rows to bronze, then update the watermark. This is the pipeline logic in ADF JSON terms.',
        code: `-- control table in a small Azure SQL "metadata" database
CREATE TABLE etl.Watermark (TableName sysname PRIMARY KEY, LastValue datetime2 NOT NULL);
INSERT etl.Watermark VALUES ('dbo.Orders', '2000-01-01');

-- Copy activity source query (on the self-hosted IR), parameterised by the Lookup output:
SELECT * FROM dbo.Orders
WHERE ModifiedAt >  '@{activity('LookupOldWatermark').output.firstRow.LastValue}'
  AND ModifiedAt <= '@{activity('LookupNewWatermark').output.firstRow.NewValue}'

-- Sink: ADLS Gen2, Parquet, path  bronze/erp/orders/load_date=@{formatDateTime(utcNow(),'yyyy-MM-dd')}/
-- After success: stored procedure  UPDATE etl.Watermark SET LastValue = <new> WHERE TableName = 'dbo.Orders'
-- Activity settings: retry 2, retry interval 60, timeout 01:00:00, copy parallelism limited to 4.` },
      { t: 'Trigger, monitor and alert', d: 'An hourly trigger, diagnostics to Log Analytics and alerts for failures and IR node health.',
        cli: `az datafactory trigger create -g rg-data-prod --factory-name adf-contoso-prod -n tr-hourly \\
  --properties '{"type":"ScheduleTrigger","typeProperties":{"recurrence":{"frequency":"Hour","interval":1,"startTime":"2026-12-12T00:00:00Z","timeZone":"UTC"}},"pipelines":[{"pipelineReference":{"referenceName":"pl_erp_orders_incremental","type":"PipelineReference"}}]}'
az datafactory trigger start -g rg-data-prod --factory-name adf-contoso-prod -n tr-hourly

ADF_ID=$(az datafactory show -g rg-data-prod -n adf-contoso-prod --query id -o tsv)
az monitor metrics alert create -g rg-data-prod -n adf-pipeline-failed --scopes $ADF_ID \\
  --condition "total PipelineFailedRuns > 0" --window-size 15m --evaluation-frequency 5m --action <action-group-id>`,
        portal: '1. ADF → <b>Monitoring → Alerts &amp; metrics → New alert rule</b>: <i>Failed pipeline runs metrics</i> &gt; 0.\n2. Add a second rule on the metric <i>Integration runtime available memory / CPU</i> or node status for the IR.\n3. Diagnostic settings → send <i>PipelineRuns, ActivityRuns, TriggerRuns</i> to Log Analytics.' },
      { t: 'Silver, gold and the report', d: 'A notebook or dataflow merges bronze to silver and builds gold; Power BI reads the gold tables.',
        code: `# Spark (Fabric or Databricks notebook): bronze -> silver, idempotent MERGE
from delta.tables import DeltaTable
from pyspark.sql import functions as F

new = (spark.read.parquet('Files/bronze/erp/orders/')          # path depends on platform
         .where(F.col('load_date') == F.current_date().cast('string'))
         .withColumn('OrderId', F.col('OrderId').cast('long'))
         .dropDuplicates(['OrderId']))

silver = DeltaTable.forName(spark, 'silver.orders')
(silver.alias('t').merge(new.alias('s'), 't.OrderId = s.OrderId')
       .whenMatchedUpdateAll().whenNotMatchedInsertAll().execute())` },
    ],
    verify: [
      'Both IR nodes show Running; stop one node and run the pipeline: it still succeeds.',
      'Run the pipeline twice for the same window: row counts in silver do not change (idempotent).',
      'Update a source row: after the next hourly run the change appears in silver and gold.',
      'Break the source connection: the pipeline fails after its retries and the alert reaches the on-call group.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Single self-hosted IR node', symptom: 'Nightly loads fail after a Windows update reboot.', cause: 'One machine is the only path to the source.', fix: 'Two or more nodes in one IR, patch one at a time, alert on node status.' },
    { t: 'Full reload every night', symptom: 'Runs take longer each month and slow the source database.', cause: 'No watermark or change tracking.', fix: 'Incremental load with watermark/CDC; full reload only for small reference tables or repairs.' },
    { t: 'Non-idempotent loads', symptom: 'Duplicate rows after a retry or re-run.', cause: 'Append into the sink without a key or staging.', fix: 'Write to staging and MERGE by key, or overwrite a partition.' },
    { t: 'Backfill overwhelms the source', symptom: 'Users complain the ERP is slow while history loads.', cause: 'Daily-load parallelism on years of data.', fix: 'Window by month, low parallelism, off-hours, read from a replica.' },
    { t: 'No timeout on activities', symptom: 'A run "in progress" for 20 hours blocks following runs.', cause: 'Default timeout is 12 hours for activities.', fix: 'Set explicit timeouts and retries; alert on duration.' },
    { t: 'Secrets in linked services', symptom: 'Passwords in the ADF repo.', cause: 'Typed directly into connection settings.', fix: 'Key Vault references or managed identity.' },
    { t: 'Building a lake for 20 GB', symptom: 'Months of effort and bills for a handful of reports.', cause: 'Platform chosen by fashion.', fix: 'Start with Azure SQL and Power BI; grow when real limits appear.' },
    { t: 'Skipping bronze', symptom: 'A bug found in silver cannot be fixed because the raw data is gone or the source changed.', cause: 'Transform on the way in.', fix: 'Always land raw first, keep it per retention policy.' },
    { t: 'Refresh before the data is ready', symptom: 'Morning report shows yesterday\'s numbers.', cause: 'Power BI schedule is independent of the pipeline.', fix: 'Trigger the refresh from the pipeline end, show a last-updated tile.' },
  ],

  checklist: [
    'Need confirmed: size, sources and latency justify more than Azure SQL + Power BI.',
    'Lake has hierarchical namespace, bronze/silver/gold containers, managed-identity access and no shared keys.',
    'Self-hosted IR on at least two nodes, patched on a schedule, monitored, outbound-only network rule documented.',
    'Pipelines are incremental and idempotent, with timeouts, retries and parameterised windows.',
    'Backfill procedure separate from daily loads, throttled and tested.',
    'Secrets in Key Vault or managed identity; ADF connected to Git with CI/CD.',
    'Data quality counts and quarantine for bad rows; freshness alert end to end.',
    'Costs reviewed: capacity paused when idle, clusters auto-terminate, lifecycle rules on old bronze data.',
    'Power BI model uses a star schema, row-level security and an owned refresh schedule.',
  ],
  quiz: [
    { q: 'Which integration runtime do you need to read a database inside your company network that has no inbound access from the internet?', a: ['Azure IR', 'Self-hosted IR', 'Azure-SSIS IR', 'None, ADF connects inbound'], c: 1, why: 'The self-hosted IR connects outbound over 443 and reaches the internal source.' },
    { q: 'What goes in the bronze layer?', a: ['Business KPIs', 'Raw data exactly as received', 'Only deduplicated rows', 'Power BI datasets'], c: 1, why: 'Bronze is the raw, append-only copy that lets you reprocess later.' },
    { q: 'You have one ERP database of 200 GB and 30 report users. Best start?', a: ['Databricks', 'Synapse dedicated pool', 'Azure SQL + Data Factory + Power BI', 'Event Hubs'], c: 2, why: 'Small data and few sources: the simplest stack is cheapest and easiest to run.' },
    { q: 'Why run the self-hosted IR on two nodes?', a: ['It doubles speed only', 'Availability and balancing: one node can fail or be patched', 'It is required by licence', 'To avoid TLS'], c: 1, why: 'A single node is a single point of failure for all on-prem pipelines.' },
    { q: 'What makes a load idempotent?', a: ['Appending every run', 'MERGE/overwrite by key so re-runs do not duplicate', 'Deleting the source', 'Using streaming'], c: 1, why: 'A re-run of the same window yields the same result.' },
    { q: 'Which Microsoft platform bundles pipelines, lakehouse, warehouse and Power BI over OneLake?', a: ['Azure Synapse', 'Microsoft Fabric', 'Azure Databricks', 'Azure Data Share'], c: 1, why: 'Fabric is the SaaS analytics platform built around OneLake.' },
    { q: 'Do dashboards need streaming?', a: ['Always', 'Only if a decision changes within minutes; batch is enough for most', 'Never', 'Only with Power BI Pro'], c: 1, why: 'Streaming adds cost and complexity; use it when delay really costs money.' },
  ],
});
