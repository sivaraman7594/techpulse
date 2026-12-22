<!-- part: Interview Q&A — Web API Series -->
# Web API Production Topics Set 3 — Repository, CQRS, Refresh Tokens & Problem Details
> From your notes · WebApi · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Production-grade Web API topics: Repository with Unit of Work, CQRS, JWT with refresh tokens, ProblemDetails, OpenAPI, performance tips and testing. Key idea: keep controllers thin and push data access and logic into layers.

```mermaid
flowchart LR
    C["Controller or endpoint"] --> S["Service or handler"]
    S --> U["Unit of Work"]
    U --> R["Repository"]
    R --> D["DbContext"]
    D --> DB["Database"]
```

```mermaid
flowchart LR
    A["Web API set 3"] --> A1["Repository and UoW"]
    A --> A2["CQRS"]
    A --> A3["JWT and refresh"]
    A --> A4["ProblemDetails"]
    A --> A5["OpenAPI"]
    A --> A6["Performance"]
    A --> A7["Testing"]
```

### Key points
- **Repository**: hides EF Core behind an interface such as IRepository of T.
- **Unit of Work**: groups repository changes into one SaveChangesAsync call.
- **CQRS**: commands change state, queries read it, each with its own handler.
- **JWT plus refresh token**: short-lived access token, rotated refresh token stored server side.
- **ProblemDetails**: standard RFC 7807 error shape returned by default in modern .NET.
- **OpenAPI**: built-in generation replaces Swashbuckle as the default.
- **Performance**: caching, AsNoTracking, pagination and compiled or AOT-friendly endpoints.
- **Testing**: xUnit unit tests plus WebApplicationFactory integration tests.

### Quick example
```csharp
public interface IUnitOfWork : IDisposable
{
    ITodoRepository Todos { get; }
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}

// In a service
await _uow.Todos.AddAsync(item);
await _uow.SaveChangesAsync(); // one commit for all tracked changes
```

> [!TIP]
> EF Core's DbContext already implements Unit of Work and repositories; be ready to justify the extra abstraction instead of adopting it by habit.
<!-- visual:end -->

Here are **even more detailed, production-grade aspects** of building a **Web API in ASP.NET Core** (focusing on .NET 9 / .NET 10 patterns as of 2026). I'll build directly on the previous Todo API example and cover advanced topics that are frequently asked in interviews, used in enterprise projects, and highlighted in recent best practices (2025–2026).

Topics covered in depth:

- Repository + Unit of Work pattern (Clean Architecture lite)
- CQRS basics (optional but trending)
- Full JWT + Refresh Token implementation
- Problem Details + consistent error responses
- OpenAPI enhancements (.NET 9/10 built-in)
- Performance optimizations (caching, compiled endpoints, AOT)
- Testing strategy (xUnit + WebApplicationFactory)
- Deployment checklist (Docker + Azure/AWS)

### 1. Repository + Unit of Work Pattern (Recommended for Maintainability)

This separates data access from controllers → easier testing & swapping DBs.

Install (if needed):
```bash
dotnet add package Microsoft.EntityFrameworkCore
```

Create interfaces & implementations:

```csharp
// Interfaces/IRepository.cs
public interface IRepository<T> where T : class
{
    Task<T?> GetByIdAsync(long id);
    IQueryable<T> GetAll();
    Task AddAsync(T entity);
    void Update(T entity);
    void Delete(T entity);
}

// Interfaces/ITodoRepository.cs
public interface ITodoRepository : IRepository<TodoItem> { }

// Repositories/TodoRepository.cs
public class TodoRepository : ITodoRepository
{
    private readonly TodoContext _context;

    public TodoRepository(TodoContext context) => _context = context;

    public async Task<TodoItem?> GetByIdAsync(long id)
        => await _context.TodoItems.FindAsync(id);

    public IQueryable<TodoItem> GetAll() => _context.TodoItems.AsQueryable();

    public async Task AddAsync(TodoItem entity)
    {
        await _context.TodoItems.AddAsync(entity);
    }

    public void Update(TodoItem entity)
    {
        _context.Entry(entity).State = EntityState.Modified;
    }

    public void Delete(TodoItem entity)
    {
        _context.TodoItems.Remove(entity);
    }
}

// Interfaces/IUnitOfWork.cs
public interface IUnitOfWork : IDisposable
{
    ITodoRepository Todos { get; }
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

// UnitOfWork.cs
public class UnitOfWork : IUnitOfWork
{
    private readonly TodoContext _context;
    private ITodoRepository? _todos;

    public UnitOfWork(TodoContext context) => _context = context;

    public ITodoRepository Todos => _todos ??= new TodoRepository(_context);

    public async Task<int> SaveChangesAsync(CancellationToken ct = default)
        => await _context.SaveChangesAsync(ct);

    public void Dispose() => _context.Dispose();
}
```

Register in `Program.cs`:
```csharp
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<ITodoRepository, TodoRepository>();
```

Update controller (example GET):
```csharp
private readonly IUnitOfWork _unitOfWork;
private readonly IMapper _mapper;

public TodoItemsController(IUnitOfWork unitOfWork, IMapper mapper)
{
    _unitOfWork = unitOfWork;
    _mapper = mapper;
}

[HttpGet]
public async Task<ActionResult<IEnumerable<TodoItemDto>>> GetTodoItems(
    [FromQuery] int page = 1, [FromQuery] int size = 10)
{
    var query = _unitOfWork.Todos.GetAll()
        .OrderBy(t => t.CreatedAt)
        .Skip((page - 1) * size)
        .Take(size);

    var items = await query.ToListAsync();
    var dtos = _mapper.Map<List<TodoItemDto>>(items);

    Response.Headers["X-Total-Count"] = (await _unitOfWork.Todos.GetAll().CountAsync()).ToString();

    return Ok(dtos);
}
```

### 2. CQRS Basics (Commands & Queries Separation)

Popular in larger APIs. Use MediatR for clean separation.

Install:
```bash
dotnet add package MediatR
dotnet add package MediatR.Extensions.Microsoft.DependencyInjection
```

Register:
```csharp
builder.Services.AddMediatR(cfg => cfg.RegisterServicesFromAssembly(typeof(Program).Assembly));
```

Example Query:
```csharp
// Features/Todos/Queries/GetTodosQuery.cs
public class GetTodosQuery : IRequest<List<TodoItemDto>>
{
    public int Page { get; set; } = 1;
    public int Size { get; set; } = 10;
}

// Features/Todos/Queries/GetTodosQueryHandler.cs
public class GetTodosQueryHandler : IRequestHandler<GetTodosQuery, List<TodoItemDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly IMapper _mapper;

    public GetTodosQueryHandler(IUnitOfWork uow, IMapper mapper)
    {
        _uow = uow;
        _mapper = mapper;
    }

    public async Task<List<TodoItemDto>> Handle(GetTodosQuery request, CancellationToken ct)
    {
        var items = await _uow.Todos.GetAll()
            .Skip((request.Page - 1) * request.Size)
            .Take(request.Size)
            .ToListAsync(ct);

        return _mapper.Map<List<TodoItemDto>>(items);
    }
}
```

Controller becomes thin:
```csharp
[HttpGet]
public async Task<ActionResult<List<TodoItemDto>>> Get(
    [FromQuery] int page = 1, [FromQuery] int size = 10)
{
    var result = await _mediator.Send(new GetTodosQuery { Page = page, Size = size });
    return Ok(result);
}
```

### 3. Full JWT + Refresh Token Flow

**Refresh Token entity**:
```csharp
public class RefreshToken
{
    public long Id { get; set; }
    public string Token { get; set; } = null!;
    public string UserId { get; set; } = null!;
    public DateTime Expires { get; set; }
    public bool IsRevoked { get; set; }
}
```

Add DbSet in TodoContext.

**AuthController** (expanded):
```csharp
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager; // Use ASP.NET Identity
    private readonly IConfiguration _config;

    // Constructor injection...

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var user = await _userManager.FindByNameAsync(dto.Username);
        if (user == null || !await _userManager.CheckPasswordAsync(user, dto.Password))
            return Unauthorized();

        var accessToken = GenerateAccessToken(user);
        var refreshToken = GenerateRefreshToken();

        // Save refresh token to DB
        await SaveRefreshToken(user.Id, refreshToken);

        return Ok(new { AccessToken = accessToken, RefreshToken = refreshToken });
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh(RefreshRequest request)
    {
        var storedToken = await GetRefreshToken(request.RefreshToken);
        if (storedToken == null || storedToken.IsRevoked || storedToken.Expires < DateTime.UtcNow)
            return Unauthorized("Invalid/expired refresh token");

        var user = await _userManager.FindByIdAsync(storedToken.UserId);
        if (user == null) return Unauthorized();

        var newAccess = GenerateAccessToken(user);
        var newRefresh = GenerateRefreshToken();

        // Revoke old & save new
        storedToken.IsRevoked = true;
        await SaveRefreshToken(user.Id, newRefresh);

        return Ok(new { AccessToken = newAccess, RefreshToken = newRefresh });
    }

    private string GenerateAccessToken(ApplicationUser user)
    {
        // Same as previous JWT code...
    }

    private string GenerateRefreshToken()
    {
        return Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
    }

    // Implement SaveRefreshToken / GetRefreshToken using your repo
}
```

Secure endpoints with `[Authorize]`.

### 4. Problem Details (RFC 7807) – .NET 9/10 Default

ASP.NET Core automatically uses `ProblemDetails` for errors.

Customize in `Program.cs`:
```csharp
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = ctx =>
    {
        ctx.ProblemDetails.Instance = ctx.HttpContext.Request.Path;
        ctx.ProblemDetails.Extensions["traceId"] = ctx.HttpContext.TraceIdentifier;
    };
});
```

### 5. OpenAPI / Swagger Enhancements (.NET 9+ Built-in)

.NET 9+ has native OpenAPI generation (no Swashbuckle needed in many cases).

In `Program.cs`:
```csharp
builder.Services.AddOpenApi(); // .NET 9+ style
```

Or keep Swagger:
```csharp
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Todo API", Version = "v1" });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        In = ParameterLocation.Header,
        Description = "JWT Authorization header using Bearer scheme.",
        Name = "Authorization",
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});
```

### 6. Performance Tips (2025–2026 Focus)

- Use **compiled models** in EF Core 8+:
  ```csharp
  builder.Services.AddDbContextFactory<TodoContext>(opt => opt.UseSqlServer(...));
  ```
- **Output Caching** middleware:
  ```csharp
  builder.Services.AddOutputCache();
  app.UseOutputCache();

  [HttpGet, OutputCache(Duration = 300)] // 5 min
  public async Task<IActionResult> GetCached() { ... }
  ```
- **Native AOT** (great for containers):
  Publish with: `dotnet publish -c Release -r linux-x64 --self-contained true`

### 7. Testing Strategy

Use **xUnit + WebApplicationFactory**:

```csharp
public class TodoApiTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public TodoApiTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Get_All_ReturnsSuccess()
    {
        var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/todoitems");

        response.EnsureSuccessStatusCode();
        Assert.Equal("application/json; charset=utf-8", response.Content.Headers.ContentType?.ToString());
    }
}
```

### Summary Table – 2025/2026 Must-Haves

| Feature                  | .NET 9/10 Status          | Recommendation Level |
|--------------------------|---------------------------|----------------------|
| Native OpenAPI           | Built-in (Microsoft.AspNetCore.OpenApi) | High                |
| ProblemDetails           | Default & enhanced        | Must                |
| Rate Limiting            | Built-in                  | High (production)   |
| JWT + Refresh Tokens     | Manual + Identity         | Standard            |
| Minimal APIs vs Controllers | Both excellent         | Controllers for complex |
| CQRS + MediatR           | Popular                   | Medium–High         |
| Native AOT               | Mature                    | High for containers |
| Output Caching           | Built-in                  | High                |

If you'd like full code for **CQRS branch**, **IdentityServer integration**, **Dockerfile + CI/CD**, **GraphQL instead of REST**, or **Blazor + API combo**, just specify which one next! 😊

<!-- examples:start -->
## More examples & practice

These examples show the ideas in this set working together: a Unit of Work that commits two repositories atomically, CQRS without extra packages, customized ProblemDetails responses, integration tests that skip JWT, and a Native AOT build.

### Example 1 — Unit of Work: two repositories, one atomic commit
**Problem:** creating a todo must also write an audit row. If the audit insert fails, the todo must not be saved either.
```csharp
public class AuditEntry
{
    public long Id { get; set; }
    public string Action { get; set; } = "";   // configured with HasMaxLength(200)
    public DateTime At { get; set; }
}

public interface IUnitOfWork
{
    ITodoRepository Todos { get; }
    IAuditRepository Audits { get; }
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}

public class TodoService(IUnitOfWork uow)
{
    public async Task<TodoItem> CreateAsync(string name, CancellationToken ct)
    {
        var item = new TodoItem { Name = name, CreatedAt = DateTime.UtcNow };

        await uow.Todos.AddAsync(item);
        await uow.Audits.AddAsync(new AuditEntry { Action = $"Created todo '{name}'", At = DateTime.UtcNow });

        await uow.SaveChangesAsync(ct);   // one SaveChanges = one database transaction
        return item;
    }
}
```
```text
CreateAsync("Buy milk")
  -> INSERT TodoItems ... ; INSERT AuditEntries ... ; COMMIT      -> 1 todo row, 1 audit row

CreateAsync(<name that makes Action longer than 200 characters>)
  -> INSERT AuditEntries fails (string truncation) -> ROLLBACK     -> 0 todo rows, 0 audit rows
```
> [!TIP]
> Both repositories use the same scoped `DbContext`, so `SaveChangesAsync` on the context is the commit. That is also why the DbContext alone already is a Unit of Work. Do not call `_context.Dispose()` inside your `UnitOfWork`: the DI container owns and disposes the scoped context.

**Why it matters:** the pattern earns its place only when several repositories must commit together. If you have a single repository, injecting `DbContext` directly is simpler.

### Example 2 — CQRS basics with plain handlers (no MediatR needed)
**Problem:** the "list" screen needs light, read-only DTOs, while "create" needs tracked entities. Separate handlers make that natural, and ordinary DI is enough.
```csharp
public interface ICommandHandler<in TCommand, TResult>
{
    Task<TResult> HandleAsync(TCommand command, CancellationToken ct);
}
public interface IQueryHandler<in TQuery, TResult>
{
    Task<TResult> HandleAsync(TQuery query, CancellationToken ct);
}

public record CreateTodoCommand(string Name);
public record GetTodosQuery(int Page, int Size);
public record TodoItemDto(long Id, string Name, bool IsComplete);

public class CreateTodoHandler(TodoContext db) : ICommandHandler<CreateTodoCommand, long>
{
    public async Task<long> HandleAsync(CreateTodoCommand command, CancellationToken ct)
    {
        var item = new TodoItem { Name = command.Name, CreatedAt = DateTime.UtcNow };
        db.TodoItems.Add(item);
        await db.SaveChangesAsync(ct);
        return item.Id;
    }
}

public class GetTodosHandler(TodoContext db) : IQueryHandler<GetTodosQuery, List<TodoItemDto>>
{
    public Task<List<TodoItemDto>> HandleAsync(GetTodosQuery q, CancellationToken ct) =>
        db.TodoItems.AsNoTracking()
            .OrderBy(t => t.CreatedAt)
            .Skip((q.Page - 1) * q.Size).Take(q.Size)
            .Select(t => new TodoItemDto(t.Id, t.Name, t.IsComplete))   // only the needed columns
            .ToListAsync(ct);
}

// Program.cs
builder.Services.AddScoped<ICommandHandler<CreateTodoCommand, long>, CreateTodoHandler>();
builder.Services.AddScoped<IQueryHandler<GetTodosQuery, List<TodoItemDto>>, GetTodosHandler>();

app.MapPost("/todos", async (CreateTodoCommand cmd, ICommandHandler<CreateTodoCommand, long> handler, CancellationToken ct) =>
{
    var id = await handler.HandleAsync(cmd, ct);
    return Results.Created($"/todos/{id}", new { id });
});

app.MapGet("/todos", async (int? page, int? size,
    IQueryHandler<GetTodosQuery, List<TodoItemDto>> handler, CancellationToken ct) =>
    Results.Ok(await handler.HandleAsync(new GetTodosQuery(page ?? 1, size ?? 10), ct)));
```
```text
POST /todos {"name":"Buy milk"}  -> 201 Created  Location: /todos/1  {"id":1}
GET  /todos?page=1&size=10       -> 200 OK       [{"id":1,"name":"Buy milk","isComplete":false}]
```
**Why it matters:** the query side needs no tracking and no AutoMapper, and later it could read from a replica or a view without touching command code. MediatR is one way to dispatch handlers, but CQRS itself is only the separation.

### Example 3 — Consistent ProblemDetails with a trace id
**Problem:** clients should get the same JSON error shape for a 404 and for a crash, with a `traceId` they can quote to support.
```csharp
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = ctx =>
    {
        ctx.ProblemDetails.Instance = ctx.HttpContext.Request.Path;
        ctx.ProblemDetails.Extensions["traceId"] = ctx.HttpContext.TraceIdentifier;
    };
});

var app = builder.Build();
app.UseExceptionHandler();      // unhandled exceptions -> ProblemDetails (500)
app.UseStatusCodePages();       // empty 404/401/403 responses -> ProblemDetails

app.MapGet("/todos/{id:long}", async (long id, TodoContext db) =>
    await db.TodoItems.FindAsync(id) is { } todo ? Results.Ok(todo) : Results.NotFound());

app.MapGet("/crash", () => { throw new InvalidOperationException("boom"); });
```
`GET /todos/5` (the `type` field is left out here for brevity):
```json
{
  "title": "Not Found",
  "status": 404,
  "instance": "/todos/5",
  "traceId": "0HNG1A2B3C4D5:00000001"
}
```
`GET /crash`:
```json
{
  "title": "An error occurred while processing your request.",
  "status": 500,
  "instance": "/crash",
  "traceId": "0HNG1A2B3C4D5:00000002"
}
```
**Why it matters:** the stack trace and the message "boom" never leave the server, and the trace id lets you find the exact log entry.

### Example 4 — Integration tests that bypass JWT with a test authentication scheme
**Problem:** the note's test calls a public endpoint. Once endpoints use `[Authorize]`, tests need a signed-in user without building real tokens.
```csharp
using System.Net;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

public class TestAuthHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.Name, "test-user"), new Claim(ClaimTypes.Role, "Admin")], "Test");
        var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), "Test");
        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}

public class TodoApiAuthTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Anonymous_request_gets_401()
    {
        var client = factory.CreateClient();
        var response = await client.GetAsync("/api/todoitems");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Signed_in_request_gets_200()
    {
        var client = factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.AddAuthentication(o =>
                {
                    o.DefaultAuthenticateScheme = "Test";
                    o.DefaultChallengeScheme = "Test";
                }).AddScheme<AuthenticationSchemeOptions, TestAuthHandler>("Test", _ => { });
            })).CreateClient();

        var response = await client.GetAsync("/api/todoitems");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
```
```text
Passed Anonymous_request_gets_401
Passed Signed_in_request_gets_200
```
**Why it matters:** the test still runs the real routing, authorization policies and filters. Only the way the user is identified is replaced.

### Example 5 — Native AOT: a small API that publishes as one native file
**Problem:** the note's publish command (`--self-contained true`) does not enable AOT. You also need source-generated JSON, because AOT cannot use reflection-based serialization.
```xml
<!-- MyApi.csproj -->
<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <PublishAot>true</PublishAot>
    <InvariantGlobalization>true</InvariantGlobalization>
  </PropertyGroup>
</Project>
```
```csharp
using System.Text.Json.Serialization;

var builder = WebApplication.CreateSlimBuilder(args);
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.TypeInfoResolverChain.Insert(0, AppJsonContext.Default));

var app = builder.Build();

Todo[] todos = [new(1, "Learn AOT", false), new(2, "Ship it", false)];
var group = app.MapGroup("/todos");
group.MapGet("/", () => todos);
group.MapGet("/{id:int}", (int id) =>
    todos.FirstOrDefault(t => t.Id == id) is { } todo ? Results.Ok(todo) : Results.NotFound());

app.Run();

public record Todo(int Id, string Title, bool Done);

[JsonSerializable(typeof(Todo[]))]
[JsonSerializable(typeof(Todo))]
internal partial class AppJsonContext : JsonSerializerContext { }
```
```bash
dotnet publish -c Release -r linux-x64
./bin/Release/net8.0/linux-x64/publish/MyApi
```
```text
GET /todos/1 -> 200 {"id":1,"title":"Learn AOT","done":false}
Startup: a few milliseconds. The published folder holds one native executable (typically about 10 MB).
```
> [!WARNING]
> EF Core does not fully support Native AOT yet, so AOT fits small APIs and microservices that use no ORM or a lightweight data library. Warnings during publish (IL2026, IL3050) show code that is not AOT-safe.

**Why it matters:** fast startup and low memory make a big difference in containers that scale to zero or restart often.

### Practice
1. Where must `app.UseExceptionHandler()` be placed in the pipeline, and why?
   **Answer:** Very early (before routing, auth and endpoints), so it wraps everything after it and can catch exceptions thrown by any later middleware or endpoint.
2. Add an `X-Total-Count` header to a paged endpoint without loading all rows.
   **Answer:** `Response.Headers["X-Total-Count"] = (await _context.TodoItems.CountAsync()).ToString();` `CountAsync` runs `SELECT COUNT(*)` in the database.
3. In an AOT app, `JsonSerializer.Serialize(todo)` produces warning IL3050. What is the fix?
   **Answer:** Use the generated context: `JsonSerializer.Serialize(todo, AppJsonContext.Default.Todo)`. It uses compile-time metadata instead of reflection.
<!-- examples:end -->
