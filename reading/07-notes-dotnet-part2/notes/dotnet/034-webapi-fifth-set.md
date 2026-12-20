<!-- part: Interview Q&A -->
# Webapi fifth set
> From your notes · WebApi · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The newest Web API features from .NET 9 and 10: native OpenAPI, HybridCache, output caching, MapStaticAssets, Server-Sent Events and passkeys. Key idea: prefer the built-in features over older third-party setups.

```mermaid
flowchart LR
    A["Fifth set"] --> B["Docs and API"]
    A --> C["Caching"]
    A --> D["Delivery"]
    A --> E["Security"]
    B --> B1["Native OpenAPI"]
    C --> C1["HybridCache"]
    C --> C2["Output caching"]
    D --> D1["MapStaticAssets"]
    D --> D2["Server-Sent Events"]
    E --> E1["Passkeys WebAuthn"]
```

```mermaid
flowchart TD
    R["Request"] --> L1["L1 memory cache"]
    L1 -->|"miss"| L2["L2 Redis"]
    L2 -->|"miss"| F["Factory loads from DB"]
    F --> L2
    L2 --> L1
    L1 --> O["Response"]
```

### Key points
- **Native OpenAPI**: AddOpenApi and MapOpenApi replace bundled Swashbuckle.
- **HybridCache**: combines in-memory and distributed layers with stampede protection.
- **Output caching**: caches whole responses with policies and tags.
- **MapStaticAssets**: optimized, fingerprinted static file delivery.
- **Server-Sent Events**: one-way streaming from Minimal APIs.
- **Passkeys**: passwordless sign-in through WebAuthn support in Identity.
- **Scalar UI**: modern alternative to Swagger UI for the OpenAPI document.

### Quick example
```csharp
builder.Services.AddOpenApi();
builder.Services.AddHybridCache();

app.MapOpenApi(); // serves /openapi/v1.json

app.MapGet("/products/{id}", async (int id, HybridCache cache, AppDb db, CancellationToken ct) =>
    await cache.GetOrCreateAsync($"product:{id}",
        async token => await db.Products.FindAsync(new object[] { id }, token), cancellationToken: ct));
// First call hits the DB; later calls are served from cache
```

> [!TIP]
> Explain why HybridCache beats hand-rolled memory plus Redis: it prevents cache stampedes where many requests rebuild the same entry.
<!-- visual:end -->

Here are the **remaining major topics** in modern **ASP.NET Core Web API development** (2025–2026 era, .NET 9 / .NET 10 focus) that we haven't deeply covered yet.

I'll explain each one with:

- Why it's important in 2025–2026
- Key concepts & changes in .NET 9/10
- Practical code examples
- Best practices & common pitfalls

### 1. Built-in OpenAPI Support (.NET 9+ → .NET 10 Maturity)

**Why now?**  
Swagger/Swashbuckle is **no longer included by default** since .NET 9. Microsoft shifted to native **OpenAPI generation** (Microsoft.AspNetCore.OpenApi package) — smaller footprint, faster, better integration with Minimal APIs, and full OpenAPI 3.1 support in .NET 10.

**Setup in Program.cs** (recommended 2026 style)
```csharp
// .NET 10 style - lightweight & native
builder.Services.AddOpenApi();

// If you still want classic Swagger UI (optional)
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new() { Title = "Todo API", Version = "v1" });
    // JWT support example
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        In = ParameterLocation.Header,
        Description = "JWT Authorization header using Bearer scheme.",
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme { Reference = new() { Type = ReferenceType.SecurityScheme, Id = "Bearer" } },
            Array.Empty<string>()
        }
    });
});
```

**Endpoints metadata** (enrich OpenAPI doc)
```csharp
app.MapGet("/api/todos", async () => /* ... */)
   .WithName("GetTodos")
   .WithOpenApi(operation =>
   {
       operation.Summary = "Retrieves paginated list of todos";
       operation.Description = "Supports filtering by completion status";
       operation.Parameters.Add(new OpenApiParameter
       {
           Name = "isComplete",
           In = ParameterLocation.Query,
           Required = false,
           Schema = new OpenApiSchema { Type = "boolean" }
       });
       return operation;
   })
   .Produces<List<TodoItemDto>>(200)
   .ProducesProblem(500);
```

**New in .NET 10**:  
- OpenAPI 3.1 full support  
- YAML output option  
- Better XML comments handling  
- Endpoint-specific transformers

**Best practice 2026**: Prefer native OpenAPI + Scalar UI (modern alternative to Swagger UI) instead of old Swashbuckle.

### 2. HybridCache (New in .NET 9 → Production Standard 2026)

**Why important?**  
Replaces old `IDistributedCache` + `IMemoryCache` mess. HybridCache combines in-memory + distributed caching with automatic serialization & stampede protection.

**Setup**
```csharp
// Program.cs
builder.Services.AddHybridCache();
builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = builder.Configuration.GetConnectionString("Redis");
});
```

**Usage in service**
```csharp
public class TodoService
{
    private readonly HybridCache _cache;
    private readonly ApplicationDbContext _db;

    public TodoService(HybridCache cache, ApplicationDbContext db)
    {
        _cache = cache;
        _db = db;
    }

    public async Task<List<TodoItemDto>> GetTodosAsync(bool? isComplete = null)
    {
        string cacheKey = $"todos_{isComplete}";

        return await _cache.GetOrCreateAsync(
            cacheKey,
            async (ct) =>
            {
                var query = _db.TodoItems.AsQueryable();
                if (isComplete.HasValue)
                    query = query.Where(t => t.IsComplete == isComplete.Value);

                var items = await query.ToListAsync(ct);
                return _mapper.Map<List<TodoItemDto>>(items);
            },
            new HybridCacheEntryOptions
            {
                Expiration = TimeSpan.FromMinutes(5),
                LocalCacheExpiration = TimeSpan.FromSeconds(30) // L1 cache
            });
    }
}
```

**Benefits 2026**:
- Automatic L1 (memory) + L2 (Redis)  
- Prevents cache stampede (built-in lock)  
- Tags support for invalidation  
- JSON serialization by default

### 3. Output Caching Middleware (Built-in since .NET 7 → Must-Use 2026)

**Simple & powerful** for GET endpoints.

```csharp
// Program.cs
builder.Services.AddOutputCache(options =>
{
    options.DefaultExpireTimeSpan = TimeSpan.FromMinutes(2);
    options.AddBasePolicy(b => b.Expire(TimeSpan.FromSeconds(30)));
});

app.UseOutputCache();

// In Minimal API or Controller
app.MapGet("/api/todos/summary", async (IMediator m) => await m.Send(new GetTodoSummaryQuery()))
   .CacheOutput(policy => policy.Expire(TimeSpan.FromMinutes(10))
                               .Tag("todos"));   // tag-based invalidation
```

**Invalidation example**:
```csharp
// After creating/updating todo
_outputCacheTagHelperService.RemoveByTagAsync("todos");
```

### 4. MapStaticAssets (Static Files Optimization – .NET 9+)

Replaces old `app.UseStaticFiles()` with huge performance gains (up to 92% smaller payloads via fingerprinting, brotli precompression, etc.).

```csharp
// Program.cs
app.MapStaticAssets();          // Replaces UseStaticFiles + UseResponseCompression

// In wwwroot/appsettings.json (optional advanced config)
{
  "StaticAssets": {
    "Fingerprint": true,
    "Precompress": true,
    "MaxAge": "1y"
  }
}
```

**Result**: Automatic cache-busting hashes, pre-gzipped/brotli files served when client supports.

### 5. Server-Sent Events (SSE) in Minimal APIs (.NET 10)

Great for real-time notifications without WebSockets overhead.

```csharp
app.MapGet("/api/todos/changes", async (HttpContext ctx, CancellationToken ct) =>
{
    ctx.Response.Headers.Append("Content-Type", "text/event-stream");
    ctx.Response.Headers.Append("Cache-Control", "no-cache");

    while (!ct.IsCancellationRequested)
    {
        await ctx.Response.WriteAsync($"data: {DateTime.UtcNow:HH:mm:ss}\n\n");
        await ctx.Response.Body.FlushAsync(ct);
        await Task.Delay(1000, ct);
    }
});
```

### 6. Passkeys / WebAuthn Support (Security – .NET 10)

Passwordless auth using device biometrics.

Microsoft added samples & helpers in .NET 10 — integrate with **Microsoft Entra ID** or **Identity + FIDO2** libraries.

Quick pattern:
- Use `Fido2.AspNet` community package
- Register passkey in user flow
- Authenticate via Assertion

### 7. Other Hot 2025–2026 Topics Quick Hits

| Topic                          | .NET 9/10 Status               | Quick Recommendation 2026                          |
|-------------------------------|--------------------------------|----------------------------------------------------|
| Request decompression         | Built-in                       | Enable → saves bandwidth on large JSON payloads    |
| Metrics (new in 10)           | More auth & rate-limiting metrics | Use with Prometheus / OpenTelemetry               |
| AOT + Native compilation      | Mature                         | Publish with trimming → tiny containers            |
| Blazor + API combo (full-stack) | Enhanced in 10               | Use InteractiveAuto render mode                    |
| gRPC vs REST                  | Both excellent                 | gRPC for internal microservices, REST for public   |
| Health Checks + UI            | Built-in + UI packages         | Add `/healthz` + AspNetCore.Diagnostics.HealthChecks.UI |
| Feature Flags                 | Microsoft.FeatureManagement    | Integrate with Azure App Configuration             |

### Final Advice (2026 Perspective)

**Prioritize in this order** if you're building serious APIs right now:

1. Upgrade to **.NET 10 LTS** (supported until 2028)
2. Use **native OpenAPI** + Scalar
3. Adopt **HybridCache** + **Output Caching**
4. Secure everything with **JWT + Refresh rotation + HttpOnly cookies**
5. Structure with **Minimal APIs** (or controllers + MediatR if complex)
6. Containerize with **chiseled images + non-root**
7. Test realistically with **TestContainers**

If you want a **complete GitHub repo example** combining most of these (Clean Arch + Minimal APIs + JWT + HybridCache + Docker + Tests), or want to dive deep into one specific topic (like gRPC, SignalR real-time, or Blazor integration), just name it.

What would you like next?
