BOOK.add({
  id: 'vnet', part: 3, order: 1, icon: '🌐', minutes: 40,
  title: 'Virtual networks, NSGs & routing',
  tagline: 'VNets, subnets, NSGs, routes, peering, NAT Gateway and DNS: the private road system of Azure.',
  summary: 'A <b>Virtual Network (VNet)</b> is your own private network inside Azure. You cut it into <b>subnets</b>, control who may talk to whom with <b>NSG</b> rules, steer traffic with <b>routes</b>, join networks with <b>peering</b>, and give outbound traffic a stable face with a <b>NAT Gateway</b>. Almost every other Azure design (private endpoints, hybrid, firewalls) sits on top of this chapter.',
  analogy: 'Think of a gated township. The VNet is the township boundary. Subnets are the lanes of houses (web lane, app lane, data lane). NSGs are the security guards at each lane entrance with a rule book (lowest number checked first). Route tables are the signboards telling a car which exit to take. The NAT Gateway is the single main gate with one registered number plate, so outside companies always see the same plate when you visit them.',
  points: [
    'Plan address space <b>once, on paper</b>, before the first deployment. Overlapping CIDR ranges with on-premises or another VNet cannot be peered or joined later without rebuilding.',
    'Azure reserves <b>5 addresses in every subnet</b> (first 4 and last 1). A /24 gives 251 usable IPs; the smallest subnet is /29.',
    '<b>NSG</b> rules are stateful and checked by <b>priority number, lowest first</b> (100–4096). The first match wins. Default rules at 65000+ allow VNet traffic and outbound internet and deny the rest inbound.',
    '<b>VNet peering is not transitive.</b> A↔B and B↔C does not give A↔C. Use a hub with a firewall/router, or peer directly.',
    'For a <b>fixed outbound IP</b> (partner allow-lists) attach a <b>NAT Gateway</b> to the subnet. Do not rely on "default outbound access": the IP is random and it is being retired for new subnets.',
    'Each public IP on a NAT Gateway gives about <b>64,000 SNAT ports</b>. Many short connections to one destination can exhaust them; reuse connections and add IPs.',
    'Everything in a VNet resolves names through <code>168.63.129.16</code> (Azure DNS) unless you set custom DNS servers. Never block that address.',
  ],
  read: [
    { h: 'VNets and address planning', p: `
      <p>A VNet is a regional, isolated layer-3 network. You give it one or more <b>address spaces</b> in CIDR notation (for example <code>10.20.0.0/16</code> = 65,536 addresses) and then divide it into subnets (<code>10.20.1.0/24</code> = 256 addresses, 251 usable).</p>
      <ul>
        <li>Use private ranges only: <code>10.0.0.0/8</code>, <code>172.16.0.0/12</code>, <code>192.168.0.0/16</code> (and optionally <code>100.64.0.0/10</code>).</li>
        <li><b>Never overlap</b> with on-premises networks, other VNets you may peer, or partner VPN ranges. Ask the network team for a range first; "10.0.0.0/16 because it is the default" is how migrations get stuck.</li>
        <li>Think in blocks: one <code>/16</code> per environment per region (prod, non-prod), leaving room to grow. A VNet address space can be extended later, but existing peerings need a resync.</li>
        <li>Some services need a <b>dedicated subnet of a fixed name or size</b>: <code>GatewaySubnet</code> (/27 recommended), <code>AzureFirewallSubnet</code> (/26), <code>AzureBastionSubnet</code> (/26), Application Gateway (its own subnet, /24 recommended), App Service VNet integration (delegated, /26 recommended).</li>
      </ul>
      <p class="note"><b>Rule of thumb:</b> a /24 per tier per environment is easy to reason about. Do not make subnets tiny to "save" addresses; private IPs are free, a re-IP project is not.</p>` },
    { h: 'Subnets, delegation and the 5 reserved IPs', p: `
      <p>A subnet is a slice of the VNet where you attach resources (VM network cards, private endpoints, integration points). Azure reserves five addresses in each: network address, default gateway, two for Azure DNS mapping, and the broadcast address. So <code>/28</code> = 16 − 5 = 11 usable.</p>
      <p><b>Delegation</b> hands a subnet to a PaaS service so it can inject its own network cards. Examples: <code>Microsoft.Web/serverFarms</code> (App Service and Functions VNet integration), <code>Microsoft.App/environments</code> (Container Apps), <code>Microsoft.Sql/managedInstances</code>. A delegated subnet can only host that service; plan separate subnets.</p>
      <p>Typical layout for a three-tier app: <code>snet-web</code>, <code>snet-app</code>, <code>snet-data</code>, <code>snet-pe</code> (private endpoints), <code>snet-integration</code> (delegated), plus the special gateway/firewall subnets if you use them.</p>` },
    { h: 'NSGs: the rule book', p: `
      <p>A <b>Network Security Group</b> is a list of allow/deny rules attached to a <b>subnet</b> or a <b>network card</b> (or both). It is <b>stateful</b>: if inbound is allowed, the reply is allowed automatically.</p>
      <table><tr><th>Field</th><th>Meaning</th></tr>
      <tr><td>Priority</td><td>100–4096. <b>Lowest number is checked first</b>; the first match decides and processing stops.</td></tr>
      <tr><td>Source / destination</td><td>IP, CIDR, <b>service tag</b> (<code>Internet</code>, <code>VirtualNetwork</code>, <code>AzureLoadBalancer</code>, <code>Storage</code>, <code>Sql</code>…) or an <b>Application Security Group</b> (a named group of network cards).</td></tr>
      <tr><td>Port / protocol</td><td>Single port, range or list; TCP, UDP, ICMP or Any.</td></tr>
      <tr><td>Action</td><td>Allow or Deny.</td></tr></table>
      <p>Built-in defaults you cannot delete: inbound <code>65000 AllowVnetInBound</code>, <code>65001 AllowAzureLoadBalancerInBound</code>, <code>65500 DenyAllInBound</code>; outbound <code>65000 AllowVnetOutBound</code>, <code>65001 AllowInternetOutBound</code>, <code>65500 DenyAllOutBound</code>.</p>
      <ul>
        <li><b>Service tags</b> are Microsoft-maintained IP lists (for example <code>Storage.CentralIndia</code>). Use them instead of hard-coding IP ranges.</li>
        <li><b>ASGs</b> let you write "allow 1433 from <i>asg-app</i> to <i>asg-sql</i>" without caring about IPs. New VMs just join the group.</li>
        <li>If both subnet and NIC have an NSG, <b>both</b> must allow: inbound is checked subnet first then NIC; outbound NIC first then subnet.</li>
        <li>Debug with <b>Network Watcher → IP flow verify</b> (tells you which rule blocked) and <b>VNet flow logs</b> (they replace the older NSG flow logs).</li>
      </ul>
      <p class="note">NSGs only filter by IP/port. They do not understand URLs or inspect payloads. For FQDN filtering and threat intelligence use Azure Firewall.</p>` },
    { h: 'Routing: system routes, UDRs and peering', p: `
      <p>Every subnet gets <b>system routes</b> automatically: traffic inside the VNet stays in the VNet, private ranges not in the VNet go nowhere, and <code>0.0.0.0/0</code> goes to the internet. Peering and gateways add more routes (learned by BGP or from the peered VNet).</p>
      <p>A <b>route table with user-defined routes (UDRs)</b> overrides them. Each route has an address prefix and a <b>next hop</b>: <code>VirtualAppliance</code> (a firewall IP), <code>VirtualNetworkGateway</code>, <code>VnetLocal</code>, <code>Internet</code> or <code>None</code> (black hole). Selection is <b>longest prefix match</b>; if equal, UDR beats BGP beats system.</p>
      <p><b>Forced tunnelling to a firewall:</b> route <code>0.0.0.0/0</code> to the Azure Firewall private IP. Then every outbound and spoke-to-spoke packet is inspected.</p>
      <h4>VNet peering</h4>
      <ul>
        <li>Connects two VNets (same or different region/subscription) over the Microsoft backbone. Low latency, no gateway needed. Peer both directions.</li>
        <li><b>Non-transitive:</b> spokes peered to a hub cannot reach each other unless traffic is sent via a firewall/NVA in the hub (UDR) or you peer them directly.</li>
        <li>Address spaces must not overlap. Options: <i>allow forwarded traffic</i>, <i>use remote gateway</i> / <i>allow gateway transit</i> so spokes reuse the hub VPN/ExpressRoute gateway.</li>
        <li>Billed per GB in <b>both</b> directions (about $0.01/GB each way in the same region; global peering costs more).</li>
      </ul>` },
    { h: 'Outbound to the internet: NAT Gateway and SNAT', p: `
      <p>When a private IP calls something on the internet, Azure translates it to a public IP: <b>SNAT</b> (source NAT). Which public IP you get depends on how the subnet is set up:</p>
      <table><tr><th>Method</th><th>Outbound IP</th><th>Notes</th></tr>
      <tr><td>Default outbound access</td><td>A random Microsoft-owned IP that can change</td><td>Being retired: new VNets/subnets are private by default. Never give this IP to a partner.</td></tr>
      <tr><td>Public IP on the VM</td><td>That VM's IP</td><td>One IP per VM, and the VM becomes reachable from the internet unless NSG blocks it.</td></tr>
      <tr><td>Load balancer outbound rules</td><td>The LB frontend IP</td><td>Fixed ports per VM; easy to exhaust.</td></tr>
      <tr><td><b>NAT Gateway</b></td><td>Your static public IP(s) or prefix</td><td>Best default for a fixed IP. Takes precedence over the other methods on that subnet.</td></tr>
      <tr><td>Azure Firewall</td><td>Firewall public IP(s)</td><td>Adds filtering by FQDN; cost is much higher.</td></tr></table>
      <p><b>NAT Gateway</b> is attached to a subnet. It is outbound only (inbound traffic is unaffected), zonal by default, takes up to 16 public IPs or prefixes, and has an idle timeout of 4 minutes (configurable up to 120). Each public IP provides about 64,512 SNAT ports <i>per destination IP and port pair</i>, allocated on demand across all VMs in the subnet.</p>
      <p><b>SNAT port exhaustion</b> happens when an app opens thousands of short connections to the same destination without reuse. Symptoms: random timeouts and "cannot assign requested address". Fixes in order: reuse connections (keep-alive, pooled <code>HttpClient</code>, one client per process), add public IPs to the NAT gateway, shorten waiting on dead connections, and for Azure targets use private endpoints (no SNAT at all).</p>` },
    { h: 'Azure Firewall in one page', p: `
      <p>Azure Firewall is a managed, stateful firewall that lives in its own subnet (<code>AzureFirewallSubnet</code>). It filters by <b>FQDN</b> (for example allow only <code>*.windows.net</code>), by network rules (IP/port), does <b>DNAT</b> for inbound, has threat intelligence, and logs everything. Premium adds TLS inspection and IDPS.</p>
      <table><tr><th>SKU</th><th>For</th><th>About cost (hourly + per GB)</th></tr>
      <tr><td>Basic</td><td>Small business, up to ~250 Mbps</td><td>≈ $0.40/h (≈ $290/month) + $0.065/GB</td></tr>
      <tr><td>Standard</td><td>Most production hubs</td><td>≈ $1.25/h (≈ $910/month) + $0.016/GB</td></tr>
      <tr><td>Premium</td><td>Regulated, TLS inspection</td><td>≈ $1.75/h (≈ $1,280/month) + $0.016/GB</td></tr></table>
      <p class="note">A firewall is a fixed monthly cost even when idle. For a single app that only needs a fixed outbound IP, a <b>NAT Gateway (≈ $35/month)</b> is far cheaper. Use a firewall when you need central, FQDN-based control across many spokes.</p>` },
    { h: 'DNS inside Azure', p: `
      <p>Every VNet uses <b>Azure-provided DNS</b> by default. It lives at the virtual IP <code>168.63.129.16</code> (the same address also serves DHCP, load balancer health probes and the VM agent). It resolves public names and the names of VMs in the same VNet.</p>
      <ul>
        <li><b>Custom DNS</b>: set DNS servers on the VNet (your domain controllers, a DNS forwarder VM, or an Azure DNS Private Resolver). VMs pick it up on next lease renewal or reboot.</li>
        <li><b>Private DNS zones</b> hold your own private records (<code>contoso.internal</code>) and the <code>privatelink.*</code> zones used by private endpoints. A zone only works for VNets <b>linked</b> to it. See the next chapter.</li>
        <li>Golden rule for custom DNS: your servers must forward unknown names to <code>168.63.129.16</code> from <i>inside</i> Azure, otherwise private zones stop resolving.</li>
      </ul>
      <p class="note"><b>Never block</b> <code>168.63.129.16</code> or the <code>AzureLoadBalancer</code> tag with a deny rule. VMs would lose DNS, health probes and agent communication.</p>` },
  ],
  terms: [
    ['VNet', 'Virtual Network. Your private, regional network in Azure with one or more address spaces.'],
    ['CIDR', 'Notation like <code>10.20.0.0/16</code>: the base address plus how many leading bits are fixed. Smaller number after the slash = bigger network.'],
    ['Subnet', 'A slice of the VNet address space where resources are attached. Azure reserves 5 addresses in each.'],
    ['Delegation', 'Giving a subnet to a PaaS service (for example <code>Microsoft.Web/serverFarms</code>) so it can place its network cards there.'],
    ['NSG', 'Network Security Group: stateful allow/deny rules by priority, attached to subnets or network cards.'],
    ['Service tag', 'A named, Microsoft-maintained group of IP prefixes such as <code>Storage</code> or <code>AzureLoadBalancer</code>, usable in NSG and firewall rules.'],
    ['ASG', 'Application Security Group: a label you attach to VM network cards so rules refer to roles, not IPs.'],
    ['UDR / route table', 'User-defined routes that override system routes, e.g. send <code>0.0.0.0/0</code> to a firewall.'],
    ['Next hop', 'Where a matching packet is sent: virtual appliance, gateway, VNet, internet or none.'],
    ['VNet peering', 'Direct, private link between two VNets over the Azure backbone. Not transitive.'],
    ['Hub-and-spoke', 'Design with a central hub VNet (firewall, gateways, DNS) peered to many spoke VNets (workloads).'],
    ['SNAT', 'Source NAT: replacing a private source IP with a public one for outbound traffic. Uses limited ports.'],
    ['NAT Gateway', 'Managed outbound NAT for a subnet with static public IPs and about 64K ports per IP.'],
    ['168.63.129.16', 'Azure virtual public IP for DNS, DHCP, health probes and the VM agent. Must stay reachable.'],
    ['GatewaySubnet', 'Reserved subnet name for VPN / ExpressRoute gateways. Do not put anything else in it.'],
  ],
  links: [
    ['Virtual network overview', 'https://learn.microsoft.com/azure/virtual-network/virtual-networks-overview'],
    ['Network security groups', 'https://learn.microsoft.com/azure/virtual-network/network-security-groups-overview'],
    ['Virtual network traffic routing', 'https://learn.microsoft.com/azure/virtual-network/virtual-networks-udr-overview'],
    ['VNet peering', 'https://learn.microsoft.com/azure/virtual-network/virtual-network-peering-overview'],
    ['NAT Gateway', 'https://learn.microsoft.com/azure/nat-gateway/nat-overview'],
    ['Azure Firewall', 'https://learn.microsoft.com/azure/firewall/overview'],
    ['Hub-spoke network topology', 'https://learn.microsoft.com/azure/architecture/networking/architecture/hub-spoke'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'egress', title: 'Three-tier VNet with NSG and NAT', vb: [360, 440],
      desc: 'Users reach the web subnet through its NSG (port 443 allowed). The API tier talks to the database inside the VNet and calls a partner API on the internet through a <b>NAT Gateway</b> with one fixed public IP that the partner has allow-listed.',
      normal: 'Normal day: HTTPS passes the NSG, the API reads the database and calls the partner through the NAT Gateway.',
      zones: [{ label: 'VNet 10.20.0.0/16', x: 8, y: 72, w: 344, h: 340, tone: 'net' }],
      nodes: [
        { id: 'users', label: 'Users', sub: 'internet', icon: '👥', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Customers or staff coming from the internet to the public IP of the web tier (usually via Front Door or Application Gateway).', see: 'front-door-appgw' } },
        { id: 'nsg', label: 'NSG: web', sub: 'allow 443 · prio 100', icon: '🛡️', x: 180, y: 112, kind: 'sec', conc: 12, cap: 20,
          info: { what: 'Rule book on <code>snet-web</code>. Rule 100 allows TCP 443 from <code>Internet</code>; everything else falls to the default DenyAllInbound (65500).', how: ['Lowest priority number is checked first', 'Stateful: replies are allowed automatically', 'Use service tags and ASGs instead of raw IPs'], cost: 'NSGs are free.', breaks: ['A Deny rule with a lower number than the Allow silently wins', 'Allow rule on the NIC NSG but not on the subnet NSG (both must allow)'] } },
        { id: 'web', label: 'Web tier', sub: 'snet-web', icon: '🖥️', x: 180, y: 188, conc: 20, cap: 20,
          info: { what: 'Front end VMs or App Service with private IPs in <code>snet-web</code> (10.20.1.0/24).', how: ['Talks to the API tier over private IPs only'] } },
        { id: 'api', label: 'API tier', sub: 'snet-app', icon: '⚙️', x: 90, y: 268, fanout: true, conc: 20, cap: 20,
          info: { what: 'Business logic in <code>snet-app</code>. Each request reads the database and also calls a partner service.', how: ['Subnet has a route table and the NAT Gateway attached', 'NSG allows 1433 only to snet-data'], breaks: ['Opens a new connection per request to the partner → SNAT exhaustion'], see: 'compute-choices' } },
        { id: 'db', label: 'SQL', sub: 'snet-data', icon: '🗄️', x: 90, y: 352, kind: 'store', conc: 10, cap: 20,
          info: { what: 'Database in <code>snet-data</code>. NSG allows port 1433 only from the app subnet.', see: 'sql' } },
        { id: 'nat', label: 'NAT Gateway', sub: '1 public IP', icon: '🔀', x: 270, y: 268, conc: 3, cap: 3, maxWait: 2,
          info: { what: 'Translates private source IPs to one static public IP for everything leaving <code>snet-app</code>.', how: ['About 64K SNAT ports per public IP', 'Idle timeout 4 min (up to 120)', 'Add public IPs or a prefix to scale ports'], cost: '≈ $0.045/h (≈ $33/month) + ≈ $0.045 per GB processed + public IP ≈ $3.65/month.', breaks: ['Not attached to the subnet → default/random outbound IP', 'Port exhaustion when connections are not reused'] } },
        { id: 'partner', label: 'Partner API', sub: 'IP allow-list', icon: '🏢', x: 270, y: 352, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'A third-party service that only accepts calls from the IP you gave them.', breaks: ['Your outbound IP changes and is not on their list → 403 / connection reset'] } },
      ],
      links: [
        { from: 'users', to: 'nsg', label: 'HTTPS 443' },
        { from: 'nsg', to: 'web' },
        { from: 'web', to: 'api', sync: true, label: 'HTTP' },
        { from: 'api', to: 'db', sync: true, label: 'SQL 1433' },
        { from: 'api', to: 'nat', sync: true, label: 'outbound', at: 0.45 },
        { from: 'nat', to: 'partner', sync: true, label: 'fixed IP' },
      ],
      scenarios: [
        { id: 'nsgblock', label: 'NSG blocks 443', down: ['nsg'], desc: '<b>Someone added a Deny rule with a lower priority number</b> (or removed the Allow 443). Users are stopped at the first guard: nothing reaches the web tier and requests are lost. Check <b>IP flow verify</b> to see the rule name.' },
        { id: 'snat', label: 'SNAT exhaustion', load: 8, desc: '<b>Load ×8 and every request opens a new outbound connection.</b> The NAT Gateway stage runs out of capacity (ports/connections) and starts rejecting; failures bounce back to the API tier and users. Fix: connection reuse, more public IPs.' },
        { id: 'nonat', label: 'No NAT gateway', down: ['nat'], desc: '<b>NAT Gateway not attached.</b> The subnet falls back to a random default outbound IP (or the NAT box is simply gone in this picture). The partner does not know that IP and rejects every call, so the outbound hop fails while the database path still works.' },
      ],
    },
    {
      id: 'hub', title: 'Hub-and-spoke with a firewall', vb: [360, 380],
      desc: 'Two spokes are peered to a hub. Peering is <b>not transitive</b>, so a route table (UDR <code>0.0.0.0/0</code> and spoke ranges → firewall) sends all traffic through Azure Firewall, which decides what may go to the internet, the shared-services spoke, or on-premises.',
      normal: 'Normal day: all spoke traffic is inspected by the firewall and forwarded.',
      zones: [{ label: 'Hub VNet 10.0.0.0/16', x: 8, y: 94, w: 344, h: 74, tone: 'sec' }],
      nodes: [
        { id: 'sa', label: 'Spoke A', sub: 'app 10.21.0.0/16', icon: '📦', x: 90, y: 40, kind: 'source', rate: 1,
          info: { what: 'Workload VNet peered to the hub. Its route table sends <code>0.0.0.0/0</code> and the other spoke ranges to the firewall private IP.' } },
        { id: 'sb', label: 'Spoke B', sub: 'app 10.22.0.0/16', icon: '📦', x: 270, y: 40, kind: 'source', rate: 0.8,
          info: { what: 'Second workload VNet. It cannot talk to Spoke A directly (non-transitive peering); only via the firewall.' } },
        { id: 'fw', label: 'Azure Firewall', sub: 'hub · FQDN rules', icon: '🔥', x: 180, y: 132, kind: 'sec', conc: 4, cap: 6, maxWait: 3,
          info: { what: 'Central inspection point in <code>AzureFirewallSubnet</code>. Network rules, FQDN application rules, DNAT and threat intelligence.', how: ['Next hop of the spoke UDRs', 'Spoke-to-spoke and spoke-to-internet both pass here', 'Zone-redundant deployment across 3 zones'], cost: 'Standard ≈ $1.25/h (≈ $910/month) + ≈ $0.016/GB. Basic ≈ $0.40/h.', breaks: ['Single firewall down = every spoke loses internet and each other', 'Missing return route (asymmetric routing) drops packets'] } },
        { id: 'net', label: 'Internet SaaS', sub: 'FQDN allowed', icon: '☁️', x: 90, y: 240, kind: 'ext', conc: 6, cap: 8, info: { what: 'External services reachable only if an application rule allows the FQDN.' } },
        { id: 'shared', label: 'Shared spoke', sub: 'DNS · tools', icon: '🧰', x: 270, y: 240, kind: 'store', conc: 8, cap: 12, info: { what: 'Shared services spoke (for example DNS forwarders, build agents).' } },
        { id: 'onp', label: 'On-premises', sub: 'via VPN / ER', icon: '🏭', x: 180, y: 330, kind: 'ext', conc: 6, cap: 8, info: { what: 'Reached through the VPN/ExpressRoute gateway in the hub.', see: 'hybrid' } },
      ],
      links: [
        { from: 'sa', to: 'fw', label: 'UDR → FW', at: 0.45 },
        { from: 'sb', to: 'fw', label: 'UDR → FW', at: 0.45 },
        { from: 'fw', to: 'net', w: 3, label: 'allow FQDN', at: 0.5 },
        { from: 'fw', to: 'shared', w: 3, label: 'peering', at: 0.5 },
        { from: 'fw', to: 'onp', w: 2, label: 'gateway', at: 0.55 },
      ],
      scenarios: [
        { id: 'fwdown', label: 'Firewall down', down: ['fw'], desc: '<b>The hub firewall is unavailable.</b> Because every route points at it, both spokes lose internet, shared services and on-prem at once. This is why you deploy it zone-redundant and monitor it.' },
        { id: 'fwbusy', label: 'Traffic ×6', load: 6, desc: '<b>A big transfer or batch job pushes ×6 traffic.</b> The firewall has finite throughput; extra requests are rejected. Watch for a sharp rise in lost items. Standard scales automatically, but not instantly.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'A request and its outbound partner call', diagram: 'egress',
      steps: [
        { t: 'The user connects to port 443', links: ['users>nsg'], d: '<p>The packet arrives at the subnet. Azure evaluates the <b>NSG on snet-web</b>, inbound rules from the lowest priority number. Rule 100 (TCP 443 from Internet) matches: <b>Allow</b>.</p>' },
        { t: 'Stateful: reply is automatic', links: ['nsg>web'], d: '<p>The connection is tracked, so the response needs no outbound rule. The packet reaches the web tier on its private IP.</p>', tip: 'If it fails here, run <b>IP flow verify</b> in Network Watcher. It names the rule that denied the packet.' },
        { t: 'Web calls API inside the VNet', links: ['web>api'], d: '<p>Same VNet, so the system route <b>VnetLocal</b> applies. The NSG on snet-app must allow the web subnet (use an ASG or the subnet range).</p>' },
        { t: 'API reads the database', links: ['api>db'], d: '<p>Port 1433 to snet-data. The data NSG allows only snet-app as source and denies everything else, including a compromised web server.</p>' },
        { t: 'API calls the partner: SNAT', links: ['api>nat'], d: '<p>The destination is a public IP, so the system route says "Internet". Because a <b>NAT Gateway</b> is attached to snet-app, the source IP <code>10.20.2.4</code> is translated to the NAT public IP and a source port is allocated.</p>', warn: 'Each new connection to the same destination IP:port uses one SNAT port. Without connection reuse a busy API can exhaust them.' },
        { t: 'The partner sees a fixed IP', links: ['nat>partner'], d: '<p>The partner checks its allow-list: your NAT public IP is there, so the call succeeds. Replies come back to the NAT Gateway, which maps them to the right private VM.</p>' },
        { t: 'Idle connections are released', nodes: ['nat'], d: '<p>After the idle timeout (4 minutes by default) the NAT Gateway frees the port. Long-lived idle connections need TCP keep-alives or a longer timeout.</p>' },
      ],
    },
    {
      title: 'Spoke A to the shared spoke via the firewall', diagram: 'hub',
      steps: [
        { t: 'Spoke A sends to 10.0.9.5', links: ['sa>fw'], d: '<p>The destination is in another spoke. A <b>UDR</b> on Spoke A\'s subnets says: prefix <code>10.0.0.0/8</code> (or the specific range) → next hop <b>VirtualAppliance</b> = firewall private IP. Longest prefix wins over the peering system route.</p>' },
        { t: 'The firewall evaluates rules', nodes: ['fw'], d: '<p>Network rules (IP/port) and application rules (FQDN) are checked. Without an allow rule the packet is dropped and logged. Default is deny.</p>' },
        { t: 'Forwarded over the hub-to-spoke peering', links: ['fw>shared'], d: '<p>The hub is peered to the shared spoke. The peering must have <b>allow forwarded traffic</b> enabled so packets that did not originate in the hub are accepted.</p>' },
        { t: 'The return path must match', nodes: ['shared'], d: '<p>The shared spoke also has a UDR sending Spoke A\'s range to the firewall. If a return route is missing, replies go direct (asymmetric) and the stateful firewall drops them.</p>', warn: 'Asymmetric routing is the number one cause of "it works one way only" in hub-and-spoke.' },
        { t: 'Internet and on-premises use the same door', links: ['fw>net', 'fw>onp'], d: '<p><code>0.0.0.0/0</code> goes to the firewall, which SNATs to its public IP (or you add a NAT Gateway to the firewall subnet for more ports). On-premises prefixes learned by BGP are forwarded to the gateway.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'How should a subnet reach the internet, and how should networks be joined? Pick the cheapest tool that gives the control you need.',
    cols: ['', 'Default outbound', 'NAT Gateway', 'Azure Firewall', 'VNet peering', 'VPN / ER gateway'],
    rows: [
      ['Job', 'Outbound without setup', 'Fixed outbound IP, many ports', 'Central filtering, FQDN rules', 'Join two VNets privately', 'Join VNet to on-premises'],
      ['Fixed IP', 'No (random, can change)', 'Yes (static IPs / prefix)', 'Yes (firewall IPs)', 'n/a (private)', 'n/a (private)'],
      ['Inspects traffic', 'No', 'No', 'Yes (L3–L7, FQDN, IDPS in Premium)', 'No', 'No'],
      ['Direction', 'Outbound', 'Outbound only', 'In and out', 'Both', 'Both'],
      ['Transitive', 'n/a', 'n/a', 'Acts as the transit point', 'No', 'Via gateway transit'],
      ['About cost', 'Free (retiring for new subnets)', '≈ $35/month + per GB', '≈ $290 (Basic) – $910+ (Standard)', '≈ $0.01/GB each way', '≈ $140–$360/month per VPN gateway'],
    ],
    best: [
      { name: 'NAT Gateway', when: 'A subnet needs a stable outbound IP for partner allow-lists, or you hit SNAT limits. The default answer for outbound.' },
      { name: 'Azure Firewall', when: 'You must restrict outbound by FQDN, log all egress centrally and inspect spoke-to-spoke traffic.' },
      { name: 'VNet peering', when: 'Two VNets must talk privately with minimal latency. For many spokes use hub-and-spoke.' },
      { name: 'NSG only', when: 'Simple allow/deny between subnets. Always combine with the others, never use "any/any".' },
    ],
  },
  decide: {
    title: 'How should this subnet go outbound?', start: 'q1',
    nodes: {
      q1: { q: 'Does anything outside Azure need to allow-list your outbound IP (partner API, bank, SaaS)?', a: [['Yes', 'q2'], ['No', 'q3']] },
      q2: { q: 'Must you also restrict outbound traffic by destination name (FQDN) or log it centrally for audit?', a: [['Yes', 'rFw'], ['No', 'rNat']] },
      q3: { q: 'Do you need central egress control across many VNets (hub-and-spoke)?', a: [['Yes', 'rFw'], ['No', 'q4']] },
      q4: { q: 'Does the workload only call Azure PaaS services (storage, SQL, Key Vault)?', a: [['Yes', 'rPe'], ['No', 'rNat']] },
      rNat: { r: 'NAT Gateway on the subnet', why: 'Cheap, static IP, many ports. Add an NSG to limit destinations by port or service tag.' },
      rFw: { r: 'Azure Firewall (with UDR 0.0.0.0/0)', why: 'FQDN filtering, central logs, spoke-to-spoke inspection. Budget the fixed monthly fee, start with Basic or Standard.' },
      rPe: { r: 'Private endpoints, no internet egress at all', why: 'Traffic stays on private IPs and there is nothing to SNAT. See the Private access chapter.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monthly cost of giving one environment controlled outbound internet access. Data volume is the GB you send out through the device (internet bandwidth charges are the same for every option and not included).',
    inputs: [
      { id: 'gb', label: 'Outbound data processed', min: 10, max: 20000, val: 500, log: true, unit: 'GB/month' },
      { id: 'vms', label: 'VMs needing their own public IP (alternative)', min: 1, max: 50, val: 4, unit: 'VMs' },
    ],
    plans: [
      { name: 'NAT Gateway', note: 'one static IP for the whole subnet', items: [
        { label: 'Gateway hours', unit: 'month (730 h)', price: 32.85, qty: v => 1 },
        { label: 'Data processed', unit: 'GB', price: 0.045, qty: v => v.gb },
        { label: 'Public IP (Standard)', unit: 'month', price: 3.65, qty: v => 1 },
      ] },
      { name: 'Azure Firewall Basic', note: 'FQDN filtering, small scale', items: [
        { label: 'Firewall hours', unit: 'month (730 h)', price: 288, qty: v => 1 },
        { label: 'Data processed', unit: 'GB', price: 0.065, qty: v => v.gb },
        { label: 'Public IPs (data + management)', unit: 'IP-month', price: 3.65, qty: v => 2 },
      ] },
      { name: 'Azure Firewall Standard', note: 'production hub', items: [
        { label: 'Firewall hours', unit: 'month (730 h)', price: 912, qty: v => 1 },
        { label: 'Data processed', unit: 'GB', price: 0.016, qty: v => v.gb },
        { label: 'Public IP', unit: 'month', price: 3.65, qty: v => 1 },
      ] },
      { name: 'Public IP per VM', noBest: true, note: 'different IP per VM, no filtering, VMs exposed', items: [
        { label: 'Standard public IPs', unit: 'IP-month', price: 3.65, qty: v => v.vms },
      ] },
    ],
    tips: [
      'NAT Gateway is the cheapest way to get a fixed outbound IP for a whole subnet. Firewalls cost 8–25× more, so buy one for control, not for an IP address.',
      'One firewall per hub, not per spoke. Cost is mostly the hourly fee, so share it. Deallocate it in dev/test when not used.',
      'Peering charges per GB both ways: keep chatty services (app and its database) in the same VNet and region.',
      'Use service tags and private endpoints so Azure-to-Azure traffic never hits NAT or the firewall data charge.',
      'Delete unused public IPs and NAT gateways; a Standard public IP costs ≈ $3.65/month even when idle.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build a small production VNet: web, app, data subnets, NSGs with least-privilege rules, and a NAT Gateway on the app subnet so partners can allow-list one IP.',
    arch: 'VNet <code>vnet-shop-prod</code> 10.20.0.0/16 → <code>snet-web</code> (NSG allow 443), <code>snet-app</code> (NSG + NAT Gateway), <code>snet-data</code> (NSG allow 1433 from app only).',
    steps: [
      { t: 'Plan the ranges and create the VNet', d: 'Agree the range with the network team first. Create three subnets in one go.',
        portal: '1. Portal → <b>Virtual networks → Create</b>.\n2. Resource group <code>rg-net-prod</code>, name <code>vnet-shop-prod</code>, region Central India.\n3. IP addresses tab: address space <code>10.20.0.0/16</code>; add subnets <code>snet-web 10.20.1.0/24</code>, <code>snet-app 10.20.2.0/24</code>, <code>snet-data 10.20.3.0/24</code>.',
        cli: 'az group create -n rg-net-prod -l centralindia\naz network vnet create -g rg-net-prod -n vnet-shop-prod -l centralindia \\\n  --address-prefixes 10.20.0.0/16 \\\n  --subnet-name snet-web --subnet-prefixes 10.20.1.0/24\naz network vnet subnet create -g rg-net-prod --vnet-name vnet-shop-prod \\\n  -n snet-app --address-prefixes 10.20.2.0/24\naz network vnet subnet create -g rg-net-prod --vnet-name vnet-shop-prod \\\n  -n snet-data --address-prefixes 10.20.3.0/24' },
      { t: 'Create NSGs with least-privilege rules', d: 'Allow only what is needed, then attach to subnets. Lower number = checked first.',
        portal: '1. <b>Network security groups → Create</b> <code>nsg-web</code>, <code>nsg-app</code>, <code>nsg-data</code>.\n2. nsg-web → Inbound rules → Add: source <b>Internet</b> (service tag), destination port 443, TCP, Allow, priority 100.\n3. nsg-data → Add: source = snet-app range, port 1433, Allow, priority 100.\n4. Each NSG → <b>Subnets → Associate</b> to its subnet.',
        cli: 'az network nsg create -g rg-net-prod -n nsg-web -l centralindia\naz network nsg rule create -g rg-net-prod --nsg-name nsg-web -n allow-https \\\n  --priority 100 --direction Inbound --access Allow --protocol Tcp \\\n  --source-address-prefixes Internet --destination-address-prefixes "*" \\\n  --destination-port-ranges 443\naz network nsg create -g rg-net-prod -n nsg-data -l centralindia\naz network nsg rule create -g rg-net-prod --nsg-name nsg-data -n allow-sql-from-app \\\n  --priority 100 --direction Inbound --access Allow --protocol Tcp \\\n  --source-address-prefixes 10.20.2.0/24 --destination-address-prefixes "*" \\\n  --destination-port-ranges 1433\naz network vnet subnet update -g rg-net-prod --vnet-name vnet-shop-prod -n snet-web --network-security-group nsg-web\naz network vnet subnet update -g rg-net-prod --vnet-name vnet-shop-prod -n snet-data --network-security-group nsg-data' },
      { t: 'Add a NAT Gateway with a static IP', d: 'Give the app subnet a fixed outbound identity. Send this IP to the partner for their allow-list.',
        portal: '1. <b>Public IP addresses → Create</b>: Standard, Static, name <code>pip-nat-shop</code>.\n2. <b>NAT gateways → Create</b> <code>natgw-shop-prod</code>, idle timeout 10 minutes, choose that public IP.\n3. Subnet tab: select <code>vnet-shop-prod / snet-app</code>.',
        cli: 'az network public-ip create -g rg-net-prod -n pip-nat-shop --sku Standard --allocation-method Static\naz network nat gateway create -g rg-net-prod -n natgw-shop-prod \\\n  --public-ip-addresses pip-nat-shop --idle-timeout 10\naz network vnet subnet update -g rg-net-prod --vnet-name vnet-shop-prod \\\n  -n snet-app --nat-gateway natgw-shop-prod\naz network public-ip show -g rg-net-prod -n pip-nat-shop --query ipAddress -o tsv',
        bicep: "param location string = resourceGroup().location\n\nresource pip 'Microsoft.Network/publicIPAddresses@2023-11-01' = {\n  name: 'pip-nat-shop'\n  location: location\n  sku: { name: 'Standard' }\n  properties: { publicIPAllocationMethod: 'Static' }\n}\n\nresource nat 'Microsoft.Network/natGateways@2023-11-01' = {\n  name: 'natgw-shop-prod'\n  location: location\n  sku: { name: 'Standard' }\n  properties: {\n    idleTimeoutInMinutes: 10\n    publicIpAddresses: [ { id: pip.id } ]\n  }\n}\n\nresource nsgWeb 'Microsoft.Network/networkSecurityGroups@2023-11-01' = {\n  name: 'nsg-web'\n  location: location\n  properties: {\n    securityRules: [ {\n      name: 'allow-https'\n      properties: {\n        priority: 100\n        direction: 'Inbound'\n        access: 'Allow'\n        protocol: 'Tcp'\n        sourceAddressPrefix: 'Internet'\n        sourcePortRange: '*'\n        destinationAddressPrefix: '*'\n        destinationPortRange: '443'\n      }\n    } ]\n  }\n}\n\nresource vnet 'Microsoft.Network/virtualNetworks@2023-11-01' = {\n  name: 'vnet-shop-prod'\n  location: location\n  properties: {\n    addressSpace: { addressPrefixes: [ '10.20.0.0/16' ] }\n    subnets: [\n      { name: 'snet-web', properties: { addressPrefix: '10.20.1.0/24', networkSecurityGroup: { id: nsgWeb.id } } }\n      { name: 'snet-app', properties: { addressPrefix: '10.20.2.0/24', natGateway: { id: nat.id } } }\n      { name: 'snet-data', properties: { addressPrefix: '10.20.3.0/24' } }\n    ]\n  }\n}" },
      { t: 'Peer to the hub (if you have one)', d: 'Peering is created from both sides. Enable forwarded traffic so the firewall can route between spokes.',
        cli: 'HUB_ID=$(az network vnet show -g rg-net-hub -n vnet-hub --query id -o tsv)\nSPOKE_ID=$(az network vnet show -g rg-net-prod -n vnet-shop-prod --query id -o tsv)\naz network vnet peering create -g rg-net-prod -n spoke-to-hub --vnet-name vnet-shop-prod \\\n  --remote-vnet $HUB_ID --allow-vnet-access --allow-forwarded-traffic\naz network vnet peering create -g rg-net-hub -n hub-to-spoke --vnet-name vnet-hub \\\n  --remote-vnet $SPOKE_ID --allow-vnet-access --allow-forwarded-traffic' },
      { t: 'Turn on VNet flow logs and test', d: 'Flow logs show allowed and denied flows. Use Network Watcher to prove a rule before you blame the app.',
        portal: '1. <b>Network Watcher → Flow logs → Create</b>, type <b>Virtual network</b>, pick <code>vnet-shop-prod</code>, send to a storage account and enable Traffic Analytics.\n2. <b>Network Watcher → IP flow verify</b>: choose a VM, direction Inbound, TCP, local port 443, remote any IP. It returns Allow/Deny and the rule name.',
        cli: 'az network watcher flow-log create -g rg-net-prod -n fl-vnet-shop -l centralindia \\\n  --vnet vnet-shop-prod --storage-account stflowshopprod01 --enabled true --retention 30' },
    ],
    verify: [
      'From a VM in <code>snet-app</code> run <code>curl https://ifconfig.me</code>. The result must equal the NAT public IP.',
      'From the internet, port 80 to the web tier must time out; port 443 must work.',
      'IP flow verify from snet-web to snet-data on 1433 must say <b>Deny</b> (only snet-app is allowed).',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Overlapping address spaces', symptom: 'Peering or VPN creation fails with "address space overlaps", or on-prem users reach the wrong server.', cause: 'Both sides used the same default range such as 10.0.0.0/16 or 192.168.0.0/24.', fix: 'Keep a central IP plan (even a spreadsheet). Pick ranges that do not exist on-prem. If already deployed, you must re-IP or use NAT appliances; plan to avoid it.' },
    { t: 'Deny rule shadows the Allow', symptom: 'Port is open in the portal list but still blocked.', cause: 'A Deny rule has a smaller priority number than the Allow, or the NIC-level NSG blocks it while the subnet NSG allows.', fix: 'Sort rules by priority, keep Allows below specific Denies deliberately, and test with IP flow verify. Prefer NSG on subnets only.' },
    { t: 'Assuming peering is transitive', symptom: 'Spoke A cannot reach Spoke B although both are peered to the hub.', cause: 'Peering does not forward between peers.', fix: 'Add a firewall/NVA in the hub plus UDRs and "allow forwarded traffic", or peer the two spokes directly.' },
    { t: 'SNAT port exhaustion', symptom: 'Intermittent outbound timeouts under load; connection errors only to one destination.', cause: 'New connection per request to the same IP:port, no pooling; too few public IPs.', fix: 'Reuse connections (singleton HTTP client, keep-alive), add NAT public IPs or a prefix, avoid very long idle connections, use private endpoints for Azure services.' },
    { t: 'Partner rejects calls after a redeploy', symptom: '403 or connection reset from a partner that worked yesterday.', cause: 'Outbound used a default (random) IP; a new VM or scale-out changed it.', fix: 'Attach a NAT Gateway with a static IP or prefix; give the partner that IP; keep it in IaC so it is never recreated.' },
    { t: 'Blocking the Azure virtual IP', symptom: 'VMs lose DNS, load balancer shows unhealthy, extension install fails.', cause: 'An outbound deny-all rule or UDR that blocks 168.63.129.16 / AzureLoadBalancer tag.', fix: 'Never deny that address. Keep the default 65001 AllowAzureLoadBalancerInBound and allow outbound to 168.63.129.16.' },
    { t: 'Asymmetric routing through the firewall', symptom: 'SYN goes out, no reply; works in one direction only.', cause: 'Request goes via the firewall (UDR) but the reply takes a direct peering path.', fix: 'Add matching UDRs in both spokes and enable forwarded traffic on peerings. Check effective routes on the NIC.' },
    { t: 'A tiny subnet that cannot grow', symptom: 'Scale-out or deployment fails with "no available IP addresses".', cause: 'A /28 was chosen to save addresses; 5 are reserved and services use extra IPs during updates.', fix: 'Size for peak plus surge. App Service integration /26, Application Gateway /24, AKS nodes much larger.' },
  ],

  checklist: [
    'IP plan documented; no overlap with on-premises, other VNets or partner ranges.',
    'One subnet per tier or per delegated service; special subnets (Gateway, Firewall, Bastion) named correctly.',
    'NSGs on every subnet with explicit least-privilege rules; no "Any/Any Allow"; ASGs or service tags used.',
    'Outbound identity is deliberate: NAT Gateway (or firewall) with static IPs given to partners.',
    'Peering set up on both sides with forwarded traffic and gateway transit as needed; hub-spoke routes tested.',
    'UDRs checked with <i>Effective routes</i>; return paths are symmetric.',
    '168.63.129.16 and the AzureLoadBalancer tag are never blocked.',
    'VNet flow logs enabled and sent to Log Analytics; alert on NAT/Firewall SNAT and drop metrics.',
    'Networking defined in Bicep/Terraform, not clicked, so IPs and rules survive redeployments.',
  ],
  quiz: [
    { q: 'Two NSG rules both match a packet: Deny at priority 200 and Allow at priority 300. What happens?', a: ['Allow wins, it is newer', 'Deny wins, the lowest number is evaluated first', 'Both are applied and the packet is logged', 'The default rule decides'], c: 1, why: 'NSG rules are processed from the lowest priority number; the first match decides.' },
    { q: 'Spoke A and Spoke B are both peered to the hub. Can A reach B?', a: ['Yes, peering is transitive', 'No, unless traffic is routed through a firewall/NVA or they are peered directly', 'Only with a VPN gateway', 'Only if NSGs allow it'], c: 1, why: 'Peering is non-transitive. Use hub firewall + UDR (and allow forwarded traffic) or direct peering.' },
    { q: 'A partner needs a single outbound IP to allow-list for a subnet. What is the best low-cost fix?', a: ['Public IP on every VM', 'NAT Gateway with a static public IP', 'Azure Firewall Premium', 'Rely on default outbound access'], c: 1, why: 'NAT Gateway gives a static outbound IP for the whole subnet for about $35/month.' },
    { q: 'How many addresses does Azure reserve in each subnet?', a: ['2', '3', '5', '10'], c: 2, why: 'Network, gateway, two Azure DNS addresses and broadcast: 5 in total.' },
    { q: 'Random timeouts to one external API only under heavy load. Likely cause?', a: ['NSG deny rule', 'SNAT port exhaustion from not reusing connections', 'Peering limit', 'Wrong DNS'], c: 1, why: 'Many new connections to the same destination use up SNAT ports. Reuse connections and add IPs.' },
    { q: 'Which address must never be blocked for DNS and probes?', a: ['10.0.0.1', '168.63.129.16', '169.254.0.1', '8.8.8.8'], c: 1, why: 'It is the Azure virtual IP for DNS, DHCP, health probes and the VM agent.' },
    { q: 'Which statement about NSGs is true?', a: ['They are stateless', 'They filter by URL', 'They are stateful and free', 'They need a subscription-wide license'], c: 2, why: 'NSGs track connections, filter by IP/port/tag, and cost nothing.' },
  ],
});

BOOK.add({
  id: 'private-access', part: 3, order: 2, icon: '🔒', minutes: 40,
  title: 'Private access to PaaS & Private DNS',
  tagline: 'Service endpoints, private endpoints, VNet integration, privatelink DNS zones and the resolver.',
  summary: 'Storage, SQL, Key Vault and Service Bus have <b>public endpoints</b> by default. To keep traffic off the internet you choose between <b>firewall rules</b>, <b>service endpoints</b> and <b>private endpoints</b> (a private IP in your VNet), and for App Service/Functions you add <b>VNet integration</b> for outbound calls. Private endpoints only work when <b>DNS</b> returns the private IP, so <b>Private DNS zones</b> are half of the job.',
  analogy: 'A private endpoint is a <b>private internal phone extension</b> for a service. The service still has its public number (public endpoint), but you also get extension 2105 on your office switchboard. Dialling the extension never leaves the building. DNS is the phone directory: if the directory still lists the public number, people keep dialling outside and the service (with public calls switched off) hangs up.',
  points: [
    '<b>Service endpoint</b> = free, subnet-level; traffic still goes to the service\'s <i>public IP</i> but arrives on the Microsoft backbone with your subnet as identity. Not reachable from on-premises.',
    '<b>Private endpoint</b> = a network card with a <b>private IP</b> in your subnet bound to <i>one</i> resource. Works from peered VNets and on-premises. Costs about $7.30/month + data.',
    '<b>VNet integration</b> is for <i>outbound</i> calls from App Service/Functions into a VNet. It does not make the app itself private; use a private endpoint on the app for inbound.',
    'A private endpoint needs a <b>DNS record</b>: <code>privatelink.&lt;service&gt;</code> private zone, <b>linked to every VNet</b> that must resolve it.',
    'Most "private endpoint does not work" tickets are DNS: the name still resolves to the <b>public</b> IP.',
    'After the private endpoint works, set <b>public network access = Disabled</b> on the resource, otherwise the public door is still open.',
    'On-premises clients need a <b>conditional forwarder</b> to an Azure DNS Private Resolver (or a forwarder VM) to resolve the privatelink names.',
  ],
  read: [
    { h: 'Four ways to reach a PaaS service', p: `
      <p>Every PaaS service you use (Storage, SQL, Cosmos DB, Key Vault, Service Bus…) has a public DNS name and, by default, a public IP. You decide who may come in and how:</p>
      <table><tr><th></th><th>Public + firewall rules</th><th>Service endpoint</th><th>Private endpoint</th></tr>
      <tr><td>Target IP</td><td>Public</td><td>Public (route optimised)</td><td><b>Private IP in your subnet</b></td></tr>
      <tr><td>Controlled by</td><td>Allowed IP list on the resource</td><td>Allowed subnet list on the resource</td><td>Connection approval + NSG (policies on)</td></tr>
      <tr><td>Reach from on-premises</td><td>Via your public IPs</td><td>No (only from the VNet)</td><td><b>Yes</b> via VPN/ExpressRoute</td></tr>
      <tr><td>Exfiltration protection</td><td>Weak</td><td>Medium (service tag per region)</td><td><b>Strong</b>: one private IP = one resource</td></tr>
      <tr><td>Cost</td><td>Free</td><td>Free</td><td>≈ $0.01/h + ≈ $0.01/GB each way</td></tr>
      <tr><td>DNS work</td><td>None</td><td>None</td><td><b>Required</b></td></tr></table>
      <p class="note"><b>Practical rule:</b> start with private endpoints for anything with customer or financial data and for anything on-premises must reach. Use service endpoints for low-risk, cost-sensitive cases where everything runs in Azure.</p>` },
    { h: 'Service endpoints in 60 seconds', p: `
      <p>You enable the <code>Microsoft.Storage</code> (or Sql, KeyVault…) service endpoint on a <b>subnet</b>, then on the resource firewall you add "allow from this subnet". Traffic from the subnet to the resource now carries the subnet identity over the Azure backbone and the resource can say "only this subnet".</p>
      <ul>
        <li>Free and simple. No DNS changes: the name still resolves to the public IP.</li>
        <li>The destination is still a public IP, so a UDR that sends internet traffic to a firewall will also catch it, and on-premises users cannot use it.</li>
        <li>Works per service type and region (service tags). It is a feature of the subnet, not of one resource.</li>
      </ul>` },
    { h: 'Private endpoints in depth', p: `
      <p>A <b>private endpoint</b> creates a network interface in a subnet (often <code>snet-pe</code>) with a private IP such as <code>10.20.5.4</code>. It is linked by Azure Private Link to <b>one specific resource and one sub-resource</b> (<i>group ID</i>): for a storage account that means <code>blob</code>, <code>file</code>, <code>queue</code>, <code>table</code> or <code>dfs</code> separately.</p>
      <ul>
        <li><b>Approval:</b> the owner of the target must approve the connection (auto-approved in the same subscription/tenant with RBAC).</li>
        <li><b>Network policies:</b> NSGs and routes on the private-endpoint subnet apply when "network policy for private endpoints" is enabled on the subnet.</li>
        <li>Reachable from the same VNet, peered VNets, and on-premises through VPN/ExpressRoute.</li>
        <li><b>Disable public access</b> on the resource afterwards (<code>publicNetworkAccess = Disabled</code>), otherwise anyone with credentials can still use the public name.</li>
        <li>Also available for App Service/Functions <i>inbound</i> (Basic plan and up), SQL, Cosmos DB, Key Vault, Service Bus (Premium), Event Hubs, ACR (Premium), AI services and many more.</li>
      </ul>` },
    { h: 'VNet integration (App Service and Functions outbound)', p: `
      <p>An App Service or Function app runs on shared infrastructure outside your VNet. <b>Regional VNet integration</b> gives it an <i>outbound</i> path into a <b>delegated subnet</b> (<code>Microsoft.Web/serverFarms</code>). After that the app can call private endpoints, private IPs, on-premises through the VNet, and use a NAT Gateway for a fixed outbound IP.</p>
      <ul>
        <li>Plans: Basic and above, Premium V3, Functions Premium and Flex Consumption. Classic Functions Consumption does not support it.</li>
        <li>Subnet: delegated and dedicated to the plan. Use <b>/26</b> if you can; plans scale out and each instance takes an address.</li>
        <li>Turn on <b>route all</b> (<code>vnetRouteAllEnabled</code>) so <i>all</i> outbound traffic (not just private ranges) goes through the VNet, NSG, UDR and NAT.</li>
        <li>DNS: the app uses the VNet\'s DNS servers once integrated. If you use private zones, link them to this VNet.</li>
        <li>Inbound is a separate feature: use a <b>private endpoint on the app</b> or IP/service-tag access restrictions.</li>
      </ul>
      <p class="note">Integration is <b>outbound only</b>. It does not stop the internet from reaching the app\'s public URL.</p>` },
    { h: 'Private DNS zones and the privatelink flow', p: `
      <p>When you create a private endpoint for <code>mystorage</code>, Azure changes the <i>public</i> DNS answer for <code>mystorage.blob.core.windows.net</code> into a <b>CNAME</b> to <code>mystorage.privatelink.blob.core.windows.net</code>. What that CNAME finally resolves to depends on <b>who is asking</b>:</p>
      <ul>
        <li>A resolver that can see a <b>Private DNS zone</b> <code>privatelink.blob.core.windows.net</code> (linked to the asker\'s VNet) gets an <b>A record with the private IP</b> <code>10.20.5.4</code>.</li>
        <li>A resolver that cannot see the zone (zone not linked, on-premises DNS, home laptop) continues to the public answer: the <b>public IP</b>. If public access is disabled the service refuses with 403.</li>
      </ul>
      <table><tr><th>Service</th><th>Private DNS zone name</th></tr>
      <tr><td>Blob / File / Queue / Table / Data Lake</td><td><code>privatelink.blob.core.windows.net</code> / <code>.file.</code> / <code>.queue.</code> / <code>.table.</code> / <code>.dfs.core.windows.net</code></td></tr>
      <tr><td>Azure SQL Database</td><td><code>privatelink.database.windows.net</code></td></tr>
      <tr><td>Key Vault</td><td><code>privatelink.vaultcore.azure.net</code></td></tr>
      <tr><td>Service Bus / Event Hubs</td><td><code>privatelink.servicebus.windows.net</code></td></tr>
      <tr><td>Cosmos DB (NoSQL)</td><td><code>privatelink.documents.azure.com</code></td></tr>
      <tr><td>App Service / Functions</td><td><code>privatelink.azurewebsites.net</code></td></tr></table>
      <p>Use a <b>DNS zone group</b> on the private endpoint so Azure creates and updates the A record automatically (also if the IP changes). Keep <b>one zone per service type per organisation</b> (central in the hub subscription) and link it to every VNet that needs it. Duplicate zones in different subscriptions are the classic reason one app sees the private IP and another does not.</p>` },
    { h: 'Hybrid DNS: Private Resolver', p: `
      <p>On-premises machines use your corporate DNS, which does not know Azure private zones. <b>Azure DNS Private Resolver</b> is a managed, no-VM DNS service in your VNet with two parts:</p>
      <ul>
        <li><b>Inbound endpoint</b>: a private IP in a delegated subnet (<code>Microsoft.Network/dnsResolvers</code>, /28 minimum). On-prem DNS forwards queries for <code>blob.core.windows.net</code>, <code>database.windows.net</code>, … to this IP. The resolver answers using the private zones linked to its VNet.</li>
        <li><b>Outbound endpoint + forwarding ruleset</b>: lets Azure workloads resolve on-prem names such as <code>corp.contoso.com</code> by forwarding them to on-prem DNS servers over the VPN/ExpressRoute.</li>
      </ul>
      <p>Microsoft recommends forwarding the <b>public zone name</b> (for example <code>blob.core.windows.net</code>) from on-prem, not the <code>privatelink</code> name. Then the public CNAME chain still works and the answer comes from the private zone. Cost is about $0.18/hour per endpoint (≈ $130/month each), so the minimum hybrid setup (inbound only) is around $130/month. Before this service people ran forwarder VMs.</p>` },
    { h: 'How to choose and how to debug', p: `
      <ol>
        <li>Does it hold sensitive data, or must on-prem reach it privately? → <b>Private endpoint</b>.</li>
        <li>Is the client an App Service/Function? → Add <b>VNet integration + route all</b> and link the private zones.</li>
        <li>Everything stays in Azure and cost matters more than isolation? → <b>Service endpoint</b> or public + firewall.</li>
      </ol>
      <p><b>Debug in this order:</b> (1) from the client run <code>nslookup name</code>. Is the answer a private IP? If not, it is DNS (zone not linked, wrong zone, custom DNS not forwarding to <code>168.63.129.16</code>). (2) Private IP but timeout → NSG/UDR/firewall, or the endpoint connection is not <i>Approved</i>. (3) Connected but 403 → RBAC or the resource firewall. For App Service use the Kudu command <code>nameresolver name</code> and <code>tcpping host:443</code>.</p>` },
  ],
  terms: [
    ['Private Link', 'The Azure technology behind private endpoints: it connects a consumer VNet to one resource over the Microsoft backbone.'],
    ['Private endpoint', 'A network interface with a private IP in your subnet that maps to one resource (one sub-resource / group ID).'],
    ['Group ID', 'The sub-resource a private endpoint targets, e.g. <code>blob</code>, <code>vault</code>, <code>sqlServer</code>, <code>namespace</code>.'],
    ['Service endpoint', 'Subnet feature that routes traffic to a PaaS service over the backbone and lets the service allow-list the subnet. Public IP stays.'],
    ['VNet integration', 'Regional outbound connection of App Service/Functions into a delegated subnet of your VNet.'],
    ['Route all', 'App setting that sends all outbound traffic, not only private ranges, through the integrated VNet.'],
    ['Private DNS zone', 'A DNS zone resolvable only from VNets linked to it, e.g. <code>privatelink.blob.core.windows.net</code>.'],
    ['Virtual network link', 'The association that makes a private zone visible to a VNet. Without it the zone is ignored.'],
    ['DNS zone group', 'Setting on a private endpoint that auto-creates/updates its A record in the chosen private zone.'],
    ['CNAME', 'DNS alias: <code>name</code> → another name. Private Link inserts a <code>privatelink</code> CNAME in the public chain.'],
    ['DNS Private Resolver', 'Managed DNS service with inbound and outbound endpoints for hybrid name resolution.'],
    ['Conditional forwarder', 'A DNS rule: queries for domain X go to server Y. Used on-prem to send Azure names to the resolver.'],
    ['Public network access', 'Resource switch that turns the public endpoint on, off, or limits it to selected networks.'],
    ['Exfiltration', 'Copying data to a place you do not control. Private endpoints limit a VNet to specific resources, not a whole service type.'],
  ],
  links: [
    ['What is a private endpoint', 'https://learn.microsoft.com/azure/private-link/private-endpoint-overview'],
    ['Private endpoint DNS configuration', 'https://learn.microsoft.com/azure/private-link/private-endpoint-dns'],
    ['Virtual network service endpoints', 'https://learn.microsoft.com/azure/virtual-network/virtual-network-service-endpoints-overview'],
    ['App Service VNet integration', 'https://learn.microsoft.com/azure/app-service/overview-vnet-integration'],
    ['Azure DNS Private Resolver', 'https://learn.microsoft.com/azure/dns/dns-private-resolver-overview'],
    ['Private DNS zones overview', 'https://learn.microsoft.com/azure/dns/private-dns-overview'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'pe', title: 'Name resolution to a private endpoint', vb: [360, 470],
      desc: 'An integrated app looks up <code>mystorage.blob.core.windows.net</code>. Azure DNS follows the CNAME to <code>privatelink</code>, finds the <b>linked Private DNS zone</b>, gets the private IP, and the app connects to the storage account through the private endpoint. An on-prem client uses the Private Resolver for the same answer.',
      normal: 'Normal day: both clients get the private IP and reach the storage account.',
      zones: [{ label: 'VNet', x: 8, y: 90, w: 344, h: 366, tone: 'net' }],
      nodes: [
        { id: 'app', label: 'App Service', sub: 'VNet integrated', icon: '🌐', x: 90, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'A web app with regional VNet integration and route-all on. It uses the VNet\'s DNS and routes.', see: 'app-service' } },
        { id: 'onp', label: 'On-prem PC', sub: 'corp DNS', icon: '🖥️', x: 270, y: 40, kind: 'source', rate: 0.5,
          info: { what: 'An office machine. Corp DNS has a conditional forwarder for <code>blob.core.windows.net</code> to the resolver inbound IP.', see: 'hybrid' } },
        { id: 'res', label: 'Azure DNS', sub: '168.63.129.16', icon: '📖', x: 90, y: 128, kind: 'sec', conc: 10, cap: 20,
          info: { what: 'The Azure-provided resolver every VNet uses by default. It consults Private DNS zones linked to the VNet before going public.', how: ['Answers from linked private zones first', 'Otherwise recursive public DNS'], breaks: ['Custom DNS server that does not forward to 168.63.129.16 hides private zones'] } },
        { id: 'rsv', label: 'DNS Resolver', sub: 'inbound endpoint', icon: '↩️', x: 270, y: 128, kind: 'sec', conc: 10, cap: 20,
          info: { what: 'Private IP in a delegated subnet that on-prem DNS forwards to. It then asks Azure DNS using the VNet it lives in.', cost: '≈ $0.18/hour per endpoint (≈ $130/month).' } },
        { id: 'pz', label: 'Private zone', sub: 'privatelink.blob', icon: '🗂️', x: 90, y: 214, kind: 'sec', conc: 10, cap: 20,
          info: { what: 'Zone <code>privatelink.blob.core.windows.net</code> with A record <code>mystorage → 10.20.5.4</code>, created by the DNS zone group.', how: ['Must be <b>linked</b> to every VNet that resolves it', 'One zone per service type, shared centrally'], cost: '≈ $0.50 per zone/month + ≈ $0.40 per million queries.', breaks: ['Zone exists but is not linked to this VNet → public IP is returned'] } },
        { id: 'pub', label: 'Failed calls', sub: '403 / timeouts', icon: '🚫', x: 270, y: 214, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Calls that failed. If the private answer is missing the client gets the public IP and, with public access disabled, the storage firewall answers <b>403 AuthorizationFailure</b>. A broken endpoint ends here as timeouts.', breaks: ['Developers see "it works from my laptop but not from the app" or the reverse'] } },
        { id: 'pe', label: 'Priv. endpoint', sub: '10.20.5.4', icon: '🔌', x: 90, y: 300, conc: 10, cap: 20,
          info: { what: 'Network interface in <code>snet-pe</code> bound to the <code>blob</code> sub-resource of one storage account.', how: ['Connection status must be <b>Approved</b>', 'NSG and UDR on snet-pe apply if policies are enabled'], cost: '≈ $0.01/hour (≈ $7.30/month) + ≈ $0.01/GB in and out.', breaks: ['Connection Pending or Rejected', 'NSG blocks 443 to the PE subnet'] } },
        { id: 'st', label: 'Storage acct', sub: 'public access off', icon: '🪣', x: 90, y: 388, kind: 'store', conc: 8, cap: 8,
          info: { what: 'The target <code>mystorage</code>. Public network access is Disabled, so only the private endpoint can reach it.', see: 'storage' } },
      ],
      links: [
        { from: 'app', to: 'res', label: 'lookup + call', sync: true },
        { from: 'onp', to: 'rsv', label: 'forwarder', sync: true },
        { from: 'rsv', to: 'res', label: 'VNet DNS', at: 0.5, sync: true },
        { from: 'res', to: 'pz', label: 'CNAME → zone', sync: true },
        { from: 'res', to: 'pub', fail: true, label: 'fails', at: 0.55 },
        { from: 'pz', to: 'pe', label: 'A 10.20.5.4', sync: true },
        { from: 'pe', to: 'st', label: 'Private Link', sync: true },
      ],
      scenarios: [
        { id: 'nolink', label: 'Zone not linked', down: ['pz'], desc: '<b>The private zone exists but is not linked to the VNet</b> (or lives in another subscription and nobody linked it). The lookup falls through to the <b>public IP</b>; the storage firewall returns 403. Red items pile up in the "Failed calls" box (403 from the public path).' },
        { id: 'pedown', label: 'Endpoint down', down: ['pe'], desc: '<b>The private endpoint is rejected, pending or its subnet is blocked by an NSG.</b> DNS is right (the zone works) but the connection to 10.20.5.4 fails, so calls time out and land in the red box. Compare with the previous scenario: DNS fine, network broken.' },
        { id: 'slow', label: 'Storage slow', slow: { st: 0.1 }, desc: '<b>The storage account is throttled</b> (for example hot partition). Private networking does not remove service limits: the whole chain backs up at the app, which is synchronous.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'mystorage.blob.core.windows.net, step by step', diagram: 'pe',
      steps: [
        { t: 'The app asks its resolver', links: ['app>res'], d: '<p>The code calls <code>mystorage.blob.core.windows.net</code>. The VNet-integrated app sends the DNS query to the VNet\'s DNS server, by default <code>168.63.129.16</code>.</p>', tip: 'With custom DNS servers set on the VNet, they must forward to 168.63.129.16 for private zones to work.' },
        { t: 'Public CNAME to privatelink', links: ['app>res'], d: '<p>Because a private endpoint exists, the public chain is: <code>mystorage.blob.core.windows.net</code> → CNAME → <code>mystorage.privatelink.blob.core.windows.net</code>. Azure inserted this alias automatically.</p>' },
        { t: 'Azure DNS checks linked private zones', links: ['res>pz'], d: '<p>Azure DNS sees a zone <code>privatelink.blob.core.windows.net</code> <b>linked to this VNet</b> and answers from it instead of the internet.</p>' },
        { t: 'A record with the private IP', links: ['res>pz', 'pz>pe'], d: '<p>The zone holds <code>mystorage A 10.20.5.4</code> (written by the DNS zone group). The app receives <code>10.20.5.4</code>.</p>' },
        { t: 'The app connects over TLS', links: ['pz>pe'], d: '<p>TCP 443 to 10.20.5.4. Routing is VNet-local; NSG and UDR on <code>snet-pe</code> apply. TLS still validates the <i>name</i> <code>mystorage.blob.core.windows.net</code>, so use the name, never the IP.</p>', warn: 'Calling the private IP directly breaks certificate validation.' },
        { t: 'Private Link carries it to the service', links: ['pe>st'], d: '<p>Traffic goes over the Microsoft backbone to the storage account. Its firewall sees the request arrive through the private endpoint and lets it in; RBAC or SAS still decides what the caller may do.</p>' },
        { t: 'The on-prem client takes a detour', links: ['onp>rsv', 'rsv>res'], d: '<p>Corp DNS forwards <code>blob.core.windows.net</code> to the resolver inbound IP; the resolver asks Azure DNS in its VNet and returns the same private IP. Packets then travel over VPN/ExpressRoute to the endpoint.</p>' },
        { t: 'If the zone is not linked', links: ['res>pub'], d: '<p>Azure DNS skips the private zone and returns the <b>public IP</b>. The request reaches the public endpoint, where "public access disabled" gives <b>403</b>. This is the most common private endpoint outage.</p>', warn: 'Fix by adding the virtual network link, then clear caches (<code>ipconfig /flushdns</code> or restart the app).' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Four access models side by side. The right choice is a mix: private endpoints for data, VNet integration for app outbound.',
    cols: ['', 'Public + firewall', 'Service endpoint', 'Private endpoint', 'VNet integration (outbound)'],
    rows: [
      ['What it does', 'Allows listed IPs to the public endpoint', 'Lets listed subnets in over the backbone', 'Gives the resource a private IP in your VNet', 'Puts an app\'s outbound calls into your VNet'],
      ['Direction', 'Inbound to resource', 'Inbound to resource', 'Inbound to resource', 'Outbound from app'],
      ['On-premises can use it', 'Via public IPs', 'No', 'Yes', 'Reaches on-prem through VNet'],
      ['DNS needed', 'No', 'No', '<b>Yes</b> (privatelink zone)', 'Uses VNet DNS'],
      ['Data exfil control', 'Weak', 'Medium', 'Strong', 'Depends on NSG/firewall'],
      ['About cost', 'Free', 'Free', '≈ $7.30/month + $0.02/GB', 'Free (needs Basic+ plan)'],
      ['Typical failure', 'Dynamic client IP changes', 'Used from on-prem and fails', 'Zone not linked, public access still on', 'Route-all off, subnet too small'],
    ],
    best: [
      { name: 'Private endpoint + public access disabled', when: 'Sensitive data, regulated workloads, on-premises access to PaaS. The standard enterprise answer.' },
      { name: 'Service endpoint', when: 'Everything is in Azure, you want no extra cost and no DNS work, and risk is moderate.' },
      { name: 'Public + IP firewall', when: 'Dev/test, SaaS-like access from a few fixed IPs, or services that do not support Private Link.' },
      { name: 'VNet integration', when: 'Your App Service or Function must call private endpoints, on-prem or use a fixed NAT IP. Combine with a private endpoint on the target.' },
    ],
  },
  decide: {
    title: 'How should this app reach that PaaS service?', start: 'q1',
    nodes: {
      q1: { q: 'Is the data sensitive or regulated, or must on-premises reach the service privately?', a: [['Yes', 'q2'], ['No', 'q3']] },
      q2: { q: 'Is the client an App Service / Function app?', a: [['Yes', 'rBoth'], ['No (VM, AKS, Container Apps)', 'rPe']] },
      q3: { q: 'Is the client inside Azure only, in a VNet subnet?', a: [['Yes', 'rSe'], ['No — fixed outside IPs', 'rFw']] },
      rBoth: { r: 'Private endpoint on the target + VNet integration on the app', why: 'Disable public access on the target, link the privatelink zone to the app VNet, turn on route all.' },
      rPe: { r: 'Private endpoint with a linked privatelink zone', why: 'Disable public access. Put the zones in the hub and link all spokes. Add the Private Resolver for on-prem.' },
      rSe: { r: 'Service endpoint on the subnet', why: 'Free, no DNS. Restrict the resource firewall to the subnet. Revisit if on-prem needs access.' },
      rFw: { r: 'Public endpoint with IP firewall rules', why: 'Allow only the known IPs (use a NAT Gateway for your own). Keep authentication on and monitor.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Monthly cost of making N PaaS resources private, and of adding hybrid DNS. Service endpoints and firewall rules are free but give less isolation.',
    inputs: [
      { id: 'pes', label: 'Private endpoints needed', min: 1, max: 100, val: 8, unit: 'endpoints' },
      { id: 'gb', label: 'Data through private endpoints', min: 1, max: 20000, val: 300, log: true, unit: 'GB/month' },
      { id: 'zones', label: 'Distinct private DNS zones', min: 1, max: 20, val: 4, unit: 'zones' },
    ],
    plans: [
      { name: 'Private endpoints', note: 'DNS zones in Azure only', items: [
        { label: 'Private endpoint hours', unit: 'endpoint-month', price: 7.30, qty: v => v.pes },
        { label: 'Data processed (in + out)', unit: 'GB', price: 0.02, qty: v => v.gb },
        { label: 'Private DNS zones', unit: 'zone-month', price: 0.50, qty: v => v.zones },
        { label: 'DNS queries', note: 'about 10 million', unit: 'million', price: 0.40, qty: v => 10 },
      ] },
      { name: 'Private endpoints + Private Resolver', note: 'on-prem clients resolve privately', items: [
        { label: 'Private endpoint hours', unit: 'endpoint-month', price: 7.30, qty: v => v.pes },
        { label: 'Data processed (in + out)', unit: 'GB', price: 0.02, qty: v => v.gb },
        { label: 'Private DNS zones', unit: 'zone-month', price: 0.50, qty: v => v.zones },
        { label: 'Resolver inbound endpoint', note: 'about $0.18/h', unit: 'month', price: 131, qty: v => 1 },
      ] },
      { name: 'Service endpoints', note: 'subnet-level, no DNS, Azure clients only', items: [
        { label: 'Service endpoints', unit: 'free', price: 0, qty: v => 1 },
      ] },
      { name: 'Public + IP firewall', noBest: true, note: 'free, weakest isolation', items: [
        { label: 'Firewall rules on the resource', unit: 'free', price: 0, qty: v => 1 },
      ] },
    ],
    tips: [
      'Private endpoints are per resource and per sub-resource: one storage account used for blob and file needs two. Count them before you commit.',
      'Share one private endpoint across all apps in the same VNet (and peered VNets). Do not create one per app.',
      'One Private DNS zone per type for the whole company, hosted centrally, and linked to every VNet. Zones are cheap; mismatched zones are expensive in debugging time.',
      'The Private Resolver inbound endpoint is the main fixed cost of hybrid DNS; one pair serves all spokes through the hub.',
      'Use service endpoints for dev/test subscriptions where data is not sensitive; private endpoints for production.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Make a storage account private: private endpoint, privatelink zone linked to the app VNet, and an App Service with VNet integration and route-all. Then switch the public door off.',
    arch: 'Web app (integrated into <code>snet-int</code>) → Azure DNS → zone <code>privatelink.blob.core.windows.net</code> → private endpoint in <code>snet-pe</code> → storage account with public access disabled.',
    steps: [
      { t: 'Create the storage account and a private endpoint subnet', d: 'Create the account with public access still on so you can test, and a dedicated subnet for private endpoints.',
        cli: 'az network vnet subnet create -g rg-net-prod --vnet-name vnet-shop-prod -n snet-pe --address-prefixes 10.20.5.0/24\naz storage account create -g rg-shop-prod -n stshopprod001 -l centralindia \\\n  --sku Standard_LRS --allow-blob-public-access false --min-tls-version TLS1_2\naz network private-endpoint create -g rg-net-prod -n pe-st-blob \\\n  --vnet-name vnet-shop-prod --subnet snet-pe \\\n  --private-connection-resource-id $(az storage account show -n stshopprod001 --query id -o tsv) \\\n  --group-id blob --connection-name pec-st-blob',
        portal: '1. Storage account → <b>Networking → Private endpoint connections → + Private endpoint</b>.\n2. Sub-resource <b>blob</b>, VNet <code>vnet-shop-prod</code>, subnet <code>snet-pe</code>.\n3. DNS tab: <b>Integrate with private DNS zone = Yes</b> (creates the zone, link and A record for you).' },
      { t: 'Create the private DNS zone, link it, add a zone group', d: 'If you did not use the portal wizard, wire DNS by hand. The link is the part people forget.',
        cli: 'az network private-dns zone create -g rg-net-prod -n privatelink.blob.core.windows.net\naz network private-dns link vnet create -g rg-net-prod -n link-vnet-shop \\\n  -z privatelink.blob.core.windows.net -v vnet-shop-prod -e false\naz network private-endpoint dns-zone-group create -g rg-net-prod \\\n  --endpoint-name pe-st-blob -n default \\\n  --private-dns-zone privatelink.blob.core.windows.net --zone-name blob',
        bicep: "param location string = resourceGroup().location\nparam storageId string\nparam peSubnetId string\nparam vnetId string\n\nresource zone 'Microsoft.Network/privateDnsZones@2020-06-01' = {\n  name: 'privatelink.blob.core.windows.net'\n  location: 'global'\n}\n\nresource link 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2020-06-01' = {\n  parent: zone\n  name: 'link-vnet-shop'\n  location: 'global'\n  properties: {\n    registrationEnabled: false\n    virtualNetwork: { id: vnetId }\n  }\n}\n\nresource pe 'Microsoft.Network/privateEndpoints@2023-11-01' = {\n  name: 'pe-st-blob'\n  location: location\n  properties: {\n    subnet: { id: peSubnetId }\n    privateLinkServiceConnections: [ {\n      name: 'pec-st-blob'\n      properties: { privateLinkServiceId: storageId, groupIds: [ 'blob' ] }\n    } ]\n  }\n}\n\nresource zg 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2023-11-01' = {\n  parent: pe\n  name: 'default'\n  properties: {\n    privateDnsZoneConfigs: [ { name: 'blob', properties: { privateDnsZoneId: zone.id } } ]\n  }\n}" },
      { t: 'Integrate the web app with the VNet', d: 'Delegated subnet (/26), then integration and route-all so every outbound call uses the VNet and its DNS.',
        cli: 'az network vnet subnet create -g rg-net-prod --vnet-name vnet-shop-prod -n snet-int \\\n  --address-prefixes 10.20.6.0/26 --delegations Microsoft.Web/serverFarms\naz webapp vnet-integration add -g rg-shop-prod -n app-shop-prod \\\n  --vnet vnet-shop-prod --subnet snet-int\naz webapp config set -g rg-shop-prod -n app-shop-prod --vnet-route-all-enabled true',
        portal: '1. Web app → <b>Networking → Outbound traffic configuration → Virtual network integration → Add</b>.\n2. Pick <code>vnet-shop-prod</code> and <code>snet-int</code>.\n3. Keep <b>Outbound internet traffic</b> (route all) enabled.' },
      { t: 'Test resolution from the app, then close the public door', d: 'Only disable public access after the private path works.',
        portal: '1. Web app → <b>Development Tools → Advanced Tools (Kudu) → Debug console</b>.\n2. Run <code>nameresolver stshopprod001.blob.core.windows.net</code>: expect <code>10.20.5.x</code>.\n3. Run <code>tcpping stshopprod001.blob.core.windows.net:443</code>.\n4. Storage account → Networking → Public network access → <b>Disabled</b>.',
        cli: 'az storage account update -g rg-shop-prod -n stshopprod001 --public-network-access Disabled\n# from a VM in the VNet:\nnslookup stshopprod001.blob.core.windows.net' },
      { t: 'Hybrid: Private Resolver for on-premises clients', d: 'Add an inbound endpoint and tell the corporate DNS to forward Azure zones to it.',
        cli: 'az network private-dns-resolver create -g rg-net-prod -n dnspr-hub --location centralindia \\\n  --id $(az network vnet show -g rg-net-prod -n vnet-shop-prod --query id -o tsv)\n# inbound endpoint (needs a delegated /28 subnet snet-dns-in)\naz network private-dns-resolver inbound-endpoint create -g rg-net-prod \\\n  --dns-resolver-name dnspr-hub -n inbound --location centralindia \\\n  --ip-configurations "[{private-ip-allocation-method:Dynamic,id:/subscriptions/<sub>/resourceGroups/rg-net-prod/providers/Microsoft.Network/virtualNetworks/vnet-shop-prod/subnets/snet-dns-in}]"',
        portal: '1. <b>DNS Private Resolvers → Create</b>, pick the VNet.\n2. Inbound endpoints → add, subnet <code>snet-dns-in</code> (delegated, /28).\n3. On the corporate DNS server create a conditional forwarder for <code>blob.core.windows.net</code> to the inbound IP.' },
    ],
    verify: [
      'From the app console <code>nameresolver</code> returns the private IP, not a public one.',
      'From your laptop (outside) the storage name resolves publicly and the request returns <b>403</b> once public access is disabled.',
      'The private endpoint connection shows <b>Approved</b> and the DNS zone shows an A record for the account.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Private DNS zone not linked to the VNet', symptom: 'App resolves a public IP and gets 403 AuthorizationFailure after public access was disabled.', cause: 'The zone was created in another subscription or by another team and never linked to this VNet.', fix: 'Add a virtual network link (auto-registration off). Better: one central zone per service type and a Policy that links every new VNet.' },
    { t: 'Custom DNS server does not forward to Azure', symptom: 'Private names resolve on some VMs but not on domain-joined ones.', cause: 'VNet uses domain controllers as DNS, and they forward to the internet.', fix: 'Set a conditional forwarder for the service domains to <code>168.63.129.16</code> (or the Private Resolver).' },
    { t: 'Public access still enabled', symptom: 'Security review finds the storage account reachable from the internet although a private endpoint exists.', cause: 'The private endpoint adds a door; it does not close the other one.', fix: 'Set <code>publicNetworkAccess</code> to Disabled and enforce with Azure Policy.' },
    { t: 'VNet integration without route all', symptom: 'The app reaches 10.x addresses but external partners see a random IP, or a private zone name resolves publicly.', cause: 'Only private (RFC1918) ranges are routed into the VNet by default in older configurations.', fix: 'Enable route all (<code>vnetRouteAllEnabled</code>), attach a NAT Gateway to the integration subnet for a fixed IP.' },
    { t: 'Integration subnet too small or shared', symptom: 'Scale-out fails or the plan cannot integrate: "subnet is full / already delegated".', cause: '/28 chosen for a plan that scales to many instances; subnet reused by another plan or service.', fix: 'Dedicated /26 per plan, delegated to <code>Microsoft.Web/serverFarms</code>.' },
    { t: 'Using the private IP in the connection string', symptom: 'TLS errors: certificate name mismatch.', cause: 'Someone hard-coded 10.20.5.4 to "bypass DNS".', fix: 'Always use the service FQDN and fix DNS instead.' },
    { t: 'Sub-resources forgotten', symptom: 'Blob works privately but Files or queue calls fail.', cause: 'Each storage sub-resource needs its own private endpoint and its own privatelink zone.', fix: 'Create one endpoint per group ID that you use (blob, file, queue, table, dfs).' },
    { t: 'Stale DNS cache after the fix', symptom: 'Zone is linked now, yet the app still hits the public IP for minutes.', cause: 'Client or app runtime caches the old answer (TTL, connection pool).', fix: 'Flush DNS, restart the app, and test with <code>nameresolver</code>/<code>nslookup</code> before restarting.' },
  ],

  checklist: [
    'Each sensitive PaaS resource has a private endpoint per sub-resource in use and <b>public network access disabled</b>.',
    'Private DNS zones are central (hub subscription), one per service type, linked to every VNet that needs them.',
    'DNS zone groups used so A records follow the endpoint.',
    'Custom DNS servers forward Azure zones to 168.63.129.16 or the Private Resolver.',
    'App Service/Functions have VNet integration (dedicated /26 delegated subnet) with route all on.',
    'On-prem DNS has conditional forwarders for the public service zones to the resolver inbound IP.',
    'NSG / UDR rules on the private endpoint subnet reviewed; network policies enabled if you rely on them.',
    'Azure Policy denies public access and audits resources without private endpoints.',
    'Runbook: <code>nslookup</code> then <code>tcpping</code> then RBAC, in that order.',
  ],
  quiz: [
    { q: 'An app resolves your storage account to a public IP although a private endpoint exists. Most likely cause?', a: ['The endpoint is too small', 'The privatelink DNS zone is not linked to the app VNet', 'Storage needs Premium', 'NSG flow logs are off'], c: 1, why: 'Without a virtual network link Azure DNS ignores the private zone and returns the public answer.' },
    { q: 'Which option works for clients on-premises over ExpressRoute?', a: ['Service endpoint', 'Private endpoint', 'VNet integration', 'NAT Gateway'], c: 1, why: 'A private endpoint is a private IP in your VNet reachable through VPN/ExpressRoute. Service endpoints are VNet-only.' },
    { q: 'What does regional VNet integration do?', a: ['Makes the app private for inbound users', 'Lets the app make outbound calls through your VNet', 'Gives the app a static inbound IP', 'Replaces a private endpoint'], c: 1, why: 'It is outbound only. For inbound privacy add a private endpoint on the app.' },
    { q: 'After creating the private endpoint, what else must you do to stop internet access?', a: ['Nothing', 'Disable public network access on the resource', 'Delete the VNet', 'Open port 80'], c: 1, why: 'The public endpoint stays on until you disable it.' },
    { q: 'On-prem DNS should forward which name to the Private Resolver for blob storage?', a: ['blob.core.windows.net (the public zone name)', 'contoso.com', 'azure.com', 'windows.net only'], c: 0, why: 'Microsoft recommends forwarding the public zone name so the resolver answers from the linked private zone.' },
    { q: 'A service endpoint differs from a private endpoint because it…', a: ['gives a private IP', 'keeps the public IP and allow-lists a subnet', 'needs a DNS zone', 'works from on-premises'], c: 1, why: 'Service endpoints keep the public IP and only mark traffic with the subnet identity.' },
  ],
});

BOOK.add({
  id: 'hybrid', part: 3, order: 3, icon: '🔗', minutes: 40,
  title: 'Hybrid connectivity: VPN & ExpressRoute',
  tagline: 'Connect on-premises to Azure: site-to-site VPN, point-to-site, ExpressRoute, failover and hybrid DNS.',
  summary: 'Most companies keep some systems on-premises (ERP, factories, offices) while new apps run in Azure. <b>Site-to-site VPN</b> gives an encrypted tunnel over the internet in an hour; <b>ExpressRoute</b> gives a <b>private line with predictable latency</b> but takes weeks and costs more. The best production design is often <b>ExpressRoute as primary, VPN as backup</b>, with BGP choosing the path.',
  analogy: 'A VPN is a <b>sealed courier van on the public highway</b>: safe contents, but the road is shared, so traffic jams and detours happen. ExpressRoute is a <b>private dedicated road</b> leased from a telecom company straight into Azure: fewer surprises, higher monthly rent. Using both is like having the private road for daily trade and keeping the van service ready when the road is closed.',
  points: [
    '<b>Site-to-site (S2S) VPN</b>: IPsec tunnel between your firewall and an Azure VPN gateway. Fast to set up, runs on the internet, aggregate throughput by SKU (about 650 Mbps to 10 Gbps).',
    '<b>Point-to-site (P2S) VPN</b>: one laptop to Azure (OpenVPN, IKEv2). For admins and remote staff, using the same gateway. Sign-in with Microsoft Entra ID is supported.',
    '<b>ExpressRoute</b>: private circuit from a connectivity provider (50 Mbps to 10 Gbps; ExpressRoute Direct up to 100 Gbps). Not over the public internet, 99.95% SLA on the circuit.',
    '<b>Private peering</b> reaches your VNets; <b>Microsoft peering</b> reaches Microsoft 365 and public Azure endpoints (needs public IP ranges and approval).',
    'Use <b>BGP</b> everywhere. ExpressRoute is preferred over VPN for the same prefix, so an ER circuit plus a VPN gateway gives automatic failover.',
    'A circuit has two physical links for redundancy, but it is <b>one</b> location. For site-level resilience use two circuits in two peering locations.',
    'Hybrid fails most often on <b>DNS</b> and <b>overlapping IP ranges</b>, not on the tunnel itself. Plan both first.',
  ],
  read: [
    { h: 'The options at a glance', p: `
      <table><tr><th></th><th>Site-to-site VPN</th><th>Point-to-site VPN</th><th>ExpressRoute</th><th>Hybrid Connections / data gateway</th></tr>
      <tr><td>What</td><td>Network-to-network IPsec tunnel</td><td>Client-to-network tunnel</td><td>Private circuit via provider</td><td>App-level relay over outbound 443</td></tr>
      <tr><td>Path</td><td>Public internet</td><td>Public internet</td><td>Provider network, not internet</td><td>Public internet via Azure Relay</td></tr>
      <tr><td>Setup time</td><td>Hours</td><td>Minutes</td><td>Weeks (provider)</td><td>Minutes</td></tr>
      <tr><td>Bandwidth</td><td>~650 Mbps – 10 Gbps by SKU</td><td>Per gateway SKU</td><td>50 Mbps – 10 Gbps</td><td>Light: single app or connector</td></tr>
      <tr><td>Latency</td><td>Varies with internet</td><td>Varies</td><td>Predictable, low</td><td>Varies</td></tr>
      <tr><td>About cost</td><td>≈ $140–$360+/month gateway</td><td>Same gateway</td><td>Circuit + gateway + provider fees</td><td>≈ $10/month per listener</td></tr></table>
      <p>The last column is not a network join. It lets <i>one app or workflow</i> reach <i>one on-prem system</i> without any VPN. See <b>Integration patterns</b> for when it is enough.</p>` },
    { h: 'Site-to-site VPN', p: `
      <p>You need three Azure objects: a <b>VPN gateway</b> (in <code>GatewaySubnet</code>, /27 recommended, takes 30–45 minutes to create), a <b>local network gateway</b> (describes your on-prem device: public IP + prefixes), and a <b>connection</b> (shared key or certificate). On your side a firewall/router speaks IPsec/IKE (most vendors are supported; Microsoft publishes tested configs).</p>
      <ul>
        <li><b>SKUs:</b> VpnGw1–5 (about 650 Mbps, 1 Gbps, 1.25 Gbps, 5 Gbps, 10 Gbps aggregate) and the zone-redundant <b>AZ</b> versions. New deployments should use the <code>AZ</code> SKUs.</li>
        <li><b>Active-active + BGP:</b> two gateway instances and two tunnels (or one tunnel each to two on-prem devices) remove the single point of failure and let routes move automatically.</li>
        <li><b>Route-based</b> VPN with BGP is the default choice; policy-based is legacy.</li>
        <li>SLA 99.9% (higher for active-active / zone-redundant). Remember each tunnel has an upper speed of about 1.25 Gbps, so a big transfer needs several tunnels.</li>
      </ul>` },
    { h: 'Point-to-site and remote access', p: `
      <p>P2S lets a person connect from a laptop with the <b>Azure VPN Client</b> (OpenVPN with Microsoft Entra ID sign-in, MFA and Conditional Access) or built-in IKEv2/SSTP. It uses the same VPN gateway as S2S (SKU must not be Basic). Good for support engineers reaching a jump host; for wider remote access use a dedicated ZTNA or <b>Azure Bastion</b> for browser RDP/SSH with no VPN at all.</p>` },
    { h: 'ExpressRoute in depth', p: `
      <p>You order a <b>circuit</b> from a connectivity provider at a <b>peering location</b> (a colocation facility, in India for example in Mumbai or Chennai). Microsoft gives you a <b>service key</b>; the provider builds two links to two Microsoft edge routers (primary and secondary), and you run <b>BGP</b> on both.</p>
      <ul>
        <li><b>SKU:</b> <i>Local</i> (only the local Azure region(s), egress included), <i>Standard</i> (all regions of the same geopolitical area), <i>Premium</i> (global reach + more routes). <b>Metered</b> (pay per GB of outbound data) or <b>Unlimited</b> (flat).</li>
        <li><b>Private peering</b> connects your VNets through an <b>ExpressRoute gateway</b> (<code>GatewaySubnet</code>, SKU Standard / ErGw1AZ / ErGw2AZ / ErGw3AZ / UltraPerformance). <b>Microsoft peering</b> reaches M365 and Azure public IPs; most companies use only private peering plus the internet for M365.</li>
        <li><b>FastPath</b> sends data straight to the VM, skipping the gateway on the data path (higher throughput, lower latency); needs the higher gateway SKUs.</li>
        <li><b>Global Reach</b> connects two of your on-prem sites to each other over Microsoft\'s backbone.</li>
        <li>Resilience: a single circuit is one location. For "maximum resilience" order <b>two circuits in two peering locations</b> and connect both to the same gateway.</li>
        <li>You pay Microsoft (circuit + gateway) <b>and</b> the provider (last-mile port/cross-connect). Get both quotes before you design.</li>
      </ul>` },
    { h: 'ExpressRoute primary, VPN backup', p: `
      <p>Put an ExpressRoute gateway <i>and</i> a VPN gateway in the same <code>GatewaySubnet</code> and run BGP on both. For the same prefix length, Azure prefers ExpressRoute routes, so traffic uses ER; when the circuit fails, BGP withdraws the ER routes and traffic shifts to the VPN within seconds to a minute.</p>
      <ul>
        <li>Advertise the same on-prem prefixes on both. Azure picks ER while it is up.</li>
        <li>On-prem: use higher local preference for ER and a longer AS path (prepend) on the VPN so return traffic also prefers ER. Mismatched preference causes <b>asymmetric routing</b>.</li>
        <li>Size the VPN for what <i>must</i> survive an outage (production traffic, not backups). A 650 Mbps VPN behind a 5 Gbps circuit will saturate in a failover.</li>
        <li><b>Test the failover</b> by shutting the ER BGP session in a maintenance window. Untested backups do not work.</li>
      </ul>` },
    { h: 'Hybrid DNS', p: `
      <p>Name resolution has to work both ways:</p>
      <ul>
        <li><b>On-prem → Azure:</b> forward <code>blob.core.windows.net</code>, <code>database.windows.net</code> and your own private zones to the <b>Private Resolver inbound endpoint</b> in Azure (details in <i>Private access</i>).</li>
        <li><b>Azure → on-prem:</b> an <b>outbound endpoint + forwarding ruleset</b> sends <code>corp.contoso.com</code> to the on-prem DNS servers via the tunnel.</li>
        <li>Keep one source of truth per name; do not host the same zone in both places.</li>
      </ul>
      <p class="note">Always test the on-prem name from an Azure VM and the Azure private name from an on-prem PC before declaring the hybrid link finished.</p>` },
    { h: 'Choosing and Virtual WAN', p: `
      <ol>
        <li><b>Few sites, modest traffic, need it now</b> → S2S VPN (active-active, BGP, AZ SKU).</li>
        <li><b>Steady heavy traffic, latency-sensitive (ERP, databases, backups)</b> → ExpressRoute, ideally with a VPN backup.</li>
        <li><b>Only one app must reach one on-prem system</b> → Hybrid Connections or the on-premises data gateway (see <i>Integration patterns</i>); no network project.</li>
        <li><b>Many branches</b> → consider <b>Azure Virtual WAN</b>, a managed hub that automates VPN/ER/SD-WAN branches and routing.</li>
      </ol>
      <p>Always decide the IP plan first; a hybrid link between two networks that overlap cannot be fixed with configuration alone.</p>` },
  ],
  terms: [
    ['VPN gateway', 'Azure-managed gateway in GatewaySubnet that terminates IPsec tunnels (S2S, P2S, VNet-to-VNet).'],
    ['Local network gateway', 'Azure object describing your on-prem VPN device: public IP and the prefixes behind it.'],
    ['IPsec / IKE', 'Standards that build and encrypt a VPN tunnel. IKEv2 negotiates, IPsec carries the data.'],
    ['BGP', 'Border Gateway Protocol. Routers exchange prefixes dynamically; needed for automatic failover.'],
    ['ExpressRoute circuit', 'A logical private connection between your network and Microsoft via a provider, with a service key.'],
    ['Peering location', 'The colocation facility where a circuit meets Microsoft\'s edge (not the same as an Azure region).'],
    ['Private peering', 'ExpressRoute routing domain to your VNets and private IPs.'],
    ['Microsoft peering', 'ExpressRoute routing domain to Microsoft 365 and Azure public endpoints.'],
    ['ExpressRoute gateway', 'Gateway in GatewaySubnet that links the circuit to a VNet. Its SKU limits throughput.'],
    ['FastPath', 'Feature that sends ExpressRoute data directly to the VM, bypassing the gateway on the data path.'],
    ['Global Reach', 'Connects two on-prem sites through their ExpressRoute circuits over Microsoft\'s network.'],
    ['Metered vs Unlimited', 'ExpressRoute billing: pay per outbound GB, or a higher flat fee with no data charge.'],
    ['Active-active', 'Two gateway instances with two tunnels for no single point of failure.'],
    ['Hybrid Connection', 'Azure Relay feature: a TCP tunnel over outbound 443 from an on-prem agent to an App Service or Logic App.'],
    ['Virtual WAN', 'Managed hub-and-spoke service for many branches, VPN, ExpressRoute and SD-WAN.'],
  ],
  links: [
    ['VPN Gateway overview', 'https://learn.microsoft.com/azure/vpn-gateway/vpn-gateway-about-vpngateways'],
    ['Point-to-site VPN', 'https://learn.microsoft.com/azure/vpn-gateway/point-to-site-about'],
    ['ExpressRoute introduction', 'https://learn.microsoft.com/azure/expressroute/expressroute-introduction'],
    ['ExpressRoute FastPath', 'https://learn.microsoft.com/azure/expressroute/about-fastpath'],
    ['Configure ER and S2S VPN coexisting', 'https://learn.microsoft.com/azure/expressroute/expressroute-howto-coexist-resource-manager'],
    ['Connect an on-premises network to Azure', 'https://learn.microsoft.com/azure/architecture/reference-architectures/hybrid-networking/'],
  ],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'erfail', title: 'ExpressRoute primary, VPN backup', vb: [360, 470],
      desc: 'On-prem applications send traffic to Azure. The edge router prefers the <b>ExpressRoute</b> route learned by BGP. If ExpressRoute disappears, BGP moves traffic to the <b>site-to-site VPN</b> backup, which is slower and smaller.',
      normal: 'Normal day: everything uses ExpressRoute; the VPN tunnel is up but idle.',
      zones: [{ label: 'Hub VNet', x: 8, y: 226, w: 344, h: 232, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'On-prem apps', sub: 'ERP · AD · users', icon: '🏭', x: 180, y: 36, kind: 'source', rate: 1.5,
          info: { what: 'Systems in the data centre that call Azure workloads (and are called by them).', see: 'integration-patterns' } },
        { id: 'edge', label: 'Edge router', sub: 'BGP · prefers ER', icon: '🧭', x: 180, y: 108, kind: 'ext', conc: 12, cap: 30,
          info: { what: 'Your router/firewall with two BGP neighbours: the ExpressRoute provider edge and the VPN to Azure. Local preference favours ER.', how: ['Same prefixes advertised on both', 'AS-path prepend on the VPN so replies also prefer ER'], breaks: ['Equal preference on both → asymmetric routing and drops'] } },
        { id: 'er', label: 'ExpressRoute', sub: 'private peering', icon: '🛤️', x: 90, y: 184, conc: 10, cap: 20,
          info: { what: 'The private circuit through a provider to a Microsoft edge in a peering location. Two links, one BGP session each.', how: ['Metered or Unlimited, 50 Mbps – 10 Gbps', '99.95% SLA on the circuit'], cost: 'Circuit from ≈ $55/month (50 Mbps metered) upward, plus gateway and your provider\'s fee.', breaks: ['Provider fibre cut or maintenance', 'Single circuit = single peering location'] } },
        { id: 'vpn', label: 'S2S VPN', sub: 'IPsec · backup', icon: '🔐', x: 270, y: 184, conc: 3, cap: 2.5, maxWait: 3,
          info: { what: 'IPsec tunnel over the internet to the Azure VPN gateway with BGP. Always established, carries traffic only when ER is gone.', how: ['VpnGw1AZ: about 650 Mbps aggregate', 'Active-active gives two tunnels'], breaks: ['Under-sized backup saturates during failover', 'Internet latency and jitter higher than ER'] } },
        { id: 'ergw', label: 'ER gateway', sub: 'GatewaySubnet', icon: '🚪', x: 90, y: 276, kind: 'sec', conc: 10, cap: 20,
          info: { what: 'Gateway object in the hub that connects the circuit to the VNet. SKU decides throughput; FastPath can bypass it for data.', cost: 'ErGw1AZ ≈ $0.30–0.45/hour depending on region (≈ $220–330/month).' } },
        { id: 'vpngw', label: 'VPN gateway', sub: 'GatewaySubnet', icon: '🚪', x: 270, y: 276, kind: 'sec', conc: 4, cap: 4,
          info: { what: 'Terminates IPsec tunnels. Active-active, zone-redundant, BGP enabled.', cost: 'VpnGw1AZ about $0.36/hour (≈ $260/month).' } },
        { id: 'app', label: 'Azure apps', sub: 'spoke VNets', icon: '⚙️', x: 180, y: 352, conc: 10, cap: 12,
          info: { what: 'Workloads in the spokes reached through the hub gateways.', see: 'vnet' } },
        { id: 'db', label: 'Azure SQL', sub: 'private endpoint', icon: '🗄️', x: 180, y: 422, kind: 'store', conc: 10, cap: 20,
          info: { what: 'A PaaS database reached privately by on-premises clients, which needs hybrid DNS.', see: 'private-access' } },
      ],
      links: [
        { from: 'src', to: 'edge' },
        { from: 'edge', to: 'er', label: 'BGP preferred', at: 0.5 },
        { from: 'edge', to: 'vpn', fail: true, label: 'if ER down', at: 0.5 },
        { from: 'er', to: 'ergw' },
        { from: 'vpn', to: 'vpngw' },
        { from: 'ergw', to: 'app' },
        { from: 'vpngw', to: 'app' },
        { from: 'app', to: 'db', sync: true },
      ],
      scenarios: [
        { id: 'erdown', label: 'ER circuit down', down: ['er'], desc: '<b>The provider link fails.</b> BGP withdraws the ER routes and the edge router sends everything through the VPN (dashed red path). At normal load the VPN copes, but latency is higher.' },
        { id: 'erpeak', label: 'ER down at peak', down: ['er'], load: 4, desc: '<b>Failover during month-end load (×4).</b> The VPN backup is far smaller than the circuit, so it becomes the bottleneck: only about a third of the calls get through and the rest pile up in front of the tunnel (in real life: timeouts and retries). The lesson: size the backup for the traffic that must survive.' },
        { id: 'both', label: 'Both paths down', down: ['er', 'vpngw'], desc: '<b>The same last-mile or router fails both.</b> No route to Azure: apps are unreachable. Use diverse paths: two circuits in two locations, and a VPN over a different ISP.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'Failover from ExpressRoute to VPN', diagram: 'erfail',
      steps: [
        { t: 'Normal: BGP learns Azure prefixes twice', links: ['edge>er', 'edge>vpn'], d: '<p>The edge router learns the VNet prefixes (for example <code>10.20.0.0/16</code>) from the ExpressRoute neighbour <i>and</i> from the VPN gateway. Both are in the routing table, but ER has the higher local preference.</p>' },
        { t: 'Traffic flows over ExpressRoute', links: ['src>edge', 'edge>er', 'er>ergw', 'ergw>app'], d: '<p>On-prem apps reach Azure through the private circuit. In the other direction Azure also prefers ER for on-prem prefixes (ER routes win over VPN routes for the same prefix).</p>' },
        { t: 'The circuit fails', nodes: ['er'], d: '<p>A fibre cut, a provider outage or a router reboot. BFD (fast failure detection) or BGP hold-timer expiry ends the BGP session in seconds to about a minute.</p>', warn: 'Without BFD the default hold timer is 180 seconds on many routers. Tune it with your provider.' },
        { t: 'BGP withdraws ER routes', links: ['edge>vpn'], d: '<p>The ER-learned prefixes disappear from both sides. The VPN-learned routes, which were there all along, now win.</p>' },
        { t: 'Traffic moves to the VPN tunnel', links: ['edge>vpn', 'vpn>vpngw', 'vpngw>app'], d: '<p>Packets are encrypted into the IPsec tunnel and travel over the internet to the VPN gateway, then on to the same VNets. Existing TCP connections reset and reconnect; most apps recover on retry.</p>' },
        { t: 'Watch capacity and latency', nodes: ['vpn'], d: '<p>VPN throughput is lower (about 650 Mbps on VpnGw1AZ) and latency higher. Pause backups and low-priority replication during failover; consider QoS.</p>', tip: 'Alert on ExpressRoute <code>BitsInPerSecond</code> dropping to 0 and on the BGP availability metric.' },
        { t: 'Recovery: fail back', links: ['edge>er'], d: '<p>When the circuit returns, BGP re-advertises the ER routes, which win again. Traffic returns automatically. Check that replies did not stay on the VPN (asymmetric paths).</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Pick the connection by traffic, risk and deadline. Cost grows with predictability.',
    cols: ['', 'S2S VPN', 'P2S VPN', 'ExpressRoute', 'ER + VPN backup', 'Hybrid Connections'],
    rows: [
      ['Best for', 'Branch or DC links, first connection', 'Admins, remote staff', 'Heavy, latency-sensitive traffic', 'Business-critical hybrid', 'One app to one on-prem system'],
      ['Transport', 'Internet, encrypted', 'Internet, encrypted', 'Private provider network', 'Private + internet backup', 'Outbound 443 relay'],
      ['Lead time', 'Hours', 'Minutes', 'Weeks', 'Weeks', 'Minutes'],
      ['Predictable latency', 'No', 'No', 'Yes', 'Yes (until failover)', 'No'],
      ['Failover', 'Active-active gateway', 'Reconnect', 'Two links, one location', 'Automatic via BGP', 'Run two listeners'],
      ['About monthly cost', '≈ $140–$360', 'Same gateway', '≈ $300 – thousands + provider', 'ER + ≈ $260 VPN', '≈ $10 per listener'],
    ],
    best: [
      { name: 'S2S VPN (active-active, BGP)', when: 'Start here for most businesses: quick, cheap, fine up to about 1 Gbps.' },
      { name: 'ExpressRoute', when: 'Large data transfers, ERP/SQL replication, strict latency, compliance asking for non-internet paths.' },
      { name: 'ExpressRoute + VPN backup', when: 'Production workloads that cannot afford a day without connectivity.' },
      { name: 'Hybrid Connections / data gateway', when: 'A single web app or Logic App must call one on-prem service and no network join is possible.' },
    ],
  },
  decide: {
    title: 'How do we connect on-premises to Azure?', start: 'q1',
    nodes: {
      q1: { q: 'Does only one app or workflow need one on-prem system (no network-level connection)?', a: [['Yes', 'rHc'], ['No, networks must talk', 'q2']] },
      q2: { q: 'Is it only for people (admins, remote staff) connecting from laptops?', a: [['Yes', 'rP2S'], ['No, site to Azure', 'q3']] },
      q3: { q: 'Do you need sustained high bandwidth (well over 1 Gbps), predictable latency, or non-internet transport?', a: [['Yes', 'q4'], ['No', 'q5']] },
      q4: { q: 'Is downtime of the link business critical (hours matter)?', a: [['Yes', 'rBoth'], ['No', 'rEr']] },
      q5: { q: 'Many branch offices (more than about 10)?', a: [['Yes', 'rWan'], ['No', 'rS2S']] },
      rHc: { r: 'Hybrid Connections / on-premises data gateway', why: 'No network project. Outbound 443 only. Run two listeners or a gateway cluster.' },
      rP2S: { r: 'Point-to-site VPN (or Bastion)', why: 'Entra ID sign-in and MFA; no site hardware.' },
      rS2S: { r: 'Site-to-site VPN, active-active with BGP', why: 'Fast to deliver and cost-effective. Revisit ExpressRoute when traffic grows.' },
      rEr: { r: 'ExpressRoute (single circuit)', why: 'Predictable path. Add a VPN later as a cheap backup.' },
      rBoth: { r: 'ExpressRoute primary + S2S VPN backup', why: 'BGP fails over automatically. Test it. Consider a second circuit in another location.' },
      rWan: { r: 'Azure Virtual WAN', why: 'Automates many VPN/ER/SD-WAN branches and routing from one hub.' },
    },
  },

  // ---------------------------------------------------------------- cost
  cost: {
    intro: 'Rough monthly cost to link one site to Azure. ExpressRoute prices vary by country, bandwidth and provider; the provider line is your own quote, so edit it. Data = GB per month sent <b>from</b> Azure to on-premises.',
    inputs: [
      { id: 'gb', label: 'Data from Azure to on-prem', min: 10, max: 50000, val: 1000, log: true, unit: 'GB/month' },
      { id: 'prov', label: 'Provider monthly fee (your quote)', min: 0, max: 5000, val: 400, unit: 'USD' },
    ],
    plans: [
      { name: 'S2S VPN (VpnGw1AZ)', note: 'active-active adds a second instance in price tiers', items: [
        { label: 'VPN gateway hours', unit: 'month (730 h)', price: 263, qty: v => 1 },
        { label: 'Standard public IP', unit: 'month', price: 3.65, qty: v => 1 },
        { label: 'Internet egress', note: 'about, first 100 GB free', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.gb - 100) },
      ] },
      { name: 'ExpressRoute 200 Mbps metered', note: 'circuit + gateway + provider', items: [
        { label: 'Circuit (200 Mbps, metered)', note: 'about', unit: 'month', price: 200, qty: v => 1 },
        { label: 'ER gateway (ErGw1AZ)', note: 'about $0.32/h', unit: 'month', price: 234, qty: v => 1 },
        { label: 'Metered outbound data', note: 'about, varies by zone', unit: 'GB', price: 0.025, qty: v => v.gb },
        { label: 'Provider port / last mile', note: 'your quote', unit: 'USD', price: 1, qty: v => v.prov },
      ] },
      { name: 'ER + VPN backup', note: 'production-grade hybrid', items: [
        { label: 'Circuit (200 Mbps, metered)', unit: 'month', price: 200, qty: v => 1 },
        { label: 'ER gateway', unit: 'month', price: 234, qty: v => 1 },
        { label: 'VPN gateway (backup)', unit: 'month', price: 263, qty: v => 1 },
        { label: 'Metered outbound data', unit: 'GB', price: 0.025, qty: v => v.gb },
        { label: 'Provider port / last mile', unit: 'USD', price: 1, qty: v => v.prov },
      ] },
      { name: 'Hybrid Connections (Relay)', noBest: true, note: 'one app only, not a network join', items: [
        { label: 'Listener', note: 'about $10 each', unit: 'listener-month', price: 10, qty: v => 2 },
        { label: 'Data above 5 GB', note: 'about $1/GB', unit: 'GB', price: 1, qty: v => Math.max(0, Math.min(v.gb, 200) - 5) },
      ] },
    ],
    tips: [
      'Start with VPN, then upgrade to ExpressRoute when bandwidth, latency or compliance demands. The same gateway subnet can hold both later.',
      'Choose <b>metered</b> if outbound data is under a few TB a month; move to <b>unlimited</b> only after the break-even (roughly where metered data fees exceed the price difference).',
      'Ingress to Azure is free on ExpressRoute; the data charge applies to traffic <i>leaving</i> Azure. Backups and replication to Azure are cheap, restores are not.',
      'The gateway is billed per hour even if idle. Use Azure Reservations only where available; delete test gateways.',
      'Do not forget the provider bill and a second circuit if you need real resilience. These often exceed the Azure charges.',
    ],
  },

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build the VPN part first (hours), then add ExpressRoute when the provider has delivered the circuit. Both end in the same GatewaySubnet and exchange routes with BGP.',
    arch: 'Hub <code>vnet-hub</code> 10.0.0.0/16 with <code>GatewaySubnet</code> → VPN gateway (active-active, BGP) → connection to on-prem; later ExpressRoute circuit → ER gateway → connection.',
    steps: [
      { t: 'Create the gateway subnet and the VPN gateway', d: 'Use a zone-redundant AZ SKU with a zone-redundant Standard public IP. Creation takes 30–45 minutes.',
        cli: 'az network vnet subnet create -g rg-net-hub --vnet-name vnet-hub -n GatewaySubnet --address-prefixes 10.0.255.0/27\naz network public-ip create -g rg-net-hub -n pip-vpngw --sku Standard --allocation-method Static --zone 1 2 3\naz network vnet-gateway create -g rg-net-hub -n vpngw-hub --vnet vnet-hub \\\n  --public-ip-addresses pip-vpngw --gateway-type Vpn --vpn-type RouteBased \\\n  --sku VpnGw1AZ --asn 65515 --no-wait',
        portal: '1. <b>Virtual network gateways → Create</b>, type <b>VPN</b>, SKU <b>VpnGw1AZ</b>, generation 2.\n2. Choose <code>vnet-hub</code> (a GatewaySubnet /27 must exist or is created).\n3. Public IP: new, Standard, zone-redundant. Enable <b>BGP</b> (ASN 65515 default).\n4. Review + create; wait ~40 minutes.',
        bicep: "param location string = resourceGroup().location\nparam gwSubnetId string\n\nresource pip 'Microsoft.Network/publicIPAddresses@2023-11-01' = {\n  name: 'pip-vpngw'\n  location: location\n  sku: { name: 'Standard' }\n  zones: [ '1', '2', '3' ]\n  properties: { publicIPAllocationMethod: 'Static' }\n}\n\nresource vpngw 'Microsoft.Network/virtualNetworkGateways@2023-11-01' = {\n  name: 'vpngw-hub'\n  location: location\n  properties: {\n    gatewayType: 'Vpn'\n    vpnType: 'RouteBased'\n    sku: { name: 'VpnGw1AZ', tier: 'VpnGw1AZ' }\n    enableBgp: true\n    ipConfigurations: [ {\n      name: 'default'\n      properties: { publicIPAddress: { id: pip.id }, subnet: { id: gwSubnetId } }\n    } ]\n  }\n}" },
      { t: 'Describe the on-prem side and create the connection', d: 'The local network gateway holds your device public IP and prefixes. Use a long random shared key (store it in Key Vault).',
        cli: 'az network local-gateway create -g rg-net-hub -n lgw-onprem --gateway-ip-address <onprem-public-ip> \\\n  --local-address-prefixes 192.168.0.0/16 --asn 65010 --bgp-peering-address 192.168.255.1\naz network vpn-connection create -g rg-net-hub -n cn-hub-onprem \\\n  --vnet-gateway1 vpngw-hub --local-gateway2 lgw-onprem \\\n  --shared-key "<long-random-key>" --enable-bgp',
        portal: '1. <b>Local network gateways → Create</b>: your device public IP, address space of your LAN, BGP settings (ASN, peer IP).\n2. VPN gateway → <b>Connections → Add</b>: type Site-to-site (IPsec), pick the local gateway, shared key, enable BGP.\n3. Download the device config for your firewall vendor from the connection blade.' },
      { t: 'Test the tunnel and the routes', d: 'Check connection status and BGP-learned routes before you move any workload.',
        cli: 'az network vpn-connection show -g rg-net-hub -n cn-hub-onprem --query connectionStatus -o tsv\naz network vnet-gateway list-learned-routes -g rg-net-hub -n vpngw-hub -o table\naz network vnet-gateway list-advertised-routes -g rg-net-hub -n vpngw-hub --peer <onprem-bgp-ip> -o table',
        portal: '1. VPN gateway → <b>Connections</b>: status must be <b>Connected</b>.\n2. Network Watcher → <b>Connection troubleshoot</b> from a VM in Azure to an on-prem IP on the app port.\n3. Verify the VNet effective routes on a VM NIC show the on-prem prefixes with next hop <i>Virtual network gateway</i>.' },
      { t: 'Order and connect ExpressRoute (when ready)', d: 'Create the circuit, send the service key to the provider and wait until provisioning state is <b>Provisioned</b>. Then add private peering, gateway and connection.',
        cli: 'az network express-route create -g rg-net-hub -n er-hub-mumbai --bandwidth 200 \\\n  --provider "<provider-name>" --peering-location "Mumbai" \\\n  --sku-family MeteredData --sku-tier Standard\naz network express-route show -g rg-net-hub -n er-hub-mumbai --query serviceKey -o tsv\n# after the provider shows Provisioned:\naz network express-route peering create -g rg-net-hub --circuit-name er-hub-mumbai \\\n  --peering-type AzurePrivatePeering --peer-asn 65010 --vlan-id 100 \\\n  --primary-peer-subnet 172.16.0.0/30 --secondary-peer-subnet 172.16.0.4/30\naz network public-ip create -g rg-net-hub -n pip-ergw --sku Standard --allocation-method Static --zone 1 2 3\naz network vnet-gateway create -g rg-net-hub -n ergw-hub --vnet vnet-hub \\\n  --public-ip-addresses pip-ergw --gateway-type ExpressRoute --sku ErGw1AZ --no-wait\naz network vpn-connection create -g rg-net-hub -n cn-er-hub --vnet-gateway1 ergw-hub \\\n  --express-route-circuit2 er-hub-mumbai',
        portal: '1. <b>ExpressRoute circuits → Create</b>: provider, peering location, bandwidth, SKU, billing model.\n2. Copy the <b>Service key</b> to your provider; wait for status <b>Provisioned</b>.\n3. Circuit → <b>Peerings → Azure private</b>: ASN, two /30 subnets, VLAN ID.\n4. Create an <b>ExpressRoute gateway</b> in the same GatewaySubnet, then <b>Connections → Add</b> with the circuit.' },
      { t: 'Test the failover', d: 'In a maintenance window shut down the ER BGP session (or the circuit link) and watch traffic move to the VPN.',
        portal: '1. Start a continuous ping and a sample app request from on-prem to an Azure VM.\n2. Shut the ER-facing interface on your edge router.\n3. Measure the time to recovery and confirm <b>Effective routes</b> now show the VPN gateway as next hop.\n4. Re-enable and confirm traffic fails back to ExpressRoute.\n5. Add alerts: ExpressRoute <b>BitsInPerSecond</b> = 0, VPN tunnel <b>TunnelAverageBandwidth</b> low, BGP peer status.' },
    ],
    verify: [
      'VPN connection status is <b>Connected</b> and BGP learned routes include the on-prem prefixes.',
      'From an on-prem PC the private name of a PaaS service resolves to a private IP (hybrid DNS works).',
      'During the failover test traffic recovers within the expected time and returns to ExpressRoute afterwards.',
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Overlapping address ranges', symptom: 'Tunnel is up but nothing is reachable, or only some servers answer.', cause: 'On-prem and Azure (or two Azure VNets) use the same range, such as 10.0.0.0/16.', fix: 'Re-plan the range before building. Hybrid links cannot route overlapping prefixes.' },
    { t: 'VPN backup too small for a failover', symptom: 'ExpressRoute drops, VPN carries traffic, but apps time out.', cause: 'VpnGw1 (650 Mbps) cannot carry production load that normally uses a multi-Gbps circuit.', fix: 'Size the backup for the critical flows, throttle batch traffic, and test with realistic load.' },
    { t: 'Asymmetric routing', symptom: 'Connections hang or are reset by a stateful firewall after failover.', cause: 'Requests leave via ER while replies return via VPN (or the opposite) because preference is not mirrored.', fix: 'Set local preference and AS-path prepending consistently on both sides; check effective routes at both ends.' },
    { t: 'No hybrid DNS', symptom: 'On-prem apps cannot resolve Azure private endpoints; Azure VMs cannot resolve corp.contoso.com.', cause: 'Link works at IP level, but nobody built forwarders.', fix: 'DNS Private Resolver inbound and outbound endpoints with conditional forwarders on both sides.' },
    { t: 'Single circuit, single point of failure', symptom: 'A facility outage takes down all hybrid traffic although "we have redundancy".', cause: 'The two links of a circuit end in the same peering location.', fix: 'Two circuits in two peering locations (and different providers if possible), plus a VPN as a third path.' },
    { t: 'Forgetting the provider side', symptom: 'Circuit shows <i>Not provisioned</i> for weeks.', cause: 'The service key was never sent, or the provider lead time was not planned.', fix: 'Raise the order with the provider early. Treat ER as a procurement project with milestones.' },
    { t: 'Gateway SKU bottleneck', symptom: 'Throughput plateaus well below the circuit bandwidth.', cause: 'ExpressRoute gateway Standard (about 1 Gbps) or a small VPN SKU is the limit.', fix: 'Upgrade the gateway SKU or enable FastPath. Measure with iperf before and after.' },
    { t: 'Route limits and BGP surprises', symptom: 'Some prefixes disappear; BGP session flaps.', cause: 'Too many prefixes advertised from on-prem (limits apply) or default route advertised by mistake.', fix: 'Summarise prefixes, filter what you advertise, and never advertise 0.0.0.0/0 unless you intend to force-tunnel.' },
  ],

  checklist: [
    'IP plan agreed, no overlaps with on-prem, partners or other VNets.',
    'GatewaySubnet /27 or larger, nothing else in it; zone-redundant AZ SKUs for new gateways.',
    'BGP enabled on VPN and ExpressRoute; local preference and AS-path set so ER is preferred in both directions.',
    'VPN backup sized for critical traffic; active-active gateway; separate ISP if possible.',
    'ExpressRoute: two circuits in two peering locations if the link is business critical.',
    'Hybrid DNS: Private Resolver inbound and outbound endpoints with forwarders on both sides.',
    'Alerts: circuit availability, BitsIn/Out, BGP peer status, tunnel status, gateway CPU.',
    'Failover tested at least once and documented with measured recovery time.',
    'Shared keys stored in Key Vault; connection and gateways defined in Bicep/Terraform.',
  ],
  quiz: [
    { q: 'Which option gives predictable latency and avoids the public internet?', a: ['Point-to-site VPN', 'Site-to-site VPN', 'ExpressRoute', 'Hybrid Connections'], c: 2, why: 'ExpressRoute uses a private provider network, not the internet.' },
    { q: 'With both ExpressRoute and a VPN advertising the same prefix, which does Azure prefer?', a: ['VPN', 'ExpressRoute', 'Whichever is newest', 'Random'], c: 1, why: 'ExpressRoute routes are preferred over VPN for the same prefix length, which makes the VPN a natural backup.' },
    { q: 'You only need one web app to call one on-prem SOAP service. Cheapest fit?', a: ['ExpressRoute', 'Virtual WAN', 'Hybrid Connections', 'Second VNet'], c: 2, why: 'Hybrid Connections tunnel a single TCP endpoint over outbound 443 for about $10/month per listener.' },
    { q: 'Where must the VPN gateway be deployed?', a: ['Any subnet', 'A subnet named GatewaySubnet', 'Its own VNet only', 'The Bastion subnet'], c: 1, why: 'VPN and ExpressRoute gateways require a subnet literally named GatewaySubnet.' },
    { q: 'Why does a single ExpressRoute circuit not protect against a facility outage?', a: ['It has one link only', 'Both links end in the same peering location', 'BGP is not supported', 'It is metered'], c: 1, why: 'A circuit has two links for redundancy, but at one location. Use two circuits at two locations for site resilience.' },
    { q: 'On-prem PCs resolve a storage account to a public IP even though a private endpoint exists. Fix?', a: ['Open port 443', 'Conditional forwarder to the Azure DNS Private Resolver inbound IP', 'Raise ER bandwidth', 'Change VPN SKU'], c: 1, why: 'Hybrid DNS: on-prem DNS must forward the service zone to Azure so the private zone answers.' },
  ],
});
