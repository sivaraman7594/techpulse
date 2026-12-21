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
