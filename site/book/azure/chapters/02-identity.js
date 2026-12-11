BOOK.add({
  id: 'entra-id', part: 2, order: 1, icon: '🪪', minutes: 35,
  title: 'Microsoft Entra ID',
  tagline: 'Tenants, users, app registrations, OAuth2/OIDC tokens, Conditional Access and MFA.',
  summary: '<b>Microsoft Entra ID</b> (formerly Azure Active Directory) is the identity system behind Azure, Microsoft 365 and any app you connect to it. It proves <b>who</b> a user or app is and hands out short-lived <b>tokens</b> that APIs trust. Understand tokens, and most "403 / 401 / AADSTS" problems become easy.',
  analogy: 'Entra ID is the passport office. You show your identity (password, MFA) and receive a <b>passport page for one trip</b>: a token naming you, the country you may enter (audience) and what you may do there (scopes or roles). Border officers (APIs) never see your password; they just check the stamp, the expiry and the issuer.',
  points: [
    'A <b>tenant</b> is one Entra ID directory. Users, groups and app identities live in it. Azure subscriptions trust one tenant.',
    '<b>App registration</b> = the definition of an app (global, lives in its home tenant). <b>Enterprise application</b> = its <b>service principal</b>, the local identity in a tenant that gets permissions and assignments.',
    'Modern sign-in is <b>OpenID Connect</b> (who are you) on top of <b>OAuth 2.0</b> (what may this app do). Use <b>authorization code + PKCE</b> for users, <b>client credentials</b> for daemons.',
    'An <b>access token</b> is a signed JWT. The API checks <code>iss</code>, <code>aud</code> (audience), expiry, and the <code>scp</code> (user scopes) or <code>roles</code> (app roles) claims.',
    '<b>Conditional Access</b> (P1) turns signals (user, device, location, risk) into decisions: allow, require MFA, block. <b>MFA</b> everywhere is the single biggest security win.',
    '<b>Free vs P1 vs P2</b> is per user. Everyone gets sign-in; policies and risk features need paid licences, often only for the people they cover.',
  ],
  read: [
    { h: 'Tenant, users, groups and roles', p: `
      <p>Your <b>tenant</b> has a primary domain such as <code>contoso.onmicrosoft.com</code> and any custom domains you verify. Inside it:</p>
      <ul>
        <li><b>Users</b>: employees (members), partners (guests, B2B), and emergency "break-glass" admin accounts.</li>
        <li><b>Groups</b>: security groups for access, Microsoft 365 groups for collaboration. Assign access to <b>groups</b>, not people. Dynamic groups add users by rule (for example department = Finance; needs P1).</li>
        <li><b>Directory roles</b> (Entra roles) such as Global Administrator, User Administrator, Application Administrator manage the <i>directory</i>. They are separate from <b>Azure RBAC roles</b> that manage <i>resources</i> (next chapter). A Global Administrator can elevate themselves to manage all Azure subscriptions, so guard that role.</li>
        <li><b>Devices</b>: Entra joined, hybrid joined or registered; used by Conditional Access.</li>
      </ul>
      <p>Hybrid with on-premises Active Directory: <b>Entra Connect</b> (or Cloud Sync) copies users to the cloud; the password is synced as a hash, or users sign in through pass-through authentication or federation. Password hash sync is the simplest and most resilient option.</p>` },
    { h: 'App registrations vs enterprise applications', p: `
      <p>This pair confuses everyone at first.</p>
      <table><tr><th></th><th>App registration</th><th>Enterprise application (service principal)</th></tr>
      <tr><td>What</td><td>The <b>definition</b>: client ID, redirect URIs, API permissions, exposed scopes and app roles, credentials</td><td>The <b>instance</b> in a tenant: who is assigned, consent granted, sign-in logs, conditional access target</td></tr>
      <tr><td>Where</td><td>Home tenant only (one object)</td><td>Every tenant that uses the app (one per tenant)</td></tr>
      <tr><td>Created</td><td>When you register an app</td><td>Automatically with the registration in its home tenant; in other tenants when an admin or user consents</td></tr>
      <tr><td>You change here</td><td>Secrets/certificates, redirect URIs, permissions requested</td><td>"Assignment required?", users and groups, SSO, owners</td></tr></table>
      <p>When your app calls Microsoft Graph or your own API it asks for either <b>delegated permissions</b> (act on behalf of the signed-in user, shown as <code>scp</code>) or <b>application permissions</b> (the app acts as itself, shown as <code>roles</code>). Application permissions always need admin consent and should be as narrow as possible.</p>` },
    { h: 'OAuth 2.0 and OpenID Connect in plain words', p: `
      <ul>
        <li><b>OAuth 2.0</b> = delegated <i>authorisation</i>: "this app may call that API with these rights". Result: an <b>access token</b>.</li>
        <li><b>OpenID Connect (OIDC)</b> = <i>authentication</i> on top: "this person signed in". Result: an <b>ID token</b> for the app itself (never send ID tokens to APIs).</li>
        <li><b>Endpoints</b> (v2.0): <code>https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize</code> and <code>.../token</code>. Metadata and signing keys at <code>.well-known/openid-configuration</code>.</li>
      </ul>
      <table><tr><th>Flow</th><th>Use for</th><th>Key points</th></tr>
      <tr><td><b>Authorization code + PKCE</b></td><td>Web apps, SPAs, mobile and desktop apps with a user</td><td>Browser redirect to sign in; app receives a one-time <code>code</code> and swaps it for tokens. PKCE (a random verifier and its hash) protects the code from interception. SPAs must not use the old implicit flow.</td></tr>
      <tr><td><b>Client credentials</b></td><td>Daemons, background jobs, service to service</td><td>No user. The app sends client ID + secret/certificate (or a federated token) and the scope <code>api://&lt;api&gt;/.default</code>. Token carries <code>roles</code>.</td></tr>
      <tr><td><b>On-behalf-of</b></td><td>An API that calls another API as the user</td><td>Exchanges the incoming user token for a new one.</td></tr>
      <tr><td><b>Device code</b></td><td>CLI tools or devices with no browser</td><td>User enters a code on another device. Often blocked by Conditional Access in strict setups.</td></tr>
      <tr><td><b>Managed identity</b></td><td>Azure-hosted workloads</td><td>No secret at all. See the next chapter.</td></tr></table>` },
    { h: 'Reading a token', p: `
      <p>An access token is a signed JWT with three base64 parts. Decode one at a test tool (never a real production token on a public site). Important claims:</p>
      <table><tr><th>Claim</th><th>Meaning</th></tr>
      <tr><td><code>iss</code></td><td>Issuer: <code>https://login.microsoftonline.com/&lt;tenant-id&gt;/v2.0</code>. The API must trust only expected issuers.</td></tr>
      <tr><td><code>aud</code></td><td><b>Audience</b>: the API the token is for (for example <code>api://shop-api</code> or its client ID). An API must reject tokens with another audience.</td></tr>
      <tr><td><code>scp</code></td><td>Delegated scopes granted by the user, for example <code>orders.read orders.write</code>.</td></tr>
      <tr><td><code>roles</code></td><td>App roles assigned to the caller (users via assignment, apps via application permission).</td></tr>
      <tr><td><code>oid</code>, <code>sub</code>, <code>tid</code></td><td>Object ID of the user/app, stable subject, tenant ID.</td></tr>
      <tr><td><code>exp</code>, <code>nbf</code></td><td>Expiry and not-before. Access tokens live about 60–90 minutes; refresh tokens last longer.</td></tr>
      <tr><td><code>azp</code> / <code>appid</code></td><td>The client app that requested the token.</td></tr></table>
      <p class="note"><b>Validate on every call:</b> signature (using keys from the JWKS URI), issuer, audience, expiry, and then scope or role. Use a maintained library (MSAL, <code>Microsoft.Identity.Web</code>, App Service Authentication), never hand-written code.</p>` },
    { h: 'Conditional Access and MFA', p: `
      <p><b>Conditional Access (CA)</b> policies read: <i>who</i> (users/groups/roles), <i>what</i> (which app), <i>where</i> (location, IP ranges), <i>device</i> (compliant, joined), <i>risk</i> (sign-in or user risk, needs P2) and apply a control: block, require MFA, require compliant device, require a password change, limit session.</p>
      <ul>
        <li><b>Free tenants</b> get <b>security defaults</b>: MFA for admins and users, block legacy authentication. No tuning.</li>
        <li><b>P1</b> gives custom CA policies, which you should build as: (1) MFA for all admins, (2) MFA for all users, (3) block legacy authentication, (4) require compliant or joined devices for sensitive apps, (5) restrict by country.</li>
        <li>Always keep <b>two emergency access accounts</b> excluded from CA, with long random passwords stored offline, and alert when they sign in.</li>
        <li>Roll out in <b>report-only</b> mode first. Check sign-in logs for the impact.</li>
        <li>Prefer phishing-resistant methods: Microsoft Authenticator number matching, FIDO2 keys, passkeys, Windows Hello.</li>
        <li>Workload identities (apps) are not covered by user MFA; CA for workload identities needs a separate licence.</li>
      </ul>` },
    { h: 'External users: B2B and External ID', p: `
      <ul>
        <li><b>B2B guests</b>: invite a partner by email; they sign in with their own organisation identity and appear as a guest in your tenant. Good for vendors, auditors, contractors. Control with CA and access reviews.</li>
        <li><b>Microsoft Entra External ID</b>: for customers and citizens (consumer-style sign-up and sign-in, social logins, custom branding) in a separate external tenant. The pricing is monthly active users, with a generous free tier (about the first 50,000 MAU).</li>
        <li><b>Cross-tenant access settings</b> decide which other tenants you trust for MFA and device claims.</li>
      </ul>` },
    { h: 'Licensing in one table', p: `
      <table><tr><th>Edition</th><th>Roughly</th><th>You get</th></tr>
      <tr><td><b>Free</b></td><td>$0 (with Azure / M365 subscription)</td><td>Users, groups, SSO to apps, security defaults, app registrations, managed identities</td></tr>
      <tr><td><b>P1</b></td><td>about $6 per user per month</td><td>Conditional Access, dynamic groups, self-service password reset with writeback, hybrid features, group-based licensing, App Proxy</td></tr>
      <tr><td><b>P2</b></td><td>about $9 per user per month</td><td>P1 + Identity Protection (risk-based CA), Privileged Identity Management (PIM), access reviews, entitlement management</td></tr></table>
      <p>Licence only the people the feature applies to. For example, PIM licences are needed for users who are <i>eligible</i> for roles, not for everyone. Verify current prices and bundles (many companies already own P1 inside Microsoft 365 E3/Business Premium).</p>` },
  ],
  terms: [
    ['Tenant', 'One Entra ID directory with its own users, groups, apps and settings. Identified by a tenant ID and a domain.'],
    ['Security group', 'A group of users, devices or apps used to assign access in one place.'],
    ['App registration', 'The global definition of an application: client ID, redirect URIs, credentials, permissions.'],
    ['Enterprise application', 'The service principal (local instance) of an app in a tenant, where assignments and consent live.'],
    ['Service principal', 'The identity an application uses inside a tenant. Roles and permissions are granted to it.'],
    ['Client ID / Application ID', 'The public GUID of an app registration.'],
    ['Redirect URI', 'The exact URL where Entra ID sends the browser back with the code. Must match what is registered.'],
    ['Access token', 'A short-lived signed JWT that an API accepts as proof of authorisation.'],
    ['ID token', 'A JWT telling an app who signed in. Meant for the client, not for APIs.'],
    ['Refresh token', 'A longer-lived token used to get new access tokens without another sign-in.'],
    ['Audience (aud)', 'The API a token is intended for. APIs reject tokens with a different audience.'],
    ['Scope (scp)', 'A delegated permission claim, such as <code>orders.read</code>.'],
    ['App role (roles)', 'A permission claim for apps or role-assigned users, such as <code>Orders.Process</code>.'],
    ['PKCE', 'Proof Key for Code Exchange: protects the authorization code flow for public clients.'],
    ['Conditional Access', 'Policy engine that decides allow / MFA / block from sign-in signals. Needs P1.'],
    ['Break-glass account', 'An emergency admin account excluded from Conditional Access, used only if normal admin sign-in is impossible.'],
  ],
  links: [
    ['What is Microsoft Entra ID?', 'https://learn.microsoft.com/entra/fundamentals/whatis'],
    ['Application and service principal objects', 'https://learn.microsoft.com/entra/identity-platform/app-objects-and-service-principals'],
    ['OAuth 2.0 authorization code flow', 'https://learn.microsoft.com/entra/identity-platform/v2-oauth2-auth-code-flow'],
    ['OAuth 2.0 client credentials flow', 'https://learn.microsoft.com/entra/identity-platform/v2-oauth2-client-creds-grant-flow'],
    ['Access token claims reference', 'https://learn.microsoft.com/entra/identity-platform/access-token-claims-reference'],
    ['Conditional Access overview', 'https://learn.microsoft.com/entra/identity/conditional-access/overview'],
    ['Microsoft Entra External ID', 'https://learn.microsoft.com/entra/external-id/external-identities-overview'],
  ],

  arch: [
    {
      id: 'signin', title: 'User signs in, web app calls an API', vb: [360, 470],
      desc: 'A user opens a web app. The app redirects to Entra ID (with MFA and Conditional Access), gets a code, exchanges it for a token, and calls the API with that token as a Bearer header. The API validates the token and reads the database.',
      normal: 'Normal day: users sign in, tokens flow to the API, data is returned.',
      zones: [
        { label: 'Microsoft Entra ID', x: 8, y: 86, w: 344, h: 76, tone: 'sec' },
        { label: 'Your app in Azure', x: 8, y: 172, w: 344, h: 290, tone: 'net' },
      ],
      nodes: [
        { id: 'user', label: 'User browser', sub: 'person + phone', icon: '🧑', x: 180, y: 42, kind: 'source', rate: 1,
          info: { what: 'A person using a browser or mobile app.', how: ['Is redirected to the sign-in page', 'Completes MFA when policy requires it'], breaks: ['Cookies blocked or a redirect URI mismatch'] } },
        { id: 'entra', label: 'Entra ID', sub: 'authorize + token', icon: '🪪', x: 90, y: 125, kind: 'sec', conc: 12, cap: 20,
          info: { what: 'Authenticates the user, asks for consent, issues an authorization code and then tokens.', how: ['<code>/authorize</code> with <code>code_challenge</code> (PKCE)', '<code>/token</code> swaps code + verifier for tokens'], cost: 'Free for sign-in; Conditional Access needs P1 per user.', breaks: ['Rare service incident (check Azure status)', 'AADSTS50011 redirect URI mismatch'], see: 'entra-id' } },
        { id: 'ca', label: 'Cond. Access', sub: 'MFA · device · geo', icon: '🛡️', x: 270, y: 125, kind: 'sec', conc: 12, cap: 20,
          info: { what: 'Policies evaluated during sign-in. Result: allow, require MFA, or block.', how: ['Report-only mode to test', 'Break-glass accounts excluded'], cost: 'P1 per user covered.', breaks: ['Blocking policy catches a service account or a country the team travels to', 'Compliant-device rule locks out BYOD'] } },
        { id: 'web', label: 'Web app', sub: 'App Service', icon: '🌐', x: 180, y: 215, conc: 3, cap: 4, maxWait: 4,
          info: { what: 'Receives the code, redeems it (confidential client) and keeps the session. Calls the API with the access token.', how: ['App Service Authentication ("Easy Auth") can do this without code', 'Tokens cached by MSAL'], breaks: ['Wrong tenant or client secret expired'], see: 'app-service' } },
        { id: 'api', label: 'Orders API', sub: 'validates JWT', icon: '🔌', x: 180, y: 295, conc: 8, cap: 12,
          info: { what: 'Validates the Bearer token on each call: signature, issuer, audience, expiry, then scope or role.', how: ['Audience must equal this API', 'Checks <code>scp</code> contains <code>orders.read</code>'], breaks: ['401: bad, expired or wrong-audience token', '403: valid token but missing scope or role'] } },
        { id: 'db', label: 'Database', sub: 'orders data', icon: '🗄️', x: 180, y: 375, kind: 'store', conc: 10, cap: 20,
          info: { what: 'The API reads data using its own managed identity, not the user\'s token.' } },
      ],
      links: [
        { from: 'user', to: 'entra', label: '/authorize', sync: true },
        { from: 'entra', to: 'ca', label: 'policy check', sync: true },
        { from: 'ca', to: 'web', label: 'code → tokens', sync: true, bend: -20 },
        { from: 'web', to: 'api', label: 'Bearer token', sync: true },
        { from: 'api', to: 'db', label: 'query', sync: true },
      ],
      scenarios: [
        { id: 'entradown', label: 'Entra unavailable', down: ['entra'], desc: '<b>The sign-in service cannot be reached.</b> New sign-ins fail at the first hop. Users who already have a valid session or token may keep working until they expire, which is why short-lived tokens plus caching matter.' },
        { id: 'cablock', label: 'CA blocks sign-in', down: ['ca'], desc: '<b>A Conditional Access policy blocks the request</b> (for example sign-in from a blocked country or a non-compliant device). Nothing reaches the app. Check <b>Sign-in logs → Conditional Access</b> to see which policy applied.' },
        { id: 'apibad', label: 'API rejects token', down: ['api'], desc: '<b>The API returns 401/403</b> (wrong audience, expired token, missing scope). The web app gets the failure, nothing reaches the database. Decode the token and compare <code>aud</code> and <code>scp</code>.' },
        { id: 'morning', label: 'Monday 9 am ×5', load: 5, desc: '<b>Everyone signs in at once.</b> Entra scales, but the single web app instance becomes the bottleneck: it is full, so some sign-in requests are rejected (red) instead of waiting. Scale out the web app before known peaks. Tokens are cached, so steady-state load is much lower than the sign-in peak.' },
      ],
    },
    {
      id: 'daemon', title: 'Background job with client credentials', vb: [360, 440],
      desc: 'A nightly job has no user. It proves itself to Entra ID with a client secret or certificate, receives a token that carries app roles, and calls the API. Try the expired-secret scenario.',
      normal: 'Normal day: the job gets a token and the API accepts it.',
      zones: [{ label: 'Azure', x: 8, y: 160, w: 344, h: 270, tone: 'net' }],
      nodes: [
        { id: 'job', label: 'Nightly job', sub: 'daemon / Function', icon: '⏰', x: 180, y: 42, kind: 'source', rate: 0.8,
          info: { what: 'A scheduled process with no user. Needs an identity of its own.', how: ['Best: managed identity (no secret)', 'Else: certificate, then secret'] } },
        { id: 'cred', label: 'Secret / cert', sub: 'expires!', icon: '🔑', x: 180, y: 118, kind: 'ext', conc: 10, cap: 20,
          info: { what: 'The credential the job presents. A client secret is valid for at most 24 months and silently expires.', how: ['Store in Key Vault', 'Alert 30 days before expiry'], breaks: ['Expired secret: <code>AADSTS7000222 invalid client secret</code>, job fails at 02:00 on a Sunday'], see: 'key-vault' } },
        { id: 'entra', label: 'Entra ID', sub: '/token endpoint', icon: '🪪', x: 180, y: 205, kind: 'sec', conc: 12, cap: 20,
          info: { what: 'Checks the credential, then issues a token for the scope <code>api://orders/.default</code> that carries the app\'s <code>roles</code>.' } },
        { id: 'api', label: 'Orders API', sub: 'checks roles claim', icon: '🔌', x: 180, y: 290, conc: 8, cap: 12,
          info: { what: 'Accepts the call only if <code>roles</code> contains the required app role (for example <code>Orders.Process</code>).', breaks: ['403 when the app role was never assigned or admin consent is missing'] } },
        { id: 'db', label: 'Orders DB', sub: 'batch updates', icon: '🗄️', x: 180, y: 370, kind: 'store', conc: 10, cap: 20, info: { what: 'Data store updated by the job.' } },
      ],
      links: [
        { from: 'job', to: 'cred', label: 'load credential', sync: true },
        { from: 'cred', to: 'entra', label: 'POST /token', sync: true },
        { from: 'entra', to: 'api', label: 'Bearer token', sync: true },
        { from: 'api', to: 'db', sync: true },
      ],
      scenarios: [
        { id: 'expired', label: 'Secret expired', down: ['cred'], desc: '<b>The client secret has expired.</b> The token request is rejected, so the job never reaches the API. Everything else is healthy, which is why this is such a common weekend page. Use certificates or managed identity, and alert on expiry.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is unavailable.</b> The token step works (Entra is fine) but the call fails. Look at which hop fails to know whose problem it is.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Sign in and call an API (auth code + PKCE)', diagram: 'signin',
      steps: [
        { t: 'The user opens the web app', links: ['user>entra'], d: '<p>The app sees no session and redirects the browser to <code>/authorize?client_id=...&amp;response_type=code&amp;scope=openid api://orders/orders.read&amp;redirect_uri=...&amp;code_challenge=...&amp;state=...</code>. The <code>code_challenge</code> is the hash of a random secret the app keeps (PKCE).</p>' },
        { t: 'Entra ID signs the user in', nodes: ['entra'], d: '<p>Entra shows the sign-in page, checks the password (or passkey), and <b>asks for consent</b> the first time if the app needs delegated permissions that are not yet granted.</p>' },
        { t: 'Conditional Access decides', links: ['entra>ca'], d: '<p>Policies are evaluated: is MFA required? is the device compliant? is the location allowed? The user completes MFA or is blocked.</p>', tip: 'Test every new policy in <b>report-only</b> mode first.' },
        { t: 'Browser returns with a code', links: ['ca>web'], d: '<p>Entra redirects to the exact <code>redirect_uri</code> with a short-lived <b>authorization code</b>. The code alone is useless without the PKCE verifier.</p>', warn: 'A redirect URI that does not match the registration exactly gives AADSTS50011.' },
        { t: 'The app redeems the code for tokens', nodes: ['web', 'entra'], d: '<p>The web app POSTs the code, the PKCE verifier (and its client secret or certificate if it is a confidential client) to <code>/token</code>. It receives an <b>ID token</b>, an <b>access token</b> for the API and a <b>refresh token</b>.</p>' },
        { t: 'The app calls the API', links: ['web>api'], d: '<p><code>GET /orders</code> with <code>Authorization: Bearer eyJ...</code>. The access token has <code>aud = api://orders</code> and <code>scp = orders.read</code>.</p>' },
        { t: 'The API validates the token', nodes: ['api'], d: '<p>The API downloads the signing keys once (cached), verifies the signature, issuer, audience and expiry, then checks <code>scp</code>. Failure of the first checks gives <b>401</b>; a valid token without the right scope gives <b>403</b>.</p>' },
        { t: 'Data returned', links: ['api>db'], d: '<p>The API queries the database (using its own identity) and returns JSON. When the access token expires, the app silently uses the refresh token to get a new one.</p>' },
      ],
    },
    {
      title: 'Service to service: client credentials', diagram: 'daemon',
      steps: [
        { t: 'The job loads its credential', links: ['job>cred'], d: '<p>Secret or certificate from Key Vault (or a federated token). Certificates are stronger than secrets and can be rotated without code changes.</p>' },
        { t: 'Request a token', links: ['cred>entra'], d: '<p><code>POST /oauth2/v2.0/token</code> with <code>grant_type=client_credentials</code>, <code>client_id</code>, the secret or a signed assertion, and <code>scope=api://orders/.default</code>.</p>', warn: 'An expired secret fails here with AADSTS7000222.' },
        { t: 'Token carries roles, not scopes', links: ['entra>api'], d: '<p>There is no user, so the token has a <code>roles</code> claim with the application permissions that an admin granted. The job sends it as Bearer.</p>' },
        { t: 'API checks the role', nodes: ['api'], d: '<p>The API verifies the token, then requires <code>roles</code> to contain <code>Orders.Process</code>. Wrong or missing role: 403.</p>' },
        { t: 'Work is done', links: ['api>db'], d: '<p>Updates are written. The token is cached by the library until shortly before expiry, so the job does not call <code>/token</code> for every request.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Which credential for which caller? Prefer the option with <b>no secret to leak or expire</b>.',
    cols: ['', 'Managed identity', 'Workload identity federation', 'Certificate', 'Client secret'],
    rows: [
      ['Secret to store', 'None', 'None', 'Private key (Key Vault)', 'Yes, text secret'],
      ['Works from', 'Azure resources only', 'GitHub, Kubernetes, other OIDC IdPs', 'Anywhere', 'Anywhere'],
      ['Expiry risk', 'None', 'None', 'Cert expiry (rotate)', 'Max 24 months, often forgotten'],
      ['Setup effort', 'Low', 'Medium', 'Medium', 'Lowest'],
      ['Leak impact', 'Low (cannot be copied out)', 'Low', 'Medium', 'High'],
      ['Best for', 'Apps running in Azure', 'CI/CD and external workloads', 'On-prem daemons', 'Quick tests only'],
    ],
    best: [
      { name: 'Managed identity', when: 'The caller runs in Azure (App Service, Functions, VM, Container Apps). Default choice.' },
      { name: 'Workload identity federation', when: 'CI/CD (GitHub Actions, Azure DevOps) or Kubernetes calling Azure without secrets.' },
      { name: 'Certificate', when: 'On-premises or third-party daemons that must hold their own credential.' },
      { name: 'Client secret', when: 'Local dev or a short proof of concept; set a short expiry and alert on it.' },
    ],
  },
  decide: {
    title: 'Which OAuth flow?', start: 'q1',
    nodes: {
      q1: { q: 'Is there a signed-in user involved?', a: [['Yes', 'q2'], ['No, background or service to service', 'q4']] },
      q2: { q: 'Can the app show a browser (web, SPA, mobile, desktop)?', a: [['Yes', 'rCode'], ['No (CLI, device without browser)', 'rDevice']] },
      q4: { q: 'Does the caller run on Azure?', a: [['Yes', 'rMI'], ['No', 'q5']] },
      q5: { q: 'Is it CI/CD or Kubernetes with an OIDC issuer?', a: [['Yes', 'rFed'], ['No', 'rCert']] },
      rCode: { r: 'Authorization code + PKCE (MSAL)', why: 'The standard for user sign-in. Never use implicit flow.' },
      rDevice: { r: 'Device code flow', why: 'For tools with no browser. Expect Conditional Access to restrict it.' },
      rMI: { r: 'Managed identity + client credentials under the hood', why: 'No secret to store or rotate.' },
      rFed: { r: 'Workload identity federation', why: 'The external system presents its own OIDC token and gets an Entra token.' },
      rCert: { r: 'Client credentials with a certificate', why: 'Stronger than a secret; keep the key in a vault or HSM.' },
    },
  },

  cost: {
    intro: 'Entra ID is priced <b>per user per month</b> (about, list price). Enter your numbers: total users, and how many are admins or in sensitive groups that need Conditional Access and PIM.',
    inputs: [
      { id: 'users', label: 'Total users', min: 10, max: 20000, val: 200, log: true, unit: 'users' },
      { id: 'admins', label: 'Admins / privileged users', min: 1, max: 500, val: 10, unit: 'users' },
      { id: 'ext', label: 'Customer sign-ins (External ID) active per month', min: 0, max: 500000, val: 20000, unit: 'MAU' },
    ],
    plans: [
      { name: 'Free + security defaults', noBest: true, note: 'baseline MFA only, no custom policies', items: [
        { label: 'Entra ID Free', unit: 'user', price: 0, qty: v => v.users },
      ] },
      { name: 'P1 for everyone', note: 'Conditional Access for all', items: [
        { label: 'Entra ID P1', note: 'about $6 per user per month', unit: 'user-month', price: 6, qty: v => v.users },
      ] },
      { name: 'P1 for all + P2 for admins', note: 'adds PIM and risk for privileged accounts', items: [
        { label: 'Entra ID P1', unit: 'user-month', price: 6, qty: v => v.users - v.admins },
        { label: 'Entra ID P2 (admins)', note: 'about $9', unit: 'user-month', price: 9, qty: v => v.admins },
      ] },
      { name: 'P1 only where needed', note: 'admins and a few apps; rest on Free', items: [
        { label: 'Entra ID P1 (admins only)', unit: 'user-month', price: 6, qty: v => v.admins },
      ] },
    ],
    tips: [
      'Do not forget the customer side: External ID is billed by monthly active users, with the first ~50,000 MAU free (check the current pricing page).',
      'P1 is included in Microsoft 365 Business Premium and E3; P2 in E5. Check what you already own before buying.',
      'Managed identities, app registrations and service principals cost nothing.',
      'Use group-based licensing so leavers automatically release licences.',
      'Security defaults give free MFA. Move to Conditional Access when you need exceptions or device rules.',
    ],
  },

  build: {
    intro: 'Register an API and a client app, expose a scope, request it, and decode the token to check <code>aud</code> and <code>scp</code>. Then create a minimal Conditional Access policy in report-only mode.',
    arch: 'App registration <code>shop-api</code> exposes scope <code>orders.read</code>. App registration <code>shop-web</code> asks for it. You test with the CLI and read the claims.',
    steps: [
      { t: 'Register the API and expose a scope', d: 'The API registration defines the audience and the scopes callers can request.',
        portal: '1. <b>Entra ID → App registrations → New registration</b>: name <code>shop-api</code>, single tenant.\n2. <b>Expose an API</b> → Set Application ID URI (default <code>api://&lt;client-id&gt;</code>).\n3. <b>Add a scope</b>: <code>orders.read</code>, who can consent: Admins and users.\n4. <b>App roles</b> → create role <code>Orders.Process</code> for allowed member types: Applications.',
        cli: 'az ad app create --display-name shop-api --sign-in-audience AzureADMyOrg\nAPI_ID=$(az ad app list --display-name shop-api --query "[0].appId" -o tsv)\naz ad app update --id $API_ID --identifier-uris api://$API_ID\naz ad sp create --id $API_ID' },
      { t: 'Register the web client and grant permission', d: 'The client asks for the scope. Add the redirect URI exactly as the app uses it.',
        portal: '1. <b>New registration</b>: <code>shop-web</code>, platform <b>Web</b>, redirect URI <code>https://app-shop-web-prod.azurewebsites.net/.auth/login/aad/callback</code>.\n2. <b>API permissions → Add → My APIs → shop-api → Delegated → orders.read</b>.\n3. <b>Grant admin consent</b> if required.\n4. <b>Certificates &amp; secrets</b>: prefer a certificate; if you add a secret, choose a short expiry (6 months) and set a reminder.',
        cli: 'az ad app create --display-name shop-web --web-redirect-uris https://app-shop-web-prod.azurewebsites.net/.auth/login/aad/callback\nWEB_ID=$(az ad app list --display-name shop-web --query "[0].appId" -o tsv)\naz ad sp create --id $WEB_ID' },
      { t: 'Get a token and read its claims', d: 'Use the CLI to ask for a token for the API, then decode only the payload locally.',
        cli: 'TOKEN=$(az account get-access-token --scope api://$API_ID/.default --query accessToken -o tsv)\n# decode payload locally (do not paste real tokens into websites)\necho $TOKEN | cut -d. -f2 | base64 -d 2>/dev/null | python3 -m json.tool | head -30\n# check: aud, iss, scp / roles, exp',
        code: '// API side (ASP.NET Core): validate the token\n// builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)\n//     .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));\n// appsettings: { "AzureAd": { "Instance": "https://login.microsoftonline.com/", "TenantId": "<tenant-id>", "ClientId": "<shop-api client id>", "Audience": "api://<shop-api client id>" } }\n// [Authorize] + [RequiredScope("orders.read")] on the controller\n// For app-only callers: [Authorize(Roles = "Orders.Process")]' },
      { t: 'Require MFA for admins in report-only mode', d: 'Needs P1. Report-only shows who would have been affected without blocking anyone.',
        portal: '1. <b>Entra ID → Protection → Conditional Access → Create new policy</b>.\n2. Users: <b>Directory roles</b> (Global Administrator, etc.). Exclude your two break-glass accounts.\n3. Target resources: <b>All cloud apps</b>.\n4. Grant: <b>Require authentication strength: multifactor</b> (or Require MFA).\n5. Enable policy: <b>Report-only</b>. After a week of clean logs switch to <b>On</b>.' },
      { t: 'Alert before secrets expire', d: 'List credentials that will expire in the next 60 days so nobody gets a Sunday call.',
        cli: 'az ad app list --all --query "[].{name:displayName, id:appId, secrets:passwordCredentials[].endDateTime}" -o json\n# schedule this and alert on any date within 60 days; or use Entra "App registrations -> Certificates & secrets" insights' },
    ],
    verify: [
      'The decoded token has <code>aud</code> equal to the API, and <code>scp</code> or <code>roles</code> with the expected value.',
      'Calling the API with a token for another audience returns 401.',
      'The report-only policy shows up in sign-in logs with result "Report-only: success / failure".',
    ],
  },

  pitfalls: [
    { t: 'AADSTS50011 redirect URI mismatch', symptom: 'Sign-in fails right after the login page.', cause: 'The reply URL in the registration differs from what the app sends (http vs https, trailing slash, port, path).', fix: 'Copy the exact URL from the error message into the registration.' },
    { t: 'Client secret expired', symptom: 'Job or app suddenly fails with AADSTS7000222.', cause: 'Secrets expire (max 24 months) and nobody tracked them.', fix: 'Use managed identity or certificates; otherwise alert 30–60 days ahead and rotate with two overlapping secrets.' },
    { t: 'Using the ID token as an API credential', symptom: 'API accepts it in dev and breaks later, or leaks user data.', cause: 'ID tokens are for the client and have the wrong audience.', fix: 'Send access tokens only. Validate <code>aud</code>.' },
    { t: 'API does not check audience or scope', symptom: 'Any valid token from the tenant is accepted.', cause: 'Only the signature was validated.', fix: 'Validate issuer, audience and then <code>scp</code>/<code>roles</code>; use <code>[RequiredScope]</code> or Easy Auth.' },
    { t: 'Admin consent missing for application permissions', symptom: '403 or "insufficient privileges" from Graph or your API.', cause: 'The app role was requested but never granted.', fix: 'Grant admin consent on the enterprise app (or assign the app role) and request a new token.' },
    { t: 'Conditional Access locks everyone out', symptom: 'Nobody can sign in after a policy is switched on.', cause: 'Policy applied to all users with no exclusion and no report-only test.', fix: 'Two break-glass accounts, report-only first, then roll out per group.' },
    { t: 'Guests with too much access', symptom: 'Ex-contractor still reads data months later.', cause: 'B2B guests were never reviewed.', fix: 'Access reviews (P2), expiration on guest access, and group-based assignment.' },
    { t: 'Token cached with old claims', symptom: 'New role does not appear for a few minutes or hours.', cause: 'Tokens are valid until they expire; roles are baked in.', fix: 'Wait for expiry or request a new token; design for eventual consistency.' },
  ],

  checklist: [
    'MFA required for all admins, then all users (security defaults or Conditional Access).',
    'Two break-glass accounts, excluded from CA, monitored and tested.',
    'Legacy authentication blocked.',
    'Apps use managed identity or workload identity federation instead of secrets wherever possible.',
    'Every remaining secret has an owner, a short expiry and an alert.',
    'APIs validate issuer, audience, expiry and scope/role with a standard library.',
    'Admin consent is limited to reviewed permissions; "users can consent to apps" restricted.',
    'Guest access reviewed on a schedule; sign-in and audit logs sent to Log Analytics.',
  ],
  quiz: [
    { q: 'Which object lives in every tenant that uses an app and holds assignments and consent?', a: ['App registration', 'Enterprise application (service principal)', 'Management group', 'Resource provider'], c: 1, why: 'The app registration is global; the service principal is the local instance.' },
    { q: 'Which flow should a browser-based single-page app use?', a: ['Implicit', 'Client credentials', 'Authorization code with PKCE', 'Resource owner password'], c: 2, why: 'Code + PKCE is the recommended flow for public clients.' },
    { q: 'A valid token reaches your API but lacks the right scope. Which status code?', a: ['401', '403', '404', '429'], c: 1, why: '401 = not authenticated (bad token); 403 = authenticated but not allowed.' },
    { q: 'Which claim says which API the token is meant for?', a: ['iss', 'aud', 'oid', 'tid'], c: 1, why: 'Audience (aud). APIs must reject tokens meant for something else.' },
    { q: 'A nightly job fails with AADSTS7000222. Most likely cause?', a: ['Entra outage', 'The client secret expired', 'MFA is required', 'Region pair issue'], c: 1, why: 'That error code is an invalid/expired client secret.' },
    { q: 'Which licence do you need for custom Conditional Access policies?', a: ['Free', 'P1', 'Only P2', 'None, it is included in Azure'], c: 1, why: 'Conditional Access requires Entra ID P1 (P2 adds risk-based policies).' },
    { q: 'What is the safest way for an Azure Function to call a Key Vault?', a: ['Client secret in app settings', 'Managed identity', 'Account key', 'Hard-coded password'], c: 1, why: 'No secret to leak or expire.' },
  ],
});

BOOK.add({
  id: 'rbac-mi', part: 2, order: 2, icon: '🔐', minutes: 35,
  title: 'RBAC, managed identities and PIM',
  tagline: 'Who may do what at which scope: roles, assignments, passwordless identities and just-in-time access.',
  summary: '<b>Azure RBAC</b> answers "who can do what, where": a <i>principal</i> gets a <i>role</i> at a <i>scope</i>. <b>Managed identities</b> give your apps an identity with <b>no password or secret</b> to store. <b>PIM</b> makes powerful roles temporary. Together they are the modern, secret-free way to secure Azure.',
  analogy: 'RBAC is a building key system. A <b>role</b> is a type of key card (cleaner, manager, security), a <b>scope</b> is which floors it opens, and the <b>assignment</b> hands the card to a person. A <b>managed identity</b> is a robot whose badge is issued and renewed by the building itself, so nobody ever holds a copy to lose. <b>PIM</b> is the sign-out desk: you borrow the master key for two hours, with a reason, and it is returned automatically.',
  points: [
    'A <b>role assignment</b> = <b>principal</b> (user, group, service principal, managed identity) + <b>role definition</b> + <b>scope</b> (management group, subscription, resource group or resource).',
    'Assignments are <b>inherited downwards</b> and are <b>additive</b>. There is no "deny" you write yourself; remove the assignment instead.',
    'Control-plane roles (Owner, Contributor, Reader) do <b>not</b> give data access. Use data roles such as <i>Storage Blob Data Reader</i>, <i>Key Vault Secrets User</i>, <i>Azure Service Bus Data Sender</i>.',
    '<b>Managed identity</b>: system-assigned (tied to one resource) or user-assigned (separate, reusable). Azure rotates the credential for you.',
    '<b>Workload identity federation</b> lets GitHub Actions, Kubernetes and others get Azure tokens without any stored secret.',
    '<b>PIM</b> (Entra ID P2) turns permanent admin roles into <b>eligible</b> ones: activate with MFA, reason and expiry; everything is audited.',
  ],
  read: [
    { h: 'The RBAC model', p: `
      <p>Every role assignment has three parts:</p>
      <ul>
        <li><b>Who</b>: security principal. Prefer <b>groups</b> for people and <b>managed identities</b> for apps.</li>
        <li><b>What</b>: role definition, a list of allowed <code>actions</code> (control plane) and <code>dataActions</code> (data plane), minus <code>notActions</code>.</li>
        <li><b>Where</b>: scope. The narrower, the safer. Scope path example: <code>/subscriptions/&lt;id&gt;/resourceGroups/rg-shop-prod/providers/Microsoft.KeyVault/vaults/kv-shop-prod-01</code>.</li>
      </ul>
      <p>Effective permission = union of all assignments from the resource upwards. If a person is Reader on the subscription and Contributor on one resource group, they can write in that group only.</p>
      <table><tr><th>Built-in role</th><th>Can</th></tr>
      <tr><td><b>Owner</b></td><td>Everything, including granting access to others</td></tr>
      <tr><td><b>Contributor</b></td><td>Create and manage resources, but not grant access</td></tr>
      <tr><td><b>Reader</b></td><td>View everything, change nothing</td></tr>
      <tr><td><b>User Access Administrator</b> / <b>Role Based Access Control Administrator</b></td><td>Manage role assignments only (the second can be limited by conditions, for example "may only assign these roles")</td></tr>
      <tr><td><b>Storage Blob Data Reader / Contributor</b></td><td>Read / read-write-delete blobs (data plane)</td></tr>
      <tr><td><b>Key Vault Secrets User / Officer</b></td><td>Read secret values / manage secrets (vault in RBAC mode)</td></tr>
      <tr><td><b>Azure Service Bus Data Sender / Receiver</b></td><td>Send / receive messages</td></tr>
      <tr><td><b>Monitoring Reader</b>, <b>Log Analytics Reader</b>, <b>Cost Management Reader</b></td><td>Narrow read roles for ops and finance</td></tr></table>
      <p>There are hundreds of built-in roles. Search for a service-specific one before you reach for Contributor. Make a <b>custom role</b> only if no built-in fits.</p>` },
    { h: 'Azure roles vs Entra roles', p: `
      <p>Two separate systems, both called "roles":</p>
      <table><tr><th></th><th>Azure RBAC roles</th><th>Entra roles</th></tr>
      <tr><td>Manage</td><td>Azure resources</td><td>The directory: users, groups, apps, Conditional Access</td></tr>
      <tr><td>Scope</td><td>Management group, subscription, group, resource</td><td>Tenant, or administrative unit</td></tr>
      <tr><td>Examples</td><td>Contributor, Storage Blob Data Reader</td><td>Global Administrator, User Administrator, Application Administrator</td></tr></table>
      <p>A Global Administrator is not automatically an Azure Owner, but can <b>elevate access</b> to become one on every subscription. Treat Global Administrator as the most sensitive role you have.</p>` },
    { h: 'Managed identities', p: `
      <p>A managed identity is a service principal that Azure creates and whose credential Azure holds and rotates. Your code never sees a password.</p>
      <table><tr><th></th><th>System-assigned</th><th>User-assigned</th></tr>
      <tr><td>Created</td><td>With a switch on the resource</td><td>As a standalone resource</td></tr>
      <tr><td>Life cycle</td><td>Deleted with the resource</td><td>Independent; survives resource deletion</td></tr>
      <tr><td>Sharing</td><td>One resource only</td><td>Attach to many resources</td></tr>
      <tr><td>Use when</td><td>Simple, one app = one identity</td><td>Many instances need the same access, blue/green slots, or you want to pre-grant roles before the app exists</td></tr></table>
      <p><b>How an app gets a token:</b> the code asks a local endpoint. On a VM that is the <b>Instance Metadata Service (IMDS)</b> at <code>http://169.254.169.254/metadata/identity/oauth2/token?api-version=2018-02-01&amp;resource=https://vault.azure.net</code> with header <code>Metadata: true</code>. On App Service and Functions the platform exposes <code>IDENTITY_ENDPOINT</code> and <code>IDENTITY_HEADER</code>. Libraries hide this: <code>DefaultAzureCredential</code> (Azure.Identity, azure-identity) tries environment, workload identity, managed identity, then developer tools like <code>az login</code>, so the same code runs on your laptop and in Azure.</p>
      <p>The platform calls Entra ID for you, returns an access token (cached by the platform, usually valid about 24 hours for managed identity tokens), and the service you call checks RBAC on the identity.</p>
      <p class="note">Managed identity cannot be used from outside Azure. Role assignment changes can take several minutes, and a cached token keeps its old roles until it expires, so a just-added role may "not work yet".</p>` },
    { h: 'Service principals with secrets, and why to avoid them', p: `
      <p>Before managed identities, apps used a <b>service principal with a client secret or certificate</b>. It still has uses (on-premises apps, tools outside Azure) but it brings secrets that must be stored, rotated and can leak. Real incidents are almost always "a secret in a repo, a config file, or an expired secret at night".</p>
      <ul>
        <li>Prefer <b>managed identity</b> inside Azure.</li>
        <li>Prefer <b>workload identity federation</b> for CI/CD and Kubernetes.</li>
        <li>If you must have a secret: certificate over secret, store in Key Vault, expiry 6–12 months, alert at 30 days, overlap two credentials during rotation, one service principal per app.</li>
      </ul>` },
    { h: 'Workload identity federation (GitHub, Kubernetes)', p: `
      <p>Instead of storing a secret, you tell Entra ID: "trust tokens issued by <b>this</b> OIDC provider for <b>this</b> subject". The external system presents its own short-lived token and Entra swaps it for an Azure token.</p>
      <p>For GitHub Actions, create a <b>federated credential</b> on an app registration (or user-assigned identity) with:</p>
      <ul>
        <li>Issuer: <code>https://token.actions.githubusercontent.com</code></li>
        <li>Subject: <code>repo:contoso/shop:ref:refs/heads/main</code> (or <code>environment:prod</code>, <code>pull_request</code>); it must match exactly</li>
        <li>Audience: <code>api://AzureADTokenExchange</code></li>
      </ul>
      <p>In the workflow use <code>permissions: id-token: write</code> and <code>azure/login@v2</code> with only client ID, tenant ID and subscription ID (these are not secrets). Same idea works for Azure Kubernetes Service (AKS workload identity) and other OIDC issuers.</p>` },
    { h: 'PIM: just-in-time privileged access', p: `
      <p><b>Privileged Identity Management</b> (Entra ID P2) manages both Entra roles and Azure roles.</p>
      <ul>
        <li><b>Eligible</b> assignment: you hold the right to activate, not the permission itself.</li>
        <li><b>Activate</b>: MFA, a reason, optional ticket number and optional approval; role is active for a limited time (for example 2 hours).</li>
        <li><b>Time-bound</b> assignments and <b>access reviews</b> remove stale access.</li>
        <li><b>Alerts and audit</b>: who activated what, why and when.</li>
      </ul>
      <p>Use it for Owner, User Access Administrator, Contributor on production and all Entra admin roles. Everyday read access stays permanent (Reader).</p>` },
    { h: 'Designing access in practice', p: `
      <ol>
        <li>Create groups by job: <code>grp-shop-prod-readers</code>, <code>grp-shop-prod-deployers</code>.</li>
        <li>Assign <b>roles to groups</b> at <b>resource group</b> scope (not subscription) for each app.</li>
        <li>Give each app a <b>managed identity</b> with a data role on exactly the resources it uses.</li>
        <li>Pipelines get <b>Contributor</b> on the target resource group only (or a narrower custom role), via federation.</li>
        <li>Admins get <b>eligible</b> roles with PIM. Keep 2 emergency Owner accounts outside PIM.</li>
        <li>Do assignments as code (Bicep <code>Microsoft.Authorization/roleAssignments</code>), so they are reviewed and repeatable.</li>
        <li>Review quarterly with <code>az role assignment list --all</code> and access reviews. Note that a subscription can hold about 4,000 role assignments, so use groups.</li>
      </ol>` },
  ],
  terms: [
    ['Principal', 'A user, group, service principal or managed identity that can be granted a role.'],
    ['Role definition', 'A named set of allowed actions and data actions, such as Reader.'],
    ['Role assignment', 'The link of a principal, a role and a scope.'],
    ['Scope', 'The level at which access applies: management group, subscription, resource group or resource.'],
    ['Inheritance', 'A role assigned at a scope applies to everything below it.'],
    ['Actions / DataActions', 'Control-plane operations vs data-plane operations a role allows.'],
    ['Custom role', 'A role you define when no built-in role matches. Keep rare and documented.'],
    ['Managed identity', 'An Azure-managed service principal for a resource. No secret for you to handle.'],
    ['System-assigned identity', 'Managed identity tied to one resource and deleted with it.'],
    ['User-assigned identity', 'Standalone managed identity that you attach to one or more resources.'],
    ['IMDS', 'Instance Metadata Service, the local endpoint <code>169.254.169.254</code> that hands out managed identity tokens on VMs.'],
    ['DefaultAzureCredential', 'SDK credential chain that works with environment variables, workload identity, managed identity and developer logins.'],
    ['Federated credential', 'A trust rule that lets tokens from an external OIDC issuer be exchanged for Entra tokens.'],
    ['PIM', 'Privileged Identity Management: eligible, time-limited, approved and audited role activation.'],
    ['Eligible assignment', 'Permission to activate a role later; no access until activated.'],
    ['Deny assignment', 'A system-managed block (for example from deployment stacks or managed apps). You cannot create it directly with RBAC.'],
  ],
  links: [
    ['What is Azure RBAC?', 'https://learn.microsoft.com/azure/role-based-access-control/overview'],
    ['Azure built-in roles', 'https://learn.microsoft.com/azure/role-based-access-control/built-in-roles'],
    ['What are managed identities?', 'https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/overview'],
    ['Workload identity federation', 'https://learn.microsoft.com/entra/workload-id/workload-identity-federation'],
    ['Use GitHub Actions with Azure login (OIDC)', 'https://learn.microsoft.com/azure/developer/github/connect-from-azure-openid-connect'],
    ['What is Privileged Identity Management?', 'https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-configure'],
    ['Troubleshoot Azure RBAC', 'https://learn.microsoft.com/azure/role-based-access-control/troubleshooting'],
  ],

  arch: [
    {
      id: 'mi', title: 'App uses managed identity', vb: [360, 520],
      desc: 'A function app needs a secret from Key Vault, a blob from Storage and to send a message to Service Bus. It asks the local identity endpoint for a token, Entra ID issues it, and each service checks the RBAC role before answering.',
      normal: 'Normal day: tokens are issued and all three services accept the calls.',
      zones: [
        { label: 'App host (App Service / VM)', x: 8, y: 8, w: 344, h: 150, tone: 'net' },
        { label: 'Entra ID + RBAC', x: 8, y: 168, w: 344, h: 126, tone: 'sec' },
        { label: 'Azure resources (data plane)', x: 8, y: 304, w: 344, h: 206, tone: 'net' },
      ],
      nodes: [
        { id: 'app', label: 'Function app', sub: 'DefaultAzureCredential', icon: '⚡', x: 180, y: 52, kind: 'source', rate: 1.2,
          info: { what: 'Your code. It never holds a password.', how: ['Calls <code>credential.get_token(scope)</code>', 'Token is cached by the library'], breaks: ['Code uses a connection string instead of the identity'], see: 'functions' } },
        { id: 'imds', label: 'Identity endp.', sub: 'IMDS 169.254.169.254', icon: '🧩', x: 180, y: 122, conc: 10, cap: 20, kind: 'sec',
          info: { what: 'A local, non-routable endpoint that only the host can reach. Needs header <code>Metadata: true</code> (or the App Service <code>X-IDENTITY-HEADER</code>).', how: ['Reachable only from inside the VM or app host'], breaks: ['Blocked by a local firewall or proxy setting', 'Calling it from a container without network access to the host endpoint'] } },
        { id: 'entra', label: 'Entra ID', sub: 'issues token', icon: '🪪', x: 180, y: 200, kind: 'sec', conc: 10, cap: 20,
          info: { what: 'Verifies the identity using a platform-held certificate and returns an access token for the requested resource (audience).', cost: 'Free.', breaks: ['Token request throttled if the app asks for a new token on every call'], see: 'entra-id' } },
        { id: 'rbac', label: 'RBAC check', sub: 'role at scope?', icon: '🧾', x: 180, y: 268, w: 100, h: 36, kind: 'sec', conc: 20, cap: 40,
          info: { what: 'Each service looks up role assignments for the token\'s principal at the resource scope, then allows or denies the data-plane action.', how: ['Missing role: 403 (Forbidden / AuthorizationPermissionMismatch)', 'Changes may take minutes'] } },
        { id: 'kv', label: 'Key Vault', sub: 'Secrets User', icon: '🔑', x: 65, y: 370, w: 96, kind: 'store', conc: 8, cap: 16,
          info: { what: 'Vault in RBAC mode. Identity needs <i>Key Vault Secrets User</i> on the vault (or secret).', see: 'key-vault' } },
        { id: 'stor', label: 'Storage', sub: 'Blob Data Reader', icon: '🪣', x: 180, y: 370, w: 96, kind: 'store', conc: 8, cap: 16,
          info: { what: 'Needs <i>Storage Blob Data Reader</i> or Contributor. Owner of the account is not enough.', see: 'storage' } },
        { id: 'sb', label: 'Service Bus', sub: 'Data Sender', icon: '📨', x: 295, y: 370, w: 96, kind: 'store', conc: 8, cap: 16,
          info: { what: 'Needs <i>Azure Service Bus Data Sender</i> on the queue or topic.', see: 'messaging' } },
      ],
      links: [
        { from: 'app', to: 'imds', label: 'get token', sync: true },
        { from: 'imds', to: 'entra', label: 'client cert auth', sync: true },
        { from: 'entra', to: 'rbac', label: 'Bearer token', sync: true },
        { from: 'rbac', to: 'kv', w: 2, sync: true },
        { from: 'rbac', to: 'stor', w: 2, sync: true },
        { from: 'rbac', to: 'sb', w: 1, sync: true },
      ],
      scenarios: [
        { id: 'norole', label: 'Role missing: 403', down: ['stor'], desc: '<b>The identity has no data role on the storage account.</b> Calls to Storage are answered with 403 (red) while Key Vault and Service Bus still work. Fix: assign <i>Storage Blob Data Reader</i> at the account or container scope, wait a few minutes, retry.' },
        { id: 'noimds', label: 'Token endpoint down', down: ['imds'], desc: '<b>The app cannot reach the identity endpoint</b> (blocked proxy, wrong container network, identity not enabled). No token means every call fails at the first hop; the services are healthy. Check that the identity is enabled and the endpoint variables exist.' },
        { id: 'slowtoken', label: 'Token requests slow', slow: { entra: 0.15 }, desc: '<b>Entra is answering slowly or the app asks for a new token every call.</b> Each request waits on the token hop, so slightly fewer calls finish (compare with Normal day), and every call gets slower. Cache tokens (the SDK does) and reuse credential objects.' },
        { id: 'kvdown', label: 'Key Vault 403', down: ['kv'], desc: '<b>Only Key Vault refuses.</b> Typical causes: vault still on access policies (not RBAC mode), the firewall blocks the app\'s network, or the role was assigned to the wrong identity.' },
      ],
    },
    {
      id: 'cicd', title: 'CI/CD login: secret vs federation', vb: [360, 480],
      desc: 'Two pipelines deploy to the same resource group. One stores a service principal secret in GitHub. The other uses OIDC federation and stores nothing. See which one breaks when a credential expires or a subject does not match.',
      normal: 'Normal day: both pipelines get tokens and deploy.',
      zones: [{ label: 'Entra ID', x: 8, y: 160, w: 344, h: 74, tone: 'sec' }],
      nodes: [
        { id: 'gh1', label: 'Pipeline A', sub: 'stored secret', icon: '🚀', x: 90, y: 42, kind: 'source', rate: 0.6,
          info: { what: 'Workflow using <code>AZURE_CREDENTIALS</code> JSON with a client secret.', breaks: ['Secret copied into many repos', 'Secret expires'] } },
        { id: 'gh2', label: 'Pipeline B', sub: 'OIDC token', icon: '🚀', x: 270, y: 42, kind: 'source', rate: 0.6,
          info: { what: 'Workflow with <code>permissions: id-token: write</code> and <code>azure/login@v2</code>.' } },
        { id: 'spn', label: 'SP + secret', sub: 'expires in 24 mo', icon: '🔑', x: 90, y: 118, kind: 'ext', conc: 8, cap: 20,
          info: { what: 'Service principal client secret.', cost: 'Free, but rotation costs people time.', breaks: ['AADSTS7000222 when expired', 'Leaks from logs or forks'] } },
        { id: 'fed', label: 'Federated cred', sub: 'issuer + subject', icon: '🪪', x: 270, y: 118, kind: 'ext', conc: 8, cap: 20,
          info: { what: 'Trust rule: issuer GitHub, subject <code>repo:contoso/shop:ref:refs/heads/main</code>, audience <code>api://AzureADTokenExchange</code>.', breaks: ['Subject mismatch (branch, environment or pull-request run): AADSTS700213'] } },
        { id: 'entra', label: 'Entra ID', sub: 'token exchange', icon: '🏛️', x: 180, y: 200, kind: 'sec', conc: 12, cap: 24,
          info: { what: 'Validates the secret, or validates the GitHub token against the federated credential, and issues an ARM token.' } },
        { id: 'arm', label: 'ARM + RBAC', sub: 'Contributor on rg', icon: '🚪', x: 180, y: 290, conc: 8, cap: 14,
          info: { what: 'Checks the service principal has a role on the target resource group.', breaks: ['No role at that scope: AuthorizationFailed'] } },
        { id: 'rg', label: 'rg-shop-prod', sub: 'deployed resources', icon: '📦', x: 180, y: 380, kind: 'store', conc: 10, cap: 24,
          info: { what: 'The deployment target.' } },
      ],
      links: [
        { from: 'gh1', to: 'spn', label: 'secret', sync: true },
        { from: 'gh2', to: 'fed', label: 'OIDC token', sync: true },
        { from: 'spn', to: 'entra', sync: true },
        { from: 'fed', to: 'entra', sync: true },
        { from: 'entra', to: 'arm', label: 'ARM token', sync: true },
        { from: 'arm', to: 'rg', label: 'deploy', sync: true },
      ],
      scenarios: [
        { id: 'secretexp', label: 'Secret expired', down: ['spn'], desc: '<b>Pipeline A fails: the client secret expired.</b> Pipeline B is untouched. This is the everyday argument for federation: nothing to expire, nothing to leak.' },
        { id: 'subject', label: 'Subject mismatch', down: ['fed'], desc: '<b>Pipeline B fails: the workflow ran from a branch or environment that the federated credential does not match.</b> Fix the subject (add one credential per branch or environment) rather than weakening it to a wildcard.' },
        { id: 'norole2', label: 'No role on rg', down: ['arm'], desc: '<b>Both log in fine but the deployment is refused</b> (AuthorizationFailed). Authentication worked; authorisation did not. Assign Contributor on the resource group to the principal.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Managed identity: token to protected call', diagram: 'mi',
      steps: [
        { t: 'Code asks for a token', links: ['app>imds'], d: '<p><code>DefaultAzureCredential</code> detects it is running in Azure and calls the local identity endpoint: <code>GET http://169.254.169.254/metadata/identity/oauth2/token?api-version=2018-02-01&amp;resource=https://vault.azure.net</code> with <code>Metadata: true</code>. On App Service it uses <code>IDENTITY_ENDPOINT</code>.</p>', tip: 'The <code>resource</code> (audience) is per service: <code>https://vault.azure.net</code>, <code>https://storage.azure.com</code>, <code>https://servicebus.azure.net</code>.' },
        { t: 'The platform authenticates to Entra ID', links: ['imds>entra'], d: '<p>Azure holds a certificate for this identity and uses it on your behalf. You never see it, and it rotates automatically.</p>' },
        { t: 'Entra returns an access token', nodes: ['entra'], d: '<p>A JWT whose <code>oid</code> is the identity\'s object ID and <code>aud</code> is the target service. The SDK caches it until close to expiry.</p>' },
        { t: 'The app calls the service', links: ['entra>rbac'], d: '<p>Request with <code>Authorization: Bearer &lt;token&gt;</code> to <code>https://kv-shop-prod-01.vault.azure.net/secrets/db-password</code>.</p>' },
        { t: 'The service checks RBAC', nodes: ['rbac'], d: '<p>The service finds role assignments for that <code>oid</code> on that resource and everything above it. Is there a role with the needed <code>dataAction</code> (for example <code>Microsoft.KeyVault/vaults/secrets/getSecret/action</code>)?</p>', warn: 'No role = 403. Owner on the vault does not include secret read; assign <i>Key Vault Secrets User</i>.' },
        { t: 'Allowed: data returned', links: ['rbac>kv', 'rbac>stor', 'rbac>sb'], d: '<p>The secret, blob or message-send is performed. Same pattern for all three services; only the audience and the role name change.</p>' },
      ],
    },
    {
      title: 'GitHub Actions logs in without a secret', diagram: 'cicd',
      steps: [
        { t: 'The job asks GitHub for an OIDC token', nodes: ['gh2'], d: '<p>With <code>id-token: write</code> permission, the runner requests a short-lived JWT from GitHub. It names the repo, branch/environment (<code>sub</code>) and has audience <code>api://AzureADTokenExchange</code>.</p>' },
        { t: 'Entra checks the federated credential', links: ['gh2>fed'], d: '<p>Entra looks for a federated credential on the app with exactly this issuer, subject and audience.</p>', warn: 'Subject is exact-match. A pull-request run has subject <code>repo:org/repo:pull_request</code>, not the branch.' },
        { t: 'Token exchange', links: ['fed>entra'], d: '<p>Entra validates GitHub\'s signature using GitHub\'s public keys and issues an Azure access token for ARM (<code>https://management.azure.com/</code>).</p>' },
        { t: 'Deploy with the role it has', links: ['entra>arm'], d: '<p>ARM sees the service principal and checks RBAC: Contributor on <code>rg-shop-prod</code> only. Nothing else in the subscription is reachable.</p>', tip: 'Use a separate identity (and a GitHub environment with approvals) for production.' },
        { t: 'Resources updated', links: ['arm>rg'], d: '<p>Deployment completes. No secret was stored or rotated at any point, and the token dies in about an hour.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Ways for a workload to authenticate to Azure services, from best to last resort.',
    cols: ['', 'Managed identity', 'Federated credential', 'Service principal + cert', 'SP + secret', 'Connection string / key'],
    rows: [
      ['Secret to manage', 'None', 'None', 'Private key', 'Text secret', 'Shared key'],
      ['Audit trail', 'Per identity', 'Per identity', 'Per identity', 'Per identity', 'Anonymous shared key'],
      ['Least privilege', 'Per-resource roles', 'Per-resource roles', 'Per-resource roles', 'Per-resource roles', 'All-or-nothing'],
      ['Revoke quickly', 'Remove role', 'Remove role / credential', 'Remove cert', 'Rotate secret', 'Regenerate key, break all users'],
      ['Works outside Azure', 'No', 'Yes (OIDC)', 'Yes', 'Yes', 'Yes'],
      ['Verdict', 'Default', 'Default for CI/CD', 'On-prem when needed', 'Avoid', 'Avoid; disable where possible'],
    ],
    best: [
      { name: 'System-assigned managed identity', when: 'One app, one identity, simplest setup.' },
      { name: 'User-assigned managed identity', when: 'Several apps or slots share access, or you want to grant roles before deploying the app.' },
      { name: 'Federated credential', when: 'GitHub Actions, Azure DevOps, Kubernetes or another OIDC issuer deploys or calls Azure.' },
      { name: 'PIM eligible roles', when: 'Humans who need Owner, Contributor on prod or Entra admin roles occasionally.' },
    ],
  },
  decide: {
    title: 'How should this identity authenticate?', start: 'q1',
    nodes: {
      q1: { q: 'Is the caller a person?', a: [['Yes', 'q2'], ['No, an app or pipeline', 'q3']] },
      q2: { q: 'Does it need a privileged role (Owner, prod Contributor, admin roles)?', a: [['Yes', 'rPim'], ['No', 'rGroup']] },
      q3: { q: 'Does it run on an Azure resource that supports managed identity?', a: [['Yes', 'q4'], ['No', 'q5']] },
      q4: { q: 'Will several resources or slots share the same access?', a: [['Yes', 'rUser'], ['No', 'rSys']] },
      q5: { q: 'Is it GitHub, Azure DevOps or Kubernetes (an OIDC issuer)?', a: [['Yes', 'rFed'], ['No', 'rCert']] },
      rPim: { r: 'PIM eligible assignment via a group', why: 'Time-limited, MFA, reason and audit. Needs Entra ID P2.' },
      rGroup: { r: 'Permanent role for a group at resource group scope', why: 'Reader or a narrow data role is fine to hold permanently.' },
      rUser: { r: 'User-assigned managed identity', why: 'One identity, many resources; roles survive redeploys.' },
      rSys: { r: 'System-assigned managed identity', why: 'Zero setup, lives and dies with the app.' },
      rFed: { r: 'Workload identity federation', why: 'No secret; exact subject match restricts which repo/branch can deploy.' },
      rCert: { r: 'Service principal with certificate in Key Vault', why: 'Stronger than a secret; alert on expiry and rotate.' },
    },
  },

  cost: {
    intro: 'RBAC, managed identities and federation are free. Money goes to <b>PIM licences</b> and to the <b>people time</b> spent rotating secrets. Rotation time here uses an internal rate you can edit.',
    inputs: [
      { id: 'apps', label: 'Apps that need an identity', min: 1, max: 500, val: 30, log: true, unit: 'apps' },
      { id: 'admins', label: 'Privileged admins', min: 1, max: 200, val: 8, unit: 'people' },
      { id: 'rate', label: 'Internal cost of one engineer hour', min: 5, max: 100, val: 20, unit: 'USD' },
    ],
    plans: [
      { name: 'Managed identity / federation', note: 'no secrets, no rotation', items: [
        { label: 'Identities and role assignments', unit: 'month', price: 0, qty: v => 1 },
      ] },
      { name: 'Service principals with secrets', note: 'rotation 2x a year, 30 min each, plus Key Vault operations', items: [
        { label: 'Rotation effort', note: 'engineer hours at the internal rate', unit: 'USD', price: 1, qty: v => v.apps * 2 * 0.5 / 12 * v.rate },
        { label: 'Key Vault secret operations', note: 'about $0.03 per 10,000', unit: '10k ops', price: 0.03, qty: v => v.apps * 20 },
        { label: 'Incident risk: one expiry per year at 4 hours', note: 'estimate', unit: 'USD', price: 1, qty: v => 4 * v.rate / 12 },
      ] },
      { name: 'PIM for admins', note: 'adds Entra ID P2 for eligible admins', items: [
        { label: 'Entra ID P2', note: 'about $9 per user per month', unit: 'user-month', price: 9, qty: v => v.admins },
      ] },
      { name: 'Standing admin roles', noBest: true, note: 'free, but permanent powerful access', items: [
        { label: 'No licence', unit: 'month', price: 0, qty: v => 1 },
      ] },
    ],
    tips: [
      'Managed identities and RBAC are free. Spend effort, not money: assign narrow roles to groups at resource group scope.',
      'The hidden cost of secrets is rotation work and outages. A single expired secret outage often costs more than a year of PIM licences.',
      'PIM licences are needed for users who use PIM features (eligible admins and reviewers), not for the whole company.',
      'Role assignments are limited per subscription (about 4,000), so use groups rather than one assignment per person.',
      'Check pricing for Entra ID P2 on the Microsoft pricing page; many companies already own it in a Microsoft 365 E5 bundle.',
    ],
  },

  build: {
    intro: 'Give a function app a managed identity, assign least-privilege data roles, read a secret in code without any password, and set up federated login for GitHub Actions.',
    arch: 'Function app <code>func-shop-prod</code> (system identity) → role <i>Key Vault Secrets User</i> on <code>kv-shop-prod-01</code> and <i>Storage Blob Data Reader</i> on <code>stshopprod001</code>. GitHub repo <code>contoso/shop</code> deploys with a federated credential.',
    steps: [
      { t: 'Turn on the identity', d: 'System-assigned is the simplest.',
        portal: '1. Function app → <b>Settings → Identity → System assigned</b> → Status <b>On</b> → Save.\n2. Note the <b>Object (principal) ID</b>.',
        cli: 'PID=$(az functionapp identity assign -g rg-shop-prod -n func-shop-prod --query principalId -o tsv)\necho $PID',
        bicep: `param planId string\n\nresource func 'Microsoft.Web/sites@2023-12-01' = {
  name: 'func-shop-prod'
  location: resourceGroup().location
  kind: 'functionapp'
  identity: { type: 'SystemAssigned' }
  properties: { serverFarmId: planId, httpsOnly: true }
}
` },
      { t: 'Assign data roles at the narrowest scope', d: 'Role on the vault (or one secret) and on the storage account or container, never on the whole subscription.',
        portal: '1. Key Vault → <b>Access control (IAM) → Add role assignment</b> → <i>Key Vault Secrets User</i> → Managed identity → pick the function app.\n2. Storage account → IAM → <i>Storage Blob Data Reader</i> → same identity.\n3. Wait a few minutes; IAM tab → <b>Role assignments</b> to confirm.',
        cli: 'KV_ID=$(az keyvault show -n kv-shop-prod-01 --query id -o tsv)\nST_ID=$(az storage account show -n stshopprod001 --query id -o tsv)\naz role assignment create --assignee-object-id $PID --assignee-principal-type ServicePrincipal \\\n  --role "Key Vault Secrets User" --scope $KV_ID\naz role assignment create --assignee-object-id $PID --assignee-principal-type ServicePrincipal \\\n  --role "Storage Blob Data Reader" --scope $ST_ID',
        bicep: `param principalId string
param kvName string = 'kv-shop-prod-01'

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: kvName }

// 4633458b-17de-408a-b874-0445c86b69e6 = Key Vault Secrets User
resource ra 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, principalId, 'kv-secrets-user')
  scope: kv
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}` },
      { t: 'Read the secret with no password in code', d: 'DefaultAzureCredential uses the managed identity in Azure and your <code>az login</code> locally.',
        code: "# pip install azure-identity azure-keyvault-secrets azure-storage-blob\nfrom azure.identity import DefaultAzureCredential\nfrom azure.keyvault.secrets import SecretClient\nfrom azure.storage.blob import BlobServiceClient\n\ncred = DefaultAzureCredential()          # reuse this object; it caches tokens\nkv = SecretClient('https://kv-shop-prod-01.vault.azure.net', cred)\nprint(kv.get_secret('partner-api-key').name)   # never print the value\n\nblobs = BlobServiceClient('https://stshopprod001.blob.core.windows.net', cred)\nfor c in blobs.list_containers():\n    print(c.name)" },
      { t: 'Federate GitHub Actions', d: 'Create an app registration with a federated credential and give it Contributor on one resource group.',
        cli: 'APP_ID=$(az ad app create --display-name gh-shop-deploy --query appId -o tsv)\naz ad sp create --id $APP_ID\naz ad app federated-credential create --id $APP_ID --parameters \'{"name":"gh-main","issuer":"https://token.actions.githubusercontent.com","subject":"repo:contoso/shop:ref:refs/heads/main","audiences":["api://AzureADTokenExchange"]}\'\naz role assignment create --assignee $APP_ID --role Contributor \\\n  --scope $(az group show -n rg-shop-prod --query id -o tsv)',
        code: '# .github/workflows/deploy.yml (excerpt)\npermissions:\n  id-token: write\n  contents: read\njobs:\n  deploy:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: azure/login@v2\n        with:\n          client-id: ${{ vars.AZURE_CLIENT_ID }}\n          tenant-id: ${{ vars.AZURE_TENANT_ID }}\n          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}\n      - run: az deployment group create -g rg-shop-prod -f main.bicep' },
      { t: 'Make admin roles eligible with PIM', d: 'Needs Entra ID P2. The group becomes the eligible holder.',
        portal: '1. <b>Entra ID → Identity Governance → Privileged Identity Management → Azure resources</b>.\n2. Pick the subscription → <b>Roles → Owner → Add assignments</b>.\n3. Assignment type <b>Eligible</b>, duration 6 months, member = group <code>grp-platform-admins</code>.\n4. <b>Settings → Owner</b>: max activation 2 hours, require MFA and justification, approval for production if you want two-person control.' },
    ],
    verify: [
      'The function can read the secret; removing the role assignment makes it return 403 within minutes (and token caching may delay it).',
      '<code>az role assignment list --assignee $PID --all -o table</code> lists exactly the roles you intended and no others.',
      'The GitHub workflow logs in without any secret in repository settings.',
      'An admin must activate their role in PIM before they can delete a resource group.',
    ],
  },

  pitfalls: [
    { t: 'Owner but still 403 on data', symptom: 'Portal shows you Owner; blob listing or secret read is denied.', cause: 'Owner is a control-plane role. Data access needs a data role (or key/SAS).', fix: 'Assign <i>Storage Blob Data Reader/Contributor</i> or <i>Key Vault Secrets User</i>.' },
    { t: 'Role just added, still failing', symptom: 'Assignment exists but calls return 403 for several minutes.', cause: 'Propagation delay plus cached tokens (managed identity tokens are cached up to about 24 hours).', fix: 'Wait, restart the app or request a new token. Do not widen the role out of panic.' },
    { t: 'Contributor at subscription for everyone', symptom: 'A pipeline mistake deletes unrelated resources.', cause: 'Broad scope for convenience.', fix: 'Assign at resource group; use separate identities for prod and non-prod.' },
    { t: 'Vault in access-policy mode', symptom: 'Role assignment on Key Vault has no effect.', cause: 'The vault uses the old access-policy model, so RBAC is ignored.', fix: 'Switch the vault to <b>Azure role-based access control</b> and recreate permissions as roles.' },
    { t: 'Federated subject mismatch', symptom: 'AADSTS700213: no matching federated identity record.', cause: 'The workflow runs from a different branch, environment or a pull request.', fix: 'Add a federated credential per subject (or use an environment) and check the exact string in the error.' },
    { t: 'Deleted app, orphan assignments', symptom: 'Role list shows "Identity not found".', cause: 'Managed identity or app deleted but the assignment remains.', fix: 'Clean up periodically; deploy assignments as code.' },
    { t: 'Secret expired at night', symptom: 'A job fails with AADSTS7000222.', cause: 'Service principal secret reached its end date.', fix: 'Move to managed identity or federation; else alert on expiry and keep two overlapping credentials.' },
    { t: 'Permanent Owners everywhere', symptom: 'Audit finds 15 standing Owners on production.', cause: 'No JIT process.', fix: 'PIM with eligible assignments and quarterly access reviews; keep two break-glass accounts.' },
  ],

  checklist: [
    'No connection strings, account keys or client secrets in app settings where an identity can be used.',
    'Every app has its own managed identity with narrow data roles at resource or resource-group scope.',
    'Roles assigned to groups (people) and as code in Bicep or Terraform.',
    'Key Vaults use the RBAC permission model; storage and Service Bus have key / SAS auth disabled where possible.',
    'CI/CD uses workload identity federation; a separate identity per environment.',
    'Owner and User Access Administrator are eligible (PIM) not standing, except two break-glass accounts.',
    'Quarterly review of role assignments and guests; alert on new Owner assignments in the Activity Log.',
    'Secrets that must exist have an owner, expiry and an alert 30 days ahead.',
  ],
  quiz: [
    { q: 'A role assigned at subscription scope applies to...', a: ['Only the subscription object', 'Every resource group and resource under it', 'Only new resources', 'Only resources in the same region'], c: 1, why: 'Assignments inherit downwards.' },
    { q: 'You are Owner of a storage account but cannot list blobs with Entra ID. Why?', a: ['The account is broken', 'Owner has no data-plane actions; you need a data role', 'Your token expired', 'Blob storage needs Contributor'], c: 1, why: 'Add Storage Blob Data Reader/Contributor.' },
    { q: 'When is a user-assigned managed identity a better fit than system-assigned?', a: ['Never', 'Several resources or slots should share one identity and its roles', 'When you want a password', 'For on-premises servers'], c: 1, why: 'It is independent of any single resource and reusable.' },
    { q: 'What stops a managed identity token being requested from outside the host?', a: ['A secret in code', 'The identity endpoint (IMDS) is reachable only from the host itself', 'A Conditional Access policy', 'Network security groups only'], c: 1, why: 'IMDS at 169.254.169.254 is non-routable and local to the VM/app host.' },
    { q: 'Which is the best way for GitHub Actions to deploy to Azure?', a: ['Store the Owner password as a secret', 'Service principal secret in repo secrets', 'OIDC workload identity federation', 'Share an account key'], c: 2, why: 'Federated credentials remove the stored secret.' },
    { q: 'What does PIM add for an admin role?', a: ['Free licences', 'Time-limited activation with MFA, reason and audit', 'A faster portal', 'A new scope level'], c: 1, why: 'Eligible assignments are activated just in time.' },
    { q: 'A role was assigned five minutes ago and the app still gets 403. First step?', a: ['Assign Owner to be sure', 'Wait for propagation and refresh the token / restart the app', 'Recreate the subscription', 'Disable RBAC'], c: 1, why: 'Propagation and token caching explain most cases.' },
  ],
});




