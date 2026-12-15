BOOK.add({
  id: 'security', part: 16, order: 1, icon: '🛡️', minutes: 40,
  title: 'Security',
  tagline: 'How Angular blocks XSS by default, what bypassSecurityTrust really means, Trusted Types, CSP, XSRF, token storage, BFF and why guards are not security.',
  summary: 'Angular is <b>secure by default for the browser side</b>: every value you bind into a template is treated as untrusted and is escaped or sanitized for the place it lands in. Most real Angular vulnerabilities come from <b>switching that protection off</b> (<code>bypassSecurityTrust*</code>, direct DOM access), from <b>token storage mistakes</b>, and from <b>trusting the client</b> (route guards, hidden buttons, keys in the bundle). This chapter explains the inner model and the realistic choices.',
  analogy: 'Angular is a mail room with a scanner. Every parcel (a bound value) goes through a scanner tuned for its destination: a letter box (text), a hand-delivered form (HTML), a door that opens to the street (URL). <code>bypassSecurityTrustHtml</code> is you personally signing "I checked this parcel" and walking it past the scanner. A route guard is a polite sign on the door of the VIP room: it stops honest visitors, but the real lock must be on the vault (the server).',
  points: [
    '<b>Never trust the client.</b> A route guard, a hidden menu or a disabled button is user experience. Every real permission check happens on the server for every request.',
    '<b>Templates escape by default.</b> <code>{{ value }}</code> is text. <code>[innerHTML]</code>, <code>[href]</code>, <code>[src]</code>, <code>[style]</code> are sanitized for their context. You only get XSS by bypassing this.',
    '<b><code>bypassSecurityTrust*</code> is a loaded gun.</b> Use it only on content you generated or sanitized yourself (for example with DOMPurify). Never on user input, never in a pipe that wraps everything.',
    '<b>Do not build DOM by hand</b> (<code>nativeElement.innerHTML</code>, <code>document.write</code>, <code>eval</code>): that skips Angular\'s sanitizer completely.',
    '<b>Defence in depth:</b> a strict CSP and Trusted Types turn a missed XSS into a blocked request, and security headers harden everything around the app.',
    '<b>Tokens:</b> OIDC Authorization Code + <b>PKCE</b> for sign-in; tokens in memory are better than <code>localStorage</code>; a <b>BFF with HttpOnly cookies</b> is the strongest pattern for sensitive apps.',
    '<b>XSRF only matters for cookie auth.</b> <code>HttpClient</code> has built-in support (cookie <code>XSRF-TOKEN</code> to header <code>X-XSRF-TOKEN</code>) but the server must issue and verify the token.',
    '<b>Anything in the bundle is public:</b> no secrets, no private keys. Audit dependencies, because most of your code is not yours.',
  ],
  read: [
    { h: 'The threat model: what runs where', p: `
      <p>An Angular app is JavaScript that the <b>user\'s browser</b> downloads and runs. That has three consequences that drive every decision in this chapter:</p>
      <ul>
        <li><b>The user controls the browser.</b> They can read every byte of your bundle, change variables in DevTools, skip your route guards and call your API with <code>curl</code>. So nothing in the front end can be a security <i>boundary</i>, only a convenience.</li>
        <li><b>Attackers can run code in your page</b> if they find an XSS hole. That code runs with the user\'s session, can read <code>localStorage</code>, call your API as the user and read the DOM. XSS is therefore the central front-end risk.</li>
        <li><b>Other sites can make the browser send requests</b> to your API (CSRF) when the browser attaches cookies automatically.</li>
      </ul>
      <table><tr><th>Threat</th><th>What happens</th><th>Main defences</th></tr>
      <tr><td>XSS (cross-site scripting)</td><td>Attacker script runs in your origin</td><td>Angular auto-escaping, no bypass, CSP, Trusted Types, sanitize rich text</td></tr>
      <tr><td>CSRF / XSRF</td><td>Another site triggers an authenticated request</td><td>SameSite cookies, XSRF token header, no cookie auth for APIs if possible</td></tr>
      <tr><td>Token theft</td><td>Access/refresh token read from storage</td><td>Memory storage, short lifetimes, refresh-token rotation, BFF + HttpOnly cookie</td></tr>
      <tr><td>Broken access control</td><td>User reads/changes data they should not</td><td>Server-side authorization on every call; guards are UX only</td></tr>
      <tr><td>Supply chain</td><td>A malicious npm package runs in your build or app</td><td>Lockfile, <code>npm ci</code>, audit, review updates, minimal dependencies</td></tr>
      <tr><td>Secret exposure</td><td>Key found in the bundle or source map</td><td>Never ship secrets; use a backend for privileged calls</td></tr></table>
      <p class="note">The Angular framework only protects <b>one</b> row fully (XSS from template bindings). The rest is your architecture and your server.</p>` },
    { h: 'How Angular blocks XSS (inside the template compiler)', p: `
      <p>Angular never concatenates strings into HTML. The compiler turns a template into <b>instructions</b> that create DOM nodes with <code>createElement</code> / <code>createTextNode</code> and set <b>properties</b>. That design removes most injection by construction. For each binding the compiler also knows the <b>security context</b> of the target and, where it is risky, wraps the value in a sanitizer call.</p>
      <table><tr><th>Binding</th><th>Context</th><th>What Angular does at runtime</th></tr>
      <tr><td><code>{{ name }}</code>, <code>[textContent]</code></td><td>none (text)</td><td>Sets text; <code>&lt;</code> and <code>&gt;</code> can never become tags</td></tr>
      <tr><td><code>[innerHTML]="html"</code></td><td>HTML</td><td>Parses the string in an <b>inert</b> document, keeps an allow-list of tags and attributes, drops <code>&lt;script&gt;</code>, <code>on*</code> handlers and <code>javascript:</code> URLs; logs a console warning when it removes something</td></tr>
      <tr><td><code>[href]</code>, <code>[src]</code> on links/images</td><td>URL</td><td>Allows <code>http(s)</code>, <code>mailto</code>, <code>tel</code> and similar; anything else becomes <code>unsafe:...</code></td></tr>
      <tr><td><code>[src]</code> on <code>iframe</code>/<code>script</code>, <code>[data]</code> on <code>object</code></td><td>Resource URL</td><td><b>Not sanitizable</b>: Angular refuses unless you explicitly bypass with a <code>SafeResourceUrl</code></td></tr>
      <tr><td><code>[style.x]</code></td><td>Style</td><td>Historically sanitized; recent versions rely on the browser and CSP instead, so check the current docs for your version</td></tr></table>
      <p>The enum behind this is <code>SecurityContext</code> (<code>NONE, HTML, STYLE, SCRIPT, URL, RESOURCE_URL</code>), exported from <code>@angular/core</code>. The service that implements it is <b><code>DomSanitizer</code></b> from <code>@angular/platform-browser</code>: <code>sanitize(context, value)</code> cleans a value, and the <code>bypassSecurityTrustHtml / Style / Script / Url / ResourceUrl</code> methods return opaque wrapper objects (<code>SafeHtml</code> and friends). When a binding receives a wrapper of the right type it skips the sanitizer; a wrapper of the <i>wrong</i> type is rejected.</p>
      <p>Two more facts matter. First, with <b>AOT</b> (the default build) templates are compiled before they ship, so there is no runtime template parser an attacker can feed; <b>never compile a template from a user-controlled string</b> (server-side template injection is the Angular version of <code>eval</code>). Second, the sanitizer protects <i>Angular-managed bindings only</i>. If you reach into the DOM yourself, you are on your own (next section).</p>` },
    { h: 'Bypassing sanitization: when it is OK and when it is a vulnerability', p: `
      <p><code>bypassSecurityTrustHtml(value)</code> does not make anything safe. It tells Angular "stop checking, I vouch for this". Think of it as <code>unsafe { }</code> in other languages.</p>
<pre><code>import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

// DANGEROUS: a pipe that trusts anything it is given
@Pipe({ name: 'trustHtml' })
export class TrustHtmlPipe implements PipeTransform {
  private s = inject(DomSanitizer);
  transform(v: string): SafeHtml { return this.s.bypassSecurityTrustHtml(v); }
}
// &lt;div [innerHTML]="comment | trustHtml"&gt;  &lt;- any comment containing a script handler now runs</code></pre>
      <p><b>Legitimate uses</b> are narrow: HTML you built from trusted constants, an <code>iframe</code> pointing at a fixed, allow-listed embed domain (<code>SafeResourceUrl</code>), or rich text from a user <b>after</b> a real sanitizer ran.</p>
<pre><code>import DOMPurify from 'dompurify';

safe = computed(() =&gt; {
  // 1. sanitize with a maintained library, restrict to what the feature needs
  const clean = DOMPurify.sanitize(this.userHtml(), { ALLOWED_TAGS: ['b', 'i', 'p', 'ul', 'li', 'a'], ALLOWED_ATTR: ['href'] });
  // 2. only now tell Angular it is fine
  return this.sanitizer.bypassSecurityTrustHtml(clean);
});</code></pre>
      <p>Often you do not need to bypass at all: Angular\'s own <code>[innerHTML]</code> sanitization is already a good allow-list for simple rich text. You only bypass when the sanitizer removes something you really need (an <code>iframe</code>, an inline <code>svg</code> with unusual attributes).</p>
      <p><b>Other ways people accidentally disable protection:</b></p>
      <ul>
        <li><code>elementRef.nativeElement.innerHTML = value</code> or <code>renderer.setProperty(el, 'innerHTML', value)</code>: no sanitizer in that path.</li>
        <li>Using a third-party widget (charts, editors, markdown renderers) that writes HTML itself. Sanitize its input and check its docs.</li>
        <li>Rendering user-supplied <b>Markdown</b> with a library that allows raw HTML. Disable raw HTML or sanitize the output.</li>
        <li>Putting user data into a <code>[href]</code> with a <code>javascript:</code> scheme and bypassing the URL check.</li>
        <li>Building a template or component dynamically from server strings.</li>
      </ul>` },
    { h: 'Trusted Types and Content Security Policy (CSP)', p: `
      <p>Sanitization prevents the hole. <b>CSP</b> and <b>Trusted Types</b> are browser features that limit the damage if a hole exists, and they catch <i>third-party</i> sinks Angular does not control.</p>
      <p><b>Trusted Types</b> makes dangerous DOM sinks (<code>innerHTML</code>, <code>eval</code>, <code>script.src</code>) refuse plain strings; they accept only objects produced by a named <b>policy</b>. Angular supports it: it creates a policy named <code>angular</code> (used when it sanitizes), <code>angular#unsafe-bypass</code> (used only for your <code>bypassSecurityTrust*</code> calls, so it is easy to audit), and <code>angular#unsafe-jit</code> (only the JIT compiler needs it; AOT apps never use it). You switch enforcement on with response headers:</p>
<pre><code>Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-RANDOM_PER_RESPONSE';
  style-src 'self' 'nonce-RANDOM_PER_RESPONSE';
  img-src 'self' data:;
  connect-src 'self' https://api.shop.example;
  frame-ancestors 'none';
  base-uri 'self';
  object-src 'none';
  require-trusted-types-for 'script';
  trusted-types angular angular#bundler</code></pre>
      <p>(The exact list of policy names Angular needs can differ by version and features such as lazy loading, so confirm it in the official "Security" guide before enforcing.)</p>
      <p><b>CSP and Angular\'s inline styles.</b> Components ship their CSS as inline <code>&lt;style&gt;</code> elements. A strict <code>style-src</code> therefore needs a <b>nonce</b>. Angular supports this two ways: put <code>ngCspNonce="RANDOM"</code> on the root element (<code>&lt;app-root ngCspNonce="..."&gt;</code>), which the runtime reads, or provide the <code>CSP_NONCE</code> injection token (exported from <code>@angular/core</code>) from your server-side render. The nonce must be <b>new on every response</b>, so it is easy with SSR and hard for a pure static host.</p>
      <p><b>Static hosting and strict CSP.</b> The CLI has an <code>autoCsp</code> build option (under <code>security</code> in the build target) that tries to compute hashes for inline scripts so a static site can ship a hash-based CSP. At the time of writing it is an experimental feature, so treat it as "check the current CLI docs" rather than a given. The practical rule: start CSP in <b>report-only</b> mode (<code>Content-Security-Policy-Report-Only</code> with a <code>report-to</code>/<code>report-uri</code> endpoint), fix violations, then enforce.</p>` },
    { h: 'XSRF / CSRF and HttpClient', p: `
      <p><b>CSRF</b> works only when the browser <i>attaches credentials automatically</i>, which means <b>cookies</b>. If a victim is logged in to <code>shop.example</code> and visits <code>evil.example</code>, a hidden form can POST to <code>shop.example/api/orders/cancel</code> and the browser sends the session cookie. The classic defence is a token the attacker\'s page cannot read (same-origin policy blocks reading your cookies from another origin).</p>
      <p>Angular\'s <code>HttpClient</code> implements the common "double submit cookie" pattern for you:</p>
      <ol>
        <li>The server sets a readable cookie named <code>XSRF-TOKEN</code> (not HttpOnly) when the user loads the app.</li>
        <li>For <b>mutating requests</b> (POST, PUT, DELETE, PATCH) to a relative or same-origin URL, the built-in interceptor copies the cookie value into the header <code>X-XSRF-TOKEN</code>.</li>
        <li>The server compares header and cookie (or validates the signed token). A cross-site form cannot add that custom header, so it fails.</li>
      </ol>
<pre><code>provideHttpClient(
  withXsrfConfiguration({ cookieName: 'CSRF-TOKEN', headerName: 'X-CSRF-TOKEN' }),
  // or, when you use bearer tokens and no cookies for auth:
  // withNoXsrfProtection(),
)</code></pre>
      <p><b>Rules of thumb:</b> the interceptor does <i>not</i> add the header to GET/HEAD or to absolute URLs on other origins (by design). Use <code>SameSite=Lax</code> or <code>Strict</code> on your session cookie as the first layer. If your API authenticates with an <code>Authorization: Bearer</code> header that the page adds explicitly, there is no ambient credential, so classic CSRF does not apply (but XSS token theft does, see below).</p>` },
    { h: 'Authentication approaches: OIDC, PKCE, token storage, BFF', p: `
      <p>Sign-in for a browser app is almost always <b>OpenID Connect over OAuth 2.0</b>, using the <b>Authorization Code flow with PKCE</b>. The old Implicit flow (token returned in the URL) is deprecated. PKCE adds a one-time secret: the app creates a random <code>code_verifier</code>, sends its hash (<code>code_challenge</code>) with the login request, and later proves it owns the code by sending the verifier to the token endpoint. A stolen authorization code is useless without it, which is why a public client (no client secret) can be safe.</p>
      <p>The big decision is <b>where the tokens live</b>:</p>
      <ul>
        <li><b>In memory (a service field or signal).</b> A script cannot read it after the page is gone and it is not in <code>localStorage</code>. But XSS in the live page can still call your API as the user, and a refresh loses the token, so you need silent renewal.</li>
        <li><b><code>localStorage</code> / <code>sessionStorage</code>.</b> Survives reloads and is simple, but any XSS can <b>exfiltrate the token</b> and use it from anywhere, for as long as it is valid.</li>
        <li><b>HttpOnly, Secure, SameSite cookie set by a Backend-for-Frontend (BFF).</b> The browser app never sees tokens at all. A thin server (or the API gateway) performs the OIDC flow, stores tokens server-side and gives the browser only a session cookie. XSS can still make requests as the user while the page is open, but cannot steal a reusable token. Current OAuth guidance for browser apps recommends this for high-value apps.</li>
      </ul>
      <p>Libraries do the protocol work: <b>angular-oauth2-oidc</b>, <b>angular-auth-oidc-client</b>, <b>MSAL Angular</b> (<code>@azure/msal-angular</code>, for Microsoft Entra ID), provider SDKs such as Auth0\'s. Do not hand-write PKCE and token validation. Whatever you choose, apply the same pattern in Angular: an <b>auth service</b> owning the token, a functional <b>interceptor</b> that adds <code>Authorization</code> only to <i>your own API origins</i> and reacts to <code>401</code> (refresh once, then sign out), and a guard for navigation UX.</p>
<pre><code>// auth.interceptor.ts (functional interceptor, Angular 15+)
export const authInterceptor: HttpInterceptorFn = (req, next) =&gt; {
  const auth = inject(AuthService);
  const token = auth.accessToken();                 // signal, held in memory
  const isApi = req.url.startsWith('https://api.shop.example/');
  if (!token || !isApi) return next(req);           // never leak the token to other hosts
  return next(req.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    catchError(err =&gt; {
      if (err.status === 401) auth.signOut();       // or: refresh once, then retry
      return throwError(() =&gt; err);
    }));
};</code></pre>` },
    { h: 'Route guards are not security (and other client-side myths)', p: `
      <p><code>canActivate</code>, <code>canMatch</code> and <code>canLoad</code> decide which <b>screens</b> a user sees. They are useful: they redirect to sign-in, hide admin menus and avoid showing pages that would only show errors. But a guard runs in the attacker\'s browser. They can:</p>
      <ul>
        <li>edit the JavaScript or set a flag in DevTools so the guard returns <code>true</code>;</li>
        <li>download the "admin" lazy chunk anyway, because chunks are public files (<code>canMatch</code> only prevents <i>Angular</i> from loading it);</li>
        <li>call <code>/api/admin/users</code> directly with a valid normal-user token.</li>
      </ul>
      <p>Therefore the <b>API must authorize every request</b> (roles, ownership, tenant) and return <code>403</code> for forbidden calls. Treat the client as a <i>presentation of what the server already allows</i>. The same myths:</p>
      <table><tr><th>Myth</th><th>Reality</th></tr>
      <tr><td>"The button is hidden for non-admins"</td><td>The endpoint behind it must still check the role</td></tr>
      <tr><td>"Our environment file holds the API key"</td><td>It is in the bundle and in source maps; anyone can read it. Use keys designed to be public (domain-restricted) or call a backend</td></tr>
      <tr><td>"The JWT in the app says role=admin"</td><td>The client can decode a JWT but must not <i>trust</i> it for decisions; the server validates the signature and claims</td></tr>
      <tr><td>"Minification hides logic"</td><td>It only slows reading; assume full source disclosure</td></tr>
      <tr><td>"We validate inputs in the form"</td><td>Client validation is for UX; the server validates again</td></tr></table>` },
    { h: 'Everything else: supply chain, SSR, headers, secrets', p: `
      <ul>
        <li><b>Dependencies.</b> A typical Angular app pulls hundreds of packages. Commit the lockfile and install with <code>npm ci</code> in CI; run <code>npm audit</code> (or your platform\'s scanner) on every pull request; use Dependabot or Renovate for small, frequent updates; review new packages (maintainers, download history, install scripts) and consider <code>--ignore-scripts</code> in CI where it works. Keep Angular itself current: security fixes are shipped for supported major versions only, which links to <a href="#/c/migration">Migrating &amp; modernising</a>.</li>
        <li><b>Subresource Integrity.</b> If you load scripts from a CDN, pin them with <code>integrity</code> hashes. The build can add SRI attributes to the files it emits when its <code>subresourceIntegrity</code> option is on (check the option exists for your builder version).</li>
        <li><b>SSR.</b> Data you place into the HTML for hydration (<code>TransferState</code>) is visible to the user: never put secrets there. Treat the <code>Host</code> header and forwarded headers as untrusted on the server (host header injection, SSRF through "fetch the URL the user gave"); recent Angular SSR versions have an allow-list option for hosts, so configure it. Cookies and the request context must never be stored in module-level variables, because one Node process serves many users.</li>
        <li><b>Response headers</b> (set at the host or CDN, not in Angular): <code>Strict-Transport-Security</code>, <code>X-Content-Type-Options: nosniff</code>, <code>Referrer-Policy</code>, <code>Permissions-Policy</code>, <code>frame-ancestors</code> in CSP (or <code>X-Frame-Options</code>) against clickjacking, and a CSP as above.</li>
        <li><b>Logging.</b> Do not send tokens, passwords or personal data to error trackers. Scrub URLs and request bodies.</li>
        <li><b>Source maps.</b> Upload them to your error tracker; do not serve them publicly in production unless you accept that your source is readable (it already mostly is).</li>
        <li><b>Forms.</b> Autocomplete attributes (<code>autocomplete="current-password"</code>), no passwords in URLs, rate limiting and lockout are server features.</li>
      </ul>` },
  ],
  terms: [
    ['XSS', 'Cross-site scripting: attacker-supplied script runs inside your page and acts as the user. Angular\'s auto-escaping targets this.'],
    ['Sanitization', 'Cleaning a value so it is safe for a given context, for example removing <code>&lt;script&gt;</code> and <code>onerror=</code> from an HTML string.'],
    ['SecurityContext', 'Enum in <code>@angular/core</code> naming where a value will be used: NONE, HTML, STYLE, SCRIPT, URL, RESOURCE_URL.'],
    ['DomSanitizer', 'Service in <code>@angular/platform-browser</code> with <code>sanitize()</code> and the <code>bypassSecurityTrust*</code> methods.'],
    ['bypassSecurityTrust*', 'Methods that wrap a value so Angular skips sanitization for it. You take full responsibility for that value.'],
    ['Trusted Types', 'Browser feature that makes dangerous sinks accept only values created by a named policy. Angular registers policies such as <code>angular</code>.'],
    ['CSP', 'Content Security Policy: a response header listing where scripts, styles, images and connections may come from.'],
    ['CSP nonce', 'A random per-response token on allowed inline scripts/styles. In Angular: the <code>ngCspNonce</code> attribute or the <code>CSP_NONCE</code> token.'],
    ['XSRF / CSRF', 'Cross-site request forgery: another site makes the browser send an authenticated, cookie-bearing request.'],
    ['XSRF-TOKEN / X-XSRF-TOKEN', 'Default cookie and header names <code>HttpClient</code> uses for the double-submit-cookie defence.'],
    ['OIDC', 'OpenID Connect: an identity layer on top of OAuth 2.0 that returns an ID token describing the user.'],
    ['PKCE', 'Proof Key for Code Exchange: a one-time verifier/challenge pair that protects the authorization code in public clients like SPAs.'],
    ['BFF', 'Backend for Frontend: a small server next to the SPA that holds tokens and gives the browser an HttpOnly session cookie.'],
    ['SameSite cookie', 'Cookie attribute (Lax / Strict / None) limiting when the browser sends it on cross-site requests.'],
    ['Route guard', 'A function deciding whether navigation may proceed. A usability feature, not an authorization boundary.'],
    ['SBOM / audit', 'Software bill of materials and dependency vulnerability scanning (<code>npm audit</code>) to find known-bad packages.'],
  ],
  links: [
    ['Angular: Security guide', 'https://angular.dev/best-practices/security'],
    ['Angular: HttpClient security (XSRF)', 'https://angular.dev/guide/http/security'],
    ['OWASP: DOM-based XSS prevention cheat sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html'],
    ['OWASP: CSRF prevention cheat sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html'],
    ['OAuth 2.0 for Browser-Based Applications (IETF draft)', 'https://datatracker.ietf.org/doc/draft-ietf-oauth-browser-based-apps/'],
    ['MDN: Trusted Types API', 'https://developer.mozilla.org/docs/Web/API/Trusted_Types_API'],
    ['MDN: Content Security Policy', 'https://developer.mozilla.org/docs/Web/HTTP/CSP'],
    ['DOMPurify', 'https://github.com/cure53/DOMPurify'],
    ['angular-oauth2-oidc', 'https://github.com/manfredsteyer/angular-oauth2-oidc'],
    ['MSAL Angular', 'https://learn.microsoft.com/entra/identity-platform/tutorial-single-page-app-angular-sign-in-sign-out'],
  ],

  arch: [
    {
      id: 'authflow', title: 'Token flow: guard, interceptor, API, IdP', vb: [360, 440],
      desc: 'A signed-in user opens a page. The <b>route guard</b> only decides what to show; the <b>auth interceptor</b> adds the access token to calls for your own API. When the token is invalid, the interceptor asks the <b>identity provider</b> for a new one. If renewal fails, the user is sent to sign-in. The <b>API</b> is where authorization really happens.',
      normal: 'Normal day: requests carry a valid token, the API answers, and now and then the interceptor renews a token (the thin path to the identity provider).',
      zones: [{ label: 'Browser (untrusted)', x: 8, y: 76, w: 344, h: 130, tone: 'net' }, { label: 'Servers (trusted)', x: 8, y: 236, w: 344, h: 110, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'User action', sub: 'click, navigate', icon: '👆', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Anything that causes a page to load or a call to be made.' } },
        { id: 'guard', label: 'Route guard', sub: 'UX only', icon: '🚪', x: 90, y: 130, conc: 8, cap: 14,
          info: { what: 'A <code>canActivate</code>/<code>canMatch</code> function: redirects to sign-in when no session is known and hides pages the user cannot use.', how: ['Runs in the browser, so it can be bypassed', 'Returns a <code>UrlTree</code> to redirect'], breaks: ['Treating it as the only permission check: attackers call the API directly'] } },
        { id: 'int', label: 'Interceptor', sub: 'adds Bearer token', icon: '🔑', x: 270, y: 130, retries: 1, retryDelay: 0.6, conc: 8, cap: 14,
          info: { what: 'A functional <code>HttpInterceptorFn</code> that clones the request with <code>Authorization: Bearer ...</code> for your own API origins and handles <code>401</code>.', how: ['Token read from an in-memory signal', 'Skips third-party URLs so the token is not leaked', 'On 401: renew once, retry, else sign out'], breaks: ['Attaching the token to every URL', 'Several parallel 401s each starting a refresh (use a shared refresh)'], see: 'http-client' } },
        { id: 'api', label: 'Resource API', sub: 'validates + authorizes', icon: '🔌', x: 270, y: 290, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'Validates the token (signature, issuer, audience, expiry) and checks roles/ownership for every call. Returns 401 or 403 when not allowed.', cost: 'The only place a permission can really be enforced.', breaks: ['Skipping the audience check', 'Relying on the client to hide actions'] } },
        { id: 'idp', label: 'Auth provider', sub: 'OIDC / token endpoint', icon: '🪪', x: 90, y: 290, kind: 'ext', conc: 4, cap: 4,
          info: { what: 'Issues tokens (Authorization Code + PKCE), renews them with refresh tokens or silent sign-in, and shows the login page.', breaks: ['Outage: new sign-ins and renewals fail, existing short-lived tokens keep working until expiry'] } },
        { id: 'login', label: 'Sign-in page', sub: 'redirect / error', icon: '🔐', x: 180, y: 396, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Where the user lands when no usable token exists: a redirect to the identity provider or an error screen.' } },
      ],
      links: [
        { from: 'user', to: 'guard', w: 1, label: 'navigate' },
        { from: 'user', to: 'int', w: 2, label: 'API call' },
        { from: 'guard', to: 'int', label: 'HttpClient' },
        { from: 'int', to: 'api', w: 5, sync: true, label: 'Bearer' },
        { from: 'int', to: 'idp', w: 1, sync: true, label: 'renew token' },
        { from: 'int', to: 'login', fail: true, label: 'give up', via: [[180, 340]] },
      ],
      scenarios: [
        { id: 'idpdown', label: 'IdP unavailable', down: ['idp'], desc: '<b>The identity provider is down.</b> Calls with a still-valid token keep working through the API. Token renewals fail (amber retries), then the interceptor gives up and the user lands on the sign-in page (red). Short token lifetimes mean outages are felt quickly: balance lifetime against availability.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is down</b> (not an auth problem). Calls fail, the interceptor retries once, then the error goes to the fallback. Do not treat every error as "sign out": only <code>401</code> should clear the session.' },
        { id: 'spike', label: 'Users x4', load: 4, desc: '<b>Traffic x4.</b> The interceptor is cheap (a header clone), so the limits are the API and the token endpoint. Watch the thin renew path: many tabs renewing at once can overload the identity provider, so renew once and share the result.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Sign in with Authorization Code + PKCE, then call the API', diagram: 'authflow',
      desc: 'What really travels between the browser, the identity provider and your API.',
      steps: [
        { t: 'Guard sends an unknown user to sign-in', links: ['user>guard'], nodes: ['guard'], d: '<p>The guard sees no session and returns a redirect. The auth library creates a random <code>code_verifier</code>, hashes it into a <code>code_challenge</code>, stores the verifier and a <code>state</code> value (CSRF protection for the login itself), then navigates the browser to the identity provider\'s <code>/authorize</code> URL.</p>', tip: 'Use a maintained library; the details (state, nonce, redirect URI matching) are easy to get wrong.' },
        { t: 'The user signs in at the identity provider', nodes: ['idp'], d: '<p>Credentials are typed into the <b>identity provider\'s</b> page, never into your Angular app. After success the provider redirects back to your <code>redirect_uri</code> with a short-lived <code>code</code> and the same <code>state</code>.</p>' },
        { t: 'Code is exchanged for tokens', links: ['int>idp'], nodes: ['idp'], d: '<p>The app checks <code>state</code>, then POSTs the <code>code</code> plus the original <code>code_verifier</code> to the token endpoint. Only the party that started the flow knows the verifier, so a stolen code is useless. The response holds an <b>access token</b>, an <b>ID token</b> and usually a <b>refresh token</b>.</p>', warn: 'Where you keep these (memory, storage, or not at all with a BFF) is the key security decision.' },
        { t: 'Interceptor attaches the access token', links: ['user>int', 'guard>int'], nodes: ['int'], d: '<p>For each <code>HttpClient</code> call to your API origin the interceptor clones the request and sets <code>Authorization: Bearer &lt;access token&gt;</code>. Calls to other hosts are passed through unchanged.</p>' },
        { t: 'The API validates and authorizes', links: ['int>api'], nodes: ['api'], d: '<p>The API checks signature (against the provider\'s public keys), <code>iss</code>, <code>aud</code>, <code>exp</code> and scopes, then applies <b>its own business rules</b> (is this order yours?). It answers <code>401</code> (not authenticated), <code>403</code> (not allowed) or the data.</p>', tip: 'This step is the real security boundary. Everything in the browser is a convenience.' },
        { t: 'Expired token: renew once, share the result', links: ['int>idp'], nodes: ['int', 'idp'], d: '<p>On <code>401</code> the interceptor asks for a new access token (refresh-token grant, ideally with <b>rotation</b> so each refresh token is single-use) and retries the original request once. Parallel requests should wait for the same renewal instead of each starting one.</p>' },
        { t: 'Renewal fails: sign out cleanly', links: ['int>login'], nodes: ['login'], d: '<p>If the refresh token is expired, revoked or the provider is unreachable, the app clears its in-memory state and routes to sign-in. Keep the user\'s place (return URL) so they come back where they were.</p>', warn: 'Never loop: one retry, then stop.' },
      ],
    },
  ],

  playground: [
    {
      title: 'What the sanitizer removes (and what bypass means)',
      desc: 'The same hostile string is shown three ways: escaped as text, bound to <code>[innerHTML]</code> (sanitized), and run through <code>DomSanitizer.sanitize</code> by hand. The URL sanitizer rewrites a <code>javascript:</code> link to <code>unsafe:</code>. Open the Console: Angular warns when it strips content.',
      try: ['Change <code>evil</code> to include an <code>&lt;iframe src="https://example.com"&gt;</code> and see it disappear.', 'Press "Bypass (dangerous)" and watch the Console: the <code>onerror</code> handler of the image <b>runs</b> because you told Angular to trust it.', 'Replace the bypass with a call to a sanitizer you control: what would you allow?'],
      code: `import { Component, signal, inject, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

@Component({
  selector: 'app-root',
  template: \`
    <h3>1. Interpolation: text, always safe</h3>
    <pre>{{ evil }}</pre>
    <h3>2. [innerHTML]: sanitized by Angular</h3>
    <div class="out" [innerHTML]="mode() === 'safe' ? evil : trusted"></div>
    <h3>3. DomSanitizer.sanitize(HTML)</h3>
    <pre>{{ cleaned }}</pre>
    <h3>4. URL context</h3>
    <pre>{{ cleanUrl }}</pre>
    <button (click)="mode.set('safe')">Sanitized</button>
    <button (click)="mode.set('bypass')">Bypass (dangerous)</button>
    <p>mode: {{ mode() }}</p>
  \`,
})
export class App {
  private s = inject(DomSanitizer);
  mode = signal<'safe' | 'bypass'>('safe');
  evil = '<b>bold</b> <img src=x onerror=console.log("PWNED")> <script>console.log("script")</script>';
  trusted = this.s.bypassSecurityTrustHtml(this.evil);
  cleaned = this.s.sanitize(SecurityContext.HTML, this.evil);
  cleanUrl = this.s.sanitize(SecurityContext.URL, 'javascript:alert(1)');
}` },
    {
      title: 'Auth interceptor: token in memory, only for your API',
      desc: 'A functional interceptor reads the token from a signal in an <code>AuthService</code>, adds the <code>Authorization</code> header to your API origin only, and leaves third-party calls alone. <code>HttpTestingController</code> plays the server so you can see the headers.',
      try: ['Call <code>auth.signOut()</code> before the requests: no header is added.', 'Change the API prefix and see the token no longer attached.', 'Make the fake server answer 401 and sign the user out in a <code>catchError</code>.'],
      code: `import { Component, Injectable, signal, inject } from '@angular/core';
import { HttpClient, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

@Injectable({ providedIn: 'root' })
class AuthService {
  accessToken = signal<string | null>('tok_abc123');   // memory, not localStorage
  signOut() { this.accessToken.set(null); }
}

const API = 'https://api.shop.example/';
const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).accessToken();
  if (!token || !req.url.startsWith(API)) return next(req);
  return next(req.clone({ setHeaders: { Authorization: 'Bearer ' + token } }));
};

const appProviders = [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()];

@Component({
  selector: 'app-root',
  template: \`<h3>Requests seen by the server</h3>
    @for (l of log(); track l) { <p>{{ l }}</p> }\`,
})
export class App {
  log = signal<string[]>([]);
  constructor() {
    const http = inject(HttpClient), mock = inject(HttpTestingController);
    for (const url of [API + 'orders', 'https://cdn.other.example/logo.svg']) {
      http.get(url, { responseType: 'text' }).subscribe();
      const r = mock.expectOne(url);
      this.log.update(l => [...l, url.replace('https://', '') + ' -> Authorization: ' + r.request.headers.get('Authorization')]);
      r.flush('ok');
    }
  }
}` },
  ],

  options: {
    intro: 'How to authenticate an Angular front end. The choice is mostly about <b>where tokens live</b> and who performs the OIDC flow.',
    cols: ['', 'How it works', 'XSS risk', 'CSRF', 'Effort', 'Good for'],
    rows: [
      ['SPA + OIDC Code + PKCE, tokens in memory', 'Library in the browser runs the flow; access token held in a service signal; renewal by refresh token or silent sign-in', 'Medium: XSS can use the token while the page is open, but cannot read it after', 'Not affected (Bearer header)', 'Medium', 'Most business apps and SPAs (recommended default for typical risk)'],
      ['SPA + tokens in localStorage / sessionStorage', 'Same flow, token persisted so reloads stay signed in', 'High: any XSS can copy a long-lived token', 'Not affected', 'Low', 'Prototypes, low-value data; avoid for refresh tokens'],
      ['BFF + HttpOnly session cookie', 'Server-side component does OIDC, holds tokens, browser gets a Secure HttpOnly SameSite cookie; API calls go through the BFF', 'Lowest token exposure (no token in JS)', 'Needs SameSite + XSRF token', 'Higher (extra server)', 'Banking, admin consoles, regulated data; recommended when you control a backend'],
      ['Classic cookie session with the same-site backend', 'Backend renders login, issues session cookie; Angular only calls same-site API', 'Low token exposure', 'Needs XSRF protection (HttpClient support)', 'Low if backend already does it', 'Apps served from the same domain as their API'],
      ['Platform-provided auth (hosting layer sign-in)', 'Hosting service (for example static web app auth or an auth proxy) handles sign-in and injects identity', 'Low (no token in JS)', 'Depends on setup', 'Low', 'Internal tools, quick start; check its limits for custom roles'],
    ],
    best: [
      { name: 'SPA + PKCE, tokens in memory', when: 'You call APIs from many origins, the data is normal business data, and you want a standard, well-supported setup.' },
      { name: 'BFF + HttpOnly cookie', when: 'Tokens are very valuable, the app handles money or personal data, or compliance wants no tokens in the browser.' },
      { name: 'Platform auth / classic cookie session', when: 'You already have a same-site backend or want the fastest safe start for an internal tool.' },
    ],
  },
  decide: {
    title: 'Which sign-in architecture?', start: 'q1',
    nodes: {
      q1: { q: 'Do you operate (or can you add) a small server next to the Angular app?', a: [['Yes', 'q2'], ['No, static hosting only', 'q3']] },
      q2: { q: 'Is the data high value (money, health, admin powers)?', a: [['Yes', 'bff'], ['No', 'q3']] },
      q3: { q: 'Is the API on the same site (same registrable domain) as the app?', a: [['Yes', 'cookie'], ['No / many APIs', 'spa']] },
      bff: { r: 'BFF with HttpOnly cookie', why: 'No token ever reaches JavaScript, which removes the biggest XSS payoff. Add SameSite cookies and XSRF protection.' },
      cookie: { r: 'Cookie session on the same site', why: 'Simple and safe if you enable SameSite and the HttpClient XSRF protection. Keep the cookie HttpOnly.' },
      spa: { r: 'OIDC Code + PKCE with tokens in memory', why: 'The standard public-client setup. Keep access tokens short-lived, rotate refresh tokens, and rely on CSP/Trusted Types for XSS defence in depth.' },
    },
  },

  build: {
    intro: 'Harden a small Angular app: sanitization rules, an auth interceptor, XSRF configuration, security headers and dependency checks in CI.',
    arch: 'A baseline app with no <code>bypassSecurityTrust*</code>, token-aware interceptor, strict headers on the host and an audit step in the pipeline.',
    verify: ['Search the codebase for <code>bypassSecurityTrust</code> and <code>innerHTML</code>: each hit has a comment explaining why it is safe.', 'Open DevTools Network: the Authorization header appears only on your API origin.', 'Response headers include CSP, HSTS and <code>nosniff</code> (check with an online scanner or <code>curl -I</code>).', 'CI fails when <code>npm audit --audit-level=high</code> finds a problem.'],
    steps: [
      { t: 'Ban risky patterns with lint', d: '<p>Make the rule visible in review. <code>no-restricted-syntax</code> can flag direct <code>innerHTML</code> writes; some teams add a custom rule for <code>bypassSecurityTrust</code>.</p>', config: `// eslint.config.js (fragment)
export default [{
  files: ['**/*.ts'],
  rules: {
    'no-eval': 'error',
    'no-restricted-syntax': ['error',
      { selector: "MemberExpression[property.name='innerHTML']", message: 'Use [innerHTML] binding or a sanitizer.' },
      { selector: "CallExpression[callee.property.name=/^bypassSecurityTrust/]", message: 'Needs a security review comment.' }],
  },
}];` },
      { t: 'Add the auth interceptor', d: '<p>Register it once in <code>app.config.ts</code>. Keep the token in a signal inside <code>AuthService</code> and attach it only to your API origin (see the Try it example).</p>', code: `// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([authInterceptor]),
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
    ),
  ],
};` },
      { t: 'Guard routes for UX, authorize on the server', d: '<p>The guard redirects; the API enforces.</p>', code: `export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  return auth.isSignedIn() ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

// routes
{ path: 'admin', canMatch: [authGuard], loadChildren: () => import('./admin/admin.routes') }` },
      { t: 'Send security headers from the host', d: '<p>Example for Azure Static Web Apps (<code>staticwebapp.config.json</code>); other hosts have equivalent files. Start the CSP in report-only mode.</p>', config: `{
  "globalHeaders": {
    "Content-Security-Policy-Report-Only": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://api.shop.example; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
  }
}` },
      { t: 'Audit dependencies in CI', d: '<p>Install exactly what the lockfile says and fail the build on serious known vulnerabilities.</p>', shell: `npm ci
npm audit --audit-level=high
npm ls --all > deps.txt   # keep as an artifact for review` },
      { t: 'Test the unhappy path', d: '<p>Write a unit test that proves the interceptor does not leak the token to another host (the Try it example shows the shape with <code>HttpTestingController</code>), and an e2e test that a normal user gets <code>403</code> from an admin endpoint called directly.</p>' },
    ],
  },

  pitfalls: [
    { t: 'A pipe that trusts everything', symptom: 'A comment containing an image handler runs for every visitor.', cause: 'A <code>trustHtml</code> pipe wraps <code>bypassSecurityTrustHtml</code> and is used on user content.', fix: 'Remove the pipe. Sanitize with DOMPurify (allow-list) and bypass only the cleaned result, or rely on Angular\'s default <code>[innerHTML]</code> sanitization.' },
    { t: 'Token sent to third-party hosts', symptom: 'The bearer token shows up in the logs of an analytics or CDN provider.', cause: 'The interceptor attaches <code>Authorization</code> to every request.', fix: 'Check the URL against an allow-list of your API origins before adding the header.' },
    { t: 'Refresh token in localStorage', symptom: 'After an XSS incident attackers keep access for weeks.', cause: 'Long-lived refresh tokens were stored where scripts can read them.', fix: 'Keep tokens in memory, rotate refresh tokens and detect reuse, or move to a BFF with HttpOnly cookies.' },
    { t: 'Authorization only in guards', symptom: 'A normal user reads admin data by calling the API.', cause: 'Permissions were enforced by <code>canActivate</code> and hidden buttons.', fix: 'Enforce roles and ownership in the API for every endpoint, and test with a low-privilege token.' },
    { t: 'XSRF header never sent', symptom: 'POST requests fail with 403 on a cookie-session API.', cause: 'Request goes to an absolute URL on a different origin, or the cookie is HttpOnly so Angular cannot read it, or the name differs.', fix: 'Use relative URLs or a same-origin proxy, make the token cookie readable, and match <code>cookieName</code>/<code>headerName</code> with <code>withXsrfConfiguration</code>.' },
    { t: 'CSP blocks component styles', symptom: 'The app renders unstyled after enabling a strict <code>style-src</code>.', cause: 'Angular injects inline <code>&lt;style&gt;</code> tags without a nonce.', fix: 'Add <code>ngCspNonce</code> to the root element (or provide <code>CSP_NONCE</code>) with a fresh nonce per response, and allow it in <code>style-src</code>.' },
    { t: 'Secrets in environment files', symptom: 'A cloud key is abused after someone views the bundle.', cause: 'A private API key was placed in an environment/config file.', fix: 'Rotate it. Call privileged services from a backend; use only keys that are meant to be public and restrict them by domain and quota.' },
    { t: 'Dynamic template from user data', symptom: 'Server-side or client-side code execution through a crafted string.', cause: 'A component or template was compiled at runtime from untrusted text (JIT/<code>createComponent</code> with a built template).', fix: 'Never compile user-controlled templates. Use data-driven rendering with known components.' },
  ],
  checklist: [
    'No <code>bypassSecurityTrust*</code> on user-controlled data; each remaining use has a written justification.',
    'No direct <code>innerHTML</code>/<code>outerHTML</code>/<code>document.write</code> with dynamic content; rich text is sanitized with an allow-list.',
    'Server enforces authentication and authorization on every endpoint; tested with a low-privilege user.',
    'Sign-in uses Authorization Code + PKCE through a maintained library (or a BFF); no implicit flow.',
    'Tokens held in memory or in a BFF session; access tokens are short-lived; refresh tokens rotate.',
    'Interceptor adds tokens only to your own API origins; 401 handling does one refresh then signs out.',
    'XSRF protection configured to match the server if cookies authenticate API calls; SameSite set on cookies.',
    'CSP (starting report-only), HSTS, <code>nosniff</code>, referrer and frame protections set at the host; Trusted Types considered.',
    'No secrets in the repo, environment files or source maps served to users.',
    '<code>npm ci</code> + audit + automated update PRs in CI; Angular kept on a supported version.',
  ],
  quiz: [
    { q: 'What does <code>{{ comment }}</code> do with the string <code>&lt;script&gt;alert(1)&lt;/script&gt;</code>?', a: ['Runs the script', 'Shows it as plain text', 'Strips it silently and shows nothing', 'Throws a compile error'], c: 1, why: 'Interpolation sets text content, so the characters are displayed, never parsed as tags.' },
    { q: 'What does <code>bypassSecurityTrustHtml</code> actually do?', a: ['Cleans the HTML so it is safe', 'Tells Angular to skip sanitization for that value; you vouch for it', 'Encrypts the string', 'Only works in development'], c: 1, why: 'It returns a wrapper that disables the sanitizer for that binding. It makes nothing safe by itself.' },
    { q: 'Which statement about route guards is correct?', a: ['A <code>canActivate</code> guard is enough to protect an admin API', 'Guards are a usability feature; the server must authorize every request', 'Guards run on the server in SPAs', 'Guards stop users from downloading lazy chunks'], c: 1, why: 'Guards run in the user\'s browser and can be bypassed. Chunks are public files too.' },
    { q: 'Which token storage option gives XSS the least to steal?', a: ['localStorage', 'sessionStorage', 'A BFF session with an HttpOnly cookie', 'A global window variable'], c: 2, why: 'With a BFF the browser JavaScript never sees tokens, so there is nothing reusable to exfiltrate.' },
    { q: 'When does Angular\'s built-in XSRF support add <code>X-XSRF-TOKEN</code>?', a: ['On every request including GET', 'On mutating requests to same-origin/relative URLs, using the <code>XSRF-TOKEN</code> cookie value', 'Only on requests to other origins', 'Only when you call <code>sanitize()</code>'], c: 1, why: 'It copies the cookie into the header for POST/PUT/DELETE-style requests to relative or same-origin URLs, and the server must verify it.' },
    { q: 'Why is PKCE important for a SPA?', a: ['It encrypts the access token', 'It lets a public client (no secret) prove it started the flow, so a stolen code is useless', 'It replaces HTTPS', 'It removes the need for an identity provider'], c: 1, why: 'The code_verifier/challenge pair binds the authorization code to the app instance that requested it.' },
    { q: 'Where should the interceptor attach <code>Authorization: Bearer</code>?', a: ['To every request', 'Only to requests for your own API origins', 'Only to GET requests', 'To requests on cross-origin images'], c: 1, why: 'Attaching it everywhere leaks the token to third parties.' },
    { q: 'What does a nonce-based CSP require from Angular apps with component styles?', a: ['Nothing', 'A per-response nonce supplied through <code>ngCspNonce</code> or the <code>CSP_NONCE</code> token', 'Disabling Ivy', 'Using only global CSS'], c: 1, why: 'Component styles are inline style elements; the runtime must add your nonce to them.' },
  ],
});

BOOK.add({
  id: 'accessibility', part: 16, order: 2, icon: '♿', minutes: 35,
  title: 'Accessibility',
  tagline: 'Semantic templates, ARIA bindings, focus on route change, live announcements, CDK a11y, the Angular Aria package, lint rules and axe testing.',
  summary: 'Accessibility (a11y) means everyone can use your app: with a keyboard only, a screen reader, zoom, high contrast or reduced motion. Angular does not make an app accessible by itself, but its tools make the <b>right way easy</b>: native elements in templates, ARIA bindings, the CDK <b>a11y</b> package (focus trap, live announcer, key managers), and lint rules that catch mistakes at build time. The hard part in a single-page app is what the browser normally does for free and a SPA breaks: <b>focus and announcements when the "page" changes</b>.',
  analogy: 'A building has stairs for most people, but a ramp, a lift and signs in large print make it usable for all. A <code>&lt;div (click)&gt;</code> is a door painted on a wall: it looks like a door, but a keyboard user or screen reader cannot open it. A <code>&lt;button&gt;</code> is a real door with a handle, a label and a lock built in.',
  points: [
    '<b>Use the right element first.</b> <code>button</code>, <code>a</code>, <code>label</code>, <code>nav</code>, <code>main</code>, headings, lists and tables give keyboard support and screen-reader meaning for free. ARIA is for what HTML cannot express.',
    '<b>First rule of ARIA: do not use ARIA</b> when a native element does the job. Wrong ARIA is worse than none.',
    '<b>Bind ARIA state from signals</b>: <code>[attr.aria-expanded]="open()"</code> (and in recent versions the direct <code>[aria-expanded]</code> form also works). State in the template must match what the user sees.',
    '<b>SPA route changes are silent.</b> Update the document title, move focus to the new heading or main region, and announce in a live region.',
    '<b>CDK a11y</b> provides tested building blocks: <code>cdkTrapFocus</code>, <code>LiveAnnouncer</code>, <code>FocusMonitor</code>, <code>ListKeyManager</code>.',
    '<b>Automate what can be automated</b> (angular-eslint template rules, axe in unit/e2e tests, Storybook a11y) and <b>test by hand</b> for the rest: keyboard, screen reader, zoom.',
    '<b>Design matters as much as code:</b> contrast, visible focus rings, target size, text that can grow, no meaning by colour alone, respect <code>prefers-reduced-motion</code>.',
  ],
  read: [
    { h: 'What accessibility means in practice (WCAG, POUR, who benefits)', p: `
      <p>The international standard is <b>WCAG</b> (Web Content Accessibility Guidelines); most laws and procurement rules ask for <b>level AA</b> of a recent version (2.1 or 2.2). WCAG is organised as four principles, <b>POUR</b>:</p>
      <table><tr><th>Principle</th><th>Meaning</th><th>Angular example</th></tr>
      <tr><td><b>P</b>erceivable</td><td>Content can be seen or heard by everyone</td><td><code>alt</code> text, contrast, captions, labels that exist in the DOM</td></tr>
      <tr><td><b>O</b>perable</td><td>Every control works with a keyboard and enough time</td><td>Real buttons, visible focus, no keyboard traps, skip link</td></tr>
      <tr><td><b>U</b>nderstandable</td><td>Predictable behaviour, clear errors</td><td>Error messages tied to inputs, consistent navigation, <code>lang</code> attribute</td></tr>
      <tr><td><b>R</b>obust</td><td>Works with assistive technology now and later</td><td>Valid semantics, correct roles and states, no custom widgets without ARIA patterns</td></tr></table>
      <p>It is not only for blind users. Keyboard users include people with motor impairments and power users; captions help in noisy places; good contrast helps everyone in sunlight; large targets help on phones. Many organisations and governments require conformance, so treat it like security: part of "done", not a late polish.</p>
      <p class="note">Automated tools find roughly a third to half of WCAG problems (missing labels, contrast, invalid ARIA). The rest (is the focus order sensible? does the dialog make sense by ear?) needs human testing.</p>` },
    { h: 'Semantic templates and ARIA bindings', p: `
      <p>The accessibility tree (what a screen reader sees) is built from your DOM. So the first job is to write a good DOM. Angular templates are plain HTML, so all normal rules apply.</p>
<pre><code>&lt;!-- Bad: looks like a button, is nothing to assistive tech --&gt;
&lt;div class="btn" (click)="save()"&gt;Save&lt;/div&gt;

&lt;!-- Good: focusable, Enter and Space work, role is "button" --&gt;
&lt;button type="button" (click)="save()"&gt;Save&lt;/button&gt;

&lt;!-- Landmarks and a skip link --&gt;
&lt;a class="skip" href="#main"&gt;Skip to content&lt;/a&gt;
&lt;header&gt;...&lt;/header&gt;
&lt;nav aria-label="Main"&gt;...&lt;/nav&gt;
&lt;main id="main" tabindex="-1"&gt;&lt;router-outlet /&gt;&lt;/main&gt;</code></pre>
      <p><b>ARIA bindings.</b> When you need ARIA, bind it to state. ARIA attributes historically have no matching DOM property, so Angular needs the attribute form: <code>[attr.aria-expanded]="open()"</code>, <code>[attr.aria-controls]="panelId"</code>, <code>[attr.aria-label]="label()"</code>. In recent Angular versions you can also write <code>[aria-expanded]="open()"</code> and the compiler sets the attribute (and removes it for <code>null</code>); both work, so follow your team\'s lint rule. A few patterns:</p>
      <ul>
        <li><b>Disclosure/accordion:</b> a <code>button</code> with <code>aria-expanded</code> and <code>aria-controls</code>; panel with a matching <code>id</code>.</li>
        <li><b>Form errors:</b> <code>aria-invalid</code> on the input, <code>aria-describedby</code> pointing to the error element, and error text in <code>role="alert"</code> or a polite live region.</li>
        <li><b>Current page:</b> <code>routerLinkActive</code> together with <code>ariaCurrentWhenActive="page"</code> on links.</li>
        <li><b>Icon buttons:</b> <code>aria-label</code> (or visually hidden text); decorative icons get <code>aria-hidden="true"</code>.</li>
        <li><b>Loading states:</b> <code>aria-busy</code> on the region and an announced status text, not only a spinner.</li>
        <li><b>Labels:</b> every input needs a name: a <code>&lt;label for&gt;</code> (best), or <code>aria-label</code>/<code>aria-labelledby</code>. A <code>placeholder</code> is not a label.</li>
      </ul>
      <p>With the control flow blocks, keep the DOM order logical: <code>@if</code>/<code>@for</code> insert real elements, so reading order equals source order. Use CSS only for visuals, not to reorder content that keyboard users traverse.</p>` },
    { h: 'Focus, announcements and route changes in a single-page app', p: `
      <p>In a normal website a click loads a new page: the browser resets focus to the top, reads the new <code>&lt;title&gt;</code> and a screen reader starts reading. In a SPA the router swaps components, <b>nothing resets</b>. A keyboard user\'s focus is left on a link that may no longer exist; a screen reader user hears silence and does not know anything changed.</p>
      <p>Angular\'s router does not do this for you (apart from options such as scroll restoration), so every app needs a small, shared policy:</p>
      <ol>
        <li><b>Set a meaningful title</b> per route with the route <code>title</code> property or a custom <code>TitleStrategy</code> (for example "Orders - Shop"). The <code>Title</code> service from <code>@angular/platform-browser</code> sets it manually.</li>
        <li><b>Move focus</b> after navigation to the main heading (<code>h1</code> with <code>tabindex="-1"</code>) or the <code>main</code> region, once the new view is rendered (use <code>afterNextRender</code> or the router\'s <code>NavigationEnd</code> event). Skip this on the very first load.</li>
        <li><b>Announce</b> the change through a polite live region (<code>role="status"</code> / <code>aria-live="polite"</code>) such as "Orders page loaded", especially when you do not move focus.</li>
        <li><b>Restore focus</b> when something closes: a dialog should return focus to the button that opened it.</li>
        <li><b>Keep a skip link</b> to the main region as the first focusable item.</li>
      </ol>
<pre><code>@Injectable({ providedIn: 'root' })
export class RouteA11y {
  private router = inject(Router);
  private injector = inject(Injector);
  private title = inject(Title);
  announcement = signal('');

  start() {
    this.router.events.pipe(filter(e =&gt; e instanceof NavigationEnd)).subscribe(() =&gt; {
      afterNextRender(() =&gt; {
        document.querySelector&lt;HTMLElement&gt;('h1')?.focus();
        this.announcement.set(this.title.getTitle() + ' loaded');
      }, { injector: this.injector });
    });
  }
}</code></pre>
      <p><b>Dynamic content</b> follows the same idea: when a search returns results, announce "12 results"; when something is added to a cart, announce it without stealing focus.</p>` },
    { h: 'CDK a11y: focus trap, live announcer, focus monitor, key managers', p: `
      <p>The Angular CDK (<code>@angular/cdk/a11y</code>, a separate package) holds the building blocks that Angular Material uses. You can use them directly with any UI.</p>
      <table><tr><th>Tool</th><th>What it does</th><th>Use for</th></tr>
      <tr><td><code>cdkTrapFocus</code> (<code>FocusTrap</code>)</td><td>Keeps Tab and Shift+Tab inside an element; can auto-capture focus and restore it on destroy</td><td>Modal dialogs, drawers</td></tr>
      <tr><td><code>LiveAnnouncer</code></td><td>Service: <code>announce('Saved', 'polite')</code> writes to a hidden live region</td><td>Status messages, route changes, async results</td></tr>
      <tr><td><code>cdkAriaLive</code></td><td>Directive that announces changes of an element\'s text</td><td>Counters, results count</td></tr>
      <tr><td><code>FocusMonitor</code></td><td>Tells whether focus came from keyboard, mouse, touch or program, and adds CSS classes</td><td>Show focus rings for keyboard users only</td></tr>
      <tr><td><code>ListKeyManager</code>, <code>FocusKeyManager</code>, <code>ActiveDescendantKeyManager</code></td><td>Arrow-key, Home/End, type-ahead navigation through a list; either moves real focus (roving) or sets <code>aria-activedescendant</code></td><td>Menus, listboxes, toolbars, custom selects</td></tr>
      <tr><td><code>InteractivityChecker</code>, <code>HighContrastModeDetector</code></td><td>Is an element focusable/visible; detect forced-colors mode</td><td>Library code</td></tr></table>
<pre><code>import { LiveAnnouncer } from '@angular/cdk/a11y';

@Component({ ... })
export class CartButton {
  private live = inject(LiveAnnouncer);
  add(item: Item) {
    this.cart.add(item);
    this.live.announce(item.name + ' added to cart. ' + this.cart.count() + ' items.', 'polite');
  }
}

// Dialog template
&lt;div role="dialog" aria-modal="true" aria-labelledby="dlg-title" cdkTrapFocus cdkTrapFocusAutoCapture&gt;
  &lt;h2 id="dlg-title"&gt;Delete order?&lt;/h2&gt;
  ...
&lt;/div&gt;</code></pre>
      <p>Inside, the key managers are small state machines: they hold an array of items and an active index, react to <code>keydown</code> and emit "change". That is the pattern behind every composite widget (menu, tabs, listbox), and it is why you should reuse them instead of writing arrow-key code again.</p>` },
    { h: 'The Angular Aria package, headless components and UI kits', p: `
      <p>Custom widgets (tabs, combobox, tree, menu) are the hardest part: each has a documented ARIA pattern with exact roles, states and keyboard rules. There are three ways to get them right:</p>
      <ul>
        <li><b>Use a UI kit whose components are tested for accessibility</b>: Angular Material/CDK, PrimeNG, Taiga UI, Spartan (headless, built on the CDK and Radix-style ideas). Most of your app should simply use these.</li>
        <li><b>Headless primitives</b>: behaviour and ARIA without styling, so you own the look. The Angular team has been building an <code>@angular/aria</code> package of such directives (accordion, tabs, listbox, menu, combobox, tree, grid and similar). At the time of writing it is in developer preview, so check the current status and API on angular.dev before relying on it.</li>
        <li><b>Hand-roll</b> following the WAI-ARIA Authoring Practices pattern. Only when nothing else fits, and test with real screen readers.</li>
      </ul>
      <p>Whatever you choose: do not mix partial ARIA with native semantics (a <code>div role="button"</code> still needs <code>tabindex</code>, Enter and Space handling). Prefer <code>&lt;button&gt;</code>.</p>` },
    { h: 'Forms, errors, colour, motion and content', p: `
      <ul>
        <li><b>Forms:</b> visible <code>label</code> per control, <code>autocomplete</code> tokens, required marked in text (not just a red star), grouped radios in <code>fieldset/legend</code>. Show errors <b>next to the field</b>, link them with <code>aria-describedby</code>, and on failed submit move focus to the first invalid field or an error summary. Reactive Forms and Signal Forms expose state (<code>invalid</code>, <code>touched</code>) you can bind to <code>aria-invalid</code>.</li>
        <li><b>Contrast:</b> text 4.5:1, large text and UI parts 3:1. Check design tokens once rather than each screen.</li>
        <li><b>Focus visible:</b> never remove outlines without a replacement; use <code>:focus-visible</code> styles with enough contrast.</li>
        <li><b>Motion:</b> respect <code>@media (prefers-reduced-motion: reduce)</code> in CSS and in animation code (<a href="#/c/animations">Animations</a>); avoid auto-playing motion.</li>
        <li><b>Zoom and reflow:</b> layouts must work at 200% zoom and 320 px width; use relative units.</li>
        <li><b>Language and direction:</b> set <code>lang</code> on <code>html</code> (and on foreign phrases) and <code>dir</code> for right-to-left languages (<a href="#/c/i18n">Internationalization</a>).</li>
        <li><b>Images and icons:</b> meaningful <code>alt</code>, empty <code>alt=""</code> for decoration; icon fonts and SVGs need names or <code>aria-hidden</code>.</li>
        <li><b>Tables:</b> use real <code>table</code> with <code>th scope</code> and a caption; virtual-scroll and grids need extra ARIA work.</li>
        <li><b>Time limits and toasts:</b> auto-dismissing messages must be announced and long enough to read (or dismissible).</li>
        <li><b>Tooltips and hover menus:</b> content on hover must also appear on focus and be dismissible.</li>
        <li><b>Target size:</b> aim for at least 24 px (WCAG 2.2) and ideally 44 px touch targets.</li>
      </ul>` },
    { h: 'Linting and testing: how to keep it accessible', p: `
      <p>Three layers catch different things:</p>
      <ol>
        <li><b>Lint the templates.</b> <code>angular-eslint</code> ships a ready accessibility config (<code>templateAccessibility</code>) with rules such as <code>@angular-eslint/template/alt-text</code>, <code>click-events-have-key-events</code>, <code>interactive-supports-focus</code>, <code>label-has-associated-control</code>, <code>valid-aria</code>, <code>role-has-required-aria</code>, <code>no-autofocus</code>, <code>no-positive-tabindex</code>, <code>mouse-events-have-key-events</code>, <code>elements-content</code> and <code>table-scope</code>. They run on every save and flag the "<code>div (click)</code>" class of bug immediately.</li>
        <li><b>Automated runtime checks with axe-core.</b> In component tests run axe on the rendered fixture (for example with <code>jest-axe</code>, or <code>axe-core</code> called directly); in end-to-end tests use <code>@axe-core/playwright</code> or <code>cypress-axe</code> on key pages and states (dialog open, error shown); in Storybook enable the a11y add-on so each component story is checked. Fail CI on new violations.</li>
        <li><b>Manual checks.</b> Unplug the mouse and tab through every flow (order, visible focus, no traps, Escape closes). Use a screen reader (NVDA or JAWS on Windows, VoiceOver on Apple devices, TalkBack on Android). Zoom to 200% and 400%. Run Lighthouse or browser devtools accessibility panes for a quick overview.</li>
      </ol>
<pre><code>// eslint.config.js (angular-eslint flat config)
import angular from 'angular-eslint';
export default tseslint.config(
  { files: ['**/*.html'], extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility] },
);

// component test with axe
const results = await axe.run(fixture.nativeElement);
expect(results.violations).toEqual([]);</code></pre>` },
  ],
  terms: [
    ['a11y', 'Short for accessibility ("a", 11 letters, "y"). Making software usable by people with disabilities and in varied situations.'],
    ['WCAG', 'Web Content Accessibility Guidelines; success criteria graded A, AA, AAA. Level AA is the common legal target.'],
    ['Accessibility tree', 'The browser\'s simplified version of the DOM that screen readers read: roles, names, states.'],
    ['ARIA', 'Accessible Rich Internet Applications: attributes (<code>role</code>, <code>aria-*</code>) that add meaning when native HTML is not enough.'],
    ['Landmark', 'A region such as <code>header</code>, <code>nav</code>, <code>main</code>, <code>footer</code> that lets screen reader users jump around.'],
    ['Live region', 'An element with <code>aria-live</code> (or <code>role="status"/"alert"</code>) whose text changes are announced automatically.'],
    ['LiveAnnouncer', 'CDK service that announces a message through a hidden live region: <code>announce(msg, politeness)</code>.'],
    ['Focus trap', 'Keeps keyboard focus inside a container (modal dialog) until it is closed. CDK: <code>cdkTrapFocus</code>.'],
    ['Roving tabindex', 'Technique where one item in a composite widget has <code>tabindex="0"</code> and the rest <code>-1</code>; arrow keys move it.'],
    ['aria-activedescendant', 'Attribute that points to the "current" child while real focus stays on the container (used by listboxes/comboboxes).'],
    ['ListKeyManager', 'CDK class that manages the active item index and keyboard navigation for a list of items.'],
    ['FocusMonitor', 'CDK service that classifies how an element got focus (keyboard, mouse, touch, program) so you can style focus rings.'],
    ['Skip link', 'First link on the page that jumps past repeated navigation to the main content.'],
    ['Accessible name', 'The text a screen reader announces for a control, from a label, <code>aria-label</code>, content or <code>aria-labelledby</code>.'],
    ['axe-core', 'Open-source engine that checks a rendered page against many accessibility rules; used by jest-axe, Playwright and Cypress plugins.'],
    ['prefers-reduced-motion', 'CSS media query telling you the user wants minimal animation.'],
  ],
  links: [
    ['Angular: Accessibility guide', 'https://angular.dev/best-practices/a11y'],
    ['Angular CDK: a11y package', 'https://material.angular.io/cdk/a11y/overview'],
    ['WAI-ARIA Authoring Practices (patterns)', 'https://www.w3.org/WAI/ARIA/apg/'],
    ['WCAG 2.2 quick reference', 'https://www.w3.org/WAI/WCAG22/quickref/'],
    ['angular-eslint template rules', 'https://github.com/angular-eslint/angular-eslint/tree/main/packages/eslint-plugin-template/docs/rules'],
    ['axe-core', 'https://github.com/dequelabs/axe-core'],
    ['Playwright accessibility testing', 'https://playwright.dev/docs/accessibility-testing'],
    ['MDN: ARIA', 'https://developer.mozilla.org/docs/Web/Accessibility/ARIA'],
  ],

  arch: [
    {
      id: 'a11yroute', title: 'A route change that everyone can follow', vb: [360, 440],
      desc: 'When the "page" changes in a single-page app, three things must happen for non-visual users: the <b>title</b> updates, <b>focus</b> moves to the new content, and a <b>live region</b> announces it. Each branch ends at the <b>screen reader</b>. If one branch is missing, the user loses a signal.',
      normal: 'Normal day: every navigation fans out to title, focus and announcement, and the screen reader gets all three.',
      zones: [{ label: 'Your accessibility policy', x: 8, y: 220, w: 344, h: 80, tone: 'sec' }],
      nodes: [
        { id: 'nav', label: 'Link activated', sub: 'keyboard or touch', icon: '⌨️', x: 180, y: 36, kind: 'source', rate: 0.8,
          info: { what: 'The user presses Enter on a link or taps it. Native <code>a</code> and <code>routerLink</code> make this work for keyboards automatically.', breaks: ['<code>div (click)</code> navigation: not reachable by keyboard'] } },
        { id: 'router', label: 'Router', sub: 'URL, guards, render', icon: '🧭', x: 180, y: 112, conc: 6, cap: 10,
          info: { what: 'Matches the URL, runs guards, creates the component and ends with a <code>NavigationEnd</code> event.', how: ['Does not move focus or announce by itself', 'Route <code>title</code> feeds <code>TitleStrategy</code>'], see: 'routing' } },
        { id: 'page', label: 'New view', sub: 'h1, main, content', icon: '📄', x: 180, y: 188, fanout: true, conc: 10, cap: 20,
          info: { what: 'The routed component is rendered with a heading structure and landmarks. After the first render the app triggers the three accessibility actions.' } },
        { id: 'title', label: 'Set title', sub: 'Title service', icon: '🏷️', x: 65, y: 262, w: 96, conc: 6, cap: 20,
          info: { what: 'Updates <code>document.title</code> ("Orders - Shop"). Screen readers read it, tabs and history show it.', how: ['Route <code>title:</code> or a <code>TitleStrategy</code>'], breaks: ['Same title on every page'] } },
        { id: 'focus', label: 'Move focus', sub: 'to h1 / main', icon: '🎯', x: 180, y: 262, w: 96, conc: 6, cap: 20,
          info: { what: 'Calls <code>focus()</code> on the new heading (<code>tabindex="-1"</code>) after render so the next Tab starts from the new content.', breaks: ['Focus stays on a removed link and falls back to the document body'] } },
        { id: 'live', label: 'Announce', sub: 'live region', icon: '📣', x: 295, y: 262, w: 96, conc: 6, cap: 20,
          info: { what: 'Writes "Orders loaded" into a polite live region (<code>LiveAnnouncer</code>).', how: ['Politeness: polite waits, assertive interrupts'], breaks: ['Updating a region that was inserted at the same time: some readers miss it, so keep the region in the DOM from the start'] } },
        { id: 'sr', label: 'Screen reader', sub: 'speech / braille', icon: '🔊', x: 180, y: 356, kind: 'store', conc: 12, cap: 30,
          info: { what: 'Assistive technology that reads the accessibility tree and live regions to the user.' } },
      ],
      links: [
        { from: 'nav', to: 'router' }, { from: 'router', to: 'page', label: 'NavigationEnd' },
        { from: 'page', to: 'title' }, { from: 'page', to: 'focus' }, { from: 'page', to: 'live' },
        { from: 'title', to: 'sr', label: 'title read' }, { from: 'focus', to: 'sr', label: 'heading read' }, { from: 'live', to: 'sr', label: 'status' },
      ],
      scenarios: [
        { id: 'nofocus', label: 'No focus handling', down: ['focus'], desc: '<b>Focus is never moved.</b> The title and announcement still work, but keyboard users are left on a stale element (red drops in the diagram). It is the most common SPA keyboard bug.' },
        { id: 'noannounce', label: 'No announcer', down: ['live'], desc: '<b>No live region.</b> Sighted users see nothing wrong; screen reader users only hear the heading when focus lands there. If you skip focus moves too, the page is silent.' },
        { id: 'spike', label: 'Rapid navigation x4', load: 4, desc: '<b>A power user navigates quickly.</b> Announcements pile up; use the polite setting, debounce, and announce only the final page.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From Enter key to spoken heading', diagram: 'a11yroute',
      steps: [
        { t: 'Keyboard activates a real link', links: ['nav>router'], d: '<p>A native <code>&lt;a routerLink&gt;</code> is focusable and reacts to Enter. The router intercepts the click, prevents a full page load and starts a navigation.</p>' },
        { t: 'Navigation completes', links: ['router>page'], nodes: ['page'], d: '<p>Guards and resolvers run, the new component renders, and the router emits <code>NavigationEnd</code>. Your a11y service listens to this event.</p>', tip: 'Skip the very first navigation so the page does not steal focus on initial load.' },
        { t: 'Title is updated', links: ['page>title', 'title>sr'], d: '<p>Each route has a unique <code>title</code>. The screen reader announces the new title when it changes in many setups and it appears in the tab and browser history.</p>' },
        { t: 'Focus moves to the new heading', links: ['page>focus', 'focus>sr'], d: '<p>After render, <code>afterNextRender</code> calls <code>focus()</code> on the <code>h1</code> (with <code>tabindex="-1"</code> so it can receive programmatic focus). The screen reader reads it; the next Tab continues from there.</p>', warn: 'Do not focus before the view exists: you will focus the old element.' },
        { t: 'A live region confirms', links: ['page>live', 'live>sr'], d: '<p>A polite live region announces "Orders loaded, 12 results". This helps when content loads after focus moves (data arrives later), so announce again when results are ready.</p>' },
        { t: 'Dialogs trap and restore focus', nodes: ['focus'], d: '<p>Opening a modal moves focus into it and traps Tab (<code>cdkTrapFocus</code>); closing restores focus to the opener. The same idea as route changes: <b>always know where focus goes next</b>.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'Disclosure button with ARIA state',
      desc: 'A real <code>button</code> controlling a panel. <code>aria-expanded</code> and <code>aria-controls</code> are bound from a signal, and the panel is only in the DOM when open (<code>@if</code>). Inspect the element: the attribute changes with the state.',
      try: ['Click the button and inspect <code>aria-expanded</code> in DevTools.', 'Add a second disclosure using a reusable <code>id</code> input.', 'Add <code>(keydown.escape)</code> to close the panel.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button type="button" (click)="open.update(v => !v)"
      [attr.aria-expanded]="open()" aria-controls="ship-panel">
      Shipping details
    </button>
    @if (open()) {
      <div id="ship-panel" role="region" aria-label="Shipping details">
        Free delivery over 500. Arrives in 3 to 5 days.
      </div>
    }
    <p role="status">Panel is {{ open() ? 'open' : 'closed' }}</p>
  \`,
  styles: ['button { padding: 8px 12px; font-size: 16px } button:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px }'],
})
export class App {
  open = signal(true);
}` },
    {
      title: 'Route change: title, focus and announcement',
      desc: 'A tiny router app with an a11y service. On every navigation it sets the title, focuses the new <code>h1</code> after render and writes to a live region. Links use <code>routerLinkActive</code> with <code>ariaCurrentWhenActive</code>.',
      try: ['Click "Orders" and read the status line below.', 'Remove the focus call and watch the Console message disappear.', 'Add a third route with its own title.'],
      code: `import { Component, Injectable, Injector, signal, inject, afterNextRender } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive, NavigationEnd, provideRouter } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';
import { Title } from '@angular/platform-browser';

@Component({ template: '<h1 tabindex="-1">Home</h1><p>Welcome to the shop.</p>' })
class Home {}
@Component({ template: '<h1 tabindex="-1">Orders</h1><p>You have 3 orders.</p>' })
class Orders {}

const appProviders = [provideRouter([
  { path: '', component: Home, title: 'Home - Shop' },
  { path: 'orders', component: Orders, title: 'Orders - Shop' },
]), provideLocationMocks()];

@Injectable({ providedIn: 'root' })
class RouteA11y {
  private injector = inject(Injector);
  private title = inject(Title);
  message = signal('');
  constructor() {
    inject(Router).events.subscribe(e => {
      if (!(e instanceof NavigationEnd)) return;
      afterNextRender(() => {
        document.querySelector<HTMLElement>('h1')?.focus();
        console.log('focus on:', document.activeElement?.textContent);
        this.message.set(this.title.getTitle() + ' loaded');
      }, { injector: this.injector });
    });
  }
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: \`
    <nav aria-label="Main">
      <a routerLink="/" routerLinkActive="on" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }">Home</a> |
      <a routerLink="/orders" routerLinkActive="on" ariaCurrentWhenActive="page">Orders</a>
    </nav>
    <main><router-outlet /></main>
    <p role="status" aria-live="polite">{{ a11y.message() }}</p>
  \`,
  styles: ['.on { font-weight: bold }'],
})
export class App { a11y = inject(RouteA11y); }` },
    {
      title: 'Accessible form error',
      desc: 'The input has a real label, <code>aria-invalid</code> and <code>aria-describedby</code> that points at the error text. The error is in a <code>role="alert"</code> element so it is announced when it appears.',
      try: ['Type an invalid email then look at the attributes in DevTools.', 'Mark the field required with text, not only a colour.', 'On submit, focus the first invalid control.'],
      code: `import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <label for="email">Email address</label><br>
    <input id="email" type="email" autocomplete="email" [value]="email()"
      (input)="email.set($any($event.target).value)"
      [attr.aria-invalid]="invalid()"
      [attr.aria-describedby]="invalid() ? 'email-err' : null">
    @if (invalid()) {
      <p id="email-err" role="alert">Enter an email like name@shop.example</p>
    }
    <p>Field state: {{ invalid() ? 'invalid' : 'valid' }}</p>
  \`,
})
export class App {
  email = signal('asha@');
  invalid = computed(() => !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(this.email()));
}` },
  ],

  options: {
    intro: 'Ways to get accessible interactive widgets in an Angular app, from least to most work. The recommended default is <b>native HTML + an accessible component library/CDK</b>, with custom ARIA only when unavoidable.',
    cols: ['', 'What you write', 'Accessibility effort', 'Control over look', 'Risk', 'Use when'],
    rows: [
      ['Native elements only', 'button, a, input, select, dialog, details/summary', 'Lowest: browser does the work', 'Medium (styling limits on some)', 'Low', 'Always the first choice; forms, links, simple disclosures'],
      ['Component library (Material, PrimeNG, Taiga UI)', 'Use ready components', 'Low: vendor tests keyboard and ARIA', 'Theme-level', 'Low to medium (version quirks)', 'Most business apps'],
      ['CDK a11y primitives on your own markup', 'Compose <code>cdkTrapFocus</code>, <code>LiveAnnouncer</code>, key managers', 'Medium', 'Full', 'Medium', 'Custom design system with own components'],
      ['Headless library / Angular Aria directives', 'Behaviour and ARIA from directives, you style', 'Low to medium', 'Full', 'Medium (check maturity of the package)', 'Brand-specific widgets such as tabs, listbox, menu'],
      ['Hand-written ARIA patterns', 'Roles, states and keyboard code yourself', 'High', 'Full', 'High: easy to be wrong', 'A genuinely new widget nobody provides; test with screen readers'],
    ],
    best: [
      { name: 'Native HTML first', when: 'There is a native element for it. This is right for 80 percent of the interface.' },
      { name: 'Library or CDK/headless primitives', when: 'You need menus, dialogs, comboboxes, trees. Do not re-implement the keyboard model.' },
      { name: 'Hand-written ARIA', when: 'Last resort, and budget time for real assistive-technology testing.' },
    ],
  },
  decide: {
    title: 'How should I build this control?', start: 'q1',
    nodes: {
      q1: { q: 'Is there a native HTML element for it (button, link, input, select, details)?', a: [['Yes', 'native'], ['No', 'q2']] },
      q2: { q: 'Does your UI library (or the CDK) already provide this widget?', a: [['Yes', 'lib'], ['No', 'q3']] },
      q3: { q: 'Is a headless/behaviour package available for this pattern (for example Angular Aria)?', a: [['Yes', 'headless'], ['No', 'hand']] },
      native: { r: 'Use the native element', why: 'Keyboard, focus, name and role are built in. Style it with CSS.' },
      lib: { r: 'Use the library component', why: 'It is already tested with assistive technology. Do not wrap it in div-based clones.' },
      headless: { r: 'Use headless directives and add your styling', why: 'You get the ARIA pattern and keyboard model; confirm the package status and test it.' },
      hand: { r: 'Implement the WAI-ARIA pattern yourself', why: 'Follow the Authoring Practices exactly, reuse CDK key managers and focus trap, and test with real screen readers.' },
    },
  },

  build: {
    intro: 'Add an accessibility baseline to an Angular app: skip link and landmarks, route title/focus/announce, lint rules and an automated axe check.',
    arch: 'A shell with a skip link, landmarks, a route-change service, angular-eslint accessibility rules and an axe test in CI.',
    verify: ['Tab from the address bar: the first stop is the skip link and it works.', 'Navigate between routes with the keyboard: the title changes, focus lands on the heading, a screen reader announces the page.', 'Lint fails if you add <code>&lt;div (click)&gt;</code> or an <code>img</code> without <code>alt</code>.', 'The axe test reports zero violations on the main pages.'],
    steps: [
      { t: 'Install lint rules and enable the accessibility set', shell: `ng add angular-eslint
# then in eslint.config.js use angular.configs.templateAccessibility
npm run lint`, d: '<p>Add the template accessibility config for <code>*.html</code> and inline templates.</p>' },
      { t: 'Shell with skip link and landmarks', code: `@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: \`
    <a class="skip" href="#main" (click)="focusMain($event)">Skip to content</a>
    <header><nav aria-label="Main"><a routerLink="/">Home</a> <a routerLink="/orders">Orders</a></nav></header>
    <main id="main" tabindex="-1" #main><router-outlet /></main>
    <p class="sr-only" role="status" aria-live="polite">{{ a11y.message() }}</p>\`,
})
export class App { a11y = inject(RouteA11y); }`, d: '<p>The status line is visually hidden with a <code>.sr-only</code> class but stays in the DOM from the start.</p>' },
      { t: 'Route titles', code: `export const routes: Routes = [
  { path: '', component: Home, title: 'Home - Shop' },
  { path: 'orders', component: Orders, title: 'Orders - Shop' },
];`, d: '<p>One unique, descriptive title per route. For dynamic titles (order number) provide a <code>ResolveFn&lt;string&gt;</code> in <code>title</code> or a custom <code>TitleStrategy</code>.</p>' },
      { t: 'Reuse CDK for dialogs and announcements', shell: `ng add @angular/cdk   # or: npm i @angular/cdk`, code: `private live = inject(LiveAnnouncer);
saved() { this.live.announce('Order saved', 'polite'); }`, d: '<p>Use <code>cdkTrapFocus</code> for modals, or the CDK <code>Dialog</code> (<code>@angular/cdk/dialog</code>) which already traps and restores focus.</p>' },
      { t: 'Automated axe check', shell: `npm i -D axe-core`, test: `import axe from 'axe-core';

it('has no detectable a11y violations', async () => {
  const fixture = TestBed.createComponent(OrdersPage);
  await fixture.whenStable();
  const results = await axe.run(fixture.nativeElement);
  expect(results.violations.map(v => v.id)).toEqual([]);
});`, d: '<p>Run it per component and, in end-to-end tests, per page. Add a manual keyboard and screen-reader pass to your definition of done.</p>' },
    ],
  },

  pitfalls: [
    { t: 'Clickable div', symptom: 'Keyboard and screen reader users cannot activate the control.', cause: '<code>&lt;div (click)="..."&gt;</code> has no role, no focus, no Enter/Space handling.', fix: 'Use <code>&lt;button type="button"&gt;</code> (or <code>a</code> for navigation). Lint rules <code>click-events-have-key-events</code> and <code>interactive-supports-focus</code> catch it.' },
    { t: 'Silent route changes', symptom: 'Screen reader users do not know the page changed; keyboard focus is lost.', cause: 'The router swaps components but nothing sets the title, moves focus or announces.', fix: 'Add a route-change service (title + focus the heading + live region), skipping the first load.' },
    { t: 'Focus outline removed', symptom: 'Keyboard users cannot see where they are.', cause: 'Global CSS <code>outline: none</code>.', fix: 'Style <code>:focus-visible</code> with a high-contrast outline; never remove without replacement.' },
    { t: 'Live region added with its text', symptom: 'Announcements are sometimes never spoken.', cause: 'The region element is inserted by <code>@if</code> at the same time as its message.', fix: 'Keep the live region in the DOM from the start and only change its text (or use <code>LiveAnnouncer</code>).' },
    { t: 'Placeholder used as label', symptom: 'Inputs have no accessible name once text is typed; fails contrast too.', cause: 'Only a <code>placeholder</code> attribute.', fix: 'Add a visible <code>&lt;label for&gt;</code>; keep the placeholder for hints only.' },
    { t: 'Dialog without trap or restore', symptom: 'Tab leaves the modal; after closing, focus jumps to the top.', cause: 'A hand-made overlay.', fix: 'Use the CDK/Material dialog or <code>cdkTrapFocus</code> and restore focus to the opener on close.' },
    { t: 'Wrong or redundant ARIA', symptom: 'Screen reader says "button, button" or reads nothing.', cause: '<code>role="button"</code> on a button, <code>aria-label</code> that differs from visible text, <code>aria-hidden</code> on focusable elements.', fix: 'Remove ARIA that native HTML already provides; keep visible text and accessible name aligned; run axe.' },
    { t: 'Colour-only status', symptom: 'Colour-blind users cannot see errors or status.', cause: 'Red/green is the only difference.', fix: 'Add text or an icon with a name, and meet contrast ratios.' },
  ],
  checklist: [
    'Every interactive element is a native button/link/input (or a tested library component); lint a11y rules are enforced.',
    'Skip link and landmarks (<code>header</code>, <code>nav</code>, <code>main</code>, <code>footer</code>) exist on every page; one <code>h1</code> per view and a sensible heading order.',
    'Route changes set a unique title, move focus and announce; the first load is skipped.',
    'Every form control has a visible label, errors are linked with <code>aria-describedby</code>, and failed submit moves focus.',
    'Modals trap and restore focus (CDK dialog or <code>cdkTrapFocus</code>); Escape closes them.',
    'Contrast checked for text and UI parts; focus outline always visible; no information by colour alone.',
    'Layout works at 200% zoom and 320 px width; motion respects <code>prefers-reduced-motion</code>.',
    'axe runs in unit/e2e/Storybook; a manual keyboard and screen-reader pass is part of release.',
    '<code>lang</code> and <code>dir</code> are set correctly for the active language.',
  ],
  quiz: [
    { q: 'What is the first rule of using ARIA?', a: ['Add <code>role</code> to every element', 'Use a native HTML element when one exists; do not add ARIA you do not need', 'Always use aria-label', 'ARIA replaces the need for focus handling'], c: 1, why: 'Native elements give role, name and keyboard behaviour for free; incorrect ARIA can make things worse.' },
    { q: 'Why does a single-page app need extra work on route changes?', a: ['The router is slow', 'The browser does not reload the page, so focus, title announcement and screen reader reading are not reset', 'Screen readers do not support SPAs', 'Angular blocks focus'], c: 1, why: 'A full page load resets focus and re-reads the page; a SPA swap does not, so you must replicate it.' },
    { q: 'Which pair of attributes ties a disclosure button to its panel?', a: ['<code>aria-hidden</code> and <code>aria-label</code>', '<code>aria-expanded</code> and <code>aria-controls</code>', '<code>role</code> and <code>tabindex</code>', '<code>aria-live</code> and <code>aria-busy</code>'], c: 1, why: 'The button exposes whether it is expanded and which element it controls.' },
    { q: 'What does CDK <code>LiveAnnouncer.announce()</code> do?', a: ['Plays a sound', 'Sends text to a hidden live region so screen readers speak it', 'Moves focus', 'Adds a toast component'], c: 1, why: 'It writes the message into a visually hidden aria-live element.' },
    { q: 'What does <code>cdkTrapFocus</code> do?', a: ['Disables Tab', 'Keeps keyboard focus within an element such as a modal', 'Traps mouse clicks', 'Adds ARIA roles'], c: 1, why: 'Tab and Shift+Tab cycle inside the container, and focus can be restored on destroy.' },
    { q: 'Which tool finds common problems by running against the rendered page?', a: ['TypeScript', 'axe-core', 'ng build', 'Prettier'], c: 1, why: 'axe-core checks the rendered DOM for violations like missing names and bad contrast.' },
    { q: 'How should you provide an accessible name for an icon-only button?', a: ['Use a placeholder', 'Add <code>aria-label</code> (or hidden text) and <code>aria-hidden</code> on the decorative icon', 'Use title only', 'No name is needed'], c: 1, why: 'A name must exist for assistive technology; the icon itself is decoration.' },
  ],
});

BOOK.add({
  id: 'i18n', part: 16, order: 3, icon: '🌍', minutes: 40,
  title: 'Internationalization',
  tagline: 'Built-in i18n ($localize, extraction, a build per locale) versus Transloco and ngx-translate at runtime, ICU plurals, locale data, RTL and India-ready formats.',
  summary: 'Internationalization (<b>i18n</b>) prepares the app for many languages and regions; localization (<b>l10n</b>) is supplying the actual translations and formats. Angular offers a <b>built-in, compile-time</b> approach (mark text, extract it, translate files, build one bundle per locale) and the ecosystem offers <b>runtime libraries</b> (Transloco, ngx-translate) that load JSON and switch language without reloading. Both solve the same problem with very different trade-offs in speed, flexibility and operations.',
  analogy: 'Built-in i18n is printing a separate edition of the book for every language: each reader gets a finished, fast book, but you reprint for every change and cannot flip language mid-chapter. A runtime library is one book with a translation card slid inside: one printing, instant language switch, but each page needs a lookup and you must make sure the card is there.',
  points: [
    '<b>Separate the three jobs:</b> translating text, formatting numbers/dates/currency for a region (locale data), and layout direction (LTR/RTL). Each has its own tool.',
    '<b>Built-in i18n</b> uses <code>i18n</code> attributes, <code>$localize</code>, <code>ng extract-i18n</code> and one build per locale: fastest at runtime, no library, strong tooling; the locale is fixed per deployment.',
    '<b>Runtime libraries</b> (Transloco, ngx-translate) load JSON, switch language instantly, support lazy-loaded scopes; they add a small runtime cost and you manage missing keys yourself.',
    '<b>Never build sentences by joining strings.</b> Use messages with placeholders and <b>ICU plural/select</b> so each language can reorder and inflect.',
    '<b>Pipes follow the locale.</b> <code>date</code>, <code>number</code>, <code>currency</code>, <code>percent</code> use <code>LOCALE_ID</code>; the locale data must be registered (<code>registerLocaleData</code>), and India formats use <code>en-IN</code> / <code>hi</code>.',
    '<b>Plan for text growth and RTL</b> from the start: flexible layouts, logical CSS properties, <code>dir</code> and <code>lang</code> attributes.',
    '<b>Recommended default:</b> built-in i18n when languages are fixed and SEO/performance matter; Transloco when users switch language in the app or translations change without a redeploy.',
  ],
  read: [
    { h: 'The three layers: text, formats, direction', p: `
      <p>"Supporting another language" is really three separate problems. Mixing them is the source of most confusion.</p>
      <table><tr><th>Layer</th><th>Question</th><th>Angular tool</th></tr>
      <tr><td><b>Text</b> (translation)</td><td>Which words do we show?</td><td><code>i18n</code> attribute + <code>$localize</code> (built-in) or Transloco / ngx-translate (runtime)</td></tr>
      <tr><td><b>Formats</b> (locale data)</td><td>How do we write dates, numbers, money, plurals?</td><td><code>LOCALE_ID</code>, <code>DatePipe</code>, <code>DecimalPipe</code>, <code>CurrencyPipe</code>, <code>PercentPipe</code>, <code>registerLocaleData</code>, or <code>Intl.*</code></td></tr>
      <tr><td><b>Direction and typography</b></td><td>Left to right or right to left? Which font? How long is the text?</td><td><code>dir</code> / <code>lang</code>, CSS logical properties, CDK <code>Directionality</code>, <code>getLocaleDirection()</code></td></tr></table>
      <p>A <b>locale</b> is an identifier such as <code>en-US</code>, <code>en-IN</code>, <code>hi</code>, <code>ta</code>, <code>ar</code>. The language part decides words and plural rules; the region part decides formats. India shows why they differ: the same English text uses <code>12,34,567.89</code> (lakh grouping) under <code>en-IN</code>, but <code>1,234,567.89</code> under <code>en-US</code>.</p>
      <p><b>Decide early:</b> which locales, whether users can switch inside the app, whether translations must be changeable without a deploy, whether pages must be indexable per language (SEO). Those answers choose the approach (see the Approaches tab).</p>` },
    { h: 'Built-in i18n: how it works inside', p: `
      <p>The built-in system is a <b>compile-time</b> pipeline. You mark text; the CLI extracts it; translators produce files; the build replaces the marked text with the translation and writes a separate bundle per locale. At runtime there is no translation lookup at all.</p>
      <ol>
        <li><b>Add the package:</b> <code>ng add @angular/localize</code> (it provides the <code>$localize</code> global used by the build and polyfills the tag at runtime for the source locale).</li>
        <li><b>Mark text in templates:</b> the <code>i18n</code> attribute on an element, <code>i18n-title</code>/<code>i18n-placeholder</code> for attributes, <code>&lt;ng-container i18n&gt;</code> for text without a wrapper. Add a meaning and description for translators and, if you want stable keys, a custom id: <code>i18n="meaning|description@@cartTitle"</code>.</li>
        <li><b>Mark text in code:</b> the tagged template <code>$localize\`Order saved\`</code> (with placeholders written as <code>:name:</code> in the template literal parts, e.g. <code>\${count}:count:</code>).</li>
        <li><b>Extract:</b> <code>ng extract-i18n --format xlf2 --output-path src/locale</code> compiles the app, finds every marked message and writes a source file (formats: XLIFF 1.2/2, XMB, JSON, ARB).</li>
        <li><b>Translate:</b> copy to <code>messages.hi.xlf</code> etc. and fill in <code>&lt;target&gt;</code>. Tools: Weblate, Crowdin, Lokalise, Transifex, or any XLIFF editor.</li>
        <li><b>Configure locales</b> in <code>angular.json</code> and build.</li>
      </ol>
<pre><code>// angular.json (fragment)
"projects": { "shop": {
  "i18n": {
    "sourceLocale": "en-US",
    "locales": {
      "hi": { "translation": "src/locale/messages.hi.xlf", "baseHref": "/hi/" },
      "ta": { "translation": "src/locale/messages.ta.xlf", "baseHref": "/ta/" }
    }
  },
  "architect": { "build": { "options": {
    "localize": true,
    "i18nMissingTranslation": "error"
  } } }
} }</code></pre>
      <p>With <code>localize: true</code>, <code>ng build</code> writes <code>dist/shop/browser/en-US/</code>, <code>.../hi/</code>, <code>.../ta/</code>. For each locale the build <b>inlines</b> the translated strings into the code, and registers the matching locale data so <code>date</code>/<code>number</code> pipes behave. You serve each folder under its path (<code>/hi/</code>) or subdomain, and typically use your web server or CDN to redirect users based on <code>Accept-Language</code> or a stored choice. <code>ng serve</code> works with one locale at a time (<code>--configuration=hi</code>).</p>
<pre><code>&lt;h1 i18n="page title|Heading of the cart page@@cartTitle"&gt;Your cart&lt;/h1&gt;
&lt;input i18n-placeholder placeholder="Search products" /&gt;

&lt;span i18n&gt;
  {count, plural, =0 {No items} =1 {One item} other {{{count}} items}}
&lt;/span&gt;

// in a service
const msg = $localize\`:Toast after saving|:Order \${id}:orderId: saved\`;</code></pre>
      <p><b>Properties of this model:</b> best runtime performance and smallest bundles per user; errors for missing translations can fail the build (<code>i18nMissingTranslation: "error"</code>); each locale is a separate deployment artefact (good for SEO, CDN caching and SSR); but <b>changing language means loading another bundle</b> (a navigation to another path), and every translation fix needs a rebuild. Runtime loading of translations exists in <code>@angular/localize</code> (<code>loadTranslations</code>), but it is lower-level and is not the main supported workflow, so use it only after reading the current docs.</p>` },
    { h: 'Runtime libraries: Transloco and ngx-translate', p: `
      <p>Runtime libraries keep one build and load translation <b>JSON</b> per language when needed. The user can switch language with a button and the UI updates instantly.</p>
      <p><b>Transloco</b> (<code>@jsverse/transloco</code>, formerly <code>@ngneat/transloco</code>) is the actively developed, signal-friendly choice. Highlights: <code>provideTransloco({ config, loader })</code> in <code>app.config.ts</code>; a <b>structural directive</b> <code>*transloco="let t"</code> and a <b>pipe</b> <code>{{ 'cart.title' | transloco }}</code>; a service with <code>translate()</code> and <code>selectTranslate()</code>; signal helpers such as <code>translateSignal</code> in recent versions (check the docs for your version); <b>scopes</b> so a lazy-loaded feature loads only its own file; plugins for ICU messages (<code>messageformat</code>), persisting the language, preloading, and a build-time key extraction tool (<code>transloco-keys-manager</code>).</p>
      <p><b>ngx-translate</b> (<code>@ngx-translate/core</code>) is the long-standing alternative: <code>provideTranslateService()</code>, a <code>translate</code> pipe, <code>TranslateService.use('hi')</code>, and <code>TranslateHttpLoader</code> for JSON. It is simple and widely known; ICU plurals need an add-on compiler. Check the current standalone provider API in its docs because it changed across major versions.</p>
<pre><code>// app.config.ts (Transloco)
provideHttpClient(),
provideTransloco({
  config: { availableLangs: ['en', 'hi', 'ta'], defaultLang: 'en', reRenderOnLangChange: true, prodMode: !isDevMode() },
  loader: TranslocoHttpLoader,        // fetches /assets/i18n/{lang}.json
}),

// template
&lt;h1&gt;{{ 'cart.title' | transloco }}&lt;/h1&gt;
&lt;ng-container *transloco="let t"&gt;&lt;p&gt;{{ t('cart.items', { count: n() }) }}&lt;/p&gt;&lt;/ng-container&gt;

// switching
inject(TranslocoService).setActiveLang('hi');</code></pre>
      <p><b>Trade-offs:</b> one deployment and instant switching; translations can come from an API or CMS and change without a build; but there is a lookup per binding, a first-load request for the active language (preload it to avoid a flash of keys), no compile-time check that keys exist (use the keys manager or tests), and SSR/SEO needs care to render the right language server-side.</p>` },
    { h: 'ICU messages: plurals, select, and why you never concatenate', p: `
      <p>English needs two plural forms ("1 item", "2 items"). Other languages need up to six. <b>CLDR</b> defines the categories <code>zero, one, two, few, many, other</code>; each language uses a subset. Hindi, for example, treats both 0 and 1 as <code>one</code>; Arabic uses all six; Russian and Polish use <code>one, few, many, other</code>. If code does <code>n + ' item' + (n===1 ? '' : 's')</code>, only English is right.</p>
      <p><b>ICU MessageFormat</b> puts the whole sentence, with its branches, in the translation so the translator controls it:</p>
<pre><code>{count, plural, =0 {No items in your cart} one {# item in your cart} other {# items in your cart}}
{gender, select, female {She replied} male {He replied} other {They replied}}</code></pre>
      <p>Angular supports ICU in templates (built-in i18n) and has the <code>ngPlural</code> / <code>ngPluralCase</code> and <code>ngSwitch</code> directives for runtime use with the locale\'s plural rules (see the third Try it). Runtime libraries get ICU through the messageformat plugin or add-on. In plain TypeScript you can use <code>Intl.PluralRules</code> to select the category and look the string up yourself.</p>
      <p><b>Rules for translatable text:</b> one message per sentence; use named placeholders, not concatenation; do not split a sentence into pieces ("You have" + n + "items"); give translators context (the "meaning" and description); never embed HTML structure in a message unless the tooling supports it; avoid text in images; keep numbers and dates as <i>formatted values</i>, not part of the string.</p>` },
    { h: 'Locale data, pipes and Intl: dates, numbers and currency (India and global)', p: `
      <p>The pipes <code>date</code>, <code>number</code> (decimal), <code>percent</code>, <code>currency</code> format according to the active <b>locale</b>, which comes from the <code>LOCALE_ID</code> token (default <code>en-US</code>, built into the package). Other locales need their data registered once:</p>
<pre><code>import { registerLocaleData } from '@angular/common';
import localeEnIN from '@angular/common/locales/en-IN';
import localeHi from '@angular/common/locales/hi';
registerLocaleData(localeEnIN);
registerLocaleData(localeHi);

providers: [{ provide: LOCALE_ID, useValue: 'en-IN' }]

// or per binding:
{{ 1234567.891 | number:'1.2-2':'en-IN' }}              // 12,34,567.89
{{ 99999 | currency:'INR':'symbol':'1.0-0':'en-IN' }}   // ₹99,999
{{ today | date:'longDate':'':'hi' }}                    // Hindi month names</code></pre>
      <p>With the built-in per-locale build, the CLI registers the locale data for you. Locale data files are sizeable, so register only the locales you ship and, in a runtime-switching app, load them lazily with a dynamic <code>import()</code>.</p>
      <table><tr><th>Topic</th><th>Notes</th></tr>
      <tr><td>Indian grouping</td><td><code>en-IN</code> groups 3 then 2 digits (lakh, crore). Use <code>en-IN</code> even for English-language Indian apps.</td></tr>
      <tr><td>Currency</td><td>Currency <b>code</b> is data (<code>INR</code>), symbol and placement come from the locale. Store amounts as integers (paise) or decimals from the server, never as floats you add up.</td></tr>
      <tr><td>Dates and time zones</td><td>Store UTC; display with the user\'s zone. <code>date</code> pipe takes a timezone argument; Indian Standard Time is a fixed +05:30. Never parse dates from formatted strings.</td></tr>
      <tr><td>Calendar and digits</td><td>The pipes use the Gregorian calendar and the locale\'s default digits (Latin digits for <code>hi</code> by default). For other numerals, calendars or relative time, use <code>Intl.DateTimeFormat</code>, <code>Intl.NumberFormat</code>, <code>Intl.RelativeTimeFormat</code> directly; they are built into every modern browser.</td></tr>
      <tr><td>Sorting and search</td><td>Use <code>Intl.Collator</code> (or <code>localeCompare</code> with a locale) rather than <code>&lt;</code>; Devanagari, Tamil and accented text sort differently.</td></tr>
      <tr><td>Names, addresses, phone</td><td>Do not assume "first name + last name" or a postcode shape; use flexible fields and a phone library.</td></tr></table>
      <p>Many teams pick the pragmatic route for formats: a small service wrapping <code>Intl</code> with the current locale in a signal. It needs no locale files and works with runtime switching (see the first Try it).</p>` },
    { h: 'RTL, fonts, text length and layout', p: `
      <ul>
        <li><b>Direction.</b> Arabic, Hebrew, Persian and Urdu read right to left. Set <code>&lt;html lang="ar" dir="rtl"&gt;</code>. Angular\'s <code>getLocaleDirection(locale)</code> returns <code>'ltr'</code> or <code>'rtl'</code>; the CDK <code>Directionality</code> service and <code>[dir]</code> directive (<code>@angular/cdk/bidi</code>) expose direction to components, and Angular Material mirrors itself.</li>
        <li><b>CSS logical properties.</b> Use <code>margin-inline-start</code>, <code>padding-inline</code>, <code>inset-inline-end</code>, <code>text-align: start</code>, <code>border-start-start-radius</code> instead of left/right, and layouts mirror automatically. Flip only what must flip (arrows, progress direction); do not flip logos, video controls or numbers.</li>
        <li><b>Text expansion.</b> German or Tamil text can be 30 to 50 percent longer than English; short labels in tight buttons break. Design for growth: no fixed widths on labels, wrap or truncate with a tooltip.</li>
        <li><b>Fonts and scripts.</b> Devanagari, Tamil, Telugu, Arabic need fonts that cover the script and taller line height. Subset web fonts per script (<code>unicode-range</code>), set <code>lang</code> so the browser picks the correct fallback and hyphenation.</li>
        <li><b>Images and icons</b> with text, culture-specific colours and symbols, and "swipe direction" need review per market.</li>
        <li><b>Language switcher.</b> Show languages in their own name ("हिन्दी", "தமிழ்"), keep the choice (URL path, cookie or profile), and update <code>lang</code>/<code>dir</code> on <code>document.documentElement</code>.</li>
        <li><b>SEO and SSR.</b> Per-locale URLs (<code>/hi/...</code>) with <code>hreflang</code> links are best for indexing; with runtime libraries make sure the server renders the right language (read the language from the URL or cookie in SSR) or hydration will flash.</li>
      </ul>` },
    { h: 'Translation workflow, testing and the approach choice', p: `
      <p>Technology is half of it; the other half is the process:</p>
      <ul>
        <li><b>Keys vs source text.</b> Built-in i18n derives ids from the English source (or your <code>@@id</code>), so changing English can orphan translations. Runtime libraries use keys (<code>cart.title</code>): stable but need discipline and a key checker.</li>
        <li><b>Pipeline.</b> Extract in CI, upload to a translation platform, pull approved translations back by pull request, and fail the build on missing translations for shipped languages.</li>
        <li><b>Pseudo-localization.</b> Generate fake translations ("[Ŝàvé ñöŵ !!!]") that are longer and accented to find hard-coded strings and layout breaks before real translators start.</li>
        <li><b>Test</b> every locale in e2e smoke tests (a screenshot per language catches overflow), and unit-test your message helpers. Include one RTL language if you plan to support it.</li>
        <li><b>Do not translate</b> API error codes, log messages, or identifiers; translate user-facing text from a code the UI maps.</li>
      </ul>
      <table><tr><th>If you need ...</th><th>Choose</th></tr>
      <tr><td>Fastest load, SEO per language, few fixed languages, strict missing-translation checks</td><td>Built-in i18n</td></tr>
      <tr><td>In-app language switch without reload, many languages, translations from an API</td><td>Transloco (or ngx-translate)</td></tr>
      <tr><td>Only formats (no translation), single language per region</td><td>Locale data + <code>Intl</code></td></tr></table>` },
  ],
  terms: [
    ['i18n / l10n', 'Internationalization (making the app adaptable) and localization (providing a specific language/region).'],
    ['Locale', 'Identifier like <code>en-IN</code> or <code>hi</code> combining language and region; drives text, plural rules and formats.'],
    ['LOCALE_ID', 'Angular injection token holding the active locale for pipes and i18n; default <code>en-US</code>.'],
    ['registerLocaleData', 'Function that registers locale data (formats, names, plural rules) so pipes can use a locale.'],
    ['$localize', 'Global tagged template (from <code>@angular/localize</code>) that marks a string in code for translation.'],
    ['i18n attribute', 'Template marker (<code>i18n</code>, <code>i18n-title</code>) that tells the extractor to collect that text.'],
    ['ng extract-i18n', 'CLI command that gathers all marked messages into a translation source file (XLIFF, XMB, JSON, ARB).'],
    ['XLIFF', 'XML-based translation exchange format that translation tools understand (<code>.xlf</code>).'],
    ['Message id (@@id)', 'A stable key for a message so translations survive changes to the source text.'],
    ['ICU MessageFormat', 'Syntax for plural/select inside a message: <code>{n, plural, one {...} other {...}}</code>.'],
    ['CLDR plural categories', 'zero, one, two, few, many, other: the forms each language needs; defined per language.'],
    ['Transloco', 'Runtime i18n library with pipe, structural directive, scopes and lazy-loaded JSON.'],
    ['ngx-translate', 'Long-standing runtime translation library with a <code>translate</code> pipe and loaders.'],
    ['Intl API', 'Browser built-ins for formatting numbers, dates, plurals, relative time, lists and collation.'],
    ['RTL / logical properties', 'Right-to-left layout; CSS properties like <code>margin-inline-start</code> that follow text direction.'],
    ['Pseudo-localization', 'Fake long, accented translations used to find hard-coded text and layout breaks.'],
  ],
  links: [
    ['Angular: Internationalization (i18n)', 'https://angular.dev/guide/i18n'],
    ['Angular: Format data based on locale', 'https://angular.dev/guide/i18n/format-data-locale'],
    ['Angular: Prepare component for translation', 'https://angular.dev/guide/i18n/prepare'],
    ['Transloco', 'https://jsverse.gitbook.io/transloco'],
    ['ngx-translate', 'https://github.com/ngx-translate/core'],
    ['Unicode CLDR plural rules', 'https://cldr.unicode.org/index/cldr-spec/plural-rules'],
    ['MDN: Intl', 'https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl'],
    ['MDN: CSS logical properties', 'https://developer.mozilla.org/docs/Web/CSS/CSS_logical_properties_and_values'],
  ],

  arch: [
    {
      id: 'localeroute', title: 'Serving a locale: build-time bundles', vb: [360, 420],
      desc: 'With built-in i18n the build produces one <b>complete, translated bundle per locale</b>. A server or CDN rule picks the folder by URL path or <code>Accept-Language</code>. There are no lookups in the browser. If a locale\'s bundle is missing or broken, the router falls back to the default locale.',
      normal: 'Normal day: most visitors read English, many Hindi, a few Arabic; each hits its own prebuilt bundle.',
      zones: [{ label: 'Prebuilt per-locale bundles (CDN)', x: 8, y: 160, w: 344, h: 78, tone: 'sec' }],
      nodes: [
        { id: 'user', label: 'Visitor', sub: 'browser, language', icon: '🧑', x: 180, y: 36, kind: 'source', rate: 1.5,
          info: { what: 'Opens the site. The browser sends <code>Accept-Language</code>; a saved choice or the URL path can override it.' } },
        { id: 'edge', label: 'Edge / server', sub: 'picks the locale', icon: '🔀', x: 150, y: 112, conc: 10, cap: 20,
          info: { what: 'A CDN rule or Node/SSR server that maps a request to <code>/en-US/</code>, <code>/hi/</code> or <code>/ar/</code> and redirects.', how: ['Reads path, cookie, then Accept-Language', 'Sets <code>Vary</code> so caches do not mix languages'], breaks: ['No Vary header: a cache serves Hindi to English users'] } },
        { id: 'fb', label: 'Fallback', sub: 'default locale', icon: '🛟', x: 296, y: 112, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'What users get when a locale cannot be served: the default-language site, with a banner offering a retry.' } },
        { id: 'en', label: 'en-US bundle', sub: 'source locale', icon: '🇺🇸', x: 65, y: 200, w: 96, conc: 8, cap: 12,
          info: { what: 'Translated code for the source locale, with its own <code>index.html</code> and base href.' } },
        { id: 'hi', label: 'hi bundle', sub: 'Hindi', icon: '🇮🇳', x: 180, y: 200, w: 96, conc: 8, cap: 12,
          info: { what: 'All strings inlined in Hindi, locale data for <code>hi</code> registered. Larger fonts may be needed for Devanagari.' } },
        { id: 'ar', label: 'ar bundle', sub: 'Arabic, RTL', icon: '🇦🇪', x: 295, y: 200, w: 96, conc: 8, cap: 12,
          info: { what: 'Arabic strings and <code>dir="rtl"</code>. Needs mirrored layout and Arabic-capable fonts.' } },
        { id: 'page', label: 'Rendered app', sub: 'no lookups', icon: '🖥️', x: 180, y: 290, kind: 'store', conc: 20, cap: 40,
          info: { what: 'The page runs with text already inlined, so there is no translation cost in the browser.' } },
      ],
      links: [
        { from: 'user', to: 'edge' },
        { from: 'edge', to: 'en', w: 5, label: '/en-US' }, { from: 'edge', to: 'hi', w: 3, label: '/hi' }, { from: 'edge', to: 'ar', w: 1, label: '/ar' },
        { from: 'edge', to: 'fb', fail: true, label: 'locale missing' },
        { from: 'en', to: 'page' }, { from: 'hi', to: 'page' }, { from: 'ar', to: 'page' },
      ],
      scenarios: [
        { id: 'hidown', label: 'Hindi bundle missing', down: ['hi'], desc: '<b>The Hindi folder failed to deploy.</b> Requests for <code>/hi</code> fail and are routed to the default-language fallback (red). Build-time checks (<code>i18nMissingTranslation: "error"</code> and a deploy smoke test per locale) exist to catch this before users do.' },
        { id: 'slowar', label: 'Arabic slow', slow: { ar: 0.15 }, desc: '<b>The Arabic bundle is served slowly</b> (large fonts, cold cache). Only that locale waits; other languages are unaffected because they are separate artefacts.' },
        { id: 'campaign', label: 'Campaign x5', load: 5, desc: '<b>Traffic x5.</b> Static, cacheable bundles scale well; the edge rule is the only moving part. Fewer lookups in the browser means no per-request translation cost.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From marked text to a translated bundle', diagram: 'localeroute',
      desc: 'The built-in workflow end to end, ending at the edge rule that serves the right folder.',
      steps: [
        { t: 'Developers mark text', nodes: ['page'], d: '<p>Add <code>i18n</code> attributes in templates and <code>$localize</code> in code, with meanings, descriptions and optional <code>@@ids</code>.</p>' },
        { t: 'Extract the source file', nodes: ['en'], d: '<p><code>ng extract-i18n</code> compiles the app, walks every marked message and writes <code>messages.xlf</code> in the source language. Commit it; CI can regenerate and diff it.</p>', tip: 'Fail CI if the extracted file changed but was not committed.' },
        { t: 'Translators fill the targets', nodes: ['hi', 'ar'], d: '<p>Per language files (<code>messages.hi.xlf</code>) get <code>&lt;target&gt;</code> text. A translation platform handles review, glossary and memory.</p>' },
        { t: 'Build one bundle per locale', nodes: ['en', 'hi', 'ar'], d: '<p>With <code>localize: true</code> the build replaces each marked message with its translation, registers locale data and writes a folder per locale. Missing translations warn or fail depending on <code>i18nMissingTranslation</code>.</p>', warn: 'Use "error" for languages you ship, otherwise you may release English text inside a Hindi page.' },
        { t: 'Edge routes visitors', links: ['user>edge', 'edge>en', 'edge>hi', 'edge>ar'], d: '<p>The server or CDN maps the URL path (or cookie, then <code>Accept-Language</code>) to a folder and serves its <code>index.html</code> with the matching <code>lang</code>. Remember the user\'s choice so a language switcher is a link to the other path.</p>' },
        { t: 'Missing locale falls back safely', links: ['edge>fb'], d: '<p>If a locale is unavailable the edge serves the default site rather than an error page.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'Indian and global formats with Intl and a locale signal',
      desc: 'A signal holds the locale; <code>computed</code> values format the same amount and date with <code>Intl.NumberFormat</code> and <code>Intl.DateTimeFormat</code>. Notice the lakh grouping under <code>en-IN</code> and the different currency and date shapes. No locale files needed.',
      try: ['Click the locale buttons.', 'Add <code>ar-EG</code> and observe digits and direction.', 'Add a relative-time line with <code>Intl.RelativeTimeFormat</code>.'],
      code: `import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    @for (l of locales; track l) {
      <button (click)="locale.set(l)" [disabled]="locale() === l">{{ l }}</button>
    }
    <p>Amount: <b>{{ money() }}</b></p>
    <p>Number: {{ plain() }}</p>
    <p>Date: {{ date() }}</p>
    <p>Plural: {{ items() }}</p>
  \`,
})
export class App {
  locales = ['en-US', 'en-IN', 'hi-IN', 'de-DE'];
  locale = signal('en-IN');
  private when = new Date(Date.UTC(2026, 11, 14, 9, 30));
  money = computed(() => new Intl.NumberFormat(this.locale(), { style: 'currency', currency: 'INR' }).format(1234567.891));
  plain = computed(() => new Intl.NumberFormat(this.locale()).format(1234567.891));
  date = computed(() => new Intl.DateTimeFormat(this.locale(), { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(this.when));
  items = computed(() => {
    const rule = new Intl.PluralRules(this.locale()).select(0);
    return 'zero items selects the category "' + rule + '" in ' + this.locale();
  });
}` },
    {
      title: 'A tiny runtime translator (signals + plural)',
      desc: 'This is what Transloco and ngx-translate do in essence: a dictionary per language, a <code>t(key, params)</code> function and a signal for the active language. Plural categories come from <code>Intl.PluralRules</code>. Switching language updates the template instantly with no reload.',
      try: ['Switch language and change the count.', 'Add a Tamil dictionary.', 'Make a missing key show <code>[key]</code> instead of undefined (it already does).'],
      code: `import { Component, Injectable, signal, inject } from '@angular/core';

const DICT: Record<string, Record<string, string>> = {
  en: { title: 'Your cart', 'items.one': '{n} item', 'items.other': '{n} items', hello: 'Hello, {name}!' },
  hi: { title: 'आपकी कार्ट', 'items.one': '{n} वस्तु', 'items.other': '{n} वस्तुएँ', hello: 'नमस्ते, {name}!' },
};

@Injectable({ providedIn: 'root' })
class I18n {
  lang = signal('en');
  t(key: string, params: Record<string, string | number> = {}) {
    let s = DICT[this.lang()]?.[key] ?? '[' + key + ']';
    for (const k of Object.keys(params)) s = s.replace('{' + k + '}', String(params[k]));
    return s;
  }
  plural(base: string, n: number) {
    const cat = new Intl.PluralRules(this.lang()).select(n);
    return this.t(base + '.' + (cat === 'one' ? 'one' : 'other'), { n });
  }
}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="i18n.lang.set('en')">English</button>
    <button (click)="i18n.lang.set('hi')">हिन्दी</button>
    <h2>{{ i18n.t('title') }}</h2>
    <p>{{ i18n.t('hello', { name: 'Asha' }) }}</p>
    <p>{{ i18n.plural('items', count()) }}</p>
    <button (click)="count.update(c => c + 1)">+1</button>
    <p>{{ i18n.t('missing.key') }}</p>
  \`,
})
export class App {
  i18n = inject(I18n);
  count = signal(1);
}` },
    {
      title: 'Angular pipes and ngPlural (en-US built in)',
      desc: 'The built-in <code>number</code>, <code>currency</code>, <code>percent</code> and <code>date</code> pipes use the default <code>en-US</code> data, which ships with Angular. <code>ngPlural</code> picks a template by exact value (<code>=0</code>) or the locale plural category (<code>one</code>, <code>other</code>).',
      try: ['Change the number of items with +/-.', 'Pass an explicit locale to a pipe (it needs registered locale data).', 'Change the date format string to <code>shortTime</code>.'],
      code: `import { Component, signal } from '@angular/core';
import { DecimalPipe, CurrencyPipe, PercentPipe, DatePipe, NgPlural, NgPluralCase } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [DecimalPipe, CurrencyPipe, PercentPipe, DatePipe, NgPlural, NgPluralCase],
  template: \`
    <p>number: {{ 1234567.891 | number:'1.2-2' }}</p>
    <p>currency: {{ 4999.5 | currency:'USD' }}</p>
    <p>percent: {{ 0.256 | percent:'1.1-1' }}</p>
    <p>date: {{ when | date:'fullDate':'UTC' }}</p>
    <button (click)="n.update(v => Math.max(0, v - 1))">-</button>
    <button (click)="n.update(v => v + 1)">+</button>
    <span [ngPlural]="n()">
      <ng-template ngPluralCase="=0"> No items</ng-template>
      <ng-template ngPluralCase="one"> One item</ng-template>
      <ng-template ngPluralCase="other"> {{ n() }} items</ng-template>
    </span>
  \`,
})
export class App {
  Math = Math;
  n = signal(2);
  when = new Date(Date.UTC(2026, 11, 14, 9, 30));
}` },
  ],

  options: {
    intro: 'The realistic ways to translate and format an Angular app. The recommended default: <b>built-in i18n</b> for a fixed set of languages with SEO and performance priorities; <b>Transloco</b> when users switch language in the app or translations must change without a redeploy.',
    cols: ['', 'How it works', 'Runtime cost', 'Switch language', 'Changing a translation', 'Strengths', 'Weak spots'],
    rows: [
      ['Built-in i18n (<code>$localize</code>, XLIFF)', 'Mark, extract, translate, build one bundle per locale', 'None (strings inlined)', 'Navigate to another locale\'s URL (reload)', 'Rebuild and redeploy', 'Fastest, SEO per URL, ICU in templates, compile-time missing-translation checks', 'N bundles to host; no live switch; slower CI with many locales'],
      ['Transloco', 'JSON per language loaded at runtime; pipe, directive, service, scopes', 'Small (lookup per binding)', 'Instant, no reload', 'Edit JSON or API, no rebuild', 'Signal friendly, lazy scopes, plugins (ICU, persist, preload), key extraction tool', 'Missing keys found at runtime; SSR/SEO needs care'],
      ['ngx-translate', 'JSON loader, <code>translate</code> pipe/service', 'Small', 'Instant', 'Edit JSON, no rebuild', 'Mature, many examples, simple', 'ICU needs add-on; fewer modern (signal) conveniences; check current maintenance and API'],
      ['Hand-rolled with signals + <code>Intl</code>', 'Your own dictionary service (see Try it)', 'Small', 'Instant', 'Edit files', 'Zero dependencies for tiny apps', 'You own plural, fallback, extraction, tooling'],
      ['Server-provided strings (CMS/API)', 'Backend returns translated content', 'Network per screen', 'Refetch', 'Edit in CMS', 'Non-developers edit; good for content-heavy sites', 'Offline, caching and key mismatch problems'],
    ],
    best: [
      { name: 'Built-in i18n', when: 'A few fixed languages, public site, SEO, best performance, and you accept a deploy per translation change.' },
      { name: 'Transloco', when: 'In-app language switch, many languages, translations supplied by a service, or a mix of lazy-loaded feature scopes.' },
      { name: 'Intl-only', when: 'One language but regional formats (dates, money) or a tiny app that only needs formatting.' },
    ],
  },
  decide: {
    title: 'Which i18n approach?', start: 'q1',
    nodes: {
      q1: { q: 'Do you need more than one language?', a: [['No, only regional formats', 'intl'], ['Yes', 'q2']] },
      q2: { q: 'Must users switch language inside the app without a reload, or must translations change without a deploy?', a: [['Yes', 'tr'], ['No', 'q3']] },
      q3: { q: 'Is SEO per language or best first-load performance important?', a: [['Yes', 'builtin'], ['Not much', 'q4']] },
      q4: { q: 'Is the language list small and stable (about 2 to 5)?', a: [['Yes', 'builtin'], ['No, many or growing', 'tr']] },
      intl: { r: 'Locale data + Intl', why: 'Set LOCALE_ID or use Intl in a small formatting service; no translation framework needed.' },
      builtin: { r: 'Built-in i18n (build per locale)', why: 'No runtime cost, per-URL languages, strict missing-translation errors. Plan CI time and hosting for N bundles.' },
      tr: { r: 'Transloco (runtime JSON)', why: 'One build, instant switching, lazy scopes and plugins. Preload the active language and test for missing keys.' },
    },
  },
  cost: {
    intro: 'Per-locale builds add CI time. The application builder builds once and localizes efficiently, but a rough, <b>adjustable</b> model helps: assume every extra locale adds a fraction of the base build time. Compare with one runtime-library build. Numbers are assumptions, not measurements: replace them with your pipeline\'s real timings.',
    measure: { suffix: ' min', per: ' per release', unit: 'min' },
    note: 'Both options also run tests and deployment; those are the same for each. Runtime libraries move cost to the browser (an extra JSON request per language).',
    inputs: [
      { id: 'locales', label: 'Languages shipped', min: 1, max: 30, val: 6, unit: 'locales' },
      { id: 'build', label: 'Base production build time', min: 1, max: 30, val: 4, unit: 'min' },
      { id: 'extra', label: 'Extra time per added locale', min: 5, max: 100, val: 25, unit: '% of base' },
    ],
    plans: [
      { name: 'Built-in: build per locale', note: 'One base build plus a share of it per extra locale.', items: [
        { label: 'Base build', unit: 'min', price: 1, qty: v => v.build },
        { label: 'Extra locale builds', unit: 'min', price: 1, qty: v => Math.max(0, v.locales - 1) * v.build * v.extra / 100 },
      ] },
      { name: 'Runtime library: one build', note: 'Single build; translations are JSON files.', items: [
        { label: 'Single build', unit: 'min', price: 1, qty: v => v.build },
        { label: 'Validate translation files', unit: 'min', price: 1, qty: v => 0.1 * v.locales },
      ] },
    ],
    tips: ['Cache the build (Nx/Angular cache) and localize in one pass where your builder supports it.', 'Only build all locales on release branches; use the source locale in pull requests.', 'Measure real timings before deciding; build time is rarely the deciding factor compared with SEO and UX.'],
  },

  build: {
    intro: 'Create a small shop header and cart message in English, Hindi and Tamil with built-in i18n, then see the runtime alternative with Transloco.',
    arch: 'A CLI project with <code>@angular/localize</code>, extracted XLIFF, three locale builds and a language switcher that links to the other locale paths.',
    verify: ['<code>ng extract-i18n</code> produces a source file with your messages and ids.', '<code>dist/shop/browser</code> contains one folder per locale.', 'Opening <code>/hi/</code> shows Hindi text, Indian number grouping, and <code>lang="hi"</code> on the html element.', 'A build fails when a Hindi translation is missing.'],
    steps: [
      { t: 'Add the package and mark messages', shell: `ng add @angular/localize`, code: `@Component({
  selector: 'app-cart',
  template: \`
    <h1 i18n="cart page title@@cartTitle">Your cart</h1>
    <p i18n>{count(), plural, =0 {Your cart is empty} one {# item} other {# items}}</p>
    <input i18n-placeholder placeholder="Coupon code">
    <p>{{ total() | currency:'INR':'symbol':'1.0-0' }}</p>\`,
})
export class Cart { count = input(0); total = input(0); }`, d: '<p>Icons and amounts stay out of the message; formats come from the locale.</p>' },
      { t: 'Extract the source messages', shell: `ng extract-i18n --format xlf2 --output-path src/locale` },
      { t: 'Create translation files and configure locales', config: `// angular.json
"i18n": { "sourceLocale": "en-US", "locales": {
  "hi": "src/locale/messages.hi.xlf",
  "ta": "src/locale/messages.ta.xlf" } },
"build": { "options": { "localize": true, "i18nMissingTranslation": "error" } }`, d: '<p>Copy <code>messages.xlf</code> to <code>messages.hi.xlf</code> and fill each <code>&lt;target&gt;</code>. Use a platform such as Weblate or Crowdin for larger projects.</p>' },
      { t: 'Build and serve one locale', shell: `ng build
ng serve --configuration=hi   # needs a "hi" configuration with "localize": ["hi"]` },
      { t: 'Language switcher and html lang/dir', code: `// plain links to the other locale's path keep this simple and SEO friendly
<a href="/en-US/">English</a> <a href="/hi/">हिन्दी</a> <a href="/ta/">தமிழ்</a>`, d: '<p>The built-in build sets <code>lang</code> from the locale; for RTL languages also set <code>dir</code> (for example in <code>index.html</code> per locale or from <code>getLocaleDirection(inject(LOCALE_ID))</code>).</p>' },
      { t: 'Alternative: Transloco at runtime', shell: `ng add @jsverse/transloco`, code: `// public/assets/i18n/hi.json  { "cart": { "title": "आपकी कार्ट" } }
// template
<h1>{{ 'cart.title' | transloco }}</h1>`, d: '<p>The schematic creates a loader and config. Switch with <code>TranslocoService.setActiveLang(\'hi\')</code>.</p>' },
    ],
  },

  pitfalls: [
    { t: 'Concatenated sentences', symptom: 'Translators cannot produce grammatical text; word order is wrong in other languages.', cause: 'Strings built from pieces such as "You have" + n + "items".', fix: 'One message per sentence with placeholders and ICU plural/select.' },
    { t: 'Only English plurals', symptom: '"1 वस्तुएँ" or "5 файл" appear in other languages.', cause: 'Plural by <code>n === 1</code>.', fix: 'Use ICU plurals, <code>ngPlural</code> or <code>Intl.PluralRules</code>.' },
    { t: 'Locale data not registered', symptom: 'Pipes throw "Missing locale data for the locale" or fall back to <code>en-US</code>.', cause: 'Setting <code>LOCALE_ID</code> without <code>registerLocaleData</code> (or without per-locale build).', fix: 'Register the locale data you use, or format with <code>Intl</code>.' },
    { t: 'Flash of translation keys', symptom: 'Users briefly see <code>cart.title</code> on load.', cause: 'Runtime JSON not loaded before first render.', fix: 'Preload the active language (app initializer / <code>preloadLangs</code>) and render after it is ready.' },
    { t: 'Cache serves the wrong language', symptom: 'Hindi users get English pages occasionally.', cause: 'One URL serves different languages without <code>Vary: Accept-Language</code>.', fix: 'Use per-locale URLs and redirect; or set Vary and cache keys carefully.' },
    { t: 'Silent missing translations', symptom: 'English text appears in a translated build.', cause: '<code>i18nMissingTranslation</code> left at "warning" or "ignore".', fix: 'Use "error" for shipped languages and gate CI on it.' },
    { t: 'Layout breaks in other languages', symptom: 'Truncated buttons, overlapping text, mirrored icons wrong in RTL.', cause: 'Fixed widths and physical CSS properties.', fix: 'Pseudo-localize, use logical properties, allow wrapping, test one RTL locale.' },
    { t: 'Date shown in the wrong zone or format', symptom: 'Order date is a day off for some users.', cause: 'Storing local time or parsing formatted strings.', fix: 'Store ISO/UTC, show with the user\'s time zone and locale.' },
  ],
  checklist: [
    'Decision recorded: built-in i18n, runtime library, or Intl-only, with the reason.',
    'All user-facing text is a message with placeholders; no concatenation; plurals via ICU/<code>Intl.PluralRules</code>.',
    'Translators get context (meaning/description) and a glossary; the file format fits your tool.',
    'Missing translations fail the build (or are checked in CI) for shipped languages.',
    'Locale data registered for every shipped locale; money, date and number formats verified (for example <code>en-IN</code> grouping).',
    '<code>lang</code> and <code>dir</code> set per language; layout uses logical CSS properties; one RTL language tested if planned.',
    'Language choice is remembered and shareable (URL path or cookie); caches vary correctly; <code>hreflang</code> set for public pages.',
    'Pseudo-localization or screenshot tests run for at least one long and one non-Latin language.',
    'Fonts cover each script and are subset per language.',
  ],
  quiz: [
    { q: 'What does the built-in Angular i18n produce at build time?', a: ['One bundle that looks up strings at runtime', 'A separate bundle per locale with translations inlined', 'A JSON file per language only', 'Nothing; translation is runtime only'], c: 1, why: 'With <code>localize</code> the build inlines translated strings and outputs a folder per locale.' },
    { q: 'Which command extracts marked messages?', a: ['<code>ng i18n</code>', '<code>ng extract-i18n</code>', '<code>ng translate</code>', '<code>ng build --extract</code>'], c: 1, why: '<code>ng extract-i18n</code> writes an XLIFF/XMB/JSON file of the messages.' },
    { q: 'Why use ICU plural messages?', a: ['They are faster', 'Languages have different plural categories; the translator controls each form', 'They avoid XSS', 'They sort lists'], c: 1, why: 'CLDR defines up to six categories; ICU lets each language provide the right forms.' },
    { q: 'What do you need before using <code>LOCALE_ID = \'hi\'</code> with the date pipe in a runtime app?', a: ['Nothing', '<code>registerLocaleData</code> for that locale', 'A new Angular version', 'A CDN'], c: 1, why: 'Only en-US data ships in core; other locales must be registered.' },
    { q: 'How does <code>en-IN</code> format 1234567.89?', a: ['1,234,567.89', '12,34,567.89', '1.234.567,89', '1 234 567,89'], c: 1, why: 'Indian grouping is 3 digits then groups of 2 (lakh, crore).' },
    { q: 'Which approach lets users switch language without reloading and edit translations without a redeploy?', a: ['Built-in i18n', 'Transloco or ngx-translate', 'Only Intl', 'Server redirects'], c: 1, why: 'Runtime libraries load JSON per language and switch with a signal/observable.' },
    { q: 'Which CSS is best for RTL-friendly layouts?', a: ['<code>margin-left</code>', '<code>margin-inline-start</code>', '<code>float: left</code>', 'Absolute pixels'], c: 1, why: 'Logical properties follow the writing direction, so layouts mirror automatically.' },
  ],
});
