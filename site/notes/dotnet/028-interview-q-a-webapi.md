<!-- part: Interview Q&A -->
# Interview Q&A webapi
> From your notes · WebApi · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A large ASP.NET Core Web API interview guide from fundamentals to senior topics: routing, Minimal APIs, DI, middleware, auth, validation, versioning, caching, testing, security, observability and cloud deployment. Key idea: know the request pipeline end to end.

```mermaid
flowchart TD
    A["HTTP request"] --> B["Middleware pipeline"]
    B --> C["Authentication and Authorization"]
    C --> D["Routing"]
    D --> E["Model binding and validation"]
    E --> F["Controller or Minimal API"]
    F --> G["Service and EF Core"]
    G --> H["Result or ProblemDetails"]
    H --> I["HTTP response"]
```

```mermaid
flowchart LR
    M["Web API topics"] --> M1["Basics and REST"]
    M --> M2["Routing and Minimal APIs"]
    M --> M3["DI and Middleware"]
    M --> M4["Auth and Security"]
    M --> M5["Validation and Errors"]
    M --> M6["Versioning and Caching"]
    M --> M7["Testing"]
    M --> M8["Observability and Cloud"]
```

### Key points
- **Controllers vs Minimal APIs**: controllers for filters and complex logic, Minimal for lightweight endpoints.
- **Attribute routing**: preferred for APIs; constraints like id:int restrict parameters.
- **DI lifetimes**: Transient, Scoped (DbContext) and Singleton.
- **Use / Run / Map**: Use chains, Run terminates, Map branches by path.
- **JWT**: signed token validated by JwtBearer; refresh tokens are stored and rotated.
- **Role vs policy**: roles are simple; policies express custom requirements.
- **ProblemDetails**: RFC 7807 standard error body.
- **Model binding**: FromQuery, FromBody, FromHeader plus data annotations or FluentValidation.
- **Status codes**: 200, 201, 204, 400, 401, 403, 404, 500.
- **Versioning and caching**: Asp.Versioning package; response, output and distributed caching.

### Quick example
```csharp
app.MapPost("/todos", async (TodoItem item, TodoContext db) =>
{
    db.TodoItems.Add(item);
    await db.SaveChangesAsync();
    return Results.Created($"/todos/{item.Id}", item);
});
// Response: 201 Created with a Location header
```

> [!TIP]
> Always explain middleware order (exception handling, HTTPS, auth, endpoints) and return correct status codes; mixing up 401 and 403 is a common slip.
<!-- visual:end -->

## ASP.NET Core Web API Interview Questions and Answers

This guide covers **key interview questions** on ASP.NET Core Web API (focusing on .NET 9/10 as of 2026), organized by topic. Questions range from beginner to advanced, with explanations, best practices, and code examples (using a sample "Todo API"). I've drawn from official Microsoft docs, common industry patterns, and real-world scenarios. Practice in Visual Studio or VS Code to verify code.

For a full project setup, refer to previous responses or Microsoft's templates (`dotnet new webapi`).

### 1. Basics and Fundamentals
Core concepts of Web API.

**Q1: What is ASP.NET Core Web API, and how does it differ from MVC?**  
A: ASP.NET Core Web API is a framework for building HTTP-based services (RESTful APIs) that return data (e.g., JSON/XML). MVC is for web apps with views (HTML). Web API focuses on data exchange; MVC includes Razor for UI. Both use controllers, but Web API uses `[ApiController]` for auto-validation.  
Example: Basic endpoint:  
```csharp
[ApiController]
[Route("api/[controller]")]
public class ValuesController : ControllerBase
{
    [HttpGet]
    public IEnumerable<string> Get() => new[] { "value1", "value2" };
}
```

**Q2: Explain REST principles in Web API.**  
A: REST (Representational State Transfer) uses HTTP for stateless, cacheable, layered systems. Key: Resources (URIs), Methods (GET/POST/PUT/DELETE), Statelessness, Uniform Interface.  
Example: Resource `/api/todos/1` → GET retrieves, PUT updates.

**Q3: What are HTTP methods and their uses?**  
A: GET (read), POST (create), PUT (update/replace), PATCH (partial update), DELETE (remove), HEAD (metadata), OPTIONS (allowed methods).  
Example:  
```csharp
[HttpPost] public IActionResult Create([FromBody] TodoItem item) { /* ... */ }
```

**Q4: Common HTTP status codes?**  
A: 200 OK, 201 Created, 204 No Content, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 500 Internal Server Error.

**Q5: What is the difference between ASP.NET Web API and ASP.NET Core Web API?**  
A: ASP.NET Web API is older (System.Web), tied to IIS/Windows. ASP.NET Core is cross-platform, modular, faster, supports Minimal APIs, and unified with MVC.

### 2. Routing and Endpoints
How requests are mapped.

**Q6: Explain attribute routing vs. conventional routing.**  
A: Attribute: Decorators like `[Route("api/[controller]")]` – flexible, explicit. Conventional: Centralized in `Program.cs` (e.g., `app.MapControllerRoute`) – simpler for patterns. Attribute is preferred in APIs.  
Example: Attribute:  
```csharp
[Route("api/todos/{id:long}")]
[HttpGet]
public IActionResult Get(long id) { /* ... */ }
```

**Q7: What are route constraints?**  
A: Restrict parameters (e.g., `:int`, `:guid`).  
Example: `{id:int?}` for optional int.

**Q8: How to handle route conflicts?**  
A: Use specific routes first, or `[RouteOrder]`. In Minimal APIs, order of mapping matters.

### 3. Controllers vs. Minimal APIs
Structural choices.

**Q9: When to use controllers vs. Minimal APIs?**  
A: Controllers: Complex logic, inheritance, filters. Minimal APIs: Lightweight, high-performance, simple endpoints. Minimal is faster (less overhead) and trending in 2026 for microservices.  
Example: Minimal API:  
```csharp
app.MapGet("/todos", () => "All todos");
```

**Q10: Convert a controller action to Minimal API.**  
A: Use `app.Map*` methods.  
Example:  
```csharp
app.MapPost("/todos", async (TodoItem item, TodoContext db) =>
{
    db.TodoItems.Add(item);
    await db.SaveChangesAsync();
    return Results.Created($"/todos/{item.Id}", item);
});
```

### 4. Dependency Injection (DI)
Managing services.

**Q11: Explain DI lifetimes in ASP.NET Core.**  
A: Transient (new per request), Scoped (per HTTP request), Singleton (app lifetime). Use Scoped for DbContext.  
Example:  
```csharp
builder.Services.AddScoped<TodoContext>();
```

**Q12: How to inject services into controllers/Minimal APIs?**  
A: Constructor for controllers; parameters for Minimal.  
Example: Minimal: `(IMyService svc) => svc.DoWork();`

### 5. Middleware
Pipeline customization.

**Q13: What is middleware, and how to create custom?**  
A: Components in request pipeline (e.g., authentication, logging). Order matters.  
Example: Custom:  
```csharp
public class LogMiddleware
{
    private readonly RequestDelegate _next;

    public LogMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext ctx)
    {
        Console.WriteLine($"Request: {ctx.Request.Path}");
        await _next(ctx);
    }
}
// Register: app.UseMiddleware<LogMiddleware>();
```

**Q14: Difference between Use, Run, Map?**  
A: Use (chains), Run (terminates), Map (branches by path).

### 6. Authentication & Authorization
Securing APIs.

**Q15: Explain JWT authentication.**  
A: Token-based; claims in header/payload/signature. Validate with `JwtBearer`.  
Example: Setup in `Program.cs`:  
```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opts => { /* validation params */ });
```

**Q16: Implement refresh tokens.**  
A: Store in DB, rotate on use. (See previous detailed flow.)

**Q17: Role-based vs. policy-based authorization.**  
A: Role: `[Authorize(Roles = "Admin")]`. Policy: Custom requirements (e.g., age > 18).  
Example: Policy:  
```csharp
builder.Services.AddAuthorization(opts =>
    opts.AddPolicy("AdminOnly", p => p.RequireRole("Admin")));
[Authorize(Policy = "AdminOnly")]
```

**Q18: What is OAuth/OpenID Connect?**  
A: OAuth (authorization), OIDC (authentication on OAuth). Use for third-party logins (e.g., Google).

### 7. Model Binding and Validation
Handling input.

**Q19: How does model binding work?**  
A: Binds HTTP data to parameters (FromQuery, FromBody, FromHeader).  
Example: `[FromQuery] int page = 1;`

**Q20: Implement validation.**  
A: Use Data Annotations or FluentValidation.  
Example:  
```csharp
public class TodoDto
{
    [Required] [StringLength(100)] public string Name { get; set; } = null!;
}
```

**Q21: Custom validation attributes.**  
A: Inherit `ValidationAttribute`.  
Example: For even numbers:  
```csharp
public class EvenNumberAttribute : ValidationAttribute
{
    protected override ValidationResult IsValid(object? value, ValidationContext ctx)
    {
        if (value is int num && num % 2 == 0) return ValidationResult.Success!;
        return new ValidationResult("Must be even");
    }
}
```

### 8. Error Handling and Logging
Robustness.

**Q22: Global error handling.**  
A: Use middleware or `ProblemDetails`.  
Example: Middleware (see previous).

**Q23: What is ProblemDetails?**  
A: Standard error response (RFC 7807). Auto-enabled in `[ApiController]`.  
Example: Returns `{ "type": "...", "title": "Bad Request", "status": 400 }`

**Q24: Logging best practices.**  
A: Use `ILogger`; integrate Serilog for structured logs.  
Example: `_logger.LogInformation("Todo created: {Id}", id);`

### 9. API Versioning
Managing changes.

**Q25: How to implement API versioning?**  
A: Use Asp.Versioning.Mvc package.  
Example:  
```csharp
builder.Services.AddApiVersioning(opts =>
{
    opts.DefaultApiVersion = new ApiVersion(1, 0);
    opts.ReportApiVersions = true;
});
[ApiVersion("2.0")]
```

### 10. Caching and Performance
Optimization.

**Q26: Implement response caching.**  
A: Use `ResponseCache` attribute.  
Example:  
```csharp
[HttpGet, ResponseCache(Duration = 60, Location = ResponseCacheLocation.Any)]
public IActionResult Get() { /* ... */ }
```

**Q27: What is HybridCache?**  
A: .NET 9+ combo of memory + distributed cache. (See previous details.)

**Q28: Performance tips.**  
A: Use async, avoid blocking calls, enable HTTP/3, trim/AOT publish.

### 11. Testing
Verification.

**Q29: Unit test a controller.**  
A: Use xUnit/Moq.  
Example:  
```csharp
[Fact]
public void Get_ReturnsValues()
{
    var controller = new ValuesController();
    var result = controller.Get();
    Assert.Equal(2, result.Count());
}
```

**Q30: Integration testing.**  
A: Use WebApplicationFactory + TestContainers. (See previous.)

### 12. Security
Protection.

**Q31: What is CORS, and how to configure?**  
A: Cross-Origin Resource Sharing.  
Example:  
```csharp
builder.Services.AddCors(opts =>
    opts.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader()));
app.UseCors();
```

**Q32: Prevent common attacks.**  
A: Use HTTPS, validate input (SQLi/XSS), rate limiting, JWT validation.

**Q33: HTTPS enforcement.**  
A: `app.UseHttpsRedirection();`

### 13. Deployment and DevOps
Production.

**Q34: Deploy to Azure App Service.**  
A: Use `az webapp up` or VS Publish. Enable CI/CD with GitHub Actions.

**Q35: Containerize with Docker.**  
A: Use multi-stage Dockerfile. (See previous.)

**Q36: Environment configurations.**  
A: Use `appsettings.{Environment}.json` + User Secrets.

### 14. Advanced Topics
Extensions.

**Q37: Integrate SignalR for real-time.**  
A: For WebSockets/SSE.  
Example: Hub:  
```csharp
public class TodoHub : Hub
{
    public async Task SendUpdate(string message) => await Clients.All.SendAsync("ReceiveUpdate", message);
}
```

**Q38: gRPC in ASP.NET Core.**  
A: Protocol Buffers for high-performance RPC.  
Example: Add `builder.Services.AddGrpc();` and `.proto` files.

**Q39: OData support.**  
A: For queryable APIs.  
Example: `builder.Services.AddControllers().AddOData(opts => opts.EnableQueryFeatures());`

**Q40: Background services.**  
A: Use `IHostedService` or Hangfire for tasks.

**Q41: Health checks.**  
A: `builder.Services.AddHealthChecks(); app.MapHealthChecks("/health");`

**Q42: Feature flags.**  
A: Use Microsoft.FeatureManagement.

**Q43: GraphQL vs REST.**  
A: GraphQL (HotChocolate package) for flexible queries; REST for simple CRUD.

**Q44: Microservices considerations.**  
A: Use API Gateway (Ocelot), service discovery (Consul), resilience (Polly).

**Q45: What's new in .NET 10 for Web API?**  
A: Enhanced OpenAPI 3.1, better metrics, passkeys support, improved AOT.

This covers ~45 questions across all major Web API topics. For hands-on, build the Todo API and test each concept. Good luck!

Here are **additional interview questions and answers** on **ASP.NET Core Web API** topics that were not (or only lightly) covered in the previous list. These questions focus more on modern patterns, performance, deployment, observability, security edge cases, integration scenarios, and frequently asked “real-world” / “senior-level” questions in 2025–2026 interviews.

### 45–60. Modern Patterns & Architecture

**Q45: What is the main difference between AddEndpointsApiExplorer() and AddOpenApi() in .NET 9 / .NET 10?**

Answer:  
`AddEndpointsApiExplorer()` is the older helper (still used with Swashbuckle).  
`AddOpenApi()` is the new native, lightweight OpenAPI document generator introduced in .NET 9 and significantly improved in .NET 10. It has:

- smaller binary size  
- better trimming/AOT compatibility  
- native support for OpenAPI 3.1  
- better integration with Minimal APIs  
- no external dependency for basic scenarios

Most new projects in 2026 should prefer `AddOpenApi()` unless they need very advanced Swashbuckle extensions.

**Q46: How would you implement API key authentication in 2025–2026 style?**

Answer (two popular modern approaches):

**Option A – Header-based (simple & common)**

```csharp
// Program.cs
builder.Services.AddAuthentication("ApiKey")
    .AddScheme<ApiKeyAuthenticationOptions, ApiKeyAuthenticationHandler>("ApiKey", null);

// Custom handler (simplified)
public class ApiKeyAuthenticationHandler : AuthenticationHandler<ApiKeyAuthenticationOptions>
{
    private const string ApiKeyHeader = "X-Api-Key";

    public ApiKeyAuthenticationHandler(...) : base(...) { }

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(ApiKeyHeader, out var keyValues))
            return AuthenticateResult.NoResult();

        var providedKey = keyValues.FirstOrDefault();
        var validKey = configuration["ApiKeys:Primary"]; // or from secret manager / DB

        if (providedKey != validKey)
            return AuthenticateResult.Fail("Invalid API Key");

        var identity = new ClaimsIdentity(new[] { new Claim("scope", "api") }, "ApiKey");
        var principal = new ClaimsPrincipal(identity);
        var ticket = new AuthenticationTicket(principal, "ApiKey");

        return AuthenticateResult.Success(ticket);
    }
}
```

**Option B – Use Microsoft.AspNetCore.Authentication.ApiKey (community package – very popular 2025+)**

**Q47: Explain the anti-forgery / CSRF protection story in pure APIs.**

Answer:  
In **pure APIs** (no browser forms) CSRF is usually **not** a concern because:

- APIs typically use Bearer / API Key / JWT → no automatic credential sending
- CORS prevents cross-origin cookie-based attacks

However, if you **do** use cookie authentication + fetch/XHR from a web app:

- Use `[ValidateAntiForgeryToken]` on POST/PUT/DELETE actions
- Or send XSRF token in header (common pattern: Angular / Blazor use `X-XSRF-TOKEN`)

In 2026 most secure APIs avoid cookie auth completely for machine-to-machine communication.

### 46–55. Performance & Scalability

**Q48: How can you reduce JSON payload size in high-throughput APIs?**

Answer (2025–2026 favorites):

1. Use **System.Text.Json** source generators (faster & trimmable)
2. Enable **compression** (Brotli > Gzip)
   ```csharp
   builder.Services.AddResponseCompression(opts =>
   {
       opts.EnableForHttps = true;
       opts.Providers.Add<BrotliCompressionProvider>();
   });
   ```
3. Use **output caching**
4. Return **minimal DTOs** (never return full entities)
5. Use **JSON Patch** (`PATCH`) instead of full PUT
6. Consider **MessagePack** or **Protobuf** for internal services (gRPC)

**Q49: What is request decompression and when should you enable it?**

Answer:  
Built-in since .NET 7 / very useful in 2025+.

Clients can send compressed bodies (gzip, brotli, deflate).

Enable:
```csharp
builder.Services.AddRequestDecompression();
app.UseRequestDecompression();
```

Very valuable when clients upload large JSON documents.

**Q50: How do you prevent duplicate requests (idempotency)?**

Answer (common pattern 2025+):

1. Client sends **Idempotency-Key** header (UUID)
2. Server stores result + key in distributed cache / database for a period (e.g. 24 h)
3. If same key → return cached result instead of re-processing

Popular libraries: `IdempotentApi` (community), or implement manually with Redis.

**Q51: Explain the difference between rate-limiting and throttling.**

Answer:

- **Rate limiting** — hard limit (e.g. 100 req/min → 429 after limit)
- **Throttling** — soft slow-down (delay responses, queue, etc.)

.NET 8+ built-in rate limiting supports fixed-window, sliding-window, token-bucket, concurrency.

### 56–65. Observability & Monitoring

**Q52: What observability stack would you recommend in 2026?**

Answer (most common enterprise combo):

- **Metrics** → OpenTelemetry + Prometheus / Azure Monitor / Grafana
- **Tracing** → OpenTelemetry + Jaeger / Zipkin / Azure Application Insights
- **Logging** → Serilog + Seq / Loki / Azure Monitor / ELK
- **Health checks** → `/healthz` + UI dashboard

Minimal recommended setup:
```csharp
builder.Services.AddOpenTelemetry()
    .WithTracing(t => t.AddAspNetCoreInstrumentation().AddOtlpExporter())
    .WithMetrics(m => m.AddAspNetCoreInstrumentation().AddOtlpExporter());
```

**Q53: How do you expose custom metrics?**

Answer:
```csharp
// Counter example
private static readonly Counter<long> TodoCreations = 
    Meter.CreateCounter<long>("todo.created", "items", "Number of todos created");

public async Task<IActionResult> CreateTodo(...)
{
    // business logic
    TodoCreations.Add(1, new KeyValuePair<string,string>("user", userId));
    // ...
}
```

### 66–75. Integration & Ecosystem

**Q54: How would you call a downstream HTTP API reliably?**

Answer (Polly + HttpClientFactory – gold standard):

```csharp
builder.Services.AddHttpClient("DownstreamApi")
    .AddPolicyHandler(PollyPolicy.GetRetryPolicy())
    .AddPolicyHandler(PollyPolicy.GetCircuitBreakerPolicy());

public class PollyPolicy
{
    public static IAsyncPolicy<HttpResponseMessage> GetRetryPolicy() =>
        HttpPolicyExtensions
            .HandleTransientHttpError()
            .OrResult(msg => msg.StatusCode == HttpStatusCode.TooManyRequests)
            .WaitAndRetryAsync(3, retryAttempt => TimeSpan.FromSeconds(Math.Pow(2, retryAttempt)));
}
```

**Q55: How to implement background jobs in ASP.NET Core API?**

Answer (most popular 2025–2026 options):

| Solution             | Best for                          | Persistence | Dashboard | Scalable |
|----------------------|-----------------------------------|-------------|-----------|----------|
| BackgroundService    | Very simple tasks                 | No          | No        | Limited  |
| Hangfire             | Most common – very mature         | Yes         | Yes       | Yes      |
| Quartz.NET           | Complex scheduling                | Yes         | Optional  | Yes      |
| MassTransit / NServiceBus | Full enterprise messaging | Yes         | Yes       | Excellent|
| .NET Aspire          | Cloud-native / dev experience     | Yes         | Built-in  | Yes      |

Hangfire is still the #1 choice for most API teams in 2026.

**Q56: What is the purpose of ApiBehaviorOptions?**

Answer:  
Central place to customize default `[ApiController]` behavior:

```csharp
builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.SuppressModelStateInvalidFilter = true;     // disable auto 400
    options.InvalidModelStateResponseFactory = ctx =>
        Results.ValidationProblem(ctx.ModelState);      // custom response
});
```

### 76–85. Edge Cases & Senior Questions

**Q57: How do you handle file uploads in Web API?**

Answer (2025+ best practice – IFormFile):

```csharp
[HttpPost("upload")]
public async Task<IActionResult> Upload(IFormFile file)
{
    if (file == null || file.Length == 0) return BadRequest();

    var path = Path.Combine("uploads", file.FileName);
    await using var stream = new FileStream(path, FileMode.Create);
    await file.CopyToAsync(stream);

    return Ok(new { path });
}
```

Large files → use **multipart streaming** + disable request size limit carefully.

**Q58: Explain the difference between AddControllers() vs AddControllersAsServices().**

Answer:  
`AddControllers()` – registers controllers as transient services.  
`AddControllersAsServices()` – registers them in DI container → allows constructor injection of scoped/transient services into filters / model binders.

Rarely needed unless you have very advanced filter scenarios.

**Q59: What is output caching tag invalidation and how to use it?**

Answer:
```csharp
// Cache with tag
[HttpGet, OutputCache(PolicyName = "TagBased")]
public IActionResult Get() { ... }

// Invalidate
_outputCacheTagHelperService.RemoveByTagAsync("products");
```

Very powerful for invalidation after create/update.

**Q60: How do you support both JSON and XML responses?**

Answer:
```csharp
builder.Services.AddControllers()
    .AddXmlSerializerFormatters()
    .AddXmlDataContractSerializerFormatters();
```

Client can request via `Accept: application/xml` header.

Good luck with your interviews!

Let me know which topic you want even **more** questions on (security, performance, testing, deployment, microservices, etc.) or if you want questions at a specific level (junior / mid / senior / architect).


Here are **more ASP.NET Core Web API interview questions and answers** (continuing from the previous lists). These focus on topics that are frequently asked in 2025–2026 interviews, especially at mid-to-senior levels:

- Minimal APIs deep dive
- OpenTelemetry & observability
- Advanced security & attack vectors
- Performance tuning & diagnostics
- Background processing & messaging
- Containerization & cloud-native patterns
- API Gateway & microservices concerns
- Migration & upgrade pitfalls (.NET 6 → 8 → 9 → 10)

### Minimal APIs – Deeper Questions

**Q61: What are the main performance advantages of Minimal APIs compared to controllers?**

Answer (real numbers from community & Microsoft benchmarks ~2025):

- ~10–25% lower memory usage per request  
- ~15–40% faster cold-start / first request (especially noticeable in serverless & containers)  
- Fewer allocations (no controller instantiation, no action descriptor lookup)  
- Better trimming & AOT compatibility (fewer reflection surfaces)

Most noticeable difference appears when:

- High request rate + short-lived endpoints  
- Functions / containers with frequent cold starts  
- Very high-scale microservices

In practice the difference is often <5–10% in steady-state warm scenarios when both are well-optimized.

**Q62: How do you implement filter-like behavior in Minimal APIs?**

Answer (multiple levels – 2025–2026 patterns):

1. **Endpoint filters** (most common)

```csharp
app.MapGet("/todos", async (TodoDb db) => await db.Todos.ToListAsync())
   .AddEndpointFilter(async (context, next) =>
   {
       // before
       if (!context.HttpContext.Request.Headers.ContainsKey("X-Required-Header"))
           return Results.BadRequest("Missing header");

       var result = await next(context);
       // after
       return result;
   });
```

2. **Global endpoint filters** (Program.cs)

```csharp
builder.Services.AddSingleton<LoggingEndpointFilter>();
app.MapGroup("/api").AddEndpointFilter<LoggingEndpointFilter>();
```

3. **Route handler filters** (old style – still works)

```csharp
app.MapGet("/old", async (HttpContext ctx) => { ... })
   .AddRouteHandlerFilter(async (invocation, next) => { ... });
```

**Q63: Can Minimal APIs use model binding & validation the same way as controllers?**

Answer: Yes – almost identical.

```csharp
app.MapPost("/todos", async ([FromBody] CreateTodoDto dto, [Validate] Validator validator) =>
{
    var validationResult = await validator.ValidateAsync(dto);
    if (!validationResult.IsValid)
        return Results.ValidationProblem(validationResult.ToDictionary());

    // business logic
});
```

Or use the built-in `[ValidateAntiForgeryToken]` style attributes via source generators.

### Observability & Diagnostics

**Q64: How do you implement distributed tracing in ASP.NET Core 2025–2026 style?**

Answer (OpenTelemetry is the standard):

```csharp
// Program.cs
builder.Services.AddOpenTelemetry()
    .WithTracing(tracing => tracing
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddEntityFrameworkCoreInstrumentation()
        .AddSource("MyCompany.TodoApi")     // custom activities
        .SetResourceBuilder(ResourceBuilder.CreateDefault().AddService("TodoApi"))
        .AddOtlpExporter(opt => opt.Endpoint = new Uri("http://otel-collector:4317")))
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddRuntimeInstrumentation()
        .AddOtlpExporter());
```

Then create custom activities:

```csharp
using var activity = _activitySource.StartActivity("ProcessTodo", ActivityKind.Internal);
activity?.SetTag("todo.id", todoId);
// ... work ...
```

**Q65: What is the recommended way to expose custom metrics in .NET 10?**

Answer:

```csharp
// 1. Create meter (usually static)
private static readonly Meter Meter = new("Todo.Api", "1.0");
private static readonly Counter<long> TodosCreated = 
    Meter.CreateCounter<long>("todo.created", "items", "Number of todos created");

// 2. Record in business logic
TodosCreated.Add(1, 
    new KeyValuePair<string, object?>("user.id", userId),
    new KeyValuePair<string, object?>("priority", priority));
```

Exporters → Prometheus, OTLP (Grafana, Azure Monitor, Datadog, New Relic, etc.)

### Security – Advanced & Attack Vectors

**Q66: How do you protect against mass assignment / over-posting in Minimal APIs?**

Answer (same principles as controllers, but more manual):

1. Use dedicated **input DTOs** (never bind directly to entities)
2. Explicitly map only allowed properties

```csharp
app.MapPost("/todos", async (CreateTodoDto dto, TodoDb db) =>
{
    var entity = new Todo 
    { 
        Title = dto.Title,                  // only allowed fields
        Description = dto.Description,
        // IsAdmin = dto.IsAdmin → ignored!
    };
    db.Todos.Add(entity);
    await db.SaveChangesAsync();
    return Results.Created($"/todos/{entity.Id}", entity);
});
```

3. Use third-party libraries like `MinimalApis.Extensions` or custom endpoint filters for automatic mapping + exclusion

**Q67: Explain BFF (Backend For Frontend) pattern – why is it popular again in 2025–2026?**

Answer:

- Solves **token management** problem for SPAs (especially when using cookie auth + BFF)
- Allows **tailored APIs** per frontend (mobile vs web vs internal tools)
- Central place for **aggregation**, **authorization decisions**, **rate limiting per client**
- Better **CORS** story (BFF is same-origin)

Typical stack 2026:  
YARP (reverse proxy) or Duende.BFF + ASP.NET Core Minimal APIs

**Q68: How do you implement Proof of Possession (DPoP) for JWTs?**

Answer (advanced OAuth / OpenID Connect protection against token theft):

- Client generates a private/public key pair
- Sends public key thumbprint in `DPoP` header with bound access token
- Authorization server binds token to the key → cannot be used without private key

Supported in IdentityServer / Duende, Azure AD B2C, Okta (partial), and some Keycloak extensions.

Very important for high-security mobile & SPA apps in 2025–2026.

### Background Processing & Messaging

**Q69: Compare Hangfire vs Quartz.NET vs BackgroundService in 2026**

Answer:

| Feature                     | BackgroundService | Hangfire                | Quartz.NET             |
|-----------------------------|-------------------|--------------------------|------------------------|
| Persistence                 | No                | Yes (SQL, Redis, …)      | Yes                    |
| Dashboard                   | No                | Excellent                | Basic / community      |
| Recurring jobs              | Manual            | CRON-like                | Very powerful CRON     |
| Retries                     | Manual            | Built-in                 | Built-in               |
| Scalability (multiple nodes)| Poor              | Good (with locks)        | Excellent              |
| Ease of use                 | Very easy         | Easy                     | Moderate–hard          |
| Typical use case 2026       | Fire-and-forget   | Most business apps       | Complex enterprise     |

Hangfire remains #1 for most .NET teams in 2026.

**Q70: When would you choose MassTransit / NServiceBus over direct HttpClient calls?**

Answer:

Choose message broker + saga pattern when:

- You need **eventual consistency** & **at-least-once** delivery
- Long-running business processes (order → payment → shipping → notification)
- You want **temporal decoupling** (service A down → B still works)
- You need **retry policies**, **dead-letter queues**, **outbox pattern** out of the box

Typical 2026 stack: MassTransit + RabbitMQ / Azure Service Bus + Outbox pattern + OpenTelemetry

### Cloud-Native & Deployment

**Q71: What is chiseled Docker image and why use it in 2026?**

Answer:

Chiseled images remove glibc, shell, package manager → significantly smaller (~50–70% smaller than full runtime images) and more secure (fewer attack surface).

Example:

```dockerfile
FROM mcr.microsoft.com/dotnet/aspnet:10.0-chiseled AS final
```

Publish command:
```bash
dotnet publish -c Release -r linux-x64 --self-contained true /p:PublishTrimmed=true
```

**Q72: How do you handle configuration in Kubernetes / Azure Container Apps?**

Answer (2026 best practice):

1. **Secrets** → Kubernetes Secrets / Azure Key Vault + CSI driver
2. **Config** → ConfigMaps or Azure App Configuration
3. **Connection strings** → Key Vault references in appsettings
4. **Feature flags** → Azure App Configuration + Microsoft.FeatureManagement

Never commit secrets to container images.

**Q73: What is .NET Aspire and when should you use it?**

Answer:

.NET Aspire (introduced ~2023–2024, mature in 2026) is an **opinionated stack** for cloud-native apps:

- Service discovery
- Health checks
- Telemetry (OTel)
- Redis / Postgres / RabbitMQ provisioning
- Dashboard for local dev

Use it when:

- Building microservices with .NET front + back
- Want great local dev experience (like Docker Compose + more)
- Targeting Azure / AWS / Kubernetes

Not mandatory — many teams still prefer plain Docker Compose + OpenTelemetry.

### Final Words

These questions push into senior / lead territory — topics like observability, security hardening, cloud-native patterns, and architectural trade-offs are where many interviews differentiate candidates in 2025–2026.

If you want **another 30–40 questions** focused on one specific area (security, performance, testing, microservices, migration from .NET Framework / .NET 6, Blazor + API, gRPC, SignalR, etc.), just tell me which direction you want to go deeper.
