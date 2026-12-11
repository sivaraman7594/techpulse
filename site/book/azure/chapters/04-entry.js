BOOK.add({
  id: 'front-door-appgw', part: 4, order: 1, icon: '🚪', minutes: 40,
  title: 'Front Door, App Gateway & load balancing',
  tagline: 'Front Door, Application Gateway, Load Balancer and Traffic Manager: which door for which traffic.',
  summary: 'Azure has four ways to spread traffic and protect web apps: <b>Front Door</b> (global, layer 7, edge cache + WAF), <b>Application Gateway</b> (regional, layer 7, WAF), <b>Load Balancer</b> (regional, layer 4) and <b>Traffic Manager</b> (DNS-based). They are not rivals: real systems combine them, for example Front Door in front of regional Application Gateways in front of the apps.',
  analogy: 'Think of an airport. <b>Front Door</b> is the international arrivals hall with security: it receives everyone at the nearest airport in the world, checks bags (WAF) and sends them to the right city. <b>Application Gateway</b> is the terminal inside one city that reads your ticket and points you to the right gate (path routing). <b>Load Balancer</b> is a simple queue marshal who just splits people into lines without reading tickets. <b>Traffic Manager</b> is the sign on the highway telling you which airport to drive to, but it never touches your bags.',
  points: [
    '<b>Front Door</b> terminates TLS at the nearest edge location (anycast), can <b>cache</b>, runs a <b>WAF</b> and picks a healthy origin by priority, latency and weight.',
    '<b>Application Gateway v2</b> is a <b>regional</b> L7 reverse proxy with autoscale, zone redundancy, URL path routing, TLS offload and WAF; it lives in your VNet.',
    '<b>Load Balancer</b> works on TCP/UDP (layer 4): very fast, no HTTP awareness. Use it for non-HTTP traffic and inside tiers.',
    '<b>Traffic Manager</b> is DNS only: it answers with the IP of a healthy endpoint, then gets out of the way. No caching, no WAF, failover speed limited by DNS TTL.',
    'Health probes decide who gets traffic. A probe path like <code>/healthz</code> that checks dependencies makes failover accurate; one that always returns 200 hides outages.',
    'Lock your origin so it only accepts traffic from the front door (service tag + <code>X-Azure-FDID</code> header, or Private Link). Otherwise attackers go around the WAF.',
    'Classic Front Door, CDN from Microsoft (classic) and Application Gateway v1 are retired or being retired: build new on Front Door Standard/Premium and Application Gateway v2.',
  ],
  read: [
    { h: 'The four services in one table', p: `
      <table><tr><th></th><th>Front Door</th><th>Application Gateway v2</th><th>Load Balancer</th><th>Traffic Manager</th></tr>
      <tr><td>Scope</td><td>Global edge</td><td>Regional (VNet)</td><td>Regional (VNet)</td><td>Global DNS</td></tr>
      <tr><td>Layer</td><td>7 (HTTP/S)</td><td>7 (HTTP/S, plus TCP/TLS proxy in preview)</td><td>4 (TCP/UDP)</td><td>DNS</td></tr>
      <tr><td>WAF</td><td>Yes (Premium has managed rules + bot)</td><td>Yes (WAF_v2)</td><td>No</td><td>No</td></tr>
      <tr><td>Caching / CDN</td><td>Yes</td><td>No</td><td>No</td><td>No</td></tr>
      <tr><td>Backends</td><td>Any public origin; Private Link to App Service, Storage, ILB (Premium)</td><td>VMs, VMSS, App Service, IPs, FQDNs; private</td><td>VM / VMSS NICs, IPs</td><td>Any public endpoint (incl. non-Azure)</td></tr>
      <tr><td>Failover time</td><td>Seconds (probes at the edge)</td><td>Seconds (within region)</td><td>Seconds</td><td>TTL + DNS caching: minutes</td></tr>
      <tr><td>About cost</td><td>Std ≈ $35/month base + usage; Premium ≈ $330 base</td><td>≈ $180–$330 fixed + capacity units</td><td>≈ $18/month for first rules + $0.005/GB</td><td>≈ $0.54 per million queries + $0.36 per endpoint</td></tr></table>` },
    { h: 'Azure Front Door in depth', p: `
      <p>Front Door runs at hundreds of Microsoft edge locations. Clients connect to the closest one using <b>anycast</b> (same IP everywhere), so TLS handshakes are short. From the edge, traffic rides Microsoft\'s backbone to your <b>origin</b>.</p>
      <ul>
        <li><b>Endpoint, route, origin group, origin:</b> a route maps a domain + path pattern to an <b>origin group</b>, which holds one or more <b>origins</b> (App Service, Container App, storage static site, App Gateway, any public host).</li>
        <li><b>Health probes</b> (HEAD or GET on a path, every 30 s by default) run from every edge. An origin is healthy if enough samples succeed. Routing uses <b>priority</b> first (active/standby), then <b>latency</b> (within an extra 50 ms tolerance by default), then <b>weight</b>.</li>
        <li><b>Caching and compression</b> for static content and cacheable API responses; purge from the portal or CLI.</li>
        <li><b>WAF:</b> <i>Standard</i> supports custom rules (rate limit, geo filter, IP block). <i>Premium</i> adds Microsoft managed rule sets (OWASP-based Default Rule Set), bot protection and Private Link origins. Run in <b>Detection</b> first, tune, then <b>Prevention</b>.</li>
        <li><b>Rules engine:</b> redirects, header rewrites, URL rewrite, route overrides.</li>
        <li><b>Private Link origins (Premium):</b> reach an App Service or internal load balancer with <i>no public endpoint</i>. You approve the private endpoint connection on the origin.</li>
        <li>Managed TLS certificates for custom domains are free; HTTP/2, HTTP/3 and IPv6 are on.</li>
      </ul>
      <p class="note"><b>Origin lockdown:</b> on App Service add an access restriction for service tag <code>AzureFrontDoor.Backend</code> <i>and</i> require header <code>X-Azure-FDID</code> equal to your profile ID. The service tag alone allows <i>every</i> customer\'s Front Door.</p>` },
    { h: 'Application Gateway v2 in depth', p: `
      <p>Application Gateway is a managed reverse proxy deployed into <b>its own subnet</b> (a /24 is recommended) in your VNet, with a public and/or private frontend IP.</p>
      <ul>
        <li><b>Routing:</b> listeners (multi-site by host name), rules, <b>path-based routing</b> (<code>/api/*</code> to one pool, <code>/img/*</code> to another), redirects, URL rewrite, header rewrite.</li>
        <li><b>Autoscaling and zones:</b> v2 scales between a minimum and maximum number of capacity units and spans availability zones. Set a minimum of 2 for production.</li>
        <li><b>TLS:</b> offload, end-to-end TLS, mutual TLS, certificates from Key Vault with a managed identity.</li>
        <li><b>WAF_v2:</b> OWASP rule sets + bot protection, per-site/per-URI policies. Use it for regional or private (internal) apps.</li>
        <li>Pools can be private IPs, VMs, VMSS, App Service (with access restriction), or on-prem over VPN/ER. Health probes are custom per backend setting.</li>
        <li>Application Gateway v1 retired on <b>28 April 2026</b>. For Kubernetes see <i>Application Gateway for Containers</i> (successor to AGIC).</li>
      </ul>` },
    { h: 'Load Balancer and Traffic Manager', p: `
      <p><b>Azure Load Balancer (Standard)</b> is a zone-redundant layer-4 balancer: it hashes 5-tuples (source/destination IP, port, protocol) to a healthy backend and forwards the packet. It is extremely fast, handles any TCP/UDP protocol (SQL, SSH, MQTT, custom), supports <b>HA ports</b> for network appliances and <b>outbound rules</b>. The Basic SKU was retired in September 2025. Use it <i>inside</i> a tier (web VMs, SQL availability groups) and for non-HTTP services; a <b>cross-region</b> Standard LB gives a global anycast IP for L4.</p>
      <p><b>Traffic Manager</b> answers DNS queries with the best endpoint using a routing method: <i>Priority</i> (active/passive), <i>Weighted</i> (canary or A/B), <i>Performance</i> (lowest latency), <i>Geographic</i>, <i>Multivalue</i>, <i>Subnet</i>. Because it only touches DNS, it can front <b>non-Azure and non-HTTP</b> endpoints. Downsides: clients cache the answer for the TTL (set 30–60 s), it cannot terminate TLS or cache.</p>` },
    { h: 'How they combine', p: `
      <table><tr><th>Scenario</th><th>Typical design</th></tr>
      <tr><td>One region, a few web apps</td><td>Application Gateway WAF_v2 → App Service / VMs</td></tr>
      <tr><td>Global web app or API, two regions</td><td>Front Door (WAF, cache) → origin group with App Service in each region</td></tr>
      <tr><td>Global, but backends must stay private</td><td>Front Door Premium → Private Link → internal Application Gateway or ILB</td></tr>
      <tr><td>Need path routing + WAF inside the VNet and global entry</td><td>Front Door → Application Gateway (per region) → apps</td></tr>
      <tr><td>Non-HTTP (TCP) service in several regions</td><td>Traffic Manager (DNS) or cross-region Load Balancer → regional Load Balancer</td></tr>
      <tr><td>Tier-to-tier traffic in a VNet</td><td>Internal Load Balancer (L4) or Application Gateway (L7)</td></tr></table>
      <p class="note">Avoid stacking two WAFs for the same traffic: it doubles cost and false positives. Put the WAF at the first L7 hop that sees the client (usually Front Door) and keep the second layer for routing only.</p>` },
    { h: 'Health probes, failover and slow origins', p: `
      <ul>
        <li><b>Probe path:</b> create <code>/healthz</code> that checks critical dependencies (database ping with a short timeout) and returns 200/503. A static page that always returns 200 keeps traffic flowing to a broken origin.</li>
        <li><b>Detection time</b> = probe interval × failed samples. At 30 s interval and "3 of 4" that is about a minute. Lower it for critical apps, but remember every edge location probes, so keep the probe cheap.</li>
        <li><b>Retries:</b> Front Door retries a request on another origin for connect errors and some 5xx for idempotent requests; do not rely on it for slow origins.</li>
        <li><b>Slow origin:</b> latency-based routing moves traffic away only when the probe itself is slow or fails. Set the origin response timeout (default 60 s, up to 240 s) lower than your clients\' timeout, and fix the origin.</li>
        <li><b>Active/standby vs active/active:</b> equal priority + latency routing spreads load; priority 1 and 2 keeps the second region idle (but warm). Test failover regularly.</li>
      </ul>` },
  ],
  terms: [
    ['Anycast', 'One IP address announced from many locations; users reach the nearest one. Front Door uses it.'],
    ['Edge location (POP)', 'Microsoft datacentre close to users where Front Door terminates TLS and caches.'],
    ['Origin / origin group', 'The backend servers behind Front Door and the set Front Door load-balances and probes.'],
    ['Health probe', 'Periodic request to a backend path to decide if it receives traffic.'],
    ['WAF', 'Web Application Firewall: blocks SQL injection, XSS, bots and abusive IPs using managed and custom rules.'],
    ['Detection vs Prevention', 'WAF modes: log only versus log and block. Start in Detection, tune, then Prevent.'],
    ['Managed rule set', 'Microsoft-maintained WAF rules (OWASP-based Default Rule Set), updated automatically.'],
    ['Path-based routing', 'Sending <code>/api/*</code> and <code>/img/*</code> to different backend pools from one listener.'],
    ['Capacity unit (CU)', 'Application Gateway v2 billing unit combining compute, connections and throughput.'],
    ['X-Azure-FDID', 'Header Front Door adds with your profile ID; origins check it to reject other tenants.'],
    ['HA ports', 'Load Balancer rule that balances all ports and protocols; used with network appliances.'],
    ['TTL', 'How long DNS answers may be cached. Sets the failover delay of Traffic Manager.'],
    ['Private Link origin', 'Front Door Premium reaching an origin through a private endpoint, no public exposure.'],
    ['TLS offload', 'The gateway decrypts HTTPS and sends plain or re-encrypted traffic to the backend.'],
  ],
  links: [
    ['Azure Front Door overview', 'https://learn.microsoft.com/azure/frontdoor/front-door-overview'],
    ['Front Door routing methods', 'https://learn.microsoft.com/azure/frontdoor/routing-methods'],
    ['Secure origins with Private Link', 'https://learn.microsoft.com/azure/frontdoor/private-link'],
    ['Application Gateway overview', 'https://learn.microsoft.com/azure/application-gateway/overview-v2'],
    ['Azure Load Balancer overview', 'https://learn.microsoft.com/azure/load-balancer/load-balancer-overview'],
    ['Traffic Manager overview', 'https://learn.microsoft.com/azure/traffic-manager/traffic-manager-overview'],
    ['Load-balancing options', 'https://learn.microsoft.com/azure/architecture/guide/technology-choices/load-balancing-overview'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'afd', title: 'Front Door with WAF and two regions', vb: [360, 450],
      desc: 'Users hit the nearest Front Door edge. The WAF drops junk and attacks, then Front Door sends good requests to the priority-1 origin and fails over to the priority-2 region when it is unhealthy. Health probes mark an unhealthy origin out of rotation and traffic shifts to the other region.',
      normal: 'Normal day: good requests reach the Central India origin (priority 1); a slice of junk is dropped by the WAF (red box). South India waits warm.',
      zones: [
        { label: 'Central India', x: 8, y: 236, w: 168, h: 80, tone: 'net' },
        { label: 'South India', x: 184, y: 236, w: 168, h: 80, tone: 'net' },
      ],
      nodes: [
        { id: 'users', label: 'Users + bots', sub: 'internet', icon: '🌍', x: 180, y: 36, kind: 'source', rate: 1.8,
          info: { what: 'Real customers plus background noise: scanners, credential-stuffing bots, bad crawlers.' } },
        { id: 'afd', label: 'Front Door', sub: 'anycast · cache', icon: '🚪', x: 180, y: 108, conc: 20, cap: 40,
          info: { what: 'Global entry. Terminates TLS at the nearest edge, serves cache hits without touching the origin, applies the route and rules engine.', how: ['Custom domain + managed certificate', 'Route <code>/*</code> to origin group <code>og-web</code>'], cost: 'Standard ≈ $35/month base + ≈ $0.01 per 10,000 requests + data transfer; Premium ≈ $330/month base.', breaks: ['Cache serving stale data after a release (purge!)', 'Wrong origin host header → 404 from the origin'] } },
        { id: 'waf', label: 'WAF policy', sub: 'OWASP · bots', icon: '🛡️', x: 180, y: 180, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Rules evaluated on every request before it is forwarded. Matching requests are blocked with 403 (or 429 for rate limits).', how: ['Managed rule set (Default Rule Set 2.1) + bot manager (Premium)', 'Custom rules: rate limit per IP, geo filter, IP deny list', 'Detection mode first, then Prevention'], cost: 'Included in Front Door Standard (custom rules) and Premium (managed rules).', breaks: ['False positives block legitimate form posts (tune with exclusions)', 'Prevention turned on without a Detection period'] } },
        { id: 'blk', label: 'Blocked 403', sub: 'junk · attacks', icon: '⛔', x: 304, y: 180, w: 88, kind: 'dlq', queue: true, qmax: 40,
          info: { what: 'Requests the WAF rejected. They never reach your origins or cost you compute.', how: ['Log to Log Analytics: <code>FrontDoorWebApplicationFirewallLog</code>', 'Alert on spikes'] } },
        { id: 'oa', label: 'Origin CIN', sub: 'App Service', icon: '🖥️', x: 90, y: 276, conc: 12, cap: 12, maxWait: 4,
          info: { what: 'Primary region origin (priority 1 or latency-best for nearby users).', how: ['Probe <code>/healthz</code> every 30 s', 'Access restricted to AzureFrontDoor.Backend + FDID header'], breaks: ['Probe path always returns 200 → failover never triggers', 'Origin allows direct internet access → WAF bypass'], see: 'app-service' } },
        { id: 'ob', label: 'Origin SIN', sub: 'App Service', icon: '🖥️', x: 270, y: 276, conc: 12, cap: 12, maxWait: 4,
          info: { what: 'Second region origin, here warm standby at priority 2. (Use equal priority for active/active with latency routing.)', how: ['Same app version, same configuration', 'Own database replica or global data store'], breaks: ['Config drift between regions', 'Standby never tested'], see: 'ha-dr' } },
        { id: 'db', label: 'Data', sub: 'geo-replicated', icon: '🗄️', x: 180, y: 380, kind: 'store', conc: 40, cap: 60,
          info: { what: 'Shared or replicated data. A second region is useless if data cannot follow.', see: 'cosmos' } },
      ],
      links: [
        { from: 'users', to: 'afd', label: 'HTTPS' },
        { from: 'afd', to: 'waf' },
        { from: 'waf', to: 'blk', w: 0.15 },
        { from: 'waf', to: 'oa', w: 1, sync: true, label: 'priority 1' },
        { from: 'waf', to: 'ob', fail: true, label: 'priority 2', at: 0.45 },
        { from: 'oa', to: 'db', sync: true },
        { from: 'ob', to: 'db', sync: true },
      ],
      scenarios: [
        { id: 'regdown', label: 'Region down', down: ['oa'], desc: '<b>Central India fails.</b> Health probes fail at the edge, the origin leaves rotation, and requests go to the priority-2 origin in South India. Users see a short blip, not an outage. Data must also be available in the second region.' },
        { id: 'attack', label: 'Attack ×6', load: 6, desc: '<b>A traffic surge with a bot wave.</b> The red "Blocked" box fills quickly: the WAF absorbs junk at the edge. (In this toy all traffic scales together; in reality the attack is extra and a rate-limit custom rule caps each IP.) The origins keep up.' },
        { id: 'slow', label: 'Origin CIN slow', slow: { oa: 0.1 }, desc: '<b>One origin answers 10× slower</b> (database lock, bad deploy). Its queue fills, it rejects overload, and Front Door spills the extra requests to the priority-2 origin. Fix the cause: a deeper health probe would pull it out of rotation sooner.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'One request through Front Door', diagram: 'afd',
      steps: [
        { t: 'DNS points to Front Door', links: ['users>afd'], d: '<p><code>www.contoso.com</code> is a CNAME to <code>shop-xxxx.z01.azurefd.net</code>. The user\'s resolver returns an <b>anycast</b> IP, so the packet goes to the nearest edge (Chennai, Mumbai…).</p>' },
        { t: 'TLS terminates at the edge', nodes: ['afd'], d: '<p>The TLS handshake is with the edge, a few milliseconds away, using a managed certificate for your custom domain. HTTP/2 or HTTP/3 is negotiated.</p>' },
        { t: 'Cache check', nodes: ['afd'], d: '<p>For static files or cacheable API responses Front Door answers from the edge cache. A hit never reaches the origin (cheaper and faster). A miss continues.</p>', tip: 'Send <code>Cache-Control</code> headers from the origin; query strings can be part of the cache key.' },
        { t: 'The WAF evaluates rules', links: ['afd>waf', 'waf>blk'], d: '<p>Custom rules first (rate limit, geo, IP lists), then the managed rule set (SQL injection, XSS, protocol attacks) and bot rules. A match in Prevention mode returns <b>403</b>; it is logged either way.</p>', warn: 'Always run Detection mode for a week on a new app and review the logs before enabling Prevention.' },
        { t: 'Choose an origin', links: ['waf>oa', 'waf>ob'], d: '<p>Among healthy origins of the group: lowest priority number first; within the same priority, the lowest latency (within the tolerance), then by weight. Probes from all edges keep this list current.</p>' },
        { t: 'Forward over the Microsoft backbone', links: ['waf>oa'], d: '<p>Front Door opens (and reuses) a connection to the origin, adds <code>X-Azure-FDID</code> and <code>X-Forwarded-For</code>, and forwards the request. The origin only accepts the Front Door service tag + header.</p>' },
        { t: 'Origin answers (and data is read)', links: ['oa>db'], d: '<p>The app queries the database and returns the response; Front Door may cache it and streams it back to the user.</p>' },
        { t: 'Failure: origin leaves rotation', nodes: ['oa'], d: '<p>If probes fail (for example 3 of 4 samples), that origin is marked unhealthy at every edge and traffic goes to the next priority/latency choice. When probes pass again it returns automatically.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Choose by <b>scope</b> (global or regional) and <b>layer</b> (HTTP or TCP). Combine when you need more than one.',
    cols: ['', 'Front Door', 'Application Gateway v2', 'Load Balancer', 'Traffic Manager'],
    rows: [
      ['Scope', 'Global', 'Regional', 'Regional (cross-region available)', 'Global (DNS)'],
      ['Protocol', 'HTTP/HTTPS', 'HTTP/HTTPS (+ WebSocket)', 'Any TCP/UDP', 'Any (just DNS)'],
      ['WAF', 'Yes (Premium: managed + bot)', 'Yes (WAF_v2)', 'No', 'No'],
      ['Caching', 'Yes', 'No', 'No', 'No'],
      ['Private backends', 'Premium via Private Link', 'Yes, in your VNet', 'Yes', 'Public endpoints only'],
      ['Path routing / rewrite', 'Yes (rules engine)', 'Yes (richer URL rewrite)', 'No', 'No'],
      ['Failover speed', 'Seconds', 'Seconds', 'Seconds', 'TTL-bound (minutes)'],
      ['Fixed cost', '≈ $35 / $330', '≈ $180 – $330+', '≈ $18', '≈ $0'],
    ],
    best: [
      { name: 'Front Door', when: 'Public web apps and APIs, multi-region or global users, need caching + WAF at the edge. The default for internet-facing apps.' },
      { name: 'Application Gateway', when: 'One region or internal (private) apps; need path routing, WAF, mTLS inside a VNet; AKS ingress.' },
      { name: 'Load Balancer', when: 'Non-HTTP protocols, tier-to-tier balancing, HA for network appliances, outbound rules.' },
      { name: 'Traffic Manager', when: 'Non-HTTP or non-Azure endpoints, simple DNS failover, weighted migrations between environments.' },
      { name: 'Front Door + App Gateway', when: 'Global entry plus per-region private routing and internal WAF policies.' },
    ],
  },
  decide: {
    title: 'Which entry service do I need?', start: 'q1',
    nodes: {
      q1: { q: 'Is the traffic HTTP/HTTPS?', a: [['Yes', 'q2'], ['No (TCP/UDP)', 'q6']] },
      q2: { q: 'Do users come from several regions, or do you need CDN-style caching or edge protection?', a: [['Yes', 'q3'], ['No, one region / internal', 'q5']] },
      q3: { q: 'Must the backends have no public endpoint?', a: [['Yes', 'rFdPl'], ['No', 'rFd']] },
      q5: { q: 'Is the app internet-facing and needs WAF or path routing?', a: [['Yes', 'rAgw'], ['No, simple internal', 'rIlb']] },
      q6: { q: 'Are endpoints in several regions or outside Azure?', a: [['Yes', 'rTm'], ['No', 'rLb']] },
      rFd: { r: 'Azure Front Door (Standard or Premium) + WAF', why: 'Edge TLS, caching, origin failover, DDoS-resilient. Lock the origin to the front door.' },
      rFdPl: { r: 'Front Door Premium with Private Link origins', why: 'Global edge with no public origin. Approve the private endpoint on the origin; use an internal App Gateway or ILB if needed.' },
      rAgw: { r: 'Application Gateway WAF_v2', why: 'Regional L7 with WAF, autoscale and zones in your VNet. Min 2 instances for production.' },
      rIlb: { r: 'Internal Load Balancer (or App Gateway without WAF)', why: 'Simple, cheap, private tier balancing.' },
      rTm: { r: 'Traffic Manager (or cross-region Load Balancer)', why: 'DNS failover for non-HTTP or non-Azure endpoints. Use a low TTL.' },
      rLb: { r: 'Standard Load Balancer', why: 'Fast L4 balancing with zone redundancy and HA ports.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Rough monthly cost of the public entry for a web app. Front Door bills a base fee plus requests and data; Application Gateway bills fixed hours plus capacity units. Prices are about, list price, and vary by region.',
    inputs: [
      { id: 'req', label: 'Requests per month', min: 1, max: 2000, val: 30, log: true, unit: 'million' },
      { id: 'gb', label: 'Data to users', min: 10, max: 20000, val: 500, log: true, unit: 'GB/month' },
      { id: 'cu', label: 'App Gateway average capacity units', min: 1, max: 100, val: 6, unit: 'CU' },
    ],
    plans: [
      { name: 'Front Door Standard', note: 'custom WAF rules, caching', items: [
        { label: 'Base fee', unit: 'month', price: 35, qty: v => 1 },
        { label: 'Requests', note: 'about $0.009 per 10k', unit: 'million', price: 0.9, qty: v => v.req },
        { label: 'Data transfer to clients', note: 'about, zone-dependent', unit: 'GB', price: 0.1, qty: v => v.gb },
      ] },
      { name: 'Front Door Premium', note: 'managed WAF + bot + Private Link', items: [
        { label: 'Base fee', unit: 'month', price: 330, qty: v => 1 },
        { label: 'Requests', note: 'about $0.012 per 10k', unit: 'million', price: 1.2, qty: v => v.req },
        { label: 'Data transfer to clients', unit: 'GB', price: 0.1, qty: v => v.gb },
      ] },
      { name: 'Application Gateway WAF_v2', note: 'one region, in your VNet', items: [
        { label: 'Fixed gateway hours', note: 'about $0.44/h', unit: 'month (730 h)', price: 324, qty: v => 1 },
        { label: 'Capacity units', note: 'about $0.0144 per CU-hour', unit: 'CU-hour', price: 0.0144, qty: v => v.cu * 730 },
        { label: 'Data transfer to clients', unit: 'GB', price: 0.1, qty: v => v.gb },
      ] },
      { name: 'Traffic Manager + Load Balancer', noBest: true, note: 'no WAF, no caching, no TLS', items: [
        { label: 'DNS queries', note: 'about 1 in 10 requests resolves', unit: 'million', price: 0.54, qty: v => v.req / 10 },
        { label: 'Endpoints monitored', unit: 'endpoint-month', price: 0.36, qty: v => 2 },
        { label: 'Standard Load Balancer rules', unit: 'month', price: 18.25, qty: v => 1 },
        { label: 'Data processed', unit: 'GB', price: 0.005, qty: v => v.gb },
      ] },
    ],
    tips: [
      'Front Door Standard is the cheapest way to get a global edge with custom-rule WAF. Move to Premium when you need managed OWASP rules, bot protection or Private Link origins.',
      'Caching static assets at the edge lowers origin cost and data-transfer bills. Offload images, scripts and downloads.',
      'Application Gateway has a high fixed fee; share one gateway across many sites (multi-site listeners) instead of one per app.',
      'Set autoscale min instances to 2 for production but keep max sensible so an attack cannot scale your bill.',
      'Rate-limit rules at the edge are cheaper than scaling the origin to absorb abusive traffic.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Put Front Door Premium with a WAF in front of two regional App Services, probe <code>/healthz</code>, and lock the origins so nobody can bypass the edge.',
    arch: 'Users → Front Door profile <code>afd-shop</code> (WAF policy <code>wafshop</code>) → origin group <code>og-web</code> with <code>app-shop-cin</code> and <code>app-shop-sin</code>.',
    steps: [
      { t: 'Create the profile, endpoint and origin group', d: 'Probe a health URL, not the home page. Latency sensitivity decides when traffic moves between close origins.',
        cli: 'az afd profile create -g rg-edge-prod -n afd-shop --sku Premium_AzureFrontDoor\naz afd endpoint create -g rg-edge-prod --profile-name afd-shop --endpoint-name shop --enabled-state Enabled\naz afd origin-group create -g rg-edge-prod --profile-name afd-shop --origin-group-name og-web \\\n  --probe-request-type GET --probe-protocol Https --probe-path /healthz \\\n  --probe-interval-in-seconds 30 --sample-size 4 --successful-samples-required 3 \\\n  --additional-latency-in-milliseconds 50',
        portal: '1. <b>Front Door and CDN profiles → Create → Azure Front Door → Quick create</b> (or Custom create).\n2. Tier <b>Premium</b>, endpoint name <code>shop</code>.\n3. Origin type <b>App services</b>, pick <code>app-shop-cin</code>; add WAF policy.\n4. After creation: <b>Origin groups → og-web → Health probe</b>: path <code>/healthz</code>, GET, HTTPS, 30 s.' },
      { t: 'Add both regional origins and the route', d: 'Equal priority and weight means latency decides. Use priority 1 and 2 for active/standby.',
        cli: 'az afd origin create -g rg-edge-prod --profile-name afd-shop --origin-group-name og-web \\\n  --origin-name cin --host-name app-shop-cin.azurewebsites.net \\\n  --origin-host-header app-shop-cin.azurewebsites.net --priority 1 --weight 1000 \\\n  --http-port 80 --https-port 443 --enabled-state Enabled\naz afd origin create -g rg-edge-prod --profile-name afd-shop --origin-group-name og-web \\\n  --origin-name sin --host-name app-shop-sin.azurewebsites.net \\\n  --origin-host-header app-shop-sin.azurewebsites.net --priority 1 --weight 1000 \\\n  --http-port 80 --https-port 443 --enabled-state Enabled\naz afd route create -g rg-edge-prod --profile-name afd-shop --endpoint-name shop \\\n  --route-name r-all --origin-group og-web --supported-protocols Https \\\n  --link-to-default-domain Enabled --forwarding-protocol HttpsOnly --patterns-to-match "/*"',
        bicep: "param profileName string = 'afd-shop'\n\nresource profile 'Microsoft.Cdn/profiles@2023-05-01' = {\n  name: profileName\n  location: 'global'\n  sku: { name: 'Premium_AzureFrontDoor' }\n}\n\nresource ep 'Microsoft.Cdn/profiles/afdEndpoints@2023-05-01' = {\n  parent: profile\n  name: 'shop'\n  location: 'global'\n  properties: { enabledState: 'Enabled' }\n}\n\nresource og 'Microsoft.Cdn/profiles/originGroups@2023-05-01' = {\n  parent: profile\n  name: 'og-web'\n  properties: {\n    loadBalancingSettings: { sampleSize: 4, successfulSamplesRequired: 3, additionalLatencyInMilliseconds: 50 }\n    healthProbeSettings: { probePath: '/healthz', probeRequestType: 'GET', probeProtocol: 'Https', probeIntervalInSeconds: 30 }\n  }\n}\n\nresource cin 'Microsoft.Cdn/profiles/originGroups/origins@2023-05-01' = {\n  parent: og\n  name: 'cin'\n  properties: {\n    hostName: 'app-shop-cin.azurewebsites.net'\n    originHostHeader: 'app-shop-cin.azurewebsites.net'\n    priority: 1\n    weight: 1000\n    httpsPort: 443\n  }\n}\n\nresource route 'Microsoft.Cdn/profiles/afdEndpoints/routes@2023-05-01' = {\n  parent: ep\n  name: 'r-all'\n  dependsOn: [ cin ]\n  properties: {\n    originGroup: { id: og.id }\n    supportedProtocols: [ 'Https' ]\n    patternsToMatch: [ '/*' ]\n    forwardingProtocol: 'HttpsOnly'\n    linkToDefaultDomain: 'Enabled'\n  }\n}" },
      { t: 'Create and attach a WAF policy', d: 'Start in Detection mode for a week. Add a rate-limit custom rule. Switch to Prevention after tuning.',
        cli: 'az network front-door waf-policy create -g rg-edge-prod -n wafshop \\\n  --sku Premium_AzureFrontDoor --mode Detection\naz network front-door waf-policy managed-rules add -g rg-edge-prod --policy-name wafshop \\\n  --type Microsoft_DefaultRuleSet --version 2.1\naz afd security-policy create -g rg-edge-prod --profile-name afd-shop \\\n  --security-policy-name sp-shop \\\n  --domains $(az afd endpoint show -g rg-edge-prod --profile-name afd-shop --endpoint-name shop --query id -o tsv) \\\n  --waf-policy $(az network front-door waf-policy show -g rg-edge-prod -n wafshop --query id -o tsv)',
        portal: '1. <b>Web Application Firewall policies → Create</b> (Azure Front Door), tier Premium, mode <b>Detection</b>.\n2. Managed rules → assign <b>Microsoft_DefaultRuleSet</b> and Bot Manager.\n3. Custom rules → add rate limit: 100 requests per minute per client IP, action Block.\n4. Association → attach to the <code>shop</code> endpoint domain.\n5. After a week of log review, change mode to <b>Prevention</b>.' },
      { t: 'Lock the origins to Front Door', d: 'Only traffic that came through your profile may reach the app. The service tag alone is not enough.',
        cli: 'FDID=$(az afd profile show -g rg-edge-prod --profile-name afd-shop --query frontDoorId -o tsv)\naz webapp config access-restriction add -g rg-shop-prod -n app-shop-cin \\\n  --rule-name allow-afd --priority 100 --action Allow \\\n  --service-tag AzureFrontDoor.Backend --http-header x-azure-fdid=$FDID',
        portal: '1. App Service → <b>Networking → Access restrictions → Add</b>.\n2. Type <b>Service Tag</b>, tag <code>AzureFrontDoor.Backend</code>, priority 100.\n3. Add HTTP header filter <code>x-azure-fdid</code> = your Front Door ID (profile → Overview).\n4. Repeat for the other region.' },
      { t: 'Alerts and a failover drill', d: 'You learn about failover at 3 a.m. unless you tested it at 3 p.m.',
        portal: '1. Front Door → <b>Alerts</b>: Origin health percentage &lt; 100% for 5 minutes; Total latency; 5xx rate; WAF blocked requests spike.\n2. Drill: stop <code>app-shop-cin</code>. Within about a minute <b>Origin health</b> drops and all requests are served by <code>sin</code>.\n3. Start it again and confirm traffic returns.' },
    ],
    verify: [
      'Direct call to <code>https://app-shop-cin.azurewebsites.net</code> from the internet returns 403 (origin locked).',
      '<code>curl -I https://shop-xxxx.z01.azurefd.net/</code> returns the app with an <code>x-azure-ref</code> header.',
      'A test attack string (for example <code>?id=1 OR 1=1</code>) is logged by the WAF and, in Prevention mode, returns 403.',
      'Stopping one origin does not cause user-visible errors beyond a short retry window.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Origin still publicly reachable', symptom: 'Attackers hit the origin URL directly and WAF logs show nothing.', cause: 'No access restriction on the origin, or only the AzureFrontDoor.Backend tag without the FDID header.', fix: 'Add both the service tag and the <code>X-Azure-FDID</code> check, or use Private Link origins (Premium).' },
    { t: 'Health probe always returns 200', symptom: 'Region is broken but Front Door keeps sending traffic.', cause: 'Probe path is the home page or a static file that does not touch dependencies.', fix: 'Add <code>/healthz</code> that checks critical dependencies quickly and returns 503 on failure.' },
    { t: 'Probes overload a small origin', symptom: 'Origin logs show hundreds of probe hits per minute.', cause: 'Every edge location probes each origin.', fix: 'Keep the probe endpoint cheap, use HEAD, and increase the interval if the app is tiny.' },
    { t: 'WAF false positives in Prevention', symptom: 'Legitimate form posts or APIs return 403.', cause: 'Managed rules misread JSON or rich-text bodies; went straight to Prevention.', fix: 'Detection first, read the logs, add exclusions per rule and per field, then enable Prevention.' },
    { t: 'Cache serving stale content', symptom: 'Users see the old version after a release.', cause: 'Edge cache holds the previous files until TTL ends.', fix: 'Use fingerprinted file names, set Cache-Control correctly, and purge paths in the deployment pipeline.' },
    { t: 'Wrong host header to the origin', symptom: 'Origin returns 404 or the wrong site.', cause: 'Origin host header differs from the one the app (or App Service) expects.', fix: 'Set the origin host header to the origin FQDN, or enable preserve host header if the app needs the custom domain.' },
    { t: 'DNS failover too slow with Traffic Manager', symptom: 'Users keep hitting the dead region for 10+ minutes.', cause: 'High TTL and resolvers that cache longer.', fix: 'TTL 30–60 s, health probes tuned, or use Front Door for HTTP traffic.' },
    { t: 'Two WAFs in series', symptom: 'Double bills and confusing blocks.', cause: 'Front Door WAF and Application Gateway WAF both enabled.', fix: 'Choose one enforcement point; the other does routing only.' },
  ],

  checklist: [
    'Entry service chosen by scope and layer (Front Door for global HTTP, App Gateway for regional/private, LB for TCP).',
    'WAF policy attached; started in Detection, logs reviewed, then Prevention with rate limit rules.',
    'Origins locked to the front door (service tag + FDID header) or reached through Private Link.',
    'Health probe path checks real dependencies and is cheap.',
    'At least two origins/regions with data replication; failover tested.',
    'Custom domain with managed TLS and HSTS; HTTP redirected to HTTPS.',
    'Diagnostic logs (access, WAF, health probe) sent to Log Analytics with alerts on origin health and 5xx.',
    'Cache rules and purge step defined in the release pipeline.',
    'App Gateway: minimum 2 instances, zone redundant, v2 only.',
  ],
  quiz: [
    { q: 'You need a global HTTP entry with caching and WAF. Best choice?', a: ['Load Balancer', 'Application Gateway', 'Front Door', 'Traffic Manager'], c: 2, why: 'Front Door is the global L7 entry with edge caching and WAF.' },
    { q: 'Which service can balance a non-HTTP TCP protocol such as MQTT or SQL?', a: ['Front Door', 'Application Gateway', 'Standard Load Balancer', 'WAF policy'], c: 2, why: 'Load Balancer works at layer 4 and handles any TCP/UDP protocol.' },
    { q: 'Why can Traffic Manager failover be slower than Front Door?', a: ['It is more expensive', 'It works through DNS, so clients cache the answer for the TTL', 'It has no probes', 'It only supports one region'], c: 1, why: 'DNS answers are cached, so users may keep the old IP until the TTL and resolver caches expire.' },
    { q: 'How do you stop attackers going directly to the origin and skipping the WAF?', a: ['Rename the app', 'Restrict the origin to the Front Door service tag plus the FDID header, or use Private Link', 'Disable HTTPS', 'Use a bigger plan'], c: 1, why: 'The origin must only accept traffic that came through your profile.' },
    { q: 'Which WAF mode should a brand-new app start in?', a: ['Prevention', 'Detection', 'Off', 'Bypass'], c: 1, why: 'Detection logs without blocking so you can tune false positives first.' },
    { q: 'What does a probe path that always returns 200 cause?', a: ['Faster failover', 'Traffic sent to a broken origin', 'Higher cache hit ratio', 'WAF blocks'], c: 1, why: 'The edge believes the origin is healthy even when dependencies are down.' },
  ],
});

BOOK.add({
  id: 'apim', part: 4, order: 2, icon: '🧩', minutes: 40,
  title: 'API Management (APIM)',
  tagline: 'One front door for your APIs: auth, throttling, transformation, versions, portal, analytics.',
  summary: '<b>Azure API Management</b> is a managed gateway that sits between API consumers and your backends. It checks identity (<b>validate-jwt</b>), throttles abusive callers (<b>rate-limit</b>, quotas), rewrites requests and responses, caches, retries, versions APIs and gives partners a <b>developer portal</b> with subscription keys. Backends stay simple; cross-cutting rules live in <b>policies</b>.',
  analogy: 'APIM is the <b>reception desk of an office building</b>. Visitors (clients) show ID (JWT), get a visitor badge with limits (subscription key + rate limit), and are directed to the right department (backend). If a department is closed, reception says so politely (fast 503) instead of letting people queue in the corridor. The directory board in the lobby is the developer portal.',
  points: [
    'The <b>gateway</b> runs your <b>policies</b> in four sections: <code>inbound</code> (before the backend), <code>backend</code>, <code>outbound</code> (after) and <code>on-error</code>. Policies can be set at global, product, API and operation level; <code>&lt;base/&gt;</code> inherits the parent.',
    '<b>validate-jwt</b> checks Microsoft Entra ID (or any OIDC) tokens at the gateway, so backends never see anonymous calls. Subscription keys identify <i>who</i> is calling, JWT proves <i>what they may do</i>; use both for partners.',
    '<b>rate-limit</b> (calls per period, returns 429) and <b>quota</b> (volume per day/month) protect backends. <b>rate-limit-by-key</b> counts per IP, user or claim.',
    '<b>Retry</b> and <b>circuit breaker</b> (backend setting) stop a failing backend from dragging everything down; fail fast with 503 and <code>Retry-After</code>.',
    '<b>Products</b> group APIs and carry terms, quotas and keys; <b>versions</b> are breaking (v1, v2 in URL/header), <b>revisions</b> are safe changes you test before making current.',
    'Tiers: <b>Consumption</b> (serverless, pay per call), <b>Developer</b> (non-prod), <b>Basic / Standard / Premium</b> (classic) and the <b>v2</b> tiers (faster to create, simpler networking). Pick by network needs and SLA, not by habit.',
    'APIM is a <b>gateway</b>, not an integration engine. Orchestration belongs in Logic Apps or Functions; APIM exposes and protects them.',
  ],
  read: [
    { h: 'What APIM does for you', p: `
      <p>Without a gateway, every backend repeats the same work: validate tokens, throttle, log, add CORS, change formats. With APIM you publish one stable URL (<code>https://contoso.azure-api.net/orders/v1/...</code> or your custom domain) and apply the shared rules once.</p>
      <ul>
        <li><b>Security:</b> OAuth/JWT validation, client certificates, IP filters, subscription keys, hide backend URLs, mask secrets with <b>named values</b> (backed by Key Vault).</li>
        <li><b>Protection:</b> rate limits, quotas, request size limits, schema validation (<code>validate-content</code>), retry and circuit breaker.</li>
        <li><b>Transformation:</b> JSON to XML, header rewrite, URL rewrite, mock responses, SOAP-to-REST pass-through.</li>
        <li><b>Observability:</b> per-API analytics, Application Insights and Log Analytics integration, request IDs.</li>
        <li><b>Adoption:</b> OpenAPI import, a branded <b>developer portal</b> with try-it console, self-service sign-up and keys.</li>
      </ul>` },
    { h: 'Policies: the heart of APIM', p: `
      <p>A policy is an XML snippet executed by the gateway. The usual ones, in the order you would write them:</p>
      <table><tr><th>Policy</th><th>Section</th><th>What it does</th></tr>
      <tr><td><code>validate-jwt</code></td><td>inbound</td><td>Verifies signature, issuer, audience, expiry and required claims. Keys are fetched from the OpenID configuration and cached.</td></tr>
      <tr><td><code>rate-limit</code> / <code>rate-limit-by-key</code></td><td>inbound</td><td>N calls per T seconds per subscription or per key; extra calls get <b>429 Too Many Requests</b> with <code>Retry-After</code>.</td></tr>
      <tr><td><code>quota</code> / <code>quota-by-key</code></td><td>inbound</td><td>Total calls or bandwidth per day/week/month.</td></tr>
      <tr><td><code>set-backend-service</code></td><td>inbound</td><td>Choose the backend URL or a named <b>Backend</b> entity (can pool several and route by header or version).</td></tr>
      <tr><td><code>cache-lookup</code> / <code>cache-store</code></td><td>inbound / outbound</td><td>Built-in cache (or external Redis) keyed by URL and headers.</td></tr>
      <tr><td><code>retry</code></td><td>backend (wraps <code>forward-request</code>)</td><td>Re-send on a condition (e.g. status ≥ 500), with interval, count and fast first retry.</td></tr>
      <tr><td><code>set-header</code>, <code>rewrite-uri</code>, <code>set-body</code></td><td>any</td><td>Shape the request/response.</td></tr>
      <tr><td><code>validate-content</code></td><td>inbound</td><td>Reject bodies that do not match the OpenAPI/JSON schema.</td></tr>
      <tr><td><code>return-response</code> / <code>mock-response</code></td><td>any</td><td>Answer directly without calling the backend.</td></tr></table>
      <p><b>Rate limit versus quota:</b> rate-limit smooths bursts (100 calls/minute). Quota is a commercial cap (1 million calls/month). Both can apply.</p>
      <p class="note"><b>Rate-limit counters are per gateway instance in some tiers</b> and approximate; do not use them as a billing-grade meter. For strict, shared counters use <code>rate-limit-by-key</code> with a counter-key and keep the period short.</p>` },
    { h: 'Products, subscriptions, versions and revisions', p: `
      <ul>
        <li><b>Product:</b> a bundle of APIs with a policy, terms and visibility. Example: <i>Partner-Gold</i> (1,000 calls/min, orders + stock) and <i>Partner-Free</i> (60 calls/min, stock only).</li>
        <li><b>Subscription:</b> a pair of keys (primary/secondary) that grants a client access to a product or API. Header <code>Ocp-Apim-Subscription-Key</code>. Rotate keys using the second key.</li>
        <li><b>Versions</b> are for breaking changes. A <i>version set</i> picks the scheme: path (<code>/v1/orders</code>), query (<code>?api-version=</code>) or header.</li>
        <li><b>Revisions</b> are non-breaking changes you can test (via <code>;rev=2</code> in the URL) then make <i>current</i>, with a changelog.</li>
        <li><b>Workspaces</b> let several teams manage their own APIs inside one APIM, with delegated access (Premium and v2 tiers).</li>
      </ul>` },
    { h: 'Tiers: which one?', p: `
      <table><tr><th>Tier</th><th>Idea</th><th>Network</th><th>About price</th></tr>
      <tr><td>Consumption</td><td>Serverless, scales to zero, pay per call, first 1 million calls/month free; created in minutes</td><td>No VNet injection; can call public or private-endpoint backends only if reachable; limited features (no multi-region)</td><td>≈ $3.50 per million calls</td></tr>
      <tr><td>Developer</td><td>Full features, <b>no SLA</b>, one unit</td><td>VNet (internal/external), good for non-prod</td><td>≈ $50/month</td></tr>
      <tr><td>Basic / Standard (classic)</td><td>Production, scale units, SLA 99.95%</td><td>Public + private endpoint inbound, no VNet injection</td><td>≈ $150 / $700 per month</td></tr>
      <tr><td>Premium (classic)</td><td>Multi-region, zones, VNet injection (internal/external), self-hosted gateway, workspaces</td><td>Full VNet integration</td><td>≈ $2,800 per unit/month</td></tr>
      <tr><td><b>Basic v2 / Standard v2</b></td><td>New generation: fast deployment and scaling, simpler networking, built-in features at lower fixed cost than classic</td><td>Outbound VNet integration to private backends; inbound private endpoints on Standard v2</td><td>≈ $150–$700 per month (check)</td></tr>
      <tr><td>Premium v2</td><td>Newer enterprise tier with full VNet injection and higher scale</td><td>VNet injection</td><td>Check current price list</td></tr></table>
      <p>Pick Consumption for low, spiky or experimental traffic; v2 tiers for most new production APIs; Premium (classic or v2) when you need a fully <b>internal VNet mode</b> (no public address at all), multi-region or on-prem gateway placement. Always check the current feature matrix before you commit; tier capabilities change.</p>` },
    { h: 'Network modes and the self-hosted gateway', p: `
      <ul>
        <li><b>Public (default):</b> gateway on the internet. Lock the backends to APIM (private endpoint, IP restriction or mutual TLS).</li>
        <li><b>External VNet mode:</b> APIM sits in your VNet but is still reachable from the internet; it reaches private backends. (Premium/Developer classic; Premium v2.)</li>
        <li><b>Internal VNet mode:</b> APIM only has a private IP; you front it with <b>Application Gateway (WAF)</b> or Front Door Premium for public access. Typical for banks and internal-only APIs.</li>
        <li><b>Inbound private endpoint</b> and <b>outbound VNet integration</b> (v2 tiers) are the lighter alternatives to full injection.</li>
        <li><b>Self-hosted gateway:</b> a container (Docker, Kubernetes, Arc) that runs the gateway in your datacentre or another cloud, managed from the same APIM. Needs outbound connectivity to the management plane. Available on Developer and Premium. Good for on-prem backends where latency or data residency matters.</li>
      </ul>` },
    { h: 'Throttling and resilience patterns', p: `
      <ul>
        <li><b>Per-client limit:</b> <code>rate-limit-by-key</code> with the JWT subject or subscription ID so one noisy partner cannot starve others. Return 429 early; it is cheap for APIM and protects the backend.</li>
        <li><b>Retry carefully:</b> retry only idempotent calls and on 5xx/timeouts, with a short fast-first retry and then backoff. Combine with a client <code>Retry-After</code> contract. Retrying 429s makes floods worse.</li>
        <li><b>Circuit breaker:</b> on the <b>Backend</b> entity define a rule such as "3 failures (5xx) within 1 minute opens the circuit for 30 seconds". APIM then returns 503 instantly and honours <code>Retry-After</code>.</li>
        <li><b>Timeouts:</b> <code>forward-request timeout="20"</code> shorter than the client timeout, so slow backends do not hold gateway capacity.</li>
        <li><b>Caching:</b> cache GET reference data for 30–300 s to absorb floods and survive blips.</li>
        <li><b>Back-pressure for slow work:</b> accept with <code>202</code> and put the work on Service Bus (see <i>Messaging</i>) instead of holding the connection.</li>
      </ul>` },
  ],
  terms: [
    ['Gateway', 'The runtime component that receives API calls, runs policies and forwards to backends. Managed, or self-hosted.'],
    ['Policy', 'XML rule executed on a request/response: authentication, throttle, transform, cache, retry.'],
    ['Product', 'Bundle of APIs plus terms, policy and visibility; clients subscribe to a product.'],
    ['Subscription key', 'Secret sent in <code>Ocp-Apim-Subscription-Key</code> that identifies a consumer of a product or API.'],
    ['validate-jwt', 'Policy that verifies a bearer token (signature, issuer, audience, expiry, claims).'],
    ['rate-limit', 'Policy that allows N calls per period and answers 429 beyond that.'],
    ['Quota', 'Longer-term cap on calls or bandwidth, e.g. per month.'],
    ['Backend entity', 'Named backend definition with URL, credentials, circuit breaker and optional pools.'],
    ['Circuit breaker', 'Rule that stops calling a failing backend for a while and answers 503 immediately.'],
    ['Version / revision', 'Version = breaking change exposed to clients; revision = safe change tested and promoted.'],
    ['Named value', 'Config or secret (optionally from Key Vault) referenced in policies as <code>{{name}}</code>.'],
    ['Developer portal', 'Customisable website where consumers read docs, try APIs and get keys.'],
    ['Self-hosted gateway', 'Container version of the gateway you run on-prem or elsewhere, managed from APIM.'],
    ['Internal VNet mode', 'APIM reachable only from inside the VNet (private IP); fronted by App Gateway/Front Door for public use.'],
    ['Workspace', 'Isolated area for a team to manage its own APIs within a shared APIM instance.'],
  ],
  links: [
    ['API Management overview', 'https://learn.microsoft.com/azure/api-management/api-management-key-concepts'],
    ['Policy reference', 'https://learn.microsoft.com/azure/api-management/api-management-policies'],
    ['validate-jwt policy', 'https://learn.microsoft.com/azure/api-management/validate-jwt-policy'],
    ['rate-limit-by-key policy', 'https://learn.microsoft.com/azure/api-management/rate-limit-by-key-policy'],
    ['Backends and circuit breaker', 'https://learn.microsoft.com/azure/api-management/backends'],
    ['Feature-based tier comparison', 'https://learn.microsoft.com/azure/api-management/api-management-features'],
    ['Self-hosted gateway overview', 'https://learn.microsoft.com/azure/api-management/self-hosted-gateway-overview'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'gw', title: 'APIM in front of two backends', vb: [360, 390],
      desc: 'A partner app calls the API with a JWT. APIM validates the token, applies a <b>rate limit</b> (extra calls are throttled with 429), routes by path to the Orders or Stock backend, and <b>retries</b> or <b>fails fast</b> with 503 when a backend is down.',
      normal: 'Normal day: calls pass validation and reach both backends; nothing is throttled.',
      zones: [{ label: 'Backends (VNet)', x: 8, y: 160, w: 344, h: 190, tone: 'net' }],
      nodes: [
        { id: 'client', label: 'Partner app', sub: 'JWT + sub key', icon: '🤝', x: 180, y: 36, kind: 'source', rate: 1.6,
          info: { what: 'A consumer with a bearer token from Microsoft Entra ID and a subscription key for its product.', how: ['Calls <code>https://api.contoso.com/orders/v1/...</code>', 'Handles 429 / 503 by honouring <code>Retry-After</code>'], breaks: ['Retries 429 immediately in a loop → makes the flood worse'] } },
        { id: 'apim', label: 'API Mgmt', sub: 'JWT · rate limit', icon: '🧩', x: 180, y: 108, kind: 'sec', conc: 6, cap: 8, maxWait: 3, retries: 2, retryDelay: 0.6,
          info: { what: 'The gateway. Runs policies in order: validate-jwt, rate-limit-by-key, set-backend-service, retry, then outbound headers.', how: ['<code>validate-jwt</code>: issuer, audience, expiry, role claim', '<code>rate-limit-by-key</code>: 100 calls/min per subscription', '<code>retry</code>: 2 times on 5xx for GET', 'Backend circuit breaker: open for 30 s after repeated 5xx'], cost: 'Consumption ≈ $3.50 per million calls (1M free); v2 tiers ≈ $150–$700/month.', breaks: ['Limits too low for a legitimate batch client', 'Retries on non-idempotent POST → duplicates'], see: 'entra-id' } },
        { id: 'err', label: 'Fast 503', sub: 'circuit open', icon: '🛑', x: 308, y: 108, w: 84, kind: 'dlq', queue: true, qmax: 40,
          info: { what: 'What the client gets when retries are used up or the circuit is open: an immediate 503 with <code>Retry-After</code>, instead of a long hang.', breaks: ['No alert on 5xx rate → outage noticed by partners first'] } },
        { id: 'orders', label: 'Orders API', sub: 'App Service', icon: '📦', x: 90, y: 196, conc: 4, cap: 4, maxWait: 4,
          info: { what: 'Backend reached by path <code>/orders/*</code> over a private endpoint. Accepts calls only from APIM (IP / mTLS / private network).', see: 'app-service' } },
        { id: 'stock', label: 'Stock API', sub: 'Function', icon: '⚡', x: 270, y: 196, conc: 4, cap: 4, maxWait: 4,
          info: { what: 'Backend for <code>/stock/*</code>. Typically slower under load because it reads a big table.', see: 'functions' } },
        { id: 'db', label: 'SQL', sub: 'shared data', icon: '🗄️', x: 180, y: 300, kind: 'store', conc: 12, cap: 20,
          info: { what: 'Database used by both APIs.', see: 'sql' } },
      ],
      links: [
        { from: 'client', to: 'apim', label: 'HTTPS + JWT' },
        { from: 'apim', to: 'orders', sync: true, label: '/orders', at: 0.5 },
        { from: 'apim', to: 'stock', sync: true, label: '/stock', at: 0.5 },
        { from: 'apim', to: 'err', fail: true },
        { from: 'orders', to: 'db', sync: true },
        { from: 'stock', to: 'db', sync: true },
      ],
      scenarios: [
        { id: 'flood', label: 'Client floods ×8', load: 8, desc: '<b>One client sends ×8 calls.</b> APIM can only run a few at a time; when the waiting line is full, the rate-limit / throttle answers <b>429</b> immediately (lost items). Backends stay calm because the excess never reaches them.' },
        { id: 'down', label: 'Orders backend down', down: ['orders'], desc: '<b>The Orders API fails.</b> APIM retries twice (amber), then returns a fast 503 (red box) instead of letting clients hang. Stock calls continue to work: failure is isolated by path.' },
        { id: 'slow', label: 'Stock API slow', slow: { stock: 0.1 }, desc: '<b>Stock answers 10× slower.</b> Its waiting line fills and the extra calls are refused (red crosses at the client), while Orders is fine. In real APIM a forward-request <b>timeout</b> plus a circuit breaker turn this into a fast 503 instead of calls hanging and holding gateway capacity.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'One API call through the gateway', diagram: 'gw',
      steps: [
        { t: 'The client sends token and key', links: ['client>apim'], d: '<p><code>GET /orders/v1/orders/42</code> with <code>Authorization: Bearer eyJ...</code> and <code>Ocp-Apim-Subscription-Key: ...</code>. TLS terminates at the gateway.</p>' },
        { t: 'Subscription key check', nodes: ['apim'], d: '<p>APIM looks up the key, finds the <b>product</b> and checks it is active and allowed for this API. Unknown or revoked key → <b>401</b>.</p>' },
        { t: 'inbound: validate-jwt', nodes: ['apim'], d: '<p>Signature (keys from the OpenID metadata, cached), <code>iss</code>, <code>aud</code>, <code>exp</code> and a required role claim. Failure → <b>401</b> with a short message. The backend never sees invalid tokens.</p>', tip: 'Use the v2.0 issuer URL consistently and validate <code>aud</code> against your API application ID URI.' },
        { t: 'inbound: rate-limit-by-key', nodes: ['apim'], d: '<p>A counter per subscription (or JWT subject) is incremented. Over the limit → <b>429 Too Many Requests</b> with <code>Retry-After</code>, and the backend is not called.</p>' },
        { t: 'Route to the backend', links: ['apim>orders'], d: '<p><code>set-backend-service</code> picks the Orders backend by path. APIM removes the subscription key, adds a managed-identity token or a client certificate if the backend requires it.</p>' },
        { t: 'Backend answers, optional cache', links: ['orders>db'], d: '<p>The backend queries SQL and replies. For GET reference data, <code>cache-store</code> keeps the response for the next caller.</p>' },
        { t: 'Failure handling', links: ['apim>err'], d: '<p>If the backend returns 5xx or times out, the <code>retry</code> policy re-sends (fast first retry, then interval). When the count is used up, or the backend circuit is open, APIM returns <b>503</b> immediately.</p>', warn: 'Only retry safe/idempotent operations. A retried POST can create two orders unless you use idempotency keys.' },
        { t: 'Outbound and analytics', nodes: ['apim'], d: '<p>Outbound policies strip internal headers and add <code>x-request-id</code>. Every call is logged to Application Insights / Log Analytics with latency, status and subscription.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'APIM is one of several ways to publish APIs. Match the tool to who calls you and how much control you need.',
    cols: ['', 'APIM Consumption', 'APIM Basic v2 / Standard v2', 'APIM Premium (VNet, multi-region)', 'App Gateway / Front Door only', 'Direct (no gateway)'],
    rows: [
      ['Auth and throttling', 'Full policies', 'Full policies', 'Full policies', 'WAF and IP rate limit, no JWT per-API policy (Front Door/AGW are not API gateways)', 'In each app'],
      ['Developer portal, products', 'Yes', 'Yes', 'Yes', 'No', 'No'],
      ['Private backends / VNet', 'Limited (public or reachable endpoints)', 'Outbound VNet integration; Standard v2 private endpoint in', 'Full VNet injection, internal mode', 'Yes (App Gateway)', 'Via app networking'],
      ['Multi-region, zones', 'No', 'Zones (v2), single region', 'Yes', 'Front Door global', 'App-specific'],
      ['Self-hosted gateway', 'No', 'No', 'Yes (and Developer)', 'No', 'n/a'],
      ['About cost', '≈ $3.50 per M calls', '≈ $150 – $700/month', '≈ $2,800/unit/month', '≈ $35 – $330/month', 'Free (but you rebuild features in every app)'],
    ],
    best: [
      { name: 'Consumption', when: 'Prototype, spiky or low-volume APIs (below roughly 40 million calls/month), pay for what you use.' },
      { name: 'Standard v2 / Basic v2', when: 'Most new production APIs: predictable price, quick scale, private backends through VNet integration.' },
      { name: 'Premium', when: 'Fully internal APIs in a VNet, multi-region active-active, self-hosted gateways, strict compliance.' },
      { name: 'Front Door / App Gateway only', when: 'You only need WAF, routing and TLS for a web app; no per-client keys, quotas or JWT policies.' },
    ],
  },
  decide: {
    title: 'Which APIM tier or approach?', start: 'q1',
    nodes: {
      q1: { q: 'Do you need per-client keys, quotas, JWT validation or a developer portal for your APIs?', a: [['Yes', 'q2'], ['No, just WAF and TLS', 'rFd']] },
      q2: { q: 'Must the APIM gateway itself have no public address (fully internal VNet) or run in multiple regions?', a: [['Yes', 'rPrem'], ['No', 'q3']] },
      q3: { q: 'Is traffic low, spiky or experimental (under about 40 million calls a month)?', a: [['Yes', 'rCons'], ['No, steady production', 'q4']] },
      q4: { q: 'Is this a dev/test environment?', a: [['Yes', 'rDev'], ['No', 'rV2']] },
      rFd: { r: 'Front Door or Application Gateway with WAF', why: 'Edge protection and routing without the cost and features of a full API gateway.' },
      rPrem: { r: 'APIM Premium (or Premium v2) in VNet mode', why: 'Internal VNet mode, zones, multi-region and self-hosted gateways. Front it with App Gateway or Front Door.' },
      rCons: { r: 'APIM Consumption', why: 'Serverless, pay per call, quick to create. Mind feature limits.' },
      rDev: { r: 'APIM Developer', why: 'Full features, no SLA, cheapest classic tier for testing policies.' },
      rV2: { r: 'APIM Standard v2 (or Basic v2)', why: 'Predictable cost, fast scale, VNet integration for private backends.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monthly gateway cost by call volume. Classic tiers are billed per unit-hour; Consumption per call. Prices are approximate list prices; v2 tiers include a generous request allowance, check the current price page before budgeting.',
    inputs: [
      { id: 'calls', label: 'API calls per month', min: 0.1, max: 2000, val: 10, log: true, unit: 'million' },
    ],
    plans: [
      { name: 'Consumption', note: 'serverless, first 1M free', items: [
        { label: 'Calls above 1 million', unit: 'million', price: 3.5, qty: v => Math.max(0, v.calls - 1) },
      ] },
      { name: 'Developer (non-prod)', noBest: true, note: 'no SLA, one unit', items: [
        { label: 'Unit', unit: 'month', price: 48.5, qty: v => 1 },
      ] },
      { name: 'Basic v2', note: 'small production workloads', items: [
        { label: 'Unit (about)', unit: 'month', price: 150, qty: v => 1 },
        { label: 'Extra calls above included volume', note: 'check allowance; modelled above 10M', unit: 'million', price: 1.0, qty: v => Math.max(0, v.calls - 10) },
      ] },
      { name: 'Standard v2', note: 'production, more scale and networking', items: [
        { label: 'Unit (about)', unit: 'month', price: 700, qty: v => 1 },
      ] },
    ],
    tips: [
      'The break-even between Consumption and a fixed tier is roughly the fixed price divided by $3.50 per million calls: about 40 million calls a month for a $150 tier.',
      'Cache GET responses at the gateway: every cache hit is a backend call you do not pay for in compute and database.',
      'Do not run Premium for non-prod. Use Developer (or Consumption) for test environments and keep policies identical via IaC.',
      'Use one APIM per environment and per organisation boundary, not per API; workspaces let teams share one instance safely.',
      'Watch the hidden costs: Application Insights ingestion at 100% sampling and an Application Gateway in front of internal-mode APIM.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Create an APIM instance, import an API, and attach a policy that validates the JWT, rate limits per subscription, sets the backend and retries on server errors. Backend access uses managed identity, no secrets in the policy.',
    arch: 'Client → APIM <code>apim-shop-dev</code> → backend <code>app-orders-dev</code>, with Entra ID issuing tokens for the audience <code>api://orders</code>.',
    steps: [
      { t: 'Create the APIM instance', d: 'Developer tier for a lab (takes 30–60 minutes); Consumption or a v2 tier for production-like tests (much faster).',
        cli: 'az group create -n rg-api-dev -l centralindia\naz apim create -g rg-api-dev -n apim-shop-dev --location centralindia \\\n  --publisher-name Contoso --publisher-email api-team@contoso.com \\\n  --sku-name Developer --sku-capacity 1\n# serverless alternative:\n# az apim create -g rg-api-dev -n apim-shop-cons --location centralindia --publisher-name Contoso \\\n#   --publisher-email api-team@contoso.com --sku-name Consumption',
        portal: '1. Portal → <b>API Management services → Create</b>.\n2. Name <code>apim-shop-dev</code>, region Central India, organisation name and admin email.\n3. Pricing tier: <b>Developer</b> (lab) or <b>Consumption / Standard v2</b>.\n4. Review + create; wait for provisioning to finish.',
        bicep: "param location string = resourceGroup().location\n\nresource apim 'Microsoft.ApiManagement/service@2022-08-01' = {\n  name: 'apim-shop-dev'\n  location: location\n  sku: { name: 'Developer', capacity: 1 }\n  identity: { type: 'SystemAssigned' }\n  properties: {\n    publisherName: 'Contoso'\n    publisherEmail: 'api-team@contoso.com'\n  }\n}" },
      { t: 'Import the API from OpenAPI', d: 'Always import from a spec, so the contract is versioned in your repo.',
        cli: 'az apim api import -g rg-api-dev --service-name apim-shop-dev \\\n  --api-id orders --path orders --display-name "Orders API" \\\n  --specification-format OpenApi \\\n  --specification-url https://app-orders-dev.azurewebsites.net/swagger/v1/swagger.json \\\n  --service-url https://app-orders-dev.azurewebsites.net',
        portal: '1. APIM → <b>APIs → + Add API → OpenAPI</b>.\n2. Paste the spec URL, set <b>API URL suffix</b> <code>orders</code>, tick the product to publish in.\n3. Check each operation under the <b>Test</b> tab.' },
      { t: 'Add the policy', d: 'Validate the token, limit calls per subscription, forward with a timeout and retry on 5xx. Policy XML is the same in Portal, CLI or Bicep.',
        code: '<policies>\n  <inbound>\n    <base />\n    <validate-jwt header-name="Authorization" failed-validation-httpcode="401"\n        failed-validation-error-message="Unauthorized">\n      <openid-config url="https://login.microsoftonline.com/{tenant-id}/v2.0/.well-known/openid-configuration" />\n      <audiences><audience>api://orders</audience></audiences>\n      <required-claims>\n        <claim name="roles" match="any"><value>Orders.Read</value></claim>\n      </required-claims>\n    </validate-jwt>\n    <rate-limit-by-key calls="100" renewal-period="60"\n        counter-key="@(context.Subscription?.Id ?? context.Request.IpAddress)" />\n    <set-header name="Ocp-Apim-Subscription-Key" exists-action="delete" />\n  </inbound>\n  <backend>\n    <retry condition="@(context.Response.StatusCode >= 500)" count="2" interval="1" first-fast-retry="true">\n      <forward-request timeout="20" buffer-request-body="true" />\n    </retry>\n  </backend>\n  <outbound><base /></outbound>\n  <on-error><base /></on-error>\n</policies>',
        portal: '1. APIM → APIs → <b>Orders API → All operations → Inbound processing → &lt;/&gt; (code editor)</b>.\n2. Paste the policy, replace <code>{tenant-id}</code>, save.\n3. For write operations (POST) remove the <code>retry</code> wrapper or add an idempotency key.' },
      { t: 'Protect the backend and add a circuit breaker', d: 'Only APIM may call the backend. Add a circuit breaker on a Backend entity (API version 2023-05-01-preview or later).',
        cli: '# allow only APIM outbound IP on the app, or use a private endpoint + VNet integration\nAPIM_IP=$(az apim show -g rg-api-dev -n apim-shop-dev --query "publicIpAddresses[0]" -o tsv)\naz webapp config access-restriction add -g rg-api-dev -n app-orders-dev \\\n  --rule-name allow-apim --priority 100 --action Allow --ip-address $APIM_IP/32',
        bicep: "resource backend 'Microsoft.ApiManagement/service/backends@2023-05-01-preview' = {\n  parent: apim\n  name: 'orders-backend'\n  properties: {\n    url: 'https://app-orders-dev.azurewebsites.net'\n    protocol: 'http'\n    circuitBreaker: {\n      rules: [ {\n        name: 'orders-breaker'\n        failureCondition: {\n          count: 3\n          interval: 'PT1M'\n          statusCodeRanges: [ { min: 500, max: 599 } ]\n        }\n        tripDuration: 'PT30S'\n        acceptRetryAfter: true\n      } ]\n    }\n  }\n}" },
      { t: 'Monitor and test', d: 'Send diagnostics to Log Analytics and alert on 4xx/5xx/latency. Then test the failure paths on purpose.',
        cli: 'az monitor diagnostic-settings create -n diag-apim \\\n  --resource $(az apim show -g rg-api-dev -n apim-shop-dev --query id -o tsv) \\\n  --workspace <log-analytics-workspace-id> \\\n  --logs \'[{"category":"GatewayLogs","enabled":true}]\' \\\n  --metrics \'[{"category":"AllMetrics","enabled":true}]\'',
        portal: '1. APIM → <b>Diagnostic settings → Add</b>: send <b>GatewayLogs</b> and metrics to Log Analytics.\n2. Alerts: <b>Capacity</b> &gt; 70%, <b>Failed requests</b> and <b>Backend duration</b>.\n3. Test: call without a token (401), with a wrong audience (401), 150 calls/minute (429), backend stopped (503).' },
    ],
    verify: [
      'No token → <b>401</b>; valid token → <b>200</b>; the backend log shows no call for the rejected requests.',
      'A loop of 150 calls in a minute produces <b>429</b> with a <code>Retry-After</code> header after the 100th.',
      'Stopping the backend gives a fast 503 (not a 30-second hang) and an alert fires.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Backend reachable around APIM', symptom: 'Rate limits and JWT checks are bypassed by callers who know the backend URL.', cause: 'The backend is public and trusts anyone.', fix: 'Restrict the backend to APIM (private endpoint / VNet, IP restriction, mutual TLS, or validate a token issued to APIM).' },
    { t: 'Retrying everything', symptom: 'Duplicate orders after a backend blip; flood during outages.', cause: 'Retry policy applied to POST/PUT without idempotency, or retrying on 429.', fix: 'Retry only safe/idempotent methods, on 5xx and timeouts, few times, and add idempotency keys for writes.' },
    { t: 'Rate limit per instance surprise', symptom: 'Clients exceed the stated limit slightly, or limits feel inconsistent.', cause: 'Counters are approximate and may be synchronised across gateway units with a delay.', fix: 'Treat limits as protection, not billing. Use quota-by-key with a strict period for commercial caps and leave headroom.' },
    { t: 'JWT validation too loose', symptom: 'A token meant for another API is accepted.', cause: 'Audience or issuer not checked, or accepting tokens from the wrong tenant.', fix: 'Pin issuer and audience, require a role/scope claim, validate <code>exp</code> and clock skew.' },
    { t: 'Secrets in policies', symptom: 'API keys visible in policy XML and git history.', cause: 'Hard-coded values.', fix: 'Use <b>named values</b> backed by Key Vault with the APIM managed identity.' },
    { t: 'Long creation / change windows (classic tiers)', symptom: 'Developer/Premium change takes 45+ minutes; a failed VNet change blocks the instance.', cause: 'Classic tiers update scale units and networking slowly.', fix: 'Use Consumption/v2 for fast iteration, keep infrastructure in Bicep, test network changes in a lab first.' },
    { t: 'Internal VNet mode without name resolution', symptom: 'Gateway URL unreachable even from inside the VNet.', cause: 'No private DNS zone for the APIM host names; certificates for custom domains missing.', fix: 'Create a private DNS zone with A records for gateway, portal and management hostnames; front with App Gateway for public access.' },
    { t: 'Everything in one huge policy', symptom: 'Policies are impossible to read and break in production.', cause: 'Copy-paste at operation level.', fix: 'Put shared logic at global/product level with fragments, keep operation policies tiny, and deploy policies from source control.' },
  ],

  checklist: [
    'Tier chosen on purpose (Consumption for spiky, v2 for most production, Premium for internal/multi-region).',
    'Every API imported from an OpenAPI spec kept in source control; APIM resources deployed with Bicep.',
    'validate-jwt on all APIs (issuer, audience, role) and subscription keys for partner products.',
    'Rate limits per key plus quotas for commercial products; 429 includes Retry-After.',
    'Backends reachable only from APIM; secrets in Key Vault named values; managed identity to backends.',
    'Retry only on idempotent calls; forward-request timeouts shorter than client timeouts; circuit breaker configured.',
    'Diagnostics to Log Analytics and Application Insights with alerts on 5xx, latency, capacity.',
    'Versioning scheme agreed; revisions used for non-breaking changes; developer portal reviewed.',
    'Custom domain and certificates from Key Vault; WAF in front if the gateway is public.',
  ],
  quiz: [
    { q: 'What does a client get when it exceeds a rate-limit policy?', a: ['401 Unauthorized', '429 Too Many Requests', '404 Not Found', '503 only'], c: 1, why: 'rate-limit returns 429 (with Retry-After) and does not call the backend.' },
    { q: 'Which policy proves the caller is allowed, using an Entra ID token?', a: ['rate-limit', 'validate-jwt', 'cache-lookup', 'set-header'], c: 1, why: 'validate-jwt checks signature, issuer, audience, expiry and claims.' },
    { q: 'Which change is a revision, not a version?', a: ['Renaming a field in the response', 'Adding an optional query parameter without breaking clients', 'Removing an operation', 'Changing the authentication scheme'], c: 1, why: 'Revisions are non-breaking changes; breaking changes need a new version.' },
    { q: 'Low, unpredictable traffic of 3 million calls a month. Cheapest sensible tier?', a: ['Premium', 'Standard v2', 'Consumption', 'Developer'], c: 2, why: 'Consumption bills per call (about $7 for 3M after 1M free) and scales to zero.' },
    { q: 'You want an APIM gateway with no public IP at all. What do you need?', a: ['Consumption tier', 'Internal VNet mode (Premium / Developer classic or Premium v2) with a front door such as App Gateway', 'A subscription key', 'Front Door Standard only'], c: 1, why: 'Internal VNet mode gives only a private address; publish it through App Gateway or Front Door if the internet must reach it.' },
    { q: 'Why is retrying a failed POST dangerous?', a: ['It is slower', 'It can create duplicates unless the operation is idempotent', 'APIM forbids it', 'It breaks the JWT'], c: 1, why: 'The first attempt may have succeeded. Use idempotency keys or retry only safe methods.' },
  ],
});
