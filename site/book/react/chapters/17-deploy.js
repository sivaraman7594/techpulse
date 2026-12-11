BOOK.add({
  id: 'deploy', part: 17, order: 1, icon: '🚀', minutes: 40,
  title: 'Build, deploy & host',
  tagline: 'Vite production builds, SPA fallback, Azure Static Web Apps, SSR hosting, CDN caching, GitHub Actions, monitoring and rollback.',
  summary: 'Shipping a React app means turning your source into <b>static files</b> (or a Node server for SSR), putting them on a host with a <b>CDN</b>, wiring a <b>CI/CD pipeline</b>, and watching it in production. The decisions that matter: how the host handles <b>client-side routes</b>, how files are <b>cached</b>, where <b>configuration</b> lives, and how you <b>roll back</b>.',
  analogy: 'Deploying is like opening a new branch of a shop chain. The build is printing the catalogue (static files). The CDN is a set of local branches that keep copies so customers do not travel to head office. Cache headers are the "valid until" dates on the catalogue pages, and a rollback is simply handing out last month\'s catalogue again.',
  points: [
    '<b>A Vite build outputs static files</b> in <code>dist/</code> with <b>hashed file names</b>, which can be cached forever. Only <code>index.html</code> must always be re-checked.',
    '<b>SPA fallback:</b> the host must return <code>index.html</code> for unknown paths like <code>/orders/42</code>, but real files and <code>/api</code> must not be rewritten.',
    '<b>Env vars in a SPA are build-time and public.</b> For per-environment values without rebuilding, load a small <code>/config.json</code> at runtime.',
    '<b>Azure Static Web Apps (SWA)</b> gives hosting, global CDN, free TLS, GitHub Actions integration, built-in auth, a managed Functions API and <b>preview environments per pull request</b>.',
    '<b>SSR (Next.js)</b> needs a server: Azure Container Apps or App Service on Azure, or Vercel, Netlify or Cloudflare.',
    '<b>Caching rule:</b> <code>/assets/*</code> = <code>immutable, max-age=1 year</code>; <code>index.html</code> = <code>no-cache</code>.',
    '<b>CI/CD:</b> lint, test, build, deploy on every push; preview on every PR; rollback by redeploying a previous build. Monitor with Application Insights or Sentry.',
  ],
  read: [
    { h: 'The production build with Vite', p: `
      <p><code>npm run build</code> runs <code>vite build</code>, which bundles with Rollup (Vite 7 and 8 differ internally, the output idea is the same): it compiles JSX/TypeScript, tree-shakes unused code, minifies, splits code into <b>chunks</b> (one per lazy-loaded route), and writes everything to <code>dist/</code>:</p>
<pre><code>dist/
  index.html                  (references the hashed files)
  assets/
    index-3f9a1c2b.js         (main bundle)
    OrdersPage-a81c77d0.js    (lazy route chunk)
    index-5b2e90aa.css
    logo-91ac2f10.svg</code></pre>
      <p>The hash in each file name comes from the file\'s <b>content</b>. If the content changes, the name changes: that is <b>cache busting</b>. <code>npm run preview</code> (<code>vite preview</code>) serves <code>dist/</code> locally so you can test the real output (never use the dev server for performance tests).</p>
      <ul>
        <li><b>Base path:</b> if the app is not at the domain root (<code>https://host/shop/</code>), set <code>base: '/shop/'</code> in <code>vite.config.ts</code> and the router <code>basename</code>.</li>
        <li><b>Analyse size:</b> <code>rollup-plugin-visualizer</code> shows what is inside each chunk. Lazy-load routes with <code>React.lazy</code> and heavy libraries (charts, editors) with dynamic <code>import()</code>.</li>
        <li><b>Source maps:</b> <code>build.sourcemap: 'hidden'</code> creates maps without linking them in the bundle; upload them to your error tracker and do not serve them publicly.</li>
        <li><b>Type check separately:</b> Vite does not type check. Use <code>tsc -b &amp;&amp; vite build</code> in the build script.</li>
        <li><b>Browser targets</b> are set by <code>build.target</code> (modern browsers by default). Do not transpile for browsers you do not support.</li>
        <li>Create React App is deprecated; if you still have one, migrate to Vite or a framework.</li>
      </ul>` },
    { h: 'Environment configuration', p: `
      <p>Vite reads <code>.env</code>, <code>.env.production</code>, <code>.env.local</code> and so on, and exposes only variables starting with <code>VITE_</code> as <code>import.meta.env.VITE_API_URL</code>. The values are <b>replaced as text at build time</b> and end up in the bundle: they are <b>public</b>. Never put secrets there (see the security chapter).</p>
      <p><b>Problem:</b> "build once, deploy many". If staging and production need different API URLs, rebuilding per environment means production runs code that was never tested as built. Two answers:</p>
      <table><tr><th>Approach</th><th>How</th><th>Trade-off</th></tr>
      <tr><td>Build-time variables</td><td>CI builds separately per environment with different <code>VITE_*</code> values</td><td>Simple; but different artifacts per environment</td></tr>
      <tr><td>Runtime config</td><td>Ship <code>public/config.json</code>; the deploy step overwrites it; the app fetches it <i>before</i> rendering</td><td>One artifact for all environments; one extra small request (cache it with <code>no-cache</code>)</td></tr></table>
<pre><code>// main.tsx: load runtime config before React starts
const cfg = await fetch('/config.json', { cache: 'no-store' }).then(r =&gt; r.json());
window.__CONFIG__ = Object.freeze(cfg);     // { apiUrl, aadClientId, flags }
createRoot(root).render(&lt;App /&gt;);</code></pre>
      <p>Frameworks add their own rules: in Next.js, <code>NEXT_PUBLIC_*</code> is inlined at build time, while plain variables are read on the server at runtime (<code>process.env.X</code> in server code), which suits container deployments.</p>` },
    { h: 'Static hosting and the SPA fallback', p: `
      <p>A SPA is just files. Any static host works (Azure Storage static website, SWA, Netlify, Cloudflare Pages, S3 + CDN, nginx). One thing every host needs: <b>client-side routing support</b>. When a user opens or refreshes <code>https://shop.example/orders/42</code>, the server looks for a file at that path, finds none and returns 404, unless you configure a <b>fallback</b> that returns <code>index.html</code> so React Router can take over.</p>
<pre><code># nginx
location / { try_files $uri /index.html; }
location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; try_files $uri =404; }

# Netlify: public/_redirects
/*  /index.html  200

# Azure Storage static website: set "Error document path" to index.html</code></pre>
      <p>Careful points: do not rewrite <code>/assets/*</code>, images or <code>/api/*</code> (a missing JS file must return a real 404, not HTML, or you get "Unexpected token &lt;" errors); real not-found pages in an SPA return 200 unless you do server rendering, which hurts SEO. For SEO-critical pages use SSR/SSG (Next.js, React Router framework mode) or pre-rendering.</p>` },
    { h: 'Azure Static Web Apps (SWA)', p: `
      <p><b>Azure Static Web Apps</b> hosts the front end on Azure\'s global edge, with free managed certificates, custom domains, GitHub or Azure DevOps CI/CD, authentication, and an optional API backed by <b>Azure Functions</b> in the <code>/api</code> folder (managed, or "bring your own" linked backend on the Standard plan).</p>
      <table><tr><th></th><th>Free</th><th>Standard</th></tr>
      <tr><td>Price</td><td>$0</td><td>about $9 per app per month</td></tr>
      <tr><td>Bandwidth</td><td>about 100 GB per subscription per month</td><td>about 100 GB included, then pay per GB</td></tr>
      <tr><td>Preview (staging) environments</td><td>3 per app</td><td>10 per app</td></tr>
      <tr><td>Custom domains</td><td>2 per app</td><td>5 per app</td></tr>
      <tr><td>Auth</td><td>Pre-configured providers (Entra ID, GitHub); invitations</td><td>Plus <b>custom</b> OpenID Connect providers, role management via Functions</td></tr>
      <tr><td>API</td><td>Managed Functions (Node, Python, .NET), limits apply</td><td>Managed Functions, or link your own App Service / Container App / Functions</td></tr>
      <tr><td>SLA</td><td>None</td><td>99.95%</td></tr>
      <tr><td>Other</td><td>Smaller size limits</td><td>Larger app size, private endpoints option</td></tr></table>
      <p class="note">Limits and prices change; check the SWA pricing and quotas pages before committing.</p>
      <p>Everything is configured by <code>staticwebapp.config.json</code> in your app\'s build output (for Vite, put it in <code>public/</code> so it is copied into <code>dist/</code>):</p>
<pre><code>{
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/api/*", "/*.{png,jpg,gif,svg,ico,webp,css,js,map,json}"]
  },
  "routes": [
    { "route": "/assets/*", "headers": { "cache-control": "public, max-age=31536000, immutable" } },
    { "route": "/admin/*", "allowedRoles": ["administrator"] },
    { "route": "/login", "redirect": "/.auth/login/aad" },
    { "route": "/logout", "redirect": "/.auth/logout" },
    { "route": "/api/*", "allowedRoles": ["authenticated"] }
  ],
  "responseOverrides": {
    "401": { "statusCode": 302, "redirect": "/.auth/login/aad?post_login_redirect_uri=.referrer" }
  },
  "globalHeaders": {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": "default-src 'self'; connect-src 'self' https://login.microsoftonline.com"
  }
}</code></pre>
      <ul>
        <li><b>Auth endpoints:</b> <code>/.auth/login/aad</code>, <code>/.auth/login/github</code>, <code>/.auth/logout</code>. The signed-in user is available at <code>/.auth/me</code> (JSON with <code>clientPrincipal</code>: user id, roles). The session is a cookie, so tokens never reach your JavaScript.</li>
        <li><b>API:</b> a Functions app in <code>api/</code> is deployed with the site and reachable at <code>/api/*</code> on the same origin (no CORS). User identity arrives in the <code>x-ms-client-principal</code> header; <b>always check it in the function</b>.</li>
        <li><b>Preview environments:</b> every pull request gets its own URL (<code>https://&lt;name&gt;-&lt;pr-number&gt;.&lt;region&gt;.azurestaticapps.net</code>), deleted when the PR closes. Reviewers test the real build before merging.</li>
        <li><b>Frameworks:</b> SWA builds with Oryx from <code>app_location</code> / <code>output_location</code> or you can build yourself and deploy only the output (<code>skip_app_build</code>). Next.js "hybrid" rendering is supported in preview; for full SSR many teams choose Container Apps instead.</li>
      </ul>` },
    { h: 'SSR and Next.js on Azure: Container Apps and App Service', p: `
      <p>Server rendering needs a Node process. Two good Azure homes:</p>
      <table><tr><th></th><th>Azure Container Apps</th><th>Azure App Service (Linux)</th></tr>
      <tr><td>Model</td><td>Containers, serverless, scale to zero, per-second billing (consumption plan)</td><td>Always-on VM-backed plan (B/P/S tiers), code or container</td></tr>
      <tr><td>Scaling</td><td>HTTP-based autoscale (KEDA), 0 to many replicas</td><td>Manual or autoscale rules (Standard and above)</td></tr>
      <tr><td>Cold start</td><td>Yes if scaled to zero; set <code>minReplicas: 1</code> for steady traffic</td><td>None while the plan runs</td></tr>
      <tr><td>Deploy</td><td>Image from Azure Container Registry, revisions with traffic splitting (blue/green)</td><td>Zip/Oryx or container; deployment slots for staging and swap</td></tr>
      <tr><td>Good for</td><td>Variable traffic, microservices next to the front end</td><td>Steady traffic, simple "git push" workflows, existing App Service estate</td></tr></table>
<pre><code># next.config.js: a small self-contained server output
module.exports = { output: 'standalone' };

# Dockerfile (multi-stage)
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]</code></pre>
      <p><b>Remember:</b> with several instances, Next.js\'s incremental-static-regeneration cache must be shared (or you accept per-instance caches); put a CDN (Azure Front Door) in front and cache static assets at the edge. Pass secrets as Container App secrets or Key Vault references, not baked into the image.</p>` },
    { h: 'Vercel, Netlify, Cloudflare Pages: how they compare', p: `
      <table><tr><th></th><th>Vercel</th><th>Netlify</th><th>Cloudflare Pages / Workers</th><th>Azure SWA</th></tr>
      <tr><td>Best at</td><td>Next.js (made by the same company), instant previews</td><td>Static + Jamstack, forms, edge functions</td><td>Very cheap global edge, generous free bandwidth</td><td>Azure-centric teams, Entra ID auth, Functions API</td></tr>
      <tr><td>SSR / server code</td><td>Serverless and edge functions, first class Next.js</td><td>Functions and edge functions, adapters for frameworks</td><td>Workers runtime (not full Node, increasing compatibility)</td><td>Functions API; Next.js hybrid in preview</td></tr>
      <tr><td>Previews per PR</td><td>Yes, excellent</td><td>Yes (deploy previews)</td><td>Yes</td><td>Yes</td></tr>
      <tr><td>Free tier</td><td>Hobby, non-commercial only</td><td>Free tier with limits</td><td>Generous free plan</td><td>Free plan</td></tr>
      <tr><td>Paid starting point (approx.)</td><td>about $20 per user per month (Pro)</td><td>about $19 per member per month; credit-based limits</td><td>Pages free; Workers Paid about $5 per month</td><td>about $9 per app per month</td></tr>
      <tr><td>Lock-in</td><td>Medium (framework-specific features)</td><td>Low to medium</td><td>Medium (Workers APIs)</td><td>Low for static, medium for Functions</td></tr></table>
      <p>Prices and quotas change often, and traffic-based overage can surprise you: set spending alerts and read the current pricing page. For an Indian audience, remember edge latency: check that your host has Mumbai/Chennai or nearby points of presence, and that your API region (for example <code>centralindia</code>) is close to your users.</p>` },
    { h: 'CDN caching and cache busting', p: `
      <p>A CDN keeps copies of your files in many cities; headers tell the CDN <b>and the browser</b> how long to reuse them.</p>
      <table><tr><th>File</th><th>Header</th><th>Why</th></tr>
      <tr><td><code>/assets/*-hash.js|css|png</code></td><td><code>Cache-Control: public, max-age=31536000, immutable</code></td><td>The name changes with content, so the old URL never changes. Cache for a year, never re-check.</td></tr>
      <tr><td><code>index.html</code></td><td><code>Cache-Control: no-cache</code> (or <code>max-age=0, must-revalidate</code>)</td><td>It points to the newest hashed files. The browser may store it but must re-check with an <code>ETag</code> (a cheap 304) every time.</td></tr>
      <tr><td><code>config.json</code>, <code>/api/*</code> data</td><td><code>no-store</code> or short <code>max-age</code></td><td>Must be fresh or personalised.</td></tr>
      <tr><td>Fonts, images in <code>public/</code> (no hash)</td><td><code>max-age</code> of a day or a week</td><td>Names are stable, so keep short, or add hashes by importing them from code.</td></tr></table>
      <p><b>The classic deployment bug:</b> a user has the old <code>index.html</code> open; you deploy and delete the old chunks; they click a lazy route and the browser asks for <code>OrdersPage-a81c77d0.js</code>, which no longer exists: <b>"Failed to fetch dynamically imported module"</b>. Fixes: keep old assets for a few days (do not delete previous builds immediately); catch the import error in an error boundary and <b>reload the page once</b>; Vite emits a <code>vite:preloadError</code> event you can handle to reload.</p>
      <p>Compression: enable Brotli (or gzip) at the CDN; images in AVIF/WebP, sized correctly. Use <code>Cache-Control</code> plus <code>ETag</code>; avoid <code>Expires</code>. With Azure Front Door or Azure CDN in front, configure rules to match the table above and purge the CDN for <code>/index.html</code> after deploy if it was cached.</p>` },
    { h: 'CI/CD with GitHub Actions', p: `
      <p><b>CI</b> (continuous integration) proves every change builds and passes tests. <b>CD</b> (continuous delivery/deployment) ships it. A good pipeline for a React app:</p>
      <ol>
        <li><b>Install:</b> <code>npm ci</code> with the package cache.</li>
        <li><b>Quality gates:</b> <code>eslint</code>, <code>tsc --noEmit</code>, unit/component tests (Vitest), accessibility checks, bundle-size check.</li>
        <li><b>Build</b> once (<code>npm run build</code>) and keep <code>dist/</code> as the <b>artifact</b>.</li>
        <li><b>Preview deploy</b> on pull requests; E2E tests (Playwright) against the preview URL.</li>
        <li><b>Production deploy</b> on merge to <code>main</code>, with an approval gate (GitHub Environments) if needed.</li>
        <li><b>Post-deploy:</b> smoke test, upload source maps, create a release marker in monitoring.</li>
      </ol>
      <p>Authenticate to Azure without long-lived secrets using <b>OIDC federation</b> (<code>azure/login</code> with a federated credential) for Container Apps or App Service. SWA\'s action uses a deployment token stored as a GitHub secret.</p>` },
    { h: 'Monitoring and rollback', p: `
      <p><b>Application Insights JavaScript SDK</b> (<code>@microsoft/applicationinsights-web</code>) collects page views, route changes, AJAX dependency calls, exceptions and Web Vitals, and links browser calls to server traces. The React plugin (<code>@microsoft/applicationinsights-react-js</code>) adds route tracking and an error boundary.</p>
<pre><code>import { ApplicationInsights } from '@microsoft/applicationinsights-web';

const ai = new ApplicationInsights({
  config: {
    connectionString: window.__CONFIG__.appInsightsConnectionString,   // public by design
    enableAutoRouteTracking: true,
    enableCorsCorrelation: true,
    samplingPercentage: 50,
  },
});
ai.loadAppInsights();
ai.trackPageView();
ai.addTelemetryInitializer(env =&gt; { env.tags['ai.cloud.role'] = 'shop-web'; env.tags['ai.application.ver'] = __APP_VERSION__; });</code></pre>
      <p>Alert on: JavaScript exception rate, failed API dependency rate, slow LCP/INP, and a synthetic availability test of the home page.</p>
      <p><b>Rollback options:</b> (1) <b>redeploy the previous commit</b> (re-run the old workflow run): the simplest universal method; (2) <b>Container Apps revisions</b>: shift 100% traffic back to the previous revision in seconds; (3) <b>App Service slots</b>: swap back; (4) SWA: re-run the previous deployment from GitHub or promote an earlier commit. Make rollback boring: keep the last few builds, avoid deploying breaking API changes at the same time (deploy the API first, keep it backward compatible), and use feature flags to disable risky features without any deploy.</p>` },
  ],
  terms: [
    ['Bundle / chunk', 'A JavaScript file produced by the build. Code splitting makes several chunks so users download only what a page needs.'],
    ['Content hash', 'A fingerprint of a file\'s content in its file name, for example <code>index-3f9a1c2b.js</code>. Changes when the content changes.'],
    ['Cache busting', 'Making browsers fetch a new file by giving it a new URL (usually a hash).'],
    ['SPA fallback', 'Server rule returning <code>index.html</code> for unknown paths so client-side routes work on refresh.'],
    ['CDN', 'Content Delivery Network: servers around the world that cache and serve your files near the user.'],
    ['Cache-Control', 'HTTP header telling browsers and CDNs how long to reuse a response (<code>max-age</code>, <code>no-cache</code>, <code>immutable</code>).'],
    ['ETag / 304', 'A version tag of a response. The browser asks "still this version?" and gets a tiny 304 Not Modified if so.'],
    ['Static Web Apps (SWA)', 'Azure service for hosting static front ends with a global CDN, auth and an optional Functions API.'],
    ['staticwebapp.config.json', 'SWA configuration file: routes, fallback, headers, roles, response overrides.'],
    ['Preview environment', 'A temporary deployment of a pull request with its own URL.'],
    ['Azure Container Apps', 'Serverless container platform with autoscaling (including to zero) and revisions with traffic splitting.'],
    ['Standalone output', 'Next.js build mode that bundles a minimal Node server plus only the needed files, ideal for Docker.'],
    ['OIDC federation (CI)', 'Letting GitHub Actions log in to Azure with a short-lived token instead of a stored password.'],
    ['Revision / slot', 'A versioned deployment (Container Apps revision, App Service slot) you can swap or roll back to.'],
    ['Application Insights', 'Azure Monitor service for application telemetry; its JS SDK collects browser data.'],
  ],
  links: [
    ['Vite: Building for production', 'https://vite.dev/guide/build'],
    ['Vite: Env variables and modes', 'https://vite.dev/guide/env-and-mode'],
    ['Azure Static Web Apps overview', 'https://learn.microsoft.com/azure/static-web-apps/overview'],
    ['SWA configuration reference', 'https://learn.microsoft.com/azure/static-web-apps/configuration'],
    ['SWA pricing and plans', 'https://learn.microsoft.com/azure/static-web-apps/plans'],
    ['Azure Container Apps overview', 'https://learn.microsoft.com/azure/container-apps/overview'],
    ['Deploy Next.js in a container', 'https://nextjs.org/docs/app/getting-started/deploying'],
    ['MDN: HTTP caching', 'https://developer.mozilla.org/docs/Web/HTTP/Caching'],
    ['Application Insights JavaScript SDK', 'https://learn.microsoft.com/azure/azure-monitor/app/javascript-sdk'],
    ['GitHub Actions for Azure', 'https://learn.microsoft.com/azure/developer/github/github-actions'],
  ],

  arch: [
    {
      id: 'path', title: 'A page view through the CDN to your hosting', vb: [360, 480],
      desc: 'A visitor requests files and data. The CDN answers most requests from its cache. Misses go to the origin (the static host). API calls go to the Functions backend and database. When the API fails, the page shows an error state.',
      normal: 'Normal day: mostly cache hits, a few misses, API calls succeed.',
      zones: [{ label: 'Azure region (centralindia)', x: 8, y: 160, w: 344, h: 200, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Visitor', sub: 'phone, 4G', icon: '📱', x: 180, y: 36, kind: 'source', rate: 1.6,
          info: { what: 'A browser loading the app and then calling the API.' } },
        { id: 'cdn', label: 'CDN edge', sub: 'nearest city', icon: '🌐', x: 180, y: 112, retries: 1, retryDelay: 0.8, conc: 14, cap: 24,
          info: { what: 'Global edge servers. Serve cached files without going to your origin.', how: ['Hashed assets cached for a year', '<code>index.html</code> revalidated each time (cheap 304)'], cost: 'SWA includes a CDN; Front Door adds a per-GB and per-request charge.', breaks: ['Caching <code>index.html</code> too long: users see an old app'] } },
        { id: 'hit', label: 'Cached files', sub: 'JS, CSS, images', icon: '📦', x: 65, y: 205, w: 96, kind: 'store', conc: 14, cap: 30,
          info: { what: 'Answered straight from edge memory or disk.' } },
        { id: 'origin', label: 'Static origin', sub: 'SWA storage', icon: '🏠', x: 180, y: 205, w: 96, conc: 6, cap: 10,
          info: { what: 'Where the files really live. Only cache misses and revalidations arrive here.' } },
        { id: 'fn', label: 'Functions API', sub: '/api/*', icon: '⚡', x: 295, y: 205, w: 96, conc: 5, cap: 8,
          info: { what: 'Serverless backend deployed with the site. Same origin, no CORS.', how: ['Checks <code>x-ms-client-principal</code>', 'Consumption plan: scales out, may cold start'], breaks: ['Cold start on the first request after idle time'] } },
        { id: 'db', label: 'Database', sub: 'Cosmos / SQL', icon: '🗄️', x: 295, y: 300, w: 96, kind: 'store', conc: 8, cap: 14,
          info: { what: 'Application data.' } },
        { id: 'err', label: 'Error state', sub: 'retry UI', icon: '🛟', x: 130, y: 400, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'The page shows a friendly error and a retry button instead of a blank screen.' } },
      ],
      links: [
        { from: 'user', to: 'cdn', label: 'HTTPS' },
        { from: 'cdn', to: 'hit', w: 6, label: 'hit' },
        { from: 'cdn', to: 'origin', w: 1, label: 'miss', at: 0.4 },
        { from: 'cdn', to: 'fn', w: 2, sync: true, label: '/api' },
        { from: 'fn', to: 'db', sync: true },
        { from: 'cdn', to: 'err', fail: true, label: '5xx', via: [[14, 112], [14, 400]] },
      ],
      scenarios: [
        { id: 'origindown', label: 'Origin down', down: ['origin'], desc: '<b>The static origin is unavailable.</b> Cached files keep being served from the edge, so most users do not notice. Only the few cache misses fail (red). This is why long cache lifetimes for hashed files also add resilience.' },
        { id: 'apidown', label: 'API down', down: ['fn'], desc: '<b>The Functions backend fails.</b> The page itself still loads from the CDN, but data calls fail and show the error state. Keep the shell usable and show retry buttons.' },
        { id: 'slowapi', label: 'Cold, slow API', slow: { fn: 0.2 }, desc: '<b>The API is slow</b> (cold start or database pressure). Static content is unaffected; API calls queue up. Use skeletons, timeouts and caching on the client.' },
        { id: 'launch', label: 'Launch day ×8', load: 8, desc: '<b>Traffic ×8.</b> Static delivery scales with no effort; the API and database are what limit you. Watch Functions concurrency and DB throughput.' },
      ],
    },
    {
      id: 'ci', title: 'CI/CD pipeline with gates and previews', vb: [360, 480],
      desc: 'Every push starts a build. Tests are a gate: if they fail, the change is blocked. Pull requests deploy to a preview environment; merges to main deploy to production.',
      normal: 'Normal day: builds pass the gate; PRs go to previews, merges to production.',
      zones: [{ label: 'GitHub Actions', x: 8, y: 76, w: 344, h: 250, tone: 'net' }],
      nodes: [
        { id: 'push', label: 'Git push / PR', sub: 'developers', icon: '👩‍💻', x: 180, y: 36, kind: 'source', rate: 0.8,
          info: { what: 'Commits and pull requests from the team.' } },
        { id: 'build', label: 'Build job', sub: 'npm ci + build', icon: '🏗️', x: 180, y: 112, retries: 0, conc: 2, cap: 1.2,
          info: { what: 'Installs dependencies (cached) and runs lint, type check and the Vite build.', how: ['Runner minutes are the real cost on busy teams', 'Use <code>actions/setup-node</code> with <code>cache: npm</code>'], breaks: ['A single slow runner pool queues all PRs'] } },
        { id: 'test', label: 'Tests', sub: 'unit + a11y', icon: '🧪', x: 180, y: 190, conc: 3, cap: 2.5,
          info: { what: 'Vitest, React Testing Library, axe checks; E2E on previews.' } },
        { id: 'deploy', label: 'Deploy step', sub: 'SWA action', icon: '📤', x: 180, y: 268, fanout: false, conc: 3, cap: 3,
          info: { what: 'Uploads <code>dist/</code> to Azure Static Web Apps using the deployment token.', how: ['PR: creates or updates a preview environment', 'main: updates production'] } },
        { id: 'prev', label: 'Preview env', sub: 'pr-42 URL', icon: '👀', x: 80, y: 360, w: 96, kind: 'store', conc: 6, cap: 12,
          info: { what: 'A temporary site per PR so reviewers click the real thing.' } },
        { id: 'prod', label: 'Production', sub: 'live site', icon: '🌍', x: 280, y: 360, w: 96, kind: 'store', conc: 6, cap: 12,
          info: { what: 'What users see. Keep the previous build to roll back.' } },
        { id: 'block', label: 'Blocked', sub: 'fix and re-push', icon: '⛔', x: 296, y: 112, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'A red build. The PR cannot merge (branch protection). No broken code reaches users.' } },
      ],
      links: [
        { from: 'push', to: 'build' },
        { from: 'build', to: 'test', label: 'artifact' },
        { from: 'test', to: 'deploy' },
        { from: 'deploy', to: 'prev', w: 3, label: 'PR' },
        { from: 'deploy', to: 'prod', w: 1, label: 'main' },
        { from: 'build', to: 'block', fail: true, label: 'red' },
      ],
      scenarios: [
        { id: 'redtests', label: 'Tests failing', down: ['test'], desc: '<b>The test gate fails.</b> Nothing is deployed; items end in <b>Blocked</b> (red). That is the pipeline doing its job: a bad change never reaches the preview or production.' },
        { id: 'busy', label: 'Busy Monday ×6', load: 6, desc: '<b>Six times more pushes.</b> The build job (limited runners) becomes the bottleneck and a queue forms. Fix with caching, parallel jobs, or cancelling superseded runs with <code>concurrency</code>.' },
        { id: 'deploydown', label: 'Deploy fails', down: ['deploy'], desc: '<b>The deploy step fails</b> (expired token, service issue). Builds and tests pass but nothing is published; production stays on the last good version. Alert on failed deploys.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A visit, from DNS to data', diagram: 'path',
      steps: [
        { t: 'The browser asks the CDN edge', links: ['user>cdn'], d: '<p>DNS points the domain to the CDN; TLS is terminated at the nearest edge location, so the handshake is short even on a slow phone.</p>' },
        { t: 'index.html is revalidated', links: ['cdn>origin'], d: '<p>The browser sends <code>If-None-Match</code> with the ETag. The edge (or origin) answers <b>304</b> if unchanged, or the new HTML. This is how new deployments reach users within seconds.</p>' },
        { t: 'Hashed assets come from the edge cache', links: ['cdn>hit'], d: '<p><code>/assets/index-3f9a1c2b.js</code> is <code>immutable</code>: the browser will not even ask again for a year. The edge serves it from memory.</p>', tip: 'Check the response header <code>x-cache</code> or the browser Network tab "Size: (disk cache)".' },
        { t: 'The app calls the API', links: ['cdn>fn', 'fn>db'], d: '<p>Requests to <code>/api/*</code> are routed to the Functions backend on the same origin. The function reads the user from <code>x-ms-client-principal</code>, queries the database and returns JSON.</p>' },
        { t: 'Failure handling', links: ['cdn>err'], d: '<p>If the API fails, React Query shows an error state with retry. The shell, navigation and cached pages remain usable.</p>' },
      ],
    },
    {
      title: 'From commit to production', diagram: 'ci',
      steps: [
        { t: 'Push a branch, open a pull request', links: ['push>build'], d: '<p>GitHub starts the workflow. A <code>concurrency</code> group cancels older runs of the same branch so the queue stays short.</p>' },
        { t: 'Build and check', nodes: ['build'], d: '<p><code>npm ci</code>, lint, <code>tsc --noEmit</code>, <code>vite build</code>. The same <code>dist/</code> is used for every later step (build once).</p>' },
        { t: 'Run the tests gate', links: ['build>test'], d: '<p>Vitest and axe checks. A failure stops the pipeline and marks the PR red.</p>', warn: 'Make required status checks mandatory in branch protection, or the gate can be bypassed.' },
        { t: 'Deploy a preview', links: ['test>deploy', 'deploy>prev'], d: '<p>The SWA action uploads the build and posts the preview URL as a PR comment. E2E tests and reviewers use it.</p>' },
        { t: 'Merge: deploy to production', links: ['deploy>prod'], d: '<p>On merge to <code>main</code>, the same workflow deploys to production. Closing a PR deletes its preview.</p>', tip: 'For stricter control, use a GitHub Environment with required reviewers for production.' },
        { t: 'Red build: blocked', links: ['build>block'], d: '<p>When anything fails, the pipeline stops, and the author is notified. Nothing reaches users.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'Cache headers and stale deployments',
      desc: 'A tiny browser-cache simulator. Deploy new versions and click "Visit". Toggle whether <code>index.html</code> is cached for a year and whether asset file names include a hash. Find the combinations that leave users on an old version or break with a 404.',
      try: ['Policy "no-cache" + hashed names: deploy, visit, always the latest.', 'Switch index to "1 year": after a deploy users stay on the old version.', 'Turn hashing off: even with no-cache html, the browser keeps old app.js.', 'With hashed names and a stale html, notice the 404 once old files are deleted.'],
      code: `const { useState } = React;

function App() {
  const [server, setServer] = useState(1);
  const [indexLong, setIndexLong] = useState(false);
  const [hashed, setHashed] = useState(true);
  const [cache, setCache] = useState({});
  const [log, setLog] = useState([]);

  function visit() {
    const out = [];
    const c = { ...cache };
    let htmlVer;
    if (c.html && indexLong) { htmlVer = c.html; out.push('index.html: from cache (v' + htmlVer + ')'); }
    else { htmlVer = server; c.html = server; out.push('index.html: network (v' + server + ')'); }
    const name = hashed ? 'app.v' + htmlVer + '.js' : 'app.js';
    if (c[name]) out.push(name + ': from cache (long-lived) -> runs v' + c[name]);
    else if (hashed && htmlVer !== server) out.push(name + ': 404! old chunk was deleted -> app breaks');
    else { c[name] = server; out.push(name + ': network -> runs v' + server); }
    setCache(c);
    setLog(l => [out.join('  |  ')].concat(l).slice(0, 6));
  }

  const row = { display: 'block', marginBottom: 4 };
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <label style={row}><input type="checkbox" checked={indexLong} onChange={e => setIndexLong(e.target.checked)} /> index.html cached for 1 year (bad)</label>
      <label style={row}><input type="checkbox" checked={hashed} onChange={e => setHashed(e.target.checked)} /> hashed asset names (good)</label>
      <p>Server version: <b>v{server}</b></p>
      <button onClick={() => setServer(server + 1)}>Deploy new version</button>{' '}
      <button onClick={visit}>Visit site</button>{' '}
      <button onClick={() => { setCache({}); setLog([]); }}>Clear browser cache</button>
      <ol style={{ paddingLeft: 18 }}>{log.map((l, i) => <li key={i}>{l}</li>)}</ol>
    </div>
  );
}`,
    },
    {
      title: 'Runtime config.json loaded before the app',
      desc: 'Build once, configure per environment: the app fetches <code>/config.json</code> first, shows a loader, falls back to safe defaults on failure, and then renders. The "network" here is simulated.',
      try: ['Reload several times: sometimes the fetch fails and defaults are used.', 'Change the "environment" to staging and see different values.', 'Add a new key to the config and show it.', 'Think: why must config.json be served with no-store?'],
      code: `const { useState, useEffect } = React;

const CONFIGS = {
  staging: { env: 'staging', apiUrl: 'https://api-stg.contoso.example', banner: 'STAGING' },
  production: { env: 'production', apiUrl: 'https://api.contoso.example', banner: '' },
};
const DEFAULTS = { env: 'defaults', apiUrl: 'https://api.contoso.example', banner: '' };

function fetchConfig(name) {
  return new Promise((resolve, reject) => setTimeout(() => {
    Math.random() < 0.25 ? reject(new Error('config.json 503')) : resolve(CONFIGS[name]);
  }, 700));
}

function App() {
  const [target, setTarget] = useState('staging');
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    fetchConfig(target)
      .then(c => !cancelled && setState({ status: 'ready', cfg: c }))
      .catch(e => !cancelled && setState({ status: 'fallback', cfg: DEFAULTS, error: e.message }));
    return () => { cancelled = true; };
  }, [target]);

  if (state.status === 'loading') return <p style={{ fontFamily: 'sans-serif' }}>Loading configuration…</p>;
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <label>Environment{' '}
        <select value={target} onChange={e => setTarget(e.target.value)}>
          <option>staging</option><option>production</option>
        </select></label>
      {state.cfg.banner && <div style={{ background: '#fde68a', padding: 4, margin: '8px 0' }}>{state.cfg.banner}</div>}
      <pre>{JSON.stringify(state.cfg, null, 2)}</pre>
      {state.error && <p style={{ color: '#b45309' }}>Using defaults: {state.error}</p>}
    </div>
  );
}`,
    },
    {
      title: 'Stale chunk after a deploy: catch and reload',
      desc: 'A lazy-loaded component whose chunk fails to load (as after a deployment removed old files). The error boundary offers a recovery that re-creates the lazy component. In production you would reload the page once.',
      try: ['Click Load chart: the first attempts fail with a chunk error.', 'Click Try again until it works.', 'Change the number of failures from 2 to 0.', 'Add a counter so it only auto-retries once, then shows the message.'],
      code: `const { useState, lazy, Suspense, Component } = React;

let attempts = 0;
const FAILS = 2;
function Chart() { return <div style={{ padding: 10, background: '#e6f4ea' }}>📈 Chart loaded (attempt {attempts})</div>; }
const makeLazy = () => lazy(() => new Promise((resolve, reject) => setTimeout(() => {
  attempts += 1;
  attempts <= FAILS ? reject(new Error('Failed to fetch dynamically imported module')) : resolve({ default: Chart });
}, 600)));

class Boundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (this.state.err) {
      return (
        <div role="alert" style={{ padding: 10, background: '#fde8e8' }}>
          {this.state.err.message}{' '}
          <button onClick={() => { this.setState({ err: null }); this.props.onRetry(); }}>Try again</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [show, setShow] = useState(false);
  const [Lazy, setLazy] = useState(() => makeLazy());
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <button onClick={() => setShow(true)}>Load chart</button>
      {show && (
        <Boundary onRetry={() => setLazy(() => makeLazy())}>
          <Suspense fallback={<p>Loading chunk…</p>}><Lazy /></Suspense>
        </Boundary>
      )}
    </div>
  );
}`,
    },
  ],

  options: {
    intro: 'Where should this React app run? Match the hosting to the <b>rendering model</b> and the team\'s cloud.',
    cols: ['', 'Azure Static Web Apps', 'Azure Container Apps', 'Azure App Service', 'Vercel', 'Netlify', 'Cloudflare Pages'],
    rows: [
      ['Best for', 'SPAs and static sites with a Functions API', 'SSR Next.js in containers, scale to zero', 'Steady SSR or API + web, slots', 'Next.js apps, fastest previews', 'Static and Jamstack sites', 'Cheap global static + Workers'],
      ['SSR support', 'Limited (Next.js hybrid in preview)', 'Full (your container)', 'Full (Node)', 'Native for Next.js', 'Via adapters/functions', 'Via Workers adapters'],
      ['Previews per PR', 'Yes (3 Free / 10 Standard)', 'Via revisions + your pipeline', 'Slots', 'Yes', 'Yes', 'Yes'],
      ['Auth built in', 'Yes (Entra ID, GitHub, custom on Standard)', 'Easy Auth feature', 'Easy Auth feature', 'No (use Auth.js etc.)', 'Identity or third-party', 'Access (Zero Trust) or third-party'],
      ['Scale to zero', 'Static: n/a (always served)', 'Yes', 'No', 'Yes (serverless)', 'Yes', 'Yes'],
      ['Rollback', 'Redeploy earlier commit', 'Revision traffic shift', 'Slot swap', 'Instant rollback in dashboard', 'Publish an earlier deploy', 'Rollback to a previous deployment'],
      ['Cost model', 'Free or ≈ $9 per app/month', 'Per vCPU-second + requests', 'Per plan per hour', 'Per seat + usage', 'Per member + usage', 'Free, Workers paid ≈ $5'],
    ],
    best: [
      { name: 'Azure Static Web Apps', when: 'Vite SPA, Entra ID sign-in, small Functions API, an Azure-first team. The best default for internal dashboards.' },
      { name: 'Container Apps', when: 'SSR Next.js or Node BFF on Azure with spiky traffic; you want blue/green revisions.' },
      { name: 'App Service', when: 'Steady load, existing App Service estate, slot-based releases, simple "deploy code" workflow.' },
      { name: 'Vercel', when: 'Next.js is the framework and developer experience beats everything else.' },
      { name: 'Netlify', when: 'Static or Jamstack sites with forms and simple edge functions.' },
      { name: 'Cloudflare Pages', when: 'Very high traffic on a static site where bandwidth cost matters most.' },
    ],
  },
  decide: {
    title: 'Where should I host this React app?', start: 'q1',
    nodes: {
      q1: { q: 'Does it need server rendering (SEO-critical pages, RSC, server actions)?', a: [['Yes', 'q2'], ['No, a client-side SPA', 'q3']] },
      q2: { q: 'Is the company standardised on Azure?', a: [['Yes', 'q4'], ['No, free to choose', 'rVercel']] },
      q4: { q: 'Is traffic spiky or low most of the day?', a: [['Yes', 'rCA'], ['No, steady', 'rAS']] },
      q3: { q: 'Is the team on Azure with Entra ID sign-in?', a: [['Yes', 'rSWA'], ['No', 'q5']] },
      q5: { q: 'Is very high bandwidth at the lowest cost the priority?', a: [['Yes', 'rCF'], ['No', 'rNetlify']] },
      rVercel: { r: 'Vercel (or Netlify / Cloudflare adapters)', why: 'First-class Next.js support and previews. Set spending alerts.' },
      rCA: { r: 'Azure Container Apps', why: 'Scale to zero, revisions for blue/green, pay per use. Put Front Door or a CDN in front for static assets.' },
      rAS: { r: 'Azure App Service (Linux)', why: 'Predictable cost with always-on instances and deployment slots.' },
      rSWA: { r: 'Azure Static Web Apps', why: 'Free to start, GitHub previews, built-in Entra ID auth and Functions API.' },
      rCF: { r: 'Cloudflare Pages', why: 'Generous free bandwidth, global edge; add Workers only where needed.' },
      rNetlify: { r: 'Netlify (or Vercel)', why: 'Simple Git-based deploys with previews, forms and edge functions.' },
    },
  },

  cost: {
    intro: 'Rough monthly cost to <b>serve</b> a React site. Prices are approximate pay-as-you-go list prices in USD (editable); they change, so verify before deciding. The SPA options only serve files and an API; the container and App Service options also run your SSR server (assumed 4 server-rendered pages per visit, about 50 ms CPU each).',
    inputs: [
      { id: 'visits', label: 'Visits per month', min: 1000, max: 20000000, val: 100000, log: true, unit: '/month' },
      { id: 'mb', label: 'Data per visit (first-load average)', min: 0.2, max: 5, val: 1.2, unit: 'MB' },
      { id: 'api', label: 'API calls per visit', min: 0, max: 60, val: 8, unit: 'calls' },
    ],
    plans: [
      { name: 'Azure Static Web Apps', note: 'Free up to ~100 GB, else Standard', items: [
        { label: 'Standard plan needed above 100 GB/month', note: 'the Free plan covers small sites', unit: 'app-month', price: 9, qty: v => (v.visits * v.mb / 1024 > 100 ? 1 : 0) },
        { label: 'Bandwidth above 100 GB (Standard)', note: 'about', unit: 'GB', price: 0.15, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
      { name: 'Vercel Pro (1 seat)', note: 'includes ~1 TB transfer', items: [
        { label: 'Pro seat', unit: 'user-month', price: 20, qty: v => 1 },
        { label: 'Transfer above ~1 TB', note: 'about', unit: 'GB', price: 0.15, qty: v => Math.max(0, v.visits * v.mb / 1024 - 1000) },
      ] },
      { name: 'Cloudflare Pages', note: 'static is free; Workers Paid for API', items: [
        { label: 'Static assets and bandwidth', unit: 'month', price: 0, qty: v => 1 },
        { label: 'Workers Paid (when API calls exceed free ~3M/month)', unit: 'month', price: 5, qty: v => (v.visits * v.api > 3e6 ? 1 : 0) },
      ] },
      { name: 'Azure Container Apps (SSR)', note: 'consumption, scale to zero', items: [
        { label: 'Requests above 2M free', unit: 'million', price: 0.40, qty: v => Math.max(0, v.visits * 4 / 1e6 - 2) },
        { label: 'vCPU-seconds above 180k free', unit: 'vCPU-s', price: 0.000024, qty: v => Math.max(0, v.visits * 4 * 0.05 - 180000) },
        { label: 'Memory GiB-seconds above 360k free', unit: 'GiB-s', price: 0.000003, qty: v => Math.max(0, v.visits * 4 * 0.1 - 360000) },
        { label: 'Container Registry (Basic)', unit: 'month', price: 5, qty: v => 1 },
        { label: 'Egress above 100 GB', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
      { name: 'Azure App Service (SSR)', note: 'Linux B1, always on', items: [
        { label: 'B1 Linux plan (approx.)', unit: 'month', price: 13, qty: v => Math.max(1, Math.ceil(v.visits * 4 / 2.5e6)) },
        { label: 'Egress above 100 GB', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
    ],
    tips: [
      'For static sites bandwidth dominates. Cut it first: smaller bundles, AVIF/WebP images, Brotli, long cache lifetimes on hashed files.',
      'A CDN with a good cache-hit ratio removes most origin traffic, so SSR plans cost less if you cache rendered pages.',
      'Free plans have quotas and sometimes terms (non-commercial use on Vercel Hobby). Check before launching a business site.',
      'The API and database usually cost more than hosting the front end. Budget them separately.',
      'Set budget alerts (Azure Cost Management, Vercel spend limits) so a traffic spike or bot flood does not become a surprise bill.',
    ],
  },

  build: {
    intro: 'Deploy a Vite React app to Azure Static Web Apps with a config file, a GitHub Actions workflow, preview environments and a managed Functions API folder.',
    arch: 'GitHub repo → Actions build (lint, test, build) → SWA (production + preview per PR) with <code>staticwebapp.config.json</code>.',
    steps: [
      { t: 'Build locally and test the output', d: 'Always run the production build before wiring CI.',
        shell: 'npm create vite@latest shop-web -- --template react-ts\ncd shop-web\nnpm install\nnpm run build\nnpm run preview   # open the printed URL and refresh on a deep link' },
      { t: 'Add staticwebapp.config.json', d: 'Put it in <code>public/</code> so it is copied into <code>dist/</code>. It adds SPA fallback, cache headers and security headers.',
        config: '{\n  "navigationFallback": {\n    "rewrite": "/index.html",\n    "exclude": ["/assets/*", "/api/*", "/*.{png,jpg,gif,svg,ico,webp,css,js,map,json}"]\n  },\n  "routes": [\n    { "route": "/assets/*", "headers": { "cache-control": "public, max-age=31536000, immutable" } },\n    { "route": "/index.html", "headers": { "cache-control": "no-cache" } }\n  ],\n  "globalHeaders": {\n    "X-Content-Type-Options": "nosniff",\n    "Referrer-Policy": "strict-origin-when-cross-origin"\n  }\n}' },
      { t: 'Create the Static Web App', d: 'Free plan to start. The CLI can also wire up the GitHub workflow for you.',
        cli: 'az group create -n rg-shop-web-prod -l centralindia\naz staticwebapp create -n swa-shop-web-prod -g rg-shop-web-prod \\\n  --source https://github.com/<your-org>/shop-web --branch main \\\n  --app-location "/" --output-location "dist" \\\n  --sku Free --login-with-github',
        bicep: 'resource swa \'Microsoft.Web/staticSites@2023-12-01\' = {\n  name: \'swa-shop-web-prod\'\n  location: \'eastasia\'   // SWA control-plane regions are limited; content is served globally\n  sku: { name: \'Free\', tier: \'Free\' }\n  properties: {\n    repositoryUrl: \'https://github.com/<your-org>/shop-web\'\n    branch: \'main\'\n    buildProperties: { appLocation: \'/\', outputLocation: \'dist\' }\n  }\n}' },
      { t: 'The workflow: gates, then deploy', d: 'Build and test first; deploy the built folder, with previews on pull requests. The token is saved as a GitHub secret.',
        code: 'name: ci-cd\non:\n  push: { branches: [main] }\n  pull_request: { types: [opened, synchronize, reopened, closed], branches: [main] }\nconcurrency:\n  group: swa-${{ github.ref }}\n  cancel-in-progress: true\njobs:\n  build_and_deploy:\n    if: github.event_name == \'push\' || github.event.action != \'closed\'\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with: { node-version: 22, cache: npm }\n      - run: npm ci\n      - run: npm run lint\n      - run: npx tsc --noEmit\n      - run: npx vitest run\n      - run: npm run build\n        env:\n          VITE_APP_VERSION: ${{ github.sha }}\n      - uses: Azure/static-web-apps-deploy@v1\n        with:\n          azure_static_web_apps_api_token: ${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}\n          repo_token: ${{ secrets.GITHUB_TOKEN }}\n          action: upload\n          app_location: dist\n          api_location: api\n          skip_app_build: true\n  close_preview:\n    if: github.event_name == \'pull_request\' && github.event.action == \'closed\'\n    runs-on: ubuntu-latest\n    steps:\n      - uses: Azure/static-web-apps-deploy@v1\n        with:\n          azure_static_web_apps_api_token: ${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}\n          action: close' },
      { t: 'Add a Functions API folder', d: 'A file under <code>api/</code> becomes an endpoint on the same origin. Check the signed-in user inside the function.',
        code: '// api/src/functions/me.js  (Azure Functions Node v4 model; api/package.json needs @azure/functions)\nconst { app } = require(\'@azure/functions\');\n\napp.http(\'me\', {\n  route: \'me\',\n  methods: [\'GET\'],\n  authLevel: \'anonymous\',\n  handler: async (request) => {\n    const header = request.headers.get(\'x-ms-client-principal\');\n    if (!header) return { status: 401, jsonBody: { error: \'not signed in\' } };\n    const principal = JSON.parse(Buffer.from(header, \'base64\').toString(\'utf8\'));\n    return { jsonBody: { user: principal.userDetails, roles: principal.userRoles } };\n  },\n});' },
      { t: 'Monitor and set a rollback habit', d: 'Add Application Insights and note the exact commit that is live.',
        shell: 'npm install @microsoft/applicationinsights-web\n# then initialise the SDK as shown in the Read section, with the connection string from /config.json\n\n# rollback: re-run the workflow of the last good commit\ngit revert <bad-sha> && git push   # or use the GitHub UI: Actions > previous run > Re-run all jobs' },
    ],
    verify: [
      'A deep link such as <code>/orders/42</code> works after refresh, and a missing JS file returns a real 404, not HTML.',
      'Network tab: <code>assets/*.js</code> show <code>cache-control: ... immutable</code>; <code>index.html</code> shows <code>no-cache</code>.',
      'Opening a pull request posts a preview URL; closing the PR removes the environment.',
      'Breaking a test makes the workflow fail before any deployment happens.',
    ],
  },

  pitfalls: [
    { t: '404 on refresh', symptom: 'Opening <code>/orders/42</code> directly shows "Not found", but navigating inside the app works.', cause: 'The host has no SPA fallback.', fix: 'Configure <code>navigationFallback</code> (SWA), <code>try_files</code> (nginx) or <code>_redirects</code> (Netlify), excluding assets and /api.' },
    { t: 'Unexpected token "<" in JavaScript', symptom: 'White screen; the console shows a JS syntax error at the first character.', cause: 'A missing JS file was answered by the fallback with index.html.', fix: 'Exclude <code>/assets/*</code> from the fallback so missing files return 404; check the <code>base</code> path.' },
    { t: 'Users stuck on an old version', symptom: 'Fixes deployed, but some users still see the old behaviour for days.', cause: 'index.html cached with a long max-age.', fix: '<code>Cache-Control: no-cache</code> for index.html; hashed names for everything else.' },
    { t: 'Failed to fetch dynamically imported module', symptom: 'Navigating to a lazy route after a deploy fails for users with a long-open tab.', cause: 'Old chunk files deleted while an old index.html is still open.', fix: 'Keep previous assets for a while, handle <code>vite:preloadError</code> or an error boundary by reloading once.' },
    { t: 'Environment variable undefined in production', symptom: '<code>import.meta.env.VITE_API_URL</code> is undefined after deploy.', cause: 'Variable was set only on the host at runtime, not during the build; or lacks the VITE_ prefix.', fix: 'Provide it in the build step (workflow <code>env:</code>) or use runtime <code>config.json</code>.' },
    { t: 'Secrets in the bundle', symptom: 'A scanner finds a key in <code>dist/assets/*.js</code>.', cause: 'A secret was given a VITE_ or NEXT_PUBLIC_ name.', fix: 'Move the call behind your Functions API or BFF; rotate the key.' },
    { t: 'Wrong base path', symptom: 'Assets 404 when the app is hosted under <code>/shop/</code>.', cause: 'Vite <code>base</code> and router <code>basename</code> not set.', fix: 'Set both, rebuild, and test with <code>vite preview</code>.' },
    { t: 'Serverless surprise bill', symptom: 'Costs jump after a bot crawl or viral post.', cause: 'No limits or alerts; uncached SSR.', fix: 'Cache aggressively at the CDN, rate-limit, set budgets and alerts.' },
    { t: 'Preview environments with production data', symptom: 'A reviewer changes real records from a PR preview.', cause: 'The preview uses the production API and database.', fix: 'Point previews at a staging API, via runtime config or per-environment variables.' },
  ],

  checklist: [
    '<code>npm run build</code> and <code>vite preview</code> pass locally; deep links work with the SPA fallback.',
    'Hashed assets have <code>immutable, max-age=1 year</code>; index.html and config.json are <code>no-cache</code> or <code>no-store</code>.',
    'No secrets in <code>VITE_*</code> variables; environment-specific values come from build env or runtime config.',
    'CI runs lint, type check, tests and build on every pull request; required checks are enforced.',
    'Every PR gets a preview environment pointing at a staging API.',
    'Security headers (CSP, nosniff, referrer-policy) are set at the host.',
    'Source maps are uploaded to monitoring, not served publicly; release version is tagged on telemetry.',
    'Application Insights or Sentry reports errors and Web Vitals; alerts exist for error rate and availability.',
    'Rollback is documented and has been practised (redeploy previous commit or revision swap).',
    'Cost alerts and budgets are configured; old preview environments are cleaned up.',
  ],
  quiz: [
    { q: 'Which Cache-Control is best for <code>/assets/index-3f9a1c2b.js</code>?', a: ['no-store', 'no-cache', 'public, max-age=31536000, immutable', 'max-age=60'], c: 2, why: 'The hash changes with content, so the file at that URL never changes and can be cached for a year.' },
    { q: 'Why does a SPA host need a fallback rule?', a: ['To compress files', 'To return index.html for client-side routes on refresh', 'To enable HTTPS', 'To run React'], c: 1, why: 'Without it, refreshing /orders/42 asks the server for a file that does not exist.' },
    { q: 'Are VITE_ environment variables secret?', a: ['Yes, they stay on the server', 'No, they are inlined into the public bundle', 'Only in development', 'Only if encrypted by Vite'], c: 1, why: 'They are replaced at build time and visible to every user.' },
    { q: 'What does an SWA preview environment give you?', a: ['A separate production database', 'A temporary URL per pull request', 'Automatic code review', 'A bigger plan'], c: 1, why: 'Each PR is deployed to its own URL and removed when closed.' },
    { q: 'Which Azure service suits SSR Next.js with spiky traffic and scale to zero?', a: ['Static Web Apps Free', 'Container Apps', 'Azure Storage static website', 'Azure CDN only'], c: 1, why: 'Container Apps run your container with autoscaling, including to zero.' },
    { q: 'Users get "Failed to fetch dynamically imported module" after a deploy. A good fix?', a: ['Disable code splitting only', 'Keep old assets for a while and reload once on the error', 'Set index.html max-age to 1 year', 'Remove hashes from file names'], c: 1, why: 'Old tabs reference deleted chunks; retain them and recover by reloading to get the new index.html.' },
    { q: 'What is the safest way to roll back a bad deployment?', a: ['Edit files on the server', 'Redeploy the last known good build or revision', 'Delete the CDN', 'Wait for users to clear caches'], c: 1, why: 'Redeploying a known-good artifact (or shifting traffic to an earlier revision) is fast and repeatable.' },
  ],
  related: ['security', 'tooling', 'frameworks', 'performance'],
});
