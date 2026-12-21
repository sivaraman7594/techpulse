<!-- part: System Design Interviews -->
# System Design Interview Set 1 — Architect-Level .NET Questions & Patterns
> From your notes · System Design Interview · updated 24 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Architect-level .NET full stack Q&A: platform history, security, performance, integration, microservices, CQRS, CI/CD and a BookMyShow ticket-booking system design.

```mermaid
flowchart LR
    ROOT["Architect Q&A"] --> P["Platform: Framework, Core, 5/6"]
    ROOT --> S["Security: OAuth2, JWT, RBAC"]
    ROOT --> F["Performance: async, caching"]
    ROOT --> I["Integration: REST, gRPC, queues"]
    ROOT --> A["Architecture: microservices, CQRS"]
    ROOT --> D["Delivery: CI/CD, monitoring"]
    ROOT --> SD["System design: ticket booking"]
```

### Key points
- **.NET unification**: .NET 5+ merges Framework and Core into one cross-platform platform.
- **Security**: OIDC/OAuth2, claims or role policies, input validation, Data Protection API.
- **Performance**: async I/O, Span and Memory, caching (memory or Redis), profiling first.
- **Integration**: HttpClient and gRPC, queues via MassTransit, Polly for resilience.
- **Microservices**: bounded contexts, gateway, sagas for consistency.
- **CQRS**: MediatR with a separate read store; accept eventual consistency.
- **CI/CD**: build, test, scan, deploy with blue-green and rollback.
- **Operations**: Application Insights, structured logging, feature flags.
- **Booking design**: the core problem is preventing double-booking under concurrency.

### Quick example
```csharp
// Prevent double-booking with optimistic concurrency (EF Core)
public class Seat { public int Id { get; set; } public bool Booked { get; set; }
                    [Timestamp] public byte[] RowVersion { get; set; } }
// SaveChangesAsync throws DbUpdateConcurrencyException if another user booked first
// -> return 409 Conflict and ask the user to pick another seat
```

> [!TIP]
> In the ticket-booking question, lead with the seat-hold with expiry plus atomic booking, then scale and caching.
<!-- visual:end -->

### Core .NET Concepts for Architect-Level Interviews

Here are some key architect-level interview questions focused on .NET full stack development. These cover foundational differences, features, and best practices, drawn from advanced discussions in the field. I've included detailed answers with explanations and examples where relevant.

1. **Can you explain the differences between .NET Framework, .NET Core, and .NET 5/6?**  
   **Answer:** .NET Framework is the original Windows-centric platform for building desktop, web, and server applications, with a large class library but limited cross-platform support. .NET Core is a modular, open-source, cross-platform (Windows, macOS, Linux) rewrite, emphasizing performance and lightweight deployment. .NET 5/6 unifies them into a single framework, adding features like improved performance, C# enhancements, and support for modern workloads (e.g., cloud-native apps). For migration, focus on advantages like containerization with Docker in .NET 6 for scalable microservices.

2. **What are the key features introduced in .NET 6, and how do they benefit full stack development?**  
   **Answer:** .NET 6 includes hot reload for faster code changes without restarts, C# 10 features (e.g., global usings, file-scoped namespaces), enhanced diagnostics, and better cross-platform support via .NET MAUI for UI. These benefit full stack devs by speeding up iteration (e.g., editing Blazor components live), improving security with built-in HTTPS, and enabling unified codebases for web (ASP.NET Core), mobile, and desktop apps, reducing context-switching in large-scale projects.

3. **How do you handle security concerns in .NET full stack applications?**  
   **Answer:** Implement authentication with IdentityServer or ASP.NET Core Identity (OAuth2/OpenID Connect), authorization via RBAC or claims-based policies, and input validation to prevent XSS/SQL injection using Data Annotations or FluentValidation. For full stack, secure APIs with JWT tokens and frontend with HTTPS/CSRF protection in frameworks like Angular or Blazor. Use encryption (e.g., ASP.NET Core Data Protection API) for sensitive data. Regularly audit with tools like OWASP ZAP and keep dependencies updated via NuGet.

4. **What are some advanced techniques for optimizing performance in .NET applications?**  
   **Answer:** Use async/await for non-blocking I/O in ASP.NET Core controllers, minimize allocations with Span<T>/Memory<T> for memory efficiency, implement caching (e.g., IMemoryCache or Redis via StackExchange.Redis), and parallelize tasks with Parallel.ForEach or PLINQ. Profile with dotnet-trace or Visual Studio Profiler. In full stack scenarios, optimize frontend bundling with Webpack in ASP.NET + JS frameworks, and use Entity Framework Core's compiled queries for database performance.

5. **How would you integrate a .NET application with legacy systems or third-party APIs?**  
   **Answer:** Use REST/gRPC for APIs (HttpClient in .NET), message queues like RabbitMQ (via MassTransit) for async integration, or ETL tools like Azure Data Factory. For legacy, wrap in adapters (e.g., WCF for SOAP). Ensure resilience with Polly for retries/circuit breakers. In full stack, expose integrations via secure endpoints for frontend consumption, handling errors gracefully with global exception handlers.

### Architecture and Design Patterns

These questions delve into architectural decisions, patterns, and best practices for scalable .NET full stack systems.

6. **How would you approach designing a microservices architecture using .NET?**  
   **Answer:** Define bounded contexts for services using Domain-Driven Design (DDD), build with ASP.NET Core for APIs, communicate via gRPC/REST or events (e.g., Azure Service Bus). Use API Gateway (Ocelot) for routing, Docker/Kubernetes for deployment, and observability with Prometheus/Grafana. Address challenges like data consistency with Saga patterns or eventual consistency. For full stack, integrate frontend monoliths (e.g., Blazor) with backend services via API calls.

7. **Can you explain the CQRS pattern and how it can be implemented in a .NET application?**  
   **Answer:** CQRS separates command (write) and query (read) operations for optimization. In .NET, use MediatR for handling commands/queries, Entity Framework Core for writes (e.g., SQL Server), and a read-optimized store like Cosmos DB or Redis for queries. Combine with Event Sourcing via libraries like EventFlow. Benefits include scalability in high-read apps; challenges like eventual consistency are mitigated with projections. In full stack, queries feed frontend views efficiently.

8. **What are the considerations for building cross-platform applications with .NET?**  
   **Answer:** Use .NET MAUI for unified UI across mobile/desktop, Blazor for web (server/WebAssembly), and shared libraries for business logic. Handle platform differences with conditional compilation (#if), test with xUnit on multiple OS, and deploy via CI/CD (GitHub Actions). Challenges include UI inconsistencies; mitigate with adaptive layouts. For full stack, ensure backend APIs (ASP.NET Core) are platform-agnostic.

9. **How do you approach implementing CI/CD pipelines for .NET projects?**  
   **Answer:** Use Azure DevOps or GitHub Actions: build with dotnet build, test via dotnet test, deploy to Azure App Service/IIS. Include security scans (SonarQube) and artifact publishing. For full stack, bundle frontend (e.g., npm build for Angular) in the pipeline. Emphasize blue-green deployments for zero-downtime and rollback strategies.

10. **What are some best practices for maintaining and evolving .NET applications in production?**  
    **Answer:** Monitor with Application Insights for metrics/logs, implement structured logging (Serilog), scale horizontally with Azure App Service, and update via feature flags (LaunchDarkly). Handle upgrades by testing in staging. For full stack, use A/B testing for UI changes and ensure database migrations (EF Core) are idempotent.

### System Design Questions

Architect-level interviews often include system design scenarios. Here's a key one based on your example of BookMyShow ticket booking, adapted for .NET full stack.

11. **How would you design a ticket booking system like BookMyShow using .NET full stack technologies?**  
    **Answer:** This is a classic system design question focusing on scalability, concurrency, and integration. Below is a high-level design tailored to .NET.

    **Functional Requirements:** Users select cities/movies, view showtimes/seats, book tickets, make payments, and receive notifications. Ensure FIFO allocation and no double-booking.

    **Non-Functional Requirements:** Handle high concurrency (e.g., 10K+ users), low latency (<200ms), high availability (99.99%), secure transactions, and responsiveness across devices.

    **High-Level Architecture:**  
    - **Microservices-Based:** Use ASP.NET Core for backend services (e.g., UserService, MovieService, BookingService). Communicate via gRPC for efficiency or REST.  
    - **Frontend:** Blazor WebAssembly for interactive UI (seat maps, real-time updates via SignalR) or Angular integrated with ASP.NET APIs.  
    - **Load Balancer:** Azure Application Gateway or Nginx to distribute traffic.  
    - **API Gateway:** Ocelot for routing and auth.  
    - **Caching:** Redis (StackExchange.Redis) for movie lists, seat availability, and session data to reduce DB hits.  
    - **Database:** SQL Server (via EF Core) for structured data (users, bookings, seats – sharded by city); Cosmos DB for unstructured (movie reviews, trailers).  
    - **Message Queue:** RabbitMQ (MassTransit) for async tasks like notifications and PDF generation.  
    - **Payments:** Integrate Stripe/PayPal via their .NET SDKs, ensuring PCI compliance.  
    - **Notifications:** Use Twilio for SMS/email, triggered asynchronously.  
    - **Search:** Elasticsearch.NET for querying movies by genre/city.  
    - **Logging/Monitoring:** Serilog + Application Insights for observability.

    **Low-Level Design and Workflow:**  
    1. User selects city/movie via frontend; API fetches from cache/DB.  
    2. Show seat map: Query available seats (stored in DB with status: Available/Locked/Booked).  
    3. Seat selection: Lock seats in Redis with TTL (e.g., 10 min) using distributed locks (RedLock) to handle concurrency – prevents race conditions.  
    4. Proceed to payment: Create temp booking, integrate payment gateway. On success, update DB atomically (transactions via EF Core).  
    5. Confirmation: Generate QR code (ZXing.Net), send via queue to notification service.  
    6. Handle failures: Use Polly for retries on payment/DB ops.

    **Scalability Considerations:** Horizontal scaling of services in Kubernetes, auto-scaling based on metrics. Use CDN (Azure CDN) for static assets like trailers.

    **Key Challenges and Solutions:**  
    - **Concurrency:** Redis locking + optimistic concurrency in DB (row versioning).  
    - **High Traffic:** Caching + async processing; handle spikes with circuit breakers.  
    - **Security:** JWT auth, HTTPS, input sanitization.  
    - **Integration with Theatres:** Use APIs or direct DB sync (if affiliated); fallback to polling for real-time updates.

    This design ensures robustness for a full stack .NET app, drawing from real-world patterns in high-traffic systems.

For more questions, explore trends like serverless (Azure Functions) or ML integration (ML.NET) in .NET architectures.

<!-- examples:start -->
## More examples & practice

The note answers most questions in words only. These examples turn five of those answers into code you could sketch in an interview: seat holds, API security, resilient HTTP calls, CQRS handlers and a blue-green pipeline.

### Example 1 — Hold several seats atomically in Redis (Q11, step 3)
A user picks 3 seats. Either all 3 must be held for 10 minutes or none. Doing three separate `SET NX` calls can leave a half-held booking, so a small Lua script does the check and the writes in one atomic step.
```csharp
using StackExchange.Redis;

public sealed class SeatHoldService(IConnectionMultiplexer redis)
{
    // KEYS = one key per seat, ARGV[1] = user id, ARGV[2] = ttl in seconds
    private const string HoldScript = """
        for i = 1, #KEYS do
          if redis.call('EXISTS', KEYS[i]) == 1 then return 0 end
        end
        for i = 1, #KEYS do
          redis.call('SET', KEYS[i], ARGV[1], 'EX', ARGV[2])
        end
        return 1
        """;

    public async Task<bool> TryHoldAsync(int showId, IEnumerable<string> seats, Guid userId, TimeSpan ttl)
    {
        var db = redis.GetDatabase();

        // {show:42} is a hash tag: all seats of one show land in the same Redis Cluster slot
        RedisKey[] keys = seats.Select(s => (RedisKey)$"hold:{{show:{showId}}}:seat:{s}").ToArray();
        RedisValue[] args = { userId.ToString(), (int)ttl.TotalSeconds };

        var result = await db.ScriptEvaluateAsync(HoldScript, keys, args);
        return (int)result == 1;
    }
}

// Usage in an endpoint
// var ok = await holds.TryHoldAsync(42, new[] { "A1", "A2", "A3" }, userId, TimeSpan.FromMinutes(10));
// return ok ? Results.Ok() : Results.Conflict(new { error = "One or more seats were just taken" });
```
```text
User 1 holds A1,A2,A3 -> true   (3 keys created, each expires in 600 s)
User 2 holds A3,A4    -> false  (A3 exists, nothing is written, A4 stays free)
```
**Why it matters:** the Redis hold only reserves seats for a short time. The final booking must still be written to SQL Server with a row version, as in the note's concurrency answer.

### Example 2 — Secure the booking API with JWT and a scope policy (Q3)
The note says "JWT tokens and claims-based policies". Here is the minimal API setup. The scope claim from OAuth2 is usually one space-separated string, so a plain `RequireClaim("scope", "booking.write")` would fail for `"openid booking.write"`. An assertion handles it.
```csharp
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.Authority = builder.Configuration["Auth:Authority"];  // identity provider
        o.Audience  = "booking-api";
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("CanBook", p => p
        .RequireAuthenticatedUser()
        .RequireAssertion(ctx =>
            ctx.User.FindFirst("scope")?.Value.Split(' ').Contains("booking.write") == true))
    .AddPolicy("AdminOnly", p => p.RequireRole("Admin"));

var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();

app.MapPost("/bookings", (BookingRequest req, ClaimsPrincipal user) =>
    Results.Created($"/bookings/{Guid.NewGuid()}", new { user = user.FindFirstValue("sub"), req.ShowId }))
   .RequireAuthorization("CanBook");

app.MapDelete("/shows/{id:int}", (int id) => Results.NoContent())
   .RequireAuthorization("AdminOnly");

app.Run();
record BookingRequest(int ShowId, string[] Seats);
```
| Request | Status |
|---|---|
| No `Authorization` header | 401 Unauthorized |
| Valid token without `booking.write` scope | 403 Forbidden |
| Valid token with `booking.write` | 201 Created |

**Why it matters:** 401 means "who are you?", 403 means "I know you, but you may not do this". Interviewers like hearing that difference.

### Example 3 — Resilient payment client without hand-written Polly code (Q5)
The note mentions Polly retries and circuit breakers. In .NET 8 the `Microsoft.Extensions.Http.Resilience` package gives you a ready pipeline. A payment call is not safe to retry blindly, so unsafe methods such as POST are excluded.
```csharp
using Polly;

builder.Services
    .AddHttpClient<IPaymentClient, PaymentClient>(c =>
        c.BaseAddress = new Uri(builder.Configuration["Payments:BaseUrl"]!))
    .AddStandardResilienceHandler(o =>
    {
        o.Retry.MaxRetryAttempts = 3;
        o.Retry.BackoffType = DelayBackoffType.Exponential;
        o.Retry.Delay = TimeSpan.FromMilliseconds(200);
        o.Retry.DisableForUnsafeHttpMethods();          // no automatic retry of POST/PUT/PATCH/DELETE

        o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(3);
        o.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(10);

        o.CircuitBreaker.FailureRatio = 0.5;             // open at 50% failures...
        o.CircuitBreaker.MinimumThroughput = 10;         // ...once there are at least 10 calls
        o.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(30);
        o.CircuitBreaker.BreakDuration = TimeSpan.FromSeconds(15);
    });
```
```text
GET  /status  -> 503 -> retry after 200 ms -> 503 -> retry after 400 ms -> 200 OK
POST /charge  -> 503 -> returned to the caller at once (no retry, to avoid a double charge)
Circuit open  -> calls fail immediately with BrokenCircuitException for 15 s
```
**Why it matters:** retries protect against short glitches, the circuit breaker protects the failing service from a retry storm. Say both.

### Example 4 — CQRS with MediatR: one command, one query (Q7)
The note describes CQRS in words. This shows the split: the command changes state and uses optimistic concurrency, the query reads a flat DTO with no tracking (it could later point at Redis or Cosmos DB without touching the command side).
```csharp
public enum SeatStatus { Available, Booked }
public class Seat
{
    public int Id { get; set; }
    public int ShowId { get; set; }
    public string Label { get; set; } = "";
    public SeatStatus Status { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}
public class SeatUnavailableException : Exception { }

// ---- Command (write side)
public record BookSeats(int ShowId, int[] SeatIds, Guid UserId) : IRequest<Guid>;

public class BookSeatsHandler(BookingDb db) : IRequestHandler<BookSeats, Guid>
{
    public async Task<Guid> Handle(BookSeats cmd, CancellationToken ct)
    {
        var seats = await db.Seats
            .Where(s => s.ShowId == cmd.ShowId && cmd.SeatIds.Contains(s.Id))
            .ToListAsync(ct);

        if (seats.Count != cmd.SeatIds.Length || seats.Any(s => s.Status != SeatStatus.Available))
            throw new SeatUnavailableException();

        foreach (var s in seats) s.Status = SeatStatus.Booked;
        var booking = new Booking { Id = Guid.NewGuid(), UserId = cmd.UserId, ShowId = cmd.ShowId };
        db.Bookings.Add(booking);

        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { throw new SeatUnavailableException(); }
        return booking.Id;
    }
}

// ---- Query (read side)
public record SeatDto(int Id, string Label, bool Available);
public record GetShowSeats(int ShowId) : IRequest<IReadOnlyList<SeatDto>>;

public class GetShowSeatsHandler(BookingDb db) : IRequestHandler<GetShowSeats, IReadOnlyList<SeatDto>>
{
    public async Task<IReadOnlyList<SeatDto>> Handle(GetShowSeats q, CancellationToken ct) =>
        await db.Seats.AsNoTracking()
            .Where(s => s.ShowId == q.ShowId)
            .OrderBy(s => s.Label)
            .Select(s => new SeatDto(s.Id, s.Label, s.Status == SeatStatus.Available))
            .ToListAsync(ct);
}

// ---- Wiring (Program.cs)
builder.Services.AddMediatR(cfg => cfg.RegisterServicesFromAssemblyContaining<Program>());

app.MapGet("/shows/{id:int}/seats", (int id, ISender mediator) => mediator.Send(new GetShowSeats(id)));
app.MapPost("/bookings", async (BookSeats cmd, ISender mediator) =>
{
    try { return Results.Created("/bookings", new { id = await mediator.Send(cmd) }); }
    catch (SeatUnavailableException) { return Results.Conflict(new { error = "Seat already booked" }); }
});
```
Response of `GET /shows/7/seats`:
```json
[
  { "id": 1, "label": "A1", "available": false },
  { "id": 2, "label": "A2", "available": true }
]
```
**Why it matters:** because commands and queries are separate classes, the read side can be scaled or moved to another store with no change to the booking rules.

### Example 5 — Blue-green deployment with GitHub Actions and an App Service slot (Q9)
The note says "blue-green for zero downtime". On Azure App Service the staging slot is the green environment: deploy there, smoke-test it, then swap. Swapping back is the rollback.
```yaml
name: ci-cd
on:
  push:
    branches: [main]

permissions:
  id-token: write      # for OIDC login to Azure, no stored password
  contents: read

jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: 8.0.x }
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm, cache-dependency-path: web/package-lock.json }

      - run: dotnet build -c Release
      - run: dotnet test -c Release --no-build

      - run: npm ci && npm run build
        working-directory: web
      - run: dotnet publish src/Booking.Api -c Release -o publish
      - run: cp -r web/dist/booking-web/browser publish/wwwroot

      - uses: actions/upload-artifact@v4
        with: { name: app, path: publish }

  deploy:
    needs: build-test
    runs-on: ubuntu-latest
    environment: production          # add required reviewers here for a manual gate
    steps:
      - uses: actions/download-artifact@v4
        with: { name: app, path: app }
      - uses: azure/login@v2
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

      - uses: azure/webapps-deploy@v3
        with:
          app-name: booking-api
          slot-name: staging
          package: app

      - name: Smoke test the staging slot
        run: curl --fail --retry 5 --retry-delay 5 "${{ vars.STAGING_URL }}/health"

      - name: Swap staging into production
        run: az webapp deployment slot swap -g booking-rg -n booking-api --slot staging --target-slot production
```
**Why it matters:** if errors rise after the swap, run the same swap command again and the previous version is live in seconds. Database changes must stay backward compatible for this to be safe (the note's "idempotent migrations" point).

### Practice
1. A user's payment fails after their seats were held in Redis. Write the safest way to release the hold so you never delete another user's hold.
   **Answer:** delete only if the stored value is still this user's id, atomically in Lua.
   ```csharp
   const string Release = """
       if redis.call('GET', KEYS[1]) == ARGV[1] then
         return redis.call('DEL', KEYS[1])
       end
       return 0
       """;
   await db.ScriptEvaluateAsync(Release, new RedisKey[] { key }, new RedisValue[] { userId.ToString() });
   ```
2. Which HTTP status should the booking endpoint return when `DbUpdateConcurrencyException` is thrown, and what should the UI do?
   **Answer:** 409 Conflict. The UI reloads the seat map and asks the user to choose another seat.
3. How do you produce an EF Core migration script that is safe to run twice during a deployment?
   **Answer:** `dotnet ef migrations script --idempotent -o migrate.sql` creates a script that checks `__EFMigrationsHistory` before each step.
<!-- examples:end -->
