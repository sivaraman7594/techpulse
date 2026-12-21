<!-- part: Frontend and Backend Integration -->
# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)
> From your notes · Claude · updated 4 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Modern React or Angular with .NET Core means a JSON-only Web API plus a browser-run SPA, deployed separately or together; the guide compares repo layouts, communication methods and deployment models.

```mermaid
flowchart LR
    subgraph Old["Old: server-rendered MVC"]
        B1["Browser"] -->|"full page request"| S1["ASP.NET MVC renders HTML"]
    end
    subgraph New["Current: SPA plus API"]
        CDN["CDN: static SPA files"] --> B2["Browser SPA"]
        B2 -->|"JSON over HTTP"| API["ASP.NET Core Web API"]
        API --> DB[("Database")]
    end
```

### Key points
- **Web API plus SPA**: .NET returns JSON only; the browser does all rendering.
- **Independent scaling**: static frontend on a CDN, API scaled by CPU and DB load.
- **Independent evolution**: a stable API contract lets each side change on its own.
- **Reusability**: one API can serve web, admin and mobile clients.
- **Trade-offs**: larger first load, weaker default SEO, CORS, two pipelines.
- **Separate repos**: the usual choice, independent CI/CD and teams.
- **Monorepo**: backend and frontend folders together, easier coordinated changes.

### Quick example
```csharp
// Program.cs: allow the SPA origin during development
builder.Services.AddCors(o => o.AddPolicy("spa", p =>
    p.WithOrigins("http://localhost:4200", "http://localhost:5173")
     .AllowAnyHeader().AllowAnyMethod()));
var app = builder.Build();
app.UseCors("spa");
app.MapGet("/api/hello", () => new { message = "hi" }); // {"message":"hi"}
```

> [!TIP]
> Mention CORS only as a cross-origin setup concern; with a reverse proxy or same-origin hosting you may not need it.
<!-- visual:end -->

## React + .NET Core & Angular + .NET Core — Complete Integration Guide

End-to-end coverage of how a .NET Core backend and a React/Angular frontend actually connect in real projects: architecture options, every communication method, dev workflow, deployment models, pros/cons of each approach, and what "best practice" looks like versus the "usual/naive" way — with explanations, examples, and interview Q&A throughout.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**The old way (and why it's now considered legacy for new projects):** Classic ASP.NET MVC rendered HTML on the server — every page navigation was a full server round-trip that generated and returned complete HTML. This worked, but the UI logic was tangled with server-side code, and building rich, app-like interactivity (instant updates without page reloads) was awkward and required heavy JavaScript bolted on top of server-rendered pages.

**The current standard:** .NET Core exposes a **Web API** (pure JSON over HTTP, no HTML rendering at all), and Angular/React run entirely in the browser as a **Single Page Application (SPA)**, calling that API for data. This is why "React + .NET Core" or "Angular + .NET Core" specifically means: .NET Core's ONLY job is to be a JSON API backend; ALL UI rendering happens client-side in the browser via Angular/React.

**Why this separation is genuinely better, not just a trend:**
- **Independent scaling** — your API and your frontend have completely different resource needs (the API might need more CPU/DB connections under load; the frontend is just static files that can be served from a CDN globally). Coupling them into one deployable means you can't scale them independently.
- **Independent technology evolution** — your API team can upgrade .NET versions or refactor internals without touching the frontend, and vice versa, as long as the API CONTRACT (the shape of the JSON) stays stable.
- **Reusability** — the SAME .NET Core API can serve a React web app, an Angular admin panel, AND a mobile app, since it's just JSON over HTTP — a server-rendered MVC approach couldn't be reused this way.
- **Better perceived performance for users** — once the SPA's JavaScript is loaded, navigating between pages is instant (no full page reload), which server-rendered apps can't match without their own heavy client-side layer anyway.

**The trade-off (there always is one):** SPAs have a larger INITIAL load (downloading the JS bundle before anything renders), weaker default SEO (search engines historically struggled with JS-rendered content, though this has improved), and genuinely more moving parts to manage (CORS, two separate deployments, two separate build pipelines) compared to one monolithic server-rendered app.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

## 2.1 Separate Repositories (most common in real teams)

```
my-api/              (separate git repo)
  MyApi.sln
  Controllers/
  Program.cs

my-frontend/          (separate git repo)
  src/
  package.json
```

**Why this is the usual choice:** The two projects have entirely different build tools, dependency ecosystems (NuGet vs npm), release cadences, and often different teams/owners. Keeping them in separate repos means each team's CI/CD pipeline, versioning, and deployment schedule are fully independent — a frontend hotfix doesn't require touching or redeploying the API repo at all.

## 2.2 Monorepo (single repository, both projects as folders)

```
my-project/
  /backend    (ASP.NET Core project)
  /frontend   (Angular or React project)
```

**Why some teams choose this instead:** For a small team or a tightly-coupled product where frontend and backend changes frequently happen TOGETHER (e.g., a new API endpoint always ships alongside the UI feature using it), a monorepo makes it easier to review a full-stack change as ONE pull request, and keeps both codebases' history/versioning aligned. The trade-off is a more complex CI/CD setup (you need to detect which part changed and only rebuild/redeploy that part) and it doesn't scale as cleanly to many independent frontend consumers of one API.

## 2.3 The ASP.NET Core "SPA template" approach (frontend INSIDE the .NET project) — why it's now discouraged

Older .NET tooling (and the `Microsoft.AspNetCore.SpaServices` templates) let you embed an Angular/React app directly inside the ASP.NET Core project's `ClientApp` folder, with the .NET build process ALSO building the frontend. **Why this fell out of favor:** it tightly couples two build systems with very different tooling philosophies (MSBuild vs npm/webpack/Vite), makes independent frontend development and deployment awkward, and most teams found it easier to reason about and deploy the two halves as genuinely separate projects. Current official guidance favors separate frontend/backend projects, even if deployed together at the end.

**Interview Q&A:**

**Q: Why do most real-world teams keep the Angular/React frontend and the .NET Core API in separate repositories?**
A: Because they have fundamentally different build tools, dependency ecosystems, and release cadences — separating them lets each team deploy independently without one side's pipeline blocking the other, and avoids coupling two very different build systems (MSBuild vs npm) together, which the older embedded-SPA-template approach did and which most teams found more friction than benefit.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**Why REST is the default choice:** It's simple, uses standard HTTP semantics everyone already understands (GET/POST/PUT/DELETE, status codes), works everywhere without special client libraries, and is easy to test with tools like Postman/Swagger. For the vast majority of "frontend needs to fetch and modify data" scenarios, REST is the right, boring, reliable default.

## .NET Core side — exposing the API

```csharp
[ApiController]
[Route("api/[controller]")]
public class EmployeesController : ControllerBase
{
    private readonly IEmployeeService _service;
    public EmployeesController(IEmployeeService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

    [HttpPost]
    public async Task<IActionResult> Create(CreateEmployeeDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ModelState);
        var result = await _service.CreateAsync(dto);
        return CreatedAtAction(nameof(GetAll), new { id = result.Id }, result);
    }
}
```

## Angular side — consuming it

```typescript
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private http = inject(HttpClient);
  private apiUrl = 'https://localhost:5001/api/employees';

  getAll(): Observable<Employee[]> { return this.http.get<Employee[]>(this.apiUrl); }
  create(emp: Employee): Observable<Employee> { return this.http.post<Employee>(this.apiUrl, emp); }
}
```

## React side — consuming it

```jsx
const API_URL = 'https://localhost:5001/api/employees';

async function getEmployees() {
  const res = await fetch(API_URL);
  return res.json();
}
```

**Why this is called "the usual way":** It's a request-response, one-shot pattern — the client asks, the server answers, done. It's NOT suited for scenarios where the SERVER needs to push updates to the client without being asked (see Section 4).

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**The problem REST can't solve well:** If you need the UI to update the INSTANT something changes on the server (a chat message arrives, a stock price updates, another user's edit appears live), REST alone forces you into **polling** — repeatedly asking "anything new?" every few seconds. Polling wastes bandwidth/server resources on mostly-empty responses, and introduces a delay (you only find out about a change on your NEXT poll, not immediately).

**Why SignalR exists:** It's ASP.NET Core's real-time communication library, built on WebSockets (with automatic fallback to other techniques if WebSockets aren't available) — it keeps a genuinely OPEN, two-way connection between client and server, so the server can PUSH data to the client the instant something happens, with no polling delay and far less wasted bandwidth.

## .NET Core side — the Hub

```csharp
public class NotificationHub : Hub
{
    public async Task SendNotification(string message)
    {
        await Clients.All.SendAsync("ReceiveNotification", message);
    }
}
// Program.cs
builder.Services.AddSignalR();
app.MapHub<NotificationHub>("/notificationHub");
```

## Angular side

```typescript
import * as signalR from '@microsoft/signalr';

const connection = new signalR.HubConnectionBuilder()
  .withUrl('https://localhost:5001/notificationHub')
  .build();

connection.on('ReceiveNotification', (message) => console.log('Received:', message));
connection.start();
```

## React side

```jsx
useEffect(() => {
  const connection = new signalR.HubConnectionBuilder().withUrl('https://localhost:5001/notificationHub').build();
  connection.on('ReceiveNotification', (message) => setNotifications(prev => [...prev, message]));
  connection.start();
  return () => connection.stop();   // cleanup on unmount
}, []);
```

**When to actually use this (not "always," it has real cost):** Chat features, live dashboards, collaborative editing, live notifications. For a standard CRUD admin panel where data changes are user-initiated (the user clicks Save, THEY see the result immediately via the normal REST response), SignalR is unnecessary overhead — it's specifically for when OTHER users/events need to push updates to a client that didn't initiate the action.

**Interview Q&A:**

**Q: Why would you choose SignalR over having the frontend poll the API every few seconds?**
A: Polling wastes resources (most poll requests return "nothing changed") and introduces latency (up to one polling interval's delay before the client learns about a change). SignalR maintains an open connection so the server can push updates the moment they happen, with no polling overhead and effectively instant delivery — the right choice specifically when updates originate from something OTHER than the current user's own action.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**The problem GraphQL addresses that REST sometimes has:** With REST, an endpoint returns a FIXED shape of data — if your UI only needs an employee's name and email, but the endpoint returns the full object (department, salary history, manager info...), you've over-fetched. Conversely, if you need data spanning multiple REST endpoints (employee + their department + their recent orders), you might need SEVERAL round trips (under-fetching per single request), unless the backend team builds a custom composite endpoint for that exact screen.

**How GraphQL solves it:** The CLIENT specifies exactly which fields it needs, in a single request, even across what would be multiple REST resources — the server has one flexible endpoint that resolves exactly the requested shape.

```csharp
// Using HotChocolate (popular .NET GraphQL library)
public class Query
{
    public IQueryable<Employee> GetEmployees([Service] AppDbContext context) => context.Employees;
}
```

```jsx
// React - Apollo Client query specifying exact fields needed
const GET_EMPLOYEE = gql`
  query { employee(id: 1) { name email department { name } } }
`;
```

**Why REST remains the more common DEFAULT despite this advantage:** GraphQL adds real complexity — a schema to design and maintain, a different mental model for caching (REST's HTTP caching semantics don't map directly), and a steeper learning curve for the team. It earns its complexity specifically for apps with MANY different clients needing DIFFERENT data shapes from the same underlying data (a mobile app needing minimal fields, a web dashboard needing rich nested data), or complex, deeply nested data relationships — for a standard CRUD app with one or two frontends, REST is usually simpler and sufficient.

**Interview Q&A:**

**Q: When would GraphQL genuinely be a better choice than REST for a React + .NET Core app?**
A: When you have multiple different frontends/clients (web, mobile, third-party integrations) that each need DIFFERENT shapes and depths of the same underlying data — GraphQL lets each client request exactly what it needs from one flexible endpoint, instead of the backend team building and maintaining many bespoke REST endpoints or dealing with chronic over/under-fetching from a one-size-fits-all REST response.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**The problem:** During development, your Angular/React dev server typically runs on one port (e.g., `localhost:4200` for Angular, `localhost:5173` for Vite/React) while your .NET Core API runs on another (`localhost:5001`). Browsers block requests between different origins (different port = different origin) by default — this is CORS (Cross-Origin Resource Sharing) protection, and without configuring it, your frontend's API calls will fail in the browser console with a CORS error.

## The "usual way" — configuring CORS on the .NET Core side

```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins("http://localhost:4200").AllowAnyMethod().AllowAnyHeader());
});
app.UseCors("AllowFrontend");
```

**Why this is necessary EVEN IN PRODUCTION, not just dev:** If your frontend is deployed to `myapp.com` and your API is deployed to `api.myapp.com` (different subdomains = different origins), you STILL need CORS configured in production, just pointing at your real production frontend URL instead of localhost.

## The "better way" for local development — a dev-server proxy (avoids CORS entirely during development)

Instead of configuring CORS for local dev, both Angular CLI and Vite/CRA support a PROXY configuration that makes the dev server forward API requests to your backend, so from the BROWSER's perspective, everything looks like it's coming from ONE origin — no CORS needed at all during development.

```json
// Angular - proxy.conf.json
{ "/api": { "target": "https://localhost:5001", "secure": false } }
```
```bash
ng serve --proxy-config proxy.conf.json
```

```javascript
// React (Vite) - vite.config.js
export default {
  server: { proxy: { '/api': { target: 'https://localhost:5001', changeOrigin: true, secure: false } } }
}
```

**Why this is "better" for dev specifically:** It means your frontend code calls a RELATIVE path (`/api/employees`) that works identically in dev (proxied to localhost:5001) and can be configured to work in production (proxied/routed to your real API URL by whatever's serving your frontend, like Nginx or Azure Front Door) — you're not hardcoding different API base URLs per environment scattered through your code, and you sidestep CORS complexity during the develop-and-test loop entirely.

**Interview Q&A:**

**Q: Why does a CORS error only show up in the browser, not when testing the same API call with Postman?**
A: CORS is a BROWSER security mechanism, not a server-side restriction on who can call the API at all — the browser itself blocks the JavaScript from reading the response if the server's CORS headers don't explicitly allow the calling origin. Postman isn't a browser and doesn't enforce this same-origin policy, so the exact same request succeeds there even if it would be blocked by CORS in a browser context — this is a common point of confusion junior developers hit.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

*(Full deep-dive with complete code already exists in your dedicated API/JWT auth guide — summarized here in the context of the overall architecture.)*

**The pattern, end to end:** .NET Core issues a JWT access token (+ refresh token) on login → Angular/React stores it and attaches it via an interceptor to every subsequent API call → .NET Core's JWT middleware validates the token on each request → `[Authorize]` protects endpoints → an interceptor auto-refreshes on 401 and retries.

**Why this specific flow (JWT, not server-side sessions) is the standard for SPA + API architectures:** Traditional server-side sessions rely on the SERVER remembering who's logged in (session state stored server-side, referenced by a session cookie) — this works naturally for server-rendered apps but creates friction for a SPA calling a STATELESS API, especially if that API might scale across multiple server instances (session state would need to be shared/replicated). JWTs are self-contained and stateless — any instance of your API can validate the token without needing shared session state, which fits the SPA + API architecture's independently-scaling nature much better.

**Interview Q&A:**

**Q: Why is JWT-based auth generally preferred over server-side session cookies for a React/Angular + .NET Core API architecture?**
A: The API is meant to be stateless and independently scalable — JWTs carry all the necessary claims within the token itself, so ANY instance of the API (behind a load balancer, scaled out) can validate a request without needing shared session storage. Server-side sessions would require sticky sessions or a shared session store across API instances, adding infrastructure complexity that JWT-based auth avoids by design.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

## 8.1 Fully Separate Hosting (most common, most flexible)

Frontend deployed as static files to a CDN/static hosting service (Azure Static Web Apps, Azure Storage + CDN, Netlify, Vercel); API deployed separately to Azure App Service, AKS, or containers.

```
User Browser → Azure Static Web Apps (Angular/React build output)
                     ↓ (API calls)
             Azure App Service (.NET Core API)
```

**Why this is the best-practice default:** Static files (HTML/JS/CSS) benefit enormously from CDN distribution — served from edge locations close to the user, extremely cheap, and infinitely scalable since they're just files, not a running server process. Your API scales independently based on actual compute/database load. Deploying and rolling back each side is fully independent.

## 8.2 Combined Hosting — Serving the SPA's build output FROM the .NET Core app

```csharp
// Program.cs
app.UseStaticFiles();
app.UseSpaStaticFiles();
app.MapFallbackToFile("index.html");   // any unmatched route serves the SPA's index.html
```

**Why some teams still do this:** Simplicity — ONE deployable, one URL, no separate CORS configuration needed (the frontend and API are literally the same origin), and no separate hosting infrastructure to manage. This can be a reasonable choice for smaller internal tools or when operational simplicity outweighs the scaling/CDN benefits of separate hosting.

**Why it's NOT the recommended default for larger apps:** You lose independent scaling (a spike in API load means scaling the whole App Service, including static file serving, together) and lose CDN-level performance benefits for your static assets (they're now served by your app server rather than an edge-optimized CDN).

## 8.3 Containerized (Docker) — Each Piece as Its Own Container

```dockerfile
# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)
FROM mcr.microsoft.com/dotnet/aspnet:8.0
COPY . /app
ENTRYPOINT ["dotnet", "MyApi.dll"]
```
```dockerfile
# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)
FROM node:20 AS build
COPY . .
RUN npm run build
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
```

**Why this fits well with Kubernetes/AKS/Container Apps environments:** Each piece is independently deployable, versionable, and scalable as its own container, and Nginx serving the frontend's static build is both fast and gives you a natural place to configure a reverse-proxy rule (routing `/api/*` to the backend container) if you want same-origin behavior in production without a separate CDN setup.

**Interview Q&A:**

**Q: What's the main trade-off of hosting the Angular/React build inside the same .NET Core app (`wwwroot`) versus hosting it separately on a CDN?**
A: Combined hosting is simpler operationally (one deployable, no CORS to configure, one URL) but sacrifices independent scaling (static assets and API compute scale together even though they have very different resource needs) and loses the performance/cost benefit of serving static files from an edge-optimized CDN close to users. Separate hosting is more setup complexity but is the better-performing, better-scaling choice for anything beyond a small internal tool.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

| Method | Pros | Cons | Best For |
|---|---|---|---|
| REST API | Simple, universal, cacheable, easy to test | Over/under-fetching, no server push | Default choice for 90% of CRUD scenarios |
| SignalR | True real-time push, low latency, efficient | Added infra complexity, stateful connections harder to scale | Chat, live dashboards, notifications |
| GraphQL | Flexible per-client data shape, fewer round trips | Learning curve, complex caching, schema overhead | Multiple diverse clients, complex nested data |
| gRPC (mentioned for completeness) | Very fast (binary, HTTP/2), strongly typed contracts | Limited direct browser support (needs gRPC-Web + proxy), less human-readable | Service-to-service, not typically browser-facing |

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

| Model | Pros | Cons |
|---|---|---|
| Separate hosting (CDN + API) | Independent scaling, CDN performance, independent deploys | More infra to manage, CORS config needed |
| Combined hosting (SPA in wwwroot) | Simple, one deployable, no CORS | Coupled scaling, no CDN benefit, coupled deploy risk |
| Containerized (Docker/K8s) | Consistent environments, independent scaling, portable | Higher operational complexity, needs orchestration knowledge |

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**Why these matter together, not just individually:** A fast API with a slow, bloated frontend (or vice versa) still gives users a slow experience — full-stack performance requires attention on both sides.

- **API side:** Use `AsNoTracking()` for read-only EF Core queries, implement pagination for large lists (never return an unbounded list to the frontend), use response caching/output caching for rarely-changing data, and return only the DTO shape the frontend needs (avoid over-fetching even in REST, by tailoring your DTOs per endpoint).
- **Frontend side:** Lazy-load routes/feature modules (Angular) or use `React.lazy`/code-splitting (React) so users don't download the entire app upfront; use `OnPush` change detection (Angular) or `React.memo`/`useMemo` (React) to avoid unnecessary re-renders; debounce search-as-you-type calls to avoid hammering the API on every keystroke.
- **Across both:** Use HTTP compression (gzip/Brotli) for API responses, and cache GET responses at the HTTP level where appropriate (`Cache-Control` headers) so the browser or a CDN can avoid re-fetching unchanged data.

**Interview Q&A:**

**Q: A list page in your Angular/React app is slow. Walk through where you'd look, across the full stack.**
A: First check the API response time directly (via browser DevTools Network tab or Application Insights) — if the API itself is slow, look at the EF Core query (missing index, N+1 query problem, unnecessary tracking). If the API is fast but the PAGE feels slow, check whether the frontend is re-rendering excessively (missing `OnPush`/`React.memo`), whether you're fetching more data than the page actually displays (no pagination), or whether the initial JS bundle is too large (no lazy loading) causing a slow first paint before any data can even be requested.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**Why a consistent error CONTRACT matters:** If your API returns errors in inconsistent shapes (sometimes a string, sometimes an object, sometimes just a status code with no body), the frontend can't handle errors uniformly — every API call needs bespoke error-parsing logic, which is fragile and inconsistent across a large app.

## .NET Core side — a consistent error response shape

```csharp
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    context.Response.StatusCode = 500;
    context.Response.ContentType = "application/json";
    await context.Response.WriteAsJsonAsync(new { error = "An unexpected error occurred" });
}));

// For validation errors specifically
[HttpPost]
public IActionResult Create(CreateEmployeeDto dto)
{
    if (!ModelState.IsValid) return BadRequest(new { errors = ModelState });
    // ...
}
```

## Angular side — a centralized error interceptor

```typescript
export const errorInterceptor: HttpInterceptorFn = (req, next) => next(req).pipe(
  catchError(error => {
    const message = error.error?.error ?? 'Something went wrong';
    notificationService.showError(message);
    return throwError(() => error);
  })
);
```

## React side — centralized in the Axios instance

```jsx
axiosInstance.interceptors.response.use(
  response => response,
  error => {
    const message = error.response?.data?.error ?? 'Something went wrong';
    toast.error(message);
    return Promise.reject(error);
  }
);
```

**Interview Q&A:**

**Q: Why handle errors centrally in an interceptor rather than in every individual API call?**
A: Without centralization, every single component/service making an API call needs to duplicate the same try/catch and user-notification logic — easy to forget in some places, leading to inconsistent UX (some errors show a message, others fail silently). A centralized interceptor guarantees EVERY API error gets consistent handling (logging, user notification, auth-refresh-on-401) in one place, and individual call sites only need to handle error cases that require SPECIFIC, contextual handling beyond the default.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

**Why you need different testing strategies at different layers:** A single "does the app work" test approach doesn't give you fast enough feedback OR sufficient coverage — you need fast, isolated unit tests for logic, and slower, broader integration/E2E tests to verify the pieces genuinely work together.

- **.NET Core API:** Unit tests (xUnit + Moq) for business logic in isolation; integration tests using `WebApplicationFactory` to test actual HTTP endpoints against a real (or in-memory) database.
- **Angular/React:** Unit tests (Jasmine/Karma or Jest + React Testing Library) for component logic, with `HttpClient`/`fetch` mocked so tests don't depend on a real running API.
- **End-to-End (Cypress/Playwright):** Runs against the REAL, fully deployed (or locally running) frontend AND backend together, simulating actual user interactions — this is the only layer that verifies the full integration genuinely works, but it's the slowest and most brittle, so it's used sparingly for critical user flows (login, checkout), not exhaustively for every scenario.

**Interview Q&A:**

**Q: Why not just rely on E2E tests since they test the "real" full-stack behavior?**
A: E2E tests are slow (spinning up a real browser, real backend, real database) and brittle (a small UI change can break a test unrelated to what actually matters, and flaky timing issues are common) — relying on them exclusively means slow feedback loops and a fragile test suite. The standard practice is a "testing pyramid": many fast unit tests covering most logic, fewer integration tests verifying components work together, and a small number of E2E tests covering only the most critical end-to-end user journeys.

---

# React + .NET Core & Angular + .NET Core — Complete Integration Guide (Claude)

```
1. User visits myapp.com → served by Azure Static Web Apps / CDN (Angular or React build)
2. Frontend calls api.myapp.com/api/employees → routed to Azure App Service (.NET Core API)
3. API validates JWT (issued at login) via [Authorize], queries Azure SQL via EF Core
4. Real-time notifications pushed via SignalR Hub for live updates (e.g., "new order received")
5. API secrets (DB connection string) pulled from Key Vault via Managed Identity - no secrets in code
6. Application Insights captures telemetry from BOTH the API and (via the JS SDK) the frontend
7. CI/CD pipeline (GitHub Actions/Azure DevOps) builds and deploys frontend and API independently
8. CORS configured on the API to allow requests specifically from myapp.com in production
```

**Why this composite architecture represents "best practice," not just "a way to do it":** Every piece is independently scalable and deployable, secrets never touch source control, real-time needs are handled by the RIGHT tool (SignalR) rather than forcing REST polling, and the testing/monitoring strategy gives fast feedback during development while still verifying genuine end-to-end correctness before release.

---

## Final Interview Tips

1. Almost every question in this space is really asking **"why this choice over the alternative"** — always frame your answer as a comparison (REST vs SignalR, separate vs combined hosting), not just a description of one option.
2. Be ready to trace **one complete request end-to-end** from a button click in Angular/React through the HTTP call, .NET Core's middleware pipeline, EF Core, and back — this "walk me through what happens when a user clicks Save" question is extremely common and tests whether you understand the FULL stack, not just one side of it.
3. Know **why CORS exists and where it lives** (browser-enforced, not server-enforced) — a very common "gotcha" question.
4. Have a clear, confident answer for **"how would you handle authentication across this stack"** — walk through JWT issuance, storage, interceptor attachment, and refresh, referencing your dedicated auth guide for full code.

<!-- examples:start -->
## More examples & practice

The note describes REST errors, SignalR, deployment and testing mostly as concepts and short snippets. These examples add a standard error contract, a typed SignalR push from a REST action, a same-origin Docker setup, a token refresh interceptor, and tests on both sides.

### Example 1 — One error contract: ProblemDetails from .NET to the Angular interceptor
The note returns `{ error: "..." }` for server errors and `ModelState` for validation, which are two different shapes. ASP.NET Core 8 can return the standard `ProblemDetails` shape for both, and the frontend reads one shape.
```csharp
// Program.cs
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddControllers();            // [ApiController] returns ValidationProblemDetails for invalid models

var app = builder.Build();
app.UseExceptionHandler();
app.MapControllers();

public class GlobalExceptionHandler(IProblemDetailsService problems, ILogger<GlobalExceptionHandler> log)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        log.LogError(ex, "Unhandled exception for {Path}", ctx.Request.Path);

        var status = ex is KeyNotFoundException ? StatusCodes.Status404NotFound : StatusCodes.Status500InternalServerError;
        ctx.Response.StatusCode = status;

        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = ctx,
            ProblemDetails = new ProblemDetails
            {
                Status = status,
                Title = status == 404 ? "Resource not found" : "An unexpected error occurred"
                // never put ex.Message here: it can leak internals
            }
        });
    }
}
```
```json
// POST /api/employees with a bad e-mail -> 400 (some fields trimmed)
{
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": { "Email": ["The Email field is not a valid e-mail address."] }
}
```
```ts
// Angular: one interceptor understands every error
interface ProblemDetails { title?: string; status?: number; errors?: Record<string, string[]>; }

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notify = inject(NotificationService);   // your own toast service

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const problem = err.error as ProblemDetails | null;
      let message = problem?.title ?? 'Something went wrong';
      if (problem?.errors) message = Object.values(problem.errors).flat().join(' ');
      if (err.status === 0) message = 'Cannot reach the server';

      if (err.status !== 401) notify.showError(message);   // 401 is handled by the auth interceptor
      return throwError(() => err);
    }));
};
```
**Why it matters:** Validation errors, server errors and not-found errors now follow one documented shape, so the interceptor needs no special cases per endpoint.

### Example 2 — Push to other users when a REST call changes data
The note's hub only echoes messages. The common real need is different: user A saves an employee over REST, and everyone else's screen updates. A typed hub and `IHubContext` give compile-time checked method names.
```csharp
public interface INotificationClient
{
    Task EmployeeCreated(EmployeeDto employee);       // client method name = "EmployeeCreated"
    Task ReceiveNotification(string message);
}

public class NotificationHub : Hub<INotificationClient>
{
    public Task SendNotification(string message) => Clients.Others.ReceiveNotification(message);
}

[ApiController]
[Route("api/[controller]")]
public class EmployeesController(IEmployeeService service, IHubContext<NotificationHub, INotificationClient> hub)
    : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Create(CreateEmployeeDto dto)
    {
        var created = await service.CreateAsync(dto);

        await hub.Clients.All.EmployeeCreated(created);          // everyone connected hears about it
        return CreatedAtAction(nameof(GetAll), new { id = created.Id }, created);
    }

    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await service.GetAllAsync());
}
```
```tsx
// React hook (TypeScript)
import { useEffect, useState } from 'react';
import { HubConnectionBuilder } from '@microsoft/signalr';

interface Employee { id: number; name: string; }

export function useEmployeeFeed() {
  const [newcomers, setNewcomers] = useState<Employee[]>([]);

  useEffect(() => {
    const connection = new HubConnectionBuilder()
      .withUrl('/notificationHub')            // relative URL, goes through the dev proxy
      .withAutomaticReconnect()
      .build();

    connection.on('EmployeeCreated', (e: Employee) => setNewcomers(prev => [e, ...prev]));
    connection.start().catch(err => console.error('SignalR failed', err));

    return () => { void connection.stop(); };
  }, []);

  return newcomers;
}
```
```ts
// vite.config.ts: WebSockets need ws: true on the proxy
export default defineConfig({
  server: { proxy: {
    '/api': { target: 'https://localhost:5001', changeOrigin: true, secure: false },
    '/notificationHub': { target: 'https://localhost:5001', ws: true, changeOrigin: true, secure: false },
  } },
});
```
**Why it matters:** The user who clicked Save gets the normal REST response. Everyone else gets the update through SignalR, which is exactly the case the note says justifies SignalR.

### Example 3 — Same-origin production with Nginx, so no CORS
Section 8.3 says Nginx can route `/api/*` to the backend container. Here is the config, the API Dockerfile and a compose file that run both together.
```nginx
# frontend/nginx.conf
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;

  location /api/ {                       # REST goes to the API container
    proxy_pass http://api:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location /notificationHub {            # SignalR needs the WebSocket upgrade headers
    proxy_pass http://api:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
  }

  location ~* \.(js|css|woff2)$ {        # hashed build files can be cached for a year
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  location / {                           # SPA routes fall back to index.html
    try_files $uri $uri/ /index.html;
  }
}
```
```dockerfile
# backend/Dockerfile: build with the SDK image, run with the small runtime image
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY MyApi.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
ENTRYPOINT ["dotnet", "MyApi.dll"]     # .NET 8 images listen on port 8080
```
```yaml
# docker-compose.yml
services:
  api:
    build: ./backend
    environment:
      ConnectionStrings__Default: "Server=db;Database=App;User Id=sa;Password=${SA_PASSWORD};TrustServerCertificate=True"
    depends_on: [db]
  web:
    build: ./frontend          # multi-stage: npm ci, npm run build, copy the dist folder and nginx.conf into nginx
    ports: ["8080:80"]
    depends_on: [api]
  db:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_SA_PASSWORD: ${SA_PASSWORD}
```
```text
Browser -> http://localhost:8080/employees       -> index.html (SPA route)
Browser -> http://localhost:8080/api/employees   -> Nginx -> api:8080 (same origin, no CORS)
```
**Why it matters:** The frontend calls `/api/...` in dev (Vite proxy) and in production (Nginx), so no environment-specific base URL or CORS policy is needed.

### Example 4 — Refreshing an expired JWT once, even when many requests fail together
The note says an interceptor "auto-refreshes on 401 and retries". The tricky part is five requests failing at once, which must trigger one refresh, not five.
```ts
// auth.interceptor.ts
let refreshing$: Observable<string> | null = null;   // shared between all failed requests

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);   // your service: accessToken(): string | null, refresh(): Observable<string>

  return next(withToken(req, auth.accessToken())).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || req.url.includes('/auth/')) return throwError(() => err);

      // The first 401 starts the refresh; later ones reuse the same in-flight call
      refreshing$ ??= auth.refresh().pipe(
        finalize(() => (refreshing$ = null)),
        shareReplay(1));

      return refreshing$.pipe(
        switchMap(newToken => next(withToken(req, newToken))));   // retry the original request once
    }));
};
```
```text
5 requests -> 5 x 401
1 x POST /api/auth/refresh
5 x retried with the new token -> 200
```
> [!WARNING]
> If the refresh call itself fails, log the user out. The `/auth/` check stops the interceptor from refreshing in a loop.

**Why it matters:** Without the shared `refreshing$`, parallel refreshes can invalidate each other's refresh tokens, and the user is logged out at random.

### Example 5 — Integration test of the real HTTP pipeline with WebApplicationFactory
Section 13 mentions `WebApplicationFactory`. This test sends real HTTP requests through routing, model validation and the controller, with an in-memory database instead of SQL Server.
```csharp
// Program.cs, last line, so the test project can see the entry point class
public partial class Program { }

// Tests
public class EmployeesApiTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client = factory.WithWebHostBuilder(builder =>
        builder.ConfigureServices(services =>
        {
            // Swap SQL Server for an in-memory database
            services.Remove(services.Single(d => d.ServiceType == typeof(DbContextOptions<AppDbContext>)));
            services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase("employees-tests"));
        })).CreateClient();

    [Fact]
    public async Task Create_with_invalid_email_returns_400_with_field_errors()
    {
        var response = await _client.PostAsJsonAsync("/api/employees", new { name = "Asha", email = "not-an-email" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
        Assert.Contains(problem!.Errors.Keys, k => k.Equals("email", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Create_then_list_returns_the_new_employee()
    {
        var created = await _client.PostAsJsonAsync("/api/employees", new { name = "Ravi", email = "ravi@example.com" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);

        var list = await _client.GetFromJsonAsync<List<EmployeeDto>>("/api/employees");
        Assert.Contains(list!, e => e.Name == "Ravi");
    }
}
```
```text
Passed!  - Failed: 0, Passed: 2, Skipped: 0, Total: 2
```
**Why it matters:** This test catches routing, JSON naming and validation problems that a plain unit test of the service class never sees.

### Example 6 — Testing the Angular service without a real API
The note says the HTTP layer should be mocked in frontend unit tests. Angular's `HttpTestingController` checks the exact request and lets the test choose the response, including an error.
```ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

describe('EmployeeService', () => {
  let service: EmployeeService;
  let http: HttpTestingController;
  const url = 'https://localhost:5001/api/employees';

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EmployeeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());            // fails the test if an unexpected request was made

  it('gets all employees', () => {
    let result: Employee[] | undefined;
    service.getAll().subscribe(e => (result = e));

    const req = http.expectOne(url);
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 1, name: 'Asha' }]);

    expect(result).toEqual([{ id: 1, name: 'Asha' }]);
  });

  it('posts a new employee and surfaces a 400', () => {
    let status = 0;
    service.create({ name: '', email: 'x' } as Employee).subscribe({ error: e => (status = e.status) });

    const req = http.expectOne(url);
    expect(req.request.method).toBe('POST');
    req.flush({ title: 'Invalid' }, { status: 400, statusText: 'Bad Request' });

    expect(status).toBe(400);
  });
});
```
**Why it matters:** These tests run in milliseconds with no server, and they fail if someone changes the URL or HTTP method by accident.

### Practice
1. In Example 2, change the controller so a user who created the employee does not get the SignalR message. Which `Clients` property do you use?
   **Answer:** Use `Clients.AllExcept(connectionId)` with the caller's connection id, which the client must send (for example in a header). In a hub method itself, `Clients.Others` does this directly.
2. Why does Example 3's Nginx config need a separate `location /notificationHub` block?
   **Answer:** WebSockets need `proxy_http_version 1.1` and the `Upgrade` and `Connection` headers. Without them the connection falls back to slower transports or fails.
3. Write a third `WebApplicationFactory` test: GET `/api/employees` on an empty database returns `200` and an empty list.
   **Answer:**
   ```csharp
   [Fact]
   public async Task List_on_empty_database_returns_empty_array()
   {
       var response = await _client.GetAsync("/api/employees");
       Assert.Equal(HttpStatusCode.OK, response.StatusCode);
       var list = await response.Content.ReadFromJsonAsync<List<EmployeeDto>>();
       Assert.Empty(list!);
   }
   ```
   (Use a fresh in-memory database name per test class if other tests add rows.)
<!-- examples:end -->
