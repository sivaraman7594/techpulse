<!-- part: Interview Q&A — Web API Series -->
# Web API Production Topics Set 5 — HybridCache, Output Caching, SSE & Passkeys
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

<!-- examples:start -->
## More examples & practice

The note names the newest Web API features. These examples show them in use: the native OpenAPI document with JWT and endpoint metadata, HybridCache with tags and a factory, output-cache invalidation done correctly, and Server-Sent Events with a browser client.

### Example 1 — Native OpenAPI with a JWT scheme and endpoint metadata (.NET 9)
**Problem:** with Swashbuckle gone from the template, the OpenAPI document must be configured with the built-in package (`Microsoft.AspNetCore.OpenApi`). This version targets .NET 9; .NET 10 moved to a newer Microsoft.OpenApi model, so some type names differ there.
```csharp
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi.Models;

internal sealed class BearerSecuritySchemeTransformer(IAuthenticationSchemeProvider schemes)
    : IOpenApiDocumentTransformer
{
    public async Task TransformAsync(OpenApiDocument document,
        OpenApiDocumentTransformerContext context, CancellationToken ct)
    {
        var authSchemes = await schemes.GetAllSchemesAsync();
        if (authSchemes.Any(s => s.Name == "Bearer"))      // only when JwtBearer is registered
        {
            document.Components ??= new OpenApiComponents();
            document.Components.SecuritySchemes = new Dictionary<string, OpenApiSecurityScheme>
            {
                ["Bearer"] = new()
                {
                    Type = SecuritySchemeType.Http,
                    Scheme = "bearer",
                    In = ParameterLocation.Header,
                    BearerFormat = "JWT"
                }
            };
        }
    }
}

// Program.cs
builder.Services.AddOpenApi(o => o.AddDocumentTransformer<BearerSecuritySchemeTransformer>());

var app = builder.Build();
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();                  // GET /openapi/v1.json
}

app.MapGet("/api/todos", async (bool? isComplete, TodoDb db) =>
{
    var query = db.Todos.AsNoTracking();
    if (isComplete is { } flag) query = query.Where(t => t.IsComplete == flag);
    return Results.Ok(await query.ToListAsync());
})
.WithName("GetTodos")
.WithSummary("List todos")
.WithDescription("Optionally filter by completion status.")
.Produces<List<Todo>>(StatusCodes.Status200OK)
.ProducesProblem(StatusCodes.Status500InternalServerError);
```
Part of `/openapi/v1.json`:
```json
{
  "paths": {
    "/api/todos": {
      "get": {
        "summary": "List todos",
        "description": "Optionally filter by completion status.",
        "operationId": "GetTodos",
        "parameters": [
          { "name": "isComplete", "in": "query", "schema": { "type": "boolean" } }
        ]
      }
    }
  },
  "components": {
    "securitySchemes": {
      "Bearer": { "type": "http", "scheme": "bearer", "bearerFormat": "JWT" }
    }
  }
}
```
**Why it matters:** the `bool? isComplete` parameter appears in the document by itself, so you no longer hand-build `OpenApiParameter` objects. `WithOpenApi(...)` is not needed for this and is on the way out in newer versions.

### Example 2 — HybridCache: GetOrCreate, tags and removal
**Problem:** the note shows the service but not invalidation. HybridCache supports tags, so one call clears every cached todo list after a write.
```csharp
using Microsoft.Extensions.Caching.Hybrid;

builder.Services.AddHybridCache(options =>
{
    options.DefaultEntryOptions = new HybridCacheEntryOptions
    {
        Expiration = TimeSpan.FromMinutes(5),           // L2 / overall lifetime
        LocalCacheExpiration = TimeSpan.FromSeconds(30) // L1 in-memory lifetime
    };
});
// If an IDistributedCache (e.g. Redis) is registered, it is used automatically as L2.

public class TodoService(HybridCache cache, TodoDb db)
{
    public ValueTask<List<TodoDto>> GetTodosAsync(bool? isComplete, CancellationToken ct = default) =>
        cache.GetOrCreateAsync(
            $"todos:{isComplete?.ToString() ?? "all"}",
            async token =>
            {
                Console.WriteLine("Loading from database");
                var query = db.Todos.AsNoTracking();
                if (isComplete is { } flag) query = query.Where(t => t.IsComplete == flag);
                return await query.Select(t => new TodoDto(t.Id, t.Name, t.IsComplete)).ToListAsync(token);
            },
            tags: ["todos"],
            cancellationToken: ct);

    public async Task AddAsync(string name, CancellationToken ct = default)
    {
        db.Todos.Add(new Todo { Name = name });
        await db.SaveChangesAsync(ct);
        await cache.RemoveByTagAsync("todos", ct);      // clears all todos:* entries
    }
}

public record TodoDto(long Id, string Name, bool IsComplete);
```
```text
GetTodosAsync(null)   -> "Loading from database"
GetTodosAsync(null)   -> (served from cache, no log)
10 parallel callers on a cold key -> "Loading from database" printed once (stampede protection)
AddAsync("Buy milk")  -> cache entries tagged "todos" are removed
GetTodosAsync(null)   -> "Loading from database"
```
**Why it matters:** many requests asking for the same missing key wait for a single database call. The result must be serializable, which is why the factory returns a DTO and not an EF entity.

### Example 3 — Output cache invalidation with the real API
**Problem:** the note calls `_outputCacheTagHelperService.RemoveByTagAsync`, which is not an ASP.NET Core type. Output caching is invalidated through `IOutputCacheStore.EvictByTagAsync`.
```csharp
builder.Services.AddOutputCache(options =>
{
    options.AddBasePolicy(b => b.Expire(TimeSpan.FromSeconds(30)));
});

var app = builder.Build();
app.UseOutputCache();

app.MapGet("/api/todos/summary", async (TodoDb db) =>
{
    Console.WriteLine("Computing summary");
    return new
    {
        total = await db.Todos.CountAsync(),
        done = await db.Todos.CountAsync(t => t.IsComplete)
    };
}).CacheOutput(p => p.Expire(TimeSpan.FromMinutes(10)).Tag("todos"));

app.MapPost("/api/todos", async (Todo todo, TodoDb db, IOutputCacheStore store, CancellationToken ct) =>
{
    db.Todos.Add(todo);
    await db.SaveChangesAsync(ct);
    await store.EvictByTagAsync("todos", ct);     // summary is recomputed on the next GET
    return Results.Created($"/api/todos/{todo.Id}", todo);
});
```
```text
GET  /api/todos/summary  -> Computing summary   {"total":3,"done":1}
GET  /api/todos/summary  -> (cached)            {"total":3,"done":1}
POST /api/todos          -> 201 Created
GET  /api/todos/summary  -> Computing summary   {"total":4,"done":1}
```
> [!TIP]
> Output caching stores the whole HTTP response, HybridCache stores objects. Use output caching for public GET endpoints, and HybridCache inside services for data that several endpoints share.

**Why it matters:** without eviction you would serve a stale summary for ten minutes after every write.

### Example 4 — Server-Sent Events with a browser client
**Problem:** push live progress to a web page without SignalR. SSE is one-way (server to browser), works over plain HTTP and reconnects by itself.
```csharp
app.MapGet("/api/progress", async (HttpContext ctx, CancellationToken ct) =>
{
    ctx.Response.Headers.ContentType = "text/event-stream";
    ctx.Response.Headers.CacheControl = "no-cache";

    for (var percent = 0; percent <= 100 && !ct.IsCancellationRequested; percent += 20)
    {
        await ctx.Response.WriteAsync($"event: progress\ndata: {percent}\n\n", ct);
        await ctx.Response.Body.FlushAsync(ct);
        await Task.Delay(1000, ct);
    }
    await ctx.Response.WriteAsync("event: done\ndata: finished\n\n", ct);
});
```
```ts
const source = new EventSource("/api/progress");

source.addEventListener("progress", (e: MessageEvent) => {
  console.log(`Progress: ${e.data}%`);
});

source.addEventListener("done", () => {
  console.log("Job finished");
  source.close();            // without this the browser reconnects and starts the job again
});
```
```text
Progress: 0%
Progress: 20%
Progress: 40%
Progress: 60%
Progress: 80%
Progress: 100%
Job finished
```
> [!WARNING]
> Always pass the `CancellationToken` and stop when it fires. It is triggered when the browser closes the page, otherwise the loop runs forever for a client that is gone.

**Why it matters:** each message is a block of `field: value` lines ending with a blank line. That plain text format is why SSE needs no special library on the server.

### Practice
1. Why can the HybridCache factory not return an EF entity with navigation loops, and what do you return instead?
   **Answer:** The value is serialized (JSON by default) for the distributed layer, and cycles or lazy proxies break that. Return a flat DTO or record, as in Example 2.
2. Which tag-removal call clears HybridCache entries, and which one clears output-cache entries?
   **Answer:** HybridCache: `await cache.RemoveByTagAsync("todos");`. Output cache: `await store.EvictByTagAsync("todos", ct);` through `IOutputCacheStore`.
3. A client disconnects during an SSE stream. How does the endpoint notice?
   **Answer:** The `CancellationToken` parameter (`HttpContext.RequestAborted`) is cancelled, so the loop condition `!ct.IsCancellationRequested` ends and `Task.Delay(..., ct)` throws `OperationCanceledException`.
<!-- examples:end -->
