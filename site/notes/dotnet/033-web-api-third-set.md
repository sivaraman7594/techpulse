<!-- part: Interview Q&A -->
# Web api third set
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
