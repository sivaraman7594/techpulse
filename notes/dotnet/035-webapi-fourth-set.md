<!-- part: Interview Q&A — Web API Series -->
# Web API Production Topics Set 4 — Clean Architecture, Minimal APIs & Docker
> From your notes · WebApi · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Full JWT plus refresh token flow, Clean Architecture with MediatR, Minimal APIs, Docker deployment and testing with xUnit and TestContainers. Key idea: short-lived access tokens with rotating, hashed refresh tokens.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant D as Database
    C->>A: Login
    A->>D: Store hashed refresh token
    A-->>C: Access token and refresh cookie
    C->>A: Request with expired access token
    A-->>C: 401 Unauthorized
    C->>A: Refresh using cookie
    A->>D: Revoke old, save new token
    A-->>C: New access token and new refresh token
```

```mermaid
flowchart LR
    P["Presentation: Minimal APIs"] --> AP["Application: MediatR"]
    AP --> DO["Domain: entities"]
    AP --> I["Infrastructure: EF Core"]
    I --> DO
```

### Key points
- **Access token**: lives 5 to 15 minutes.
- **Refresh token**: lives days, rotated on every use and stored hashed.
- **Cookie storage**: HttpOnly, Secure, SameSite Strict for the refresh token.
- **Revocation**: database storage allows logout and reuse detection.
- **Clean Architecture**: dependencies point inward toward the Domain.
- **MediatR**: sends commands and queries to handlers.
- **Minimal APIs**: endpoint groups replace controllers.
- **Docker**: multi-stage build with a non-root runtime image.
- **TestContainers**: integration tests against a real database in a container.

### Quick example
```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .
USER app
ENTRYPOINT ["dotnet", "MyApi.dll"]
# Web API Production Topics Set 4 — Clean Architecture, Minimal APIs & Docker
```

> [!TIP]
> Do not store refresh tokens in plain text or localStorage; mention rotation and reuse detection to show you understand token theft.
<!-- visual:end -->

Here are **detailed, production-ready implementations** for the topics you asked about — covering the full **JWT + Refresh Token flow**, **Clean Architecture**, **Minimal APIs** (instead of controllers), **Docker deployment**, and **unit/integration testing** with **xUnit + TestContainers**.

These are based on current best practices (as of 2025–2026 for .NET 9 / .NET 10), including security recommendations, performance considerations, and real-world patterns.

### 1. Full JWT + Refresh Token Flow (Most Secure & Production-Ready Approach)

**Key Best Practices (2025–2026)**:
- Short-lived **access tokens** (5–15 minutes)
- Long-lived **refresh tokens** (7–30 days, rotated on use)
- Store refresh tokens in DB (hashed) → allows revocation & single-device logout
- Use **HttpOnly + Secure + SameSite=Strict** cookies for refresh token (preferred over localStorage)
- Rotate refresh token on every use (invalidate old one)
- Use **ASP.NET Core Identity** or custom user store
- Hash refresh tokens before storing (never plain text)

**Step-by-Step Implementation**

#### 1.1 Add Packages
```bash
dotnet add package Microsoft.AspNetCore.Identity.EntityFrameworkCore
dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer
dotnet add package System.IdentityModel.Tokens.Jwt
```

#### 1.2 Refresh Token Entity
```csharp
// Domain/Entities/RefreshToken.cs
public class RefreshToken
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Token { get; set; } = null!;           // hashed
    public string UserId { get; set; } = null!;
    public DateTime Expires { get; set; }
    public bool IsRevoked { get; set; }
    public DateTime Created { get; set; } = DateTime.UtcNow;
    public string? CreatedByIp { get; set; }
    public DateTime? Revoked { get; set; }
    public string? RevokedByIp { get; set; }
    public string? ReplacedByToken { get; set; }         // for rotation
}
```

#### 1.3 Identity Setup + DbContext
```csharp
// Infrastructure/Persistence/ApplicationDbContext.cs
public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
{
    public DbSet<RefreshToken> RefreshTokens { get; set; }

    public ApplicationDbContext(DbContextOptions options) : base(options) { }
}

// Domain/Entities/ApplicationUser.cs
public class ApplicationUser : IdentityUser { /* add custom fields if needed */ }
```

#### 1.4 JWT & Token Service
```csharp
// Application/Services/TokenService.cs
public interface ITokenService
{
    Task<(string AccessToken, string RefreshToken)> GenerateTokensAsync(ApplicationUser user, string ipAddress);
    Task<(string AccessToken, string RefreshToken)?> RefreshTokenAsync(string refreshToken, string ipAddress);
    Task RevokeTokenAsync(string refreshToken, string ipAddress);
}

public class TokenService : ITokenService
{
    private readonly IConfiguration _config;
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;

    public TokenService(IConfiguration config, ApplicationDbContext db, UserManager<ApplicationUser> userManager)
    {
        _config = config;
        _db = db;
        _userManager = userManager;
    }

    public async Task<(string AccessToken, string RefreshToken)> GenerateTokensAsync(ApplicationUser user, string ipAddress)
    {
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id),
            new Claim(ClaimTypes.Name, user.UserName!),
            // Add roles: new Claim(ClaimTypes.Role, role)
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var accessToken = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(15),
            signingCredentials: creds);

        var accessJwt = new JwtSecurityTokenHandler().WriteToken(accessToken);

        var refreshTokenValue = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
        var refreshToken = new RefreshToken
        {
            Token = BCrypt.Net.BCrypt.HashPassword(refreshTokenValue), // hash it!
            UserId = user.Id,
            Expires = DateTime.UtcNow.AddDays(7),
            CreatedByIp = ipAddress
        };

        _db.RefreshTokens.Add(refreshToken);
        await _db.SaveChangesAsync();

        return (accessJwt, refreshTokenValue); // send plain refresh to client
    }

    public async Task<(string AccessToken, string RefreshToken)?> RefreshTokenAsync(string refreshTokenPlain, string ipAddress)
    {
        var hashed = BCrypt.Net.BCrypt.HashPassword(refreshTokenPlain); // client sends plain → we hash to compare

        var stored = await _db.RefreshTokens
            .FirstOrDefaultAsync(t => t.Token == hashed && !t.IsRevoked && t.Expires > DateTime.UtcNow);

        if (stored == null) return null;

        var user = await _userManager.FindByIdAsync(stored.UserId);
        if (user == null) return null;

        // Rotate: revoke old, create new
        stored.IsRevoked = true;
        stored.Revoked = DateTime.UtcNow;
        stored.RevokedByIp = ipAddress;
        stored.ReplacedByToken = refreshTokenPlain; // optional tracking

        var newTokens = await GenerateTokensAsync(user, ipAddress);

        await _db.SaveChangesAsync();

        return newTokens;
    }

    // Revoke implementation similar...
}
```

#### 1.5 Auth Controller Endpoints
```csharp
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly ITokenService _tokenService;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;

    // constructor injection...

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var user = await _userManager.FindByNameAsync(dto.Username);
        if (user == null) return Unauthorized();

        var result = await _signInManager.CheckPasswordSignInAsync(user, dto.Password, false);
        if (!result.Succeeded) return Unauthorized();

        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var tokens = await _tokenService.GenerateTokensAsync(user, ip);

        // Set refresh token as HttpOnly cookie
        Response.Cookies.Append("refreshToken", tokens.RefreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.Strict,
            Expires = DateTimeOffset.UtcNow.AddDays(7)
        });

        return Ok(new { AccessToken = tokens.AccessToken });
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh()
    {
        var refreshToken = Request.Cookies["refreshToken"];
        if (string.IsNullOrEmpty(refreshToken)) return Unauthorized();

        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var newTokens = await _tokenService.RefreshTokenAsync(refreshToken, ip);

        if (!newTokens.HasValue) return Unauthorized("Invalid refresh token");

        Response.Cookies.Append("refreshToken", newTokens.Value.RefreshToken, /* same options */);

        return Ok(new { AccessToken = newTokens.Value.AccessToken });
    }
}
```

**Security Notes (2025+)**:
- Never store plain refresh tokens
- Rotate on use
- Revoke on logout / suspicious activity
- Use short access + long refresh
- Prefer HttpOnly cookies over localStorage for SPA

### 2. Clean Architecture (with MediatR + EF Core)

**Project Structure (Recommended 2025 Template)**

```
SolutionName
├── src
│   ├── Domain               // Entities, Value Objects, Domain Events, Interfaces
│   ├── Application          // CQRS (Commands/Queries), DTOs, Interfaces, Behaviors
│   ├── Infrastructure       // EF Core, Repositories, External Services
│   └── WebApi               // Controllers / Minimal APIs, Program.cs, Startup config
└── tests
    ├── Application.Tests
    ├── Domain.Tests
    └── WebApi.Tests
```

**Popular Template**: Use `jasontaylordev/CleanArchitecture` from GitHub (updated for .NET 9/10) — it includes MediatR, AutoMapper, FluentValidation, EF Core.

**Quick Setup**:
```bash
dotnet new install Clean.Architecture.Solution.Template
dotnet new cleanarchitecture -n MyApp
```

Key pieces:
- **Application Layer** → MediatR requests/handlers
- **Domain** → pure POCO entities
- **Infrastructure** → concrete EF DbContext + Repositories
- **WebApi** → thin endpoints → call MediatR

This structure enforces **dependency inversion** — controllers depend on abstractions only.

### 3. Minimal APIs instead of Controllers

**When to Choose (2025 Comparison)**:
- **Use Minimal APIs** for:
  - Microservices / lightweight APIs
  - High-performance endpoints
  - Rapid prototyping
  - Small–medium projects
- **Use Controllers** for:
  - Large enterprise APIs
  - Heavy model binding / validation
  - OData, versioning complexity
  - Team prefers structure

**Performance**: Minimal APIs are ~5–15% faster in raw throughput (especially cold start), but difference shrinks with caching.

**Example: Rewrite Todo API with Minimal APIs**

```csharp
// Program.cs (or separate file: Endpoints/TodoEndpoints.cs)
var app = builder.Build();

// Group for versioning / auth
var todos = app.MapGroup("/api/v1/todos")
    .WithTags("Todos")
    .WithOpenApi();

todos.MapGet("/", async (IMediator mediator, [AsParameters] GetTodosQuery query) =>
{
    var result = await mediator.Send(query);
    return Results.Ok(result);
})
    .WithName("GetTodos")
    .Produces<List<TodoItemDto>>(StatusCodes.Status200OK);

todos.MapGet("/{id:long}", async (long id, IMediator mediator) =>
{
    var result = await mediator.Send(new GetTodoByIdQuery(id));
    return result != null ? Results.Ok(result) : Results.NotFound();
})
    .WithName("GetTodo")
    .Produces<TodoItemDto>(StatusCodes.Status200OK)
    .Produces(StatusCodes.Status404NotFound);

todos.MapPost("/", async ([FromBody] CreateTodoCommand cmd, IMediator mediator) =>
{
    var id = await mediator.Send(cmd);
    return Results.CreatedAtRoute("GetTodo", new { id }, new { id });
})
    .WithName("CreateTodo")
    .Produces(StatusCodes.Status201Created)
    .ProducesValidationProblem();

todos.RequireAuthorization(); // apply to group
```

**Advantages**:
- Less boilerplate
- Better endpoint grouping (`MapGroup`)
- Native filter pipeline support
- Easier AOT compilation

### 4. Docker Deployment (Best Practices 2025–2026)

**Modern Workflow (.NET 9/10 + Docker 25+)**

1. Use `docker init` (new in Docker Desktop):
```bash
docker init
```
→ Answers questions → generates multi-stage Dockerfile + compose.yaml automatically

2. Typical **Production Dockerfile** (multi-stage + non-root)
```dockerfile
# Web API Production Topics Set 4 — Clean Architecture, Minimal APIs & Docker
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY ["src/WebApi/WebApi.csproj", "src/WebApi/"]
RUN dotnet restore "src/WebApi/WebApi.csproj"
COPY . .
WORKDIR "/src/src/WebApi"
RUN dotnet publish "WebApi.csproj" -c Release -o /app/publish \
    --no-restore \
    -r linux-x64 --self-contained true \
    /p:PublishTrimmed=true /p:TrimMode=full

# Web API Production Topics Set 4 — Clean Architecture, Minimal APIs & Docker
FROM mcr.microsoft.com/dotnet/aspnet:10.0-chiseled AS final
WORKDIR /app
COPY --from=build /app/publish .
USER $APP_UID  # non-root
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["./WebApi"]
```

3. **docker-compose.yml** (for local + dev)
```yaml
services:
  api:
    image: todoapi
    build: .
    ports:
      - "8080:8080"
    environment:
      - ASPNETCORE_ENVIRONMENT=Development
    depends_on:
      - db

  db:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      ACCEPT_EULA: Y
      MSSQL_SA_PASSWORD: YourStrong@Passw0rd
    ports:
      - "1433:1433"
```

4. **Best Practices**:
- Use **chiseled** images (smaller, more secure)
- Run as **non-root** (`USER $APP_UID`)
- Enable **self-contained** + **trimming** for AOT-like size
- Use **specific tags** (not `:latest`)
- Add **HEALTHCHECK**
- Use **multi-arch** builds for arm64/x64

Publish command:
```bash
dotnet publish -c Release /p:PublishProfile=DefaultContainer
```

### 5. Unit + Integration Testing with xUnit + TestContainers

**Recommended Setup (2025+)**

Install:
```bash
dotnet add package xunit
dotnet add package xunit.runner.visualstudio
dotnet add package Microsoft.NET.Test.Sdk
dotnet add package Testcontainers.MsSql  # or .Postgres, .Redis, etc.
dotnet add package Microsoft.AspNetCore.Mvc.Testing
```

**Integration Test Fixture** (with TestContainers + WebApplicationFactory)
```csharp
public class IntegrationTestFixture : IAsyncLifetime
{
    private readonly MsSqlContainer _dbContainer = new MsSqlBuilder()
        .WithImage("mcr.microsoft.com/mssql/server:2022-latest")
        .WithPassword("YourStrong@Passw0rd")
        .WithWaitStrategy(Wait.ForUnixContainer()
            .UntilMessageIsLogged("SQL Server is now ready for client connections"))
        .Build();

    private WebApplicationFactory<Program> _factory = null!;

    public HttpClient Client { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        await _dbContainer.StartAsync();

        _factory = new CustomWebApplicationFactory(_dbContainer.GetConnectionString());
        Client = _factory.CreateClient();
    }

    public async Task DisposeAsync()
    {
        await _dbContainer.DisposeAsync();
        await _factory.DisposeAsync();
    }
}

public class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _connectionString;

    public CustomWebApplicationFactory(string connectionString)
    {
        _connectionString = connectionString;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureServices(services =>
        {
            // Remove real DbContext
            services.RemoveAll<DbContextOptions<ApplicationDbContext>>();

            // Add Testcontainers DbContext
            services.AddDbContext<ApplicationDbContext>(options =>
                options.UseSqlServer(_connectionString));
        });
    }
}
```

**Example Test**
```csharp
public class TodoApiIntegrationTests : IClassFixture<IntegrationTestFixture>
{
    private readonly IntegrationTestFixture _fixture;

    public TodoApiIntegrationTests(IntegrationTestFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task GetTodos_ReturnsSuccess()
    {
        var response = await _fixture.Client.GetAsync("/api/v1/todos");

        response.EnsureSuccessStatusCode();
        var todos = await response.Content.ReadFromJsonAsync<List<TodoItemDto>>();

        Assert.NotNull(todos);
    }
}
```

**Why TestContainers?**
- Real SQL Server / PostgreSQL / Redis in Docker
- Isolated per test run / collection
- No local DB needed
- Matches production behavior

Run tests → container starts/stops automatically.

This covers **deep, production-grade implementations** for all the requested areas. If you want a **GitHub repo link** to a full sample project combining these (or focus on one part with even more code), just tell me!

<!-- examples:start -->
## More examples & practice

This set is long on structure and short on the details that break in practice. These examples fix the refresh-token hashing, add the browser side of the cookie flow, show the Clean Architecture dependency rule in code, organize Minimal API endpoints, run SQL Server in Docker Compose safely, and test against a real database with Testcontainers.

### Example 1 — Why `BCrypt.HashPassword` cannot be used to look up a refresh token
**Problem:** the note hashes the incoming token with BCrypt and compares it to the stored hash. BCrypt adds a random salt, so hashing the same text twice gives different results and the lookup never matches. A refresh token is already 64 random bytes, so a fast, unsalted SHA-256 is correct and allows a database lookup.
```csharp
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;

public static class TokenHasher
{
    public static string NewToken() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
    public static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}

public async Task<(string AccessToken, string RefreshToken)?> RefreshTokenAsync(string plain, string ip)
{
    var hash = TokenHasher.Hash(plain);          // same input -> same hash -> indexed lookup works
    var stored = await _db.RefreshTokens
        .FirstOrDefaultAsync(t => t.Token == hash && !t.IsRevoked && t.Expires > DateTime.UtcNow);
    if (stored is null) return null;

    var user = await _userManager.FindByIdAsync(stored.UserId);
    if (user is null) return null;

    var newPlain = TokenHasher.NewToken();
    stored.IsRevoked = true;
    stored.Revoked = DateTime.UtcNow;
    stored.RevokedByIp = ip;
    stored.ReplacedByToken = TokenHasher.Hash(newPlain);   // store the hash, never the plain value

    _db.RefreshTokens.Add(new RefreshToken
    {
        Token = stored.ReplacedByToken,
        UserId = user.Id,
        Expires = DateTime.UtcNow.AddDays(7),
        CreatedByIp = ip
    });
    await _db.SaveChangesAsync();

    return (CreateAccessToken(user), newPlain);   // CreateAccessToken = the JWT code from the note
}
```
```text
BCrypt.HashPassword("abc") -> $2a$11$Qx...A   (first call)
BCrypt.HashPassword("abc") -> $2a$11$Zt...K   (second call, different: lookup would fail)
SHA256("abc")              -> BA7816BF8F01CFEA...  (always the same)
```
**Why it matters:** BCrypt is meant for low-entropy passwords. A 512-bit random token cannot be brute-forced, so SHA-256 is safe and keeps the lookup simple.

### Example 2 — The browser side: HttpOnly cookie, silent refresh and logout
**Problem:** JavaScript cannot read an HttpOnly cookie, so the SPA keeps only the short-lived access token in memory and asks the server to refresh when it gets a 401.
```csharp
// Logout: revoke on the server, remove the cookie in the browser
app.MapPost("/api/auth/logout", async (HttpContext ctx, ITokenService tokens) =>
{
    if (ctx.Request.Cookies.TryGetValue("refreshToken", out var token))
        await tokens.RevokeTokenAsync(token, ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown");

    ctx.Response.Cookies.Delete("refreshToken", new CookieOptions
    {
        HttpOnly = true, Secure = true, SameSite = SameSiteMode.Strict
    });
    return Results.NoContent();
});
```
```ts
let accessToken: string | null = null;   // memory only, never localStorage

async function refresh(): Promise<boolean> {
  const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
  if (!res.ok) return false;
  accessToken = (await res.json()).accessToken;
  return true;
}

export async function api(input: string, init: RequestInit = {}): Promise<Response> {
  const send = () =>
    fetch(input, { ...init, headers: { ...init.headers, Authorization: `Bearer ${accessToken}` } });

  let res = await send();
  if (res.status === 401 && (await refresh())) {
    res = await send();                  // retry exactly once with the new token
  }
  return res;
}
```
```text
GET /api/v1/todos  (access token expired) -> 401
POST /api/auth/refresh (cookie sent automatically) -> 200 {"accessToken":"eyJ..."} + new Set-Cookie
GET /api/v1/todos  (retry) -> 200 OK
```
> [!IMPORTANT]
> With a cookie-based refresh, the refresh endpoint is exposed to CSRF. `SameSite=Strict` blocks cross-site requests, and the endpoint only returns a token in the body that a foreign site cannot read.

**Why it matters:** an XSS attack can steal anything in localStorage but cannot read an HttpOnly cookie, and the access token in memory disappears on page reload (the refresh call restores it).

### Example 3 — Clean Architecture: the dependency rule in code
**Problem:** "dependencies point inward" is easy to say. Here is what it looks like: the Application layer defines what it needs, and Infrastructure implements it.
```text
src/
  Domain/          (no references)
  Application/     -> Domain
  Infrastructure/  -> Application, Domain
  WebApi/          -> Application, Infrastructure
```
```csharp
// Application/Common/IApplicationDbContext.cs
public interface IApplicationDbContext
{
    DbSet<TodoItem> TodoItems { get; }
    Task<int> SaveChangesAsync(CancellationToken ct);
}

// Application/Todos/CreateTodo.cs  (MediatR 12 style)
public record CreateTodoCommand(string Name) : IRequest<long>;

public class CreateTodoHandler(IApplicationDbContext db) : IRequestHandler<CreateTodoCommand, long>
{
    public async Task<long> Handle(CreateTodoCommand request, CancellationToken ct)
    {
        var item = new TodoItem { Name = request.Name };
        db.TodoItems.Add(item);
        await db.SaveChangesAsync(ct);
        return item.Id;
    }
}

// Infrastructure/Persistence/ApplicationDbContext.cs
public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
    : IdentityDbContext<ApplicationUser>(options), IApplicationDbContext
{
    public DbSet<TodoItem> TodoItems => Set<TodoItem>();
}

// WebApi/Program.cs: the only place that knows both sides
builder.Services.AddDbContext<ApplicationDbContext>(o => o.UseSqlServer(cs));
builder.Services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<ApplicationDbContext>());
builder.Services.AddMediatR(cfg => cfg.RegisterServicesFromAssembly(typeof(CreateTodoCommand).Assembly));
```
**Why it matters:** `Application.csproj` has no reference to EF Core SQL Server or to the web project. In unit tests you can supply a fake `IApplicationDbContext` (for example an in-memory one) without starting the web app.

### Example 4 — Minimal API endpoints in their own file, with a validation filter
**Problem:** the note puts all routes in `Program.cs`. An extension method per feature keeps `Program.cs` short, and an endpoint filter applies validation to the whole group.
```csharp
using System.ComponentModel.DataAnnotations;

public record CreateTodoRequest([Required, StringLength(100)] string Name);

public class ValidationFilter<T> : IEndpointFilter where T : class
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext ctx, EndpointFilterDelegate next)
    {
        var arg = ctx.Arguments.OfType<T>().FirstOrDefault();
        if (arg is null) return Results.BadRequest();

        var errors = new List<ValidationResult>();
        if (!Validator.TryValidateObject(arg, new ValidationContext(arg), errors, validateAllProperties: true))
        {
            return Results.ValidationProblem(errors
                .GroupBy(e => e.MemberNames.FirstOrDefault() ?? "")
                .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage ?? "Invalid").ToArray()));
        }
        return await next(ctx);
    }
}

public static class TodoEndpoints
{
    public static IEndpointRouteBuilder MapTodoEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1/todos").WithTags("Todos").RequireAuthorization();

        group.MapGet("/{id:long}", async (long id, TodoDb db) =>
            await db.Todos.FindAsync(id) is { } todo ? Results.Ok(todo) : Results.NotFound())
            .WithName("GetTodo");

        group.MapPost("/", async (CreateTodoRequest req, TodoDb db) =>
        {
            var todo = new Todo { Name = req.Name };
            db.Todos.Add(todo);
            await db.SaveChangesAsync();
            return Results.CreatedAtRoute("GetTodo", new { id = todo.Id }, todo);
        }).AddEndpointFilter<ValidationFilter<CreateTodoRequest>>();

        return routes;
    }
}

// Program.cs
app.MapTodoEndpoints();
```
```text
POST /api/v1/todos {"name":""}         -> 400 {"errors":{"Name":["The Name field is required."]}}
POST /api/v1/todos {"name":"Buy milk"} -> 201 Created, Location: /api/v1/todos/1
```
**Why it matters:** the group applies authorization once, each feature lives in one file, and validation runs before the handler body.

### Example 5 — SQL Server in Docker Compose, and building the image without a Dockerfile
**Problem:** the note's compose file starts the API before SQL Server is ready and hardcodes the password. Use a health check, `service_healthy`, and an `.env` file that is not committed.
```yaml
# compose.yaml  (password comes from .env: MSSQL_SA_PASSWORD=...  - add .env to .gitignore)
services:
  api:
    build: .
    ports:
      - "8080:8080"
    environment:
      ASPNETCORE_ENVIRONMENT: Development
      ConnectionStrings__Default: "Server=db;Database=TodoDb;User Id=sa;Password=${MSSQL_SA_PASSWORD};TrustServerCertificate=True"
    depends_on:
      db:
        condition: service_healthy

  db:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_SA_PASSWORD: ${MSSQL_SA_PASSWORD}
    ports:
      - "1433:1433"
    healthcheck:
      test: /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$$MSSQL_SA_PASSWORD" -Q "SELECT 1" || exit 1
      interval: 10s
      timeout: 5s
      retries: 10
      start_period: 20s
```
```bash
docker compose up --build

# Alternative: build an image straight from the project (SDK 8+), no Dockerfile needed
dotnet publish -c Release -t:PublishContainer
```
```text
db   | SQL Server is now ready for client connections.
api  | Now listening on: http://[::]:8080
```
> [!TIP]
> Chiseled runtime images contain no shell and no curl, so a `HEALTHCHECK` that runs `curl` cannot work there. Do the health probe from the orchestrator (Compose, Kubernetes, Container Apps) against `/health`.

**Why it matters:** `ConnectionStrings__Default` (double underscore) maps to `ConnectionStrings:Default`, so the same image works in every environment by changing only environment variables.

### Example 6 — Integration test against a real SQL Server with Testcontainers
**Problem:** in-memory databases hide SQL and constraint behavior. A container gives the real engine. This is a smaller, working version of the note's fixture (the builder already waits for SQL Server to be ready).
```csharp
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Testcontainers.MsSql;
using Xunit;

public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly MsSqlContainer _db = new MsSqlBuilder()
        .WithImage("mcr.microsoft.com/mssql/server:2022-latest")
        .Build();

    public async Task InitializeAsync() => await _db.StartAsync();

    public new async Task DisposeAsync() => await _db.DisposeAsync();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
            services.AddDbContext<ApplicationDbContext>(o => o.UseSqlServer(_db.GetConnectionString()));

            using var scope = services.BuildServiceProvider().CreateScope();
            scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.EnsureCreated();
        });
    }
}

public class TodoDatabaseTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Duplicate_name_violates_unique_index()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        db.TodoItems.Add(new TodoItem { Name = "Unique" });
        await db.SaveChangesAsync();

        db.TodoItems.Add(new TodoItem { Name = "Unique" });
        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
    }
}
```
```text
Starting container mcr.microsoft.com/mssql/server:2022-latest ...
Passed Duplicate_name_violates_unique_index [8 s]
```
**Why it matters:** this test needs a real unique index and a real SQL error, which an in-memory provider would never raise. (It assumes `TodoItem.Name` has a unique index in the model.) Docker must be running on the machine or CI agent.

### Practice
1. Which cookie flags protect a refresh token cookie, and what does each do?
   **Answer:** `HttpOnly` (JavaScript cannot read it, limits XSS theft), `Secure` (sent only over HTTPS), `SameSite=Strict` (not sent on cross-site requests, limits CSRF).
2. In Clean Architecture, which project defines `IApplicationDbContext` and which implements it?
   **Answer:** Application defines it, Infrastructure implements it, and WebApi wires them in `Program.cs`.
3. Write the connection string environment variable name for the key `ConnectionStrings:Default`.
   **Answer:** `ConnectionStrings__Default` (double underscore), for example `-e ConnectionStrings__Default="..."` in `docker run`.
<!-- examples:end -->
