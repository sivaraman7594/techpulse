<!-- part: Interview Q&A — Web API Series -->
# Web API Production Topics Set 2 — DTOs, Validation, JWT, Versioning & Rate Limiting
> From your notes · WebApi · updated 22 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Making a Todo API production-ready: DTOs, validation, JWT with roles, versioning, pagination, global exception handling, rate limiting and health checks. Key idea: never expose entities; use DTOs and a consistent pipeline.

```mermaid
flowchart TD
    A["Request"] --> B["Rate limiter"]
    B --> C["Exception handler"]
    C --> D["Authentication"]
    D --> E["Authorization"]
    E --> F["Endpoint with DTO validation"]
    F --> G["Service and EF Core"]
    G --> H["Mapped DTO response"]
```

```mermaid
flowchart LR
    T["Second set"] --> T1["DTOs and mapping"]
    T --> T2["Validation"]
    T --> T3["JWT and roles"]
    T --> T4["Versioning"]
    T --> T5["Pagination"]
    T --> T6["Exceptions and rate limit"]
    T --> T7["Health checks"]
```

### Key points
- **DTOs**: prevent over-posting and hide fields such as internal notes.
- **Mapping**: AutoMapper profiles convert entities to DTOs and back.
- **Validation**: data annotations or FluentValidation on the input DTO.
- **JWT plus roles**: authenticate then authorize endpoints.
- **API versioning**: keep old clients working while evolving the API.
- **Pagination**: page and size query parameters, with a cap on page size.
- **Global exception middleware**: one place to turn errors into consistent responses.
- **Rate limiting**: built-in middleware since .NET 7.
- **Health checks**: expose liveness and readiness endpoints.

### Quick example
```csharp
public class CreateTodoItemDto
{
    [Required, StringLength(200)] public string? Name { get; set; }
    public bool IsComplete { get; set; }
}

// Endpoint
app.MapPost("/api/todos", async (CreateTodoItemDto dto, TodoContext db) =>
{
    var item = new TodoItem { Name = dto.Name, IsComplete = dto.IsComplete };
    db.TodoItems.Add(item);
    await db.SaveChangesAsync();
    return Results.Created($"/api/todos/{item.Id}", new TodoItemDto { Id = item.Id, Name = item.Name, IsComplete = item.IsComplete });
});
// SecretInternalNote is never exposed
```

> [!TIP]
> Mention over-posting (mass assignment) when asked why DTOs matter; it shows a security mindset, not just clean code.
<!-- visual:end -->

Here are **more advanced and production-ready details** for building a **Web API in ASP.NET Core** (targeting .NET 9 / .NET 10 in 2026). I'll expand on the basic Todo API example from before with real-world enhancements that are commonly expected in interviews, enterprise projects, and production apps.

We'll cover:

- **DTOs + Mapping** (prevent over-posting & shape responses)
- **Proper Input Validation** (FluentValidation or Data Annotations)
- **JWT Authentication** + Role-based Authorization
- **API Versioning**
- **Pagination, Filtering & Sorting**
- **Global Exception Handling**
- **Rate Limiting** (new in .NET 7+)
- **Logging & Health Checks**
- **Clean Architecture / Repository Pattern** (brief intro)
- **Best Practices Summary 2025–2026**

### 1. Use DTOs Everywhere (Recommended in 2025+)

DTOs prevent **over-posting attacks** and control what clients see/send.

Update models:

```csharp
// Models/TodoItem.cs (entity - database)
public class TodoItem
{
    public long Id { get; set; }
    public string? Name { get; set; }
    public bool IsComplete { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string? SecretInternalNote { get; set; } // Never expose!
}

// Models/DTOs/TodoItemDto.cs
public class TodoItemDto
{
    public long Id { get; set; }
    public string? Name { get; set; }
    public bool IsComplete { get; set; }
}

// Models/DTOs/CreateTodoItemDto.cs
public class CreateTodoItemDto
{
    [Required]
    [StringLength(200)]
    public string? Name { get; set; }

    public bool IsComplete { get; set; }
}

// Models/DTOs/UpdateTodoItemDto.cs
public class UpdateTodoItemDto
{
    [Required]
    [StringLength(200)]
    public string? Name { get; set; }

    public bool IsComplete { get; set; }
}
```

Use **AutoMapper** for mapping (very common in 2025+):

Install:
```bash
dotnet add package AutoMapper.Extensions.Microsoft.DependencyInjection
```

In `Program.cs`:
```csharp
builder.Services.AddAutoMapper(typeof(Program));
```

Create profile:
```csharp
// MappingProfile.cs
public class MappingProfile : Profile
{
    public MappingProfile()
    {
        CreateMap<TodoItem, TodoItemDto>();
        CreateMap<CreateTodoItemDto, TodoItem>();
        CreateMap<UpdateTodoItemDto, TodoItem>();
    }
}
```

Update controller (example for POST):
```csharp
[HttpPost]
public async Task<ActionResult<TodoItemDto>> PostTodoItem(CreateTodoItemDto dto)
{
    var todoItem = _mapper.Map<TodoItem>(dto);
    _context.TodoItems.Add(todoItem);
    await _context.SaveChangesAsync();

    var resultDto = _mapper.Map<TodoItemDto>(todoItem);
    return CreatedAtAction(nameof(GetTodoItem), new { id = todoItem.Id }, resultDto);
}
```

### 2. Input Validation (Two Popular Approaches)

**Option A: Data Annotations** (simple)
Already added `[Required]`, `[StringLength]` in DTOs.

**Option B: FluentValidation** (more powerful – very popular in 2025)

Install:
```bash
dotnet add package FluentValidation.AspNetCore
dotnet add package FluentValidation.DependencyInjectionExtensions
```

Validator example:
```csharp
public class CreateTodoItemDtoValidator : AbstractValidator<CreateTodoItemDto>
{
    public CreateTodoItemDtoValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Name is required")
            .MaximumLength(200);

        RuleFor(x => x.Name)
            .Must(name => !name.Contains("badword")).WithMessage("Inappropriate name");
    }
}
```

Register in `Program.cs`:
```csharp
builder.Services.AddValidatorsFromAssemblyContaining<CreateTodoItemDtoValidator>();
builder.Services.AddFluentValidationAutoValidation();
```

### 3. JWT Authentication + Authorization (2025 Standard)

Install:
```bash
dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer
```

**Program.cs** (authentication setup):
```csharp
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!))
        };
    });

builder.Services.AddAuthorization();
```

**appsettings.json**:
```json
{
  "Jwt": {
    "Key": "YourSuperSecretKeyAtLeast32CharsLong123456",
    "Issuer": "https://yourapi.com",
    "Audience": "https://yourapi.com"
  }
}
```

**Login endpoint** (in new `AuthController.cs`):
```csharp
[HttpPost("login")]
[AllowAnonymous]
public IActionResult Login([FromBody] LoginDto login)
{
    // Fake validation - in real app use Identity or your user service
    if (login.Username != "test" || login.Password != "pass123")
        return Unauthorized();

    var claims = new[]
    {
        new Claim(ClaimTypes.Name, login.Username),
        new Claim(ClaimTypes.Role, "Admin")
    };

    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!));
    var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

    var token = new JwtSecurityToken(
        issuer: _configuration["Jwt:Issuer"],
        audience: _configuration["Jwt:Audience"],
        claims: claims,
        expires: DateTime.Now.AddMinutes(30),
        signingCredentials: creds);

    return Ok(new { token = new JwtSecurityTokenHandler().WriteToken(token) });
}
```

Protect endpoints:
```csharp
[Authorize(Roles = "Admin")]
[HttpPut("{id}")]
public async Task<IActionResult> PutTodoItem(long id, UpdateTodoItemDto dto)
{
    // ...
}
```

### 4. API Versioning (Very Important in Production)

Install:
```bash
dotnet add package Asp.Versioning.Mvc
dotnet add package Asp.Versioning.Mvc.ApiExplorer
```

**Program.cs**:
```csharp
builder.Services.AddApiVersioning(options =>
{
    options.DefaultApiVersion = new ApiVersion(1, 0);
    options.AssumeDefaultVersionWhenUnspecified = true;
    options.ReportApiVersions = true;
    options.ApiVersionReader = ApiVersionReader.Combine(
        new UrlSegmentApiVersionReader(),
        new HeaderApiVersionReader("x-api-version"),
        new MediaTypeApiVersionReader("x-api-version"));
})
.AddApiExplorer(options =>
{
    options.GroupNameFormat = "'v'VVV";
    options.SubstituteApiVersionInUrl = true;
});
```

Route example:
```csharp
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/[controller]")]
```

### 5. Pagination Example (Query Params)

Add to GET all:
```csharp
[HttpGet]
public async Task<ActionResult<IEnumerable<TodoItemDto>>> GetTodoItems(
    [FromQuery] int pageNumber = 1,
    [FromQuery] int pageSize = 10)
{
    var query = _context.TodoItems.AsQueryable();

    var total = await query.CountAsync();
    var items = await query
        .Skip((pageNumber - 1) * pageSize)
        .Take(pageSize)
        .Select(x => _mapper.Map<TodoItemDto>(x))
        .ToListAsync();

    Response.Headers.Add("X-Total-Count", total.ToString());
    return Ok(items);
}
```

### 6. Global Exception Handling Middleware

Create `Middleware/ExceptionMiddleware.cs`:
```csharp
public class ExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionMiddleware> _logger;

    public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception");
            context.Response.ContentType = "application/json";
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;

            var response = new { error = "An unexpected error occurred." };
            await context.Response.WriteAsJsonAsync(response);
        }
    }
}
```

Register:
```csharp
app.UseMiddleware<ExceptionMiddleware>();
```

### 7. Rate Limiting (Built-in .NET 7+)

**Program.cs**:
```csharp
builder.Services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("ApiLimit", opt =>
    {
        opt.PermitLimit = 100;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        opt.QueueLimit = 5;
    });
});

app.UseRateLimiter();
```

Apply:
```csharp
[EnableRateLimiting("ApiLimit")]
[HttpGet]
public async Task<ActionResult> GetTodoItems() { ... }
```

### 8. Health Checks

**Program.cs**:
```csharp
builder.Services.AddHealthChecks()
    .AddDbContextCheck<TodoContext>();

app.MapHealthChecks("/health");
```

### 2025–2026 Best Practices Summary

| Area                  | Best Practice 2025+                              | Why Important                     |
|-----------------------|--------------------------------------------------|-----------------------------------|
| Authentication        | JWT + short-lived tokens + refresh tokens        | Security & token rotation         |
| Authorization         | Policy-based + [Authorize(Roles=...)]            | Fine-grained control              |
| DTOs & Mapping        | AutoMapper + separate Create/Update DTOs         | Prevent over-posting              |
| Validation            | FluentValidation preferred                       | Complex rules & messages          |
| Versioning            | URL or Header based                              | Backward compatibility            |
| Pagination            | Offset/limit + total count in header             | Performance on large datasets     |
| Error Handling        | Global middleware + ProblemDetails               | Consistent client experience      |
| Logging               | Use ILogger + Serilog/Sentry                     | Observability                     |
| Rate Limiting         | Built-in fixed/sliding window                    | Prevent abuse & DDoS              |
| HTTPS                 | Always enforce + HSTS                            | Security baseline                 |
| OpenAPI               | Swagger + NSwag or Scalar                        | Documentation & testing           |

Want to go deeper into any of these (e.g., **full JWT + Refresh Token flow**, **Clean Architecture**, **Minimal APIs instead of controllers**, **Docker deployment**, or **unit/integration testing** with xUnit + TestContainers)?

Just tell me which part you'd like expanded with full code! 🚀

<!-- examples:start -->
## More examples & practice

These examples show the production topics of this set in action: an over-posting attack and its fix, a safe paged list with filtering and sorting, a FluentValidation rule that does not crash on null, a JWT setup without a secret in source control, and liveness versus readiness health checks.

### Example 1 — Over-posting: what happens when you bind the entity directly
**Problem:** an endpoint takes the `TodoItem` entity as its input. A client can set fields it should never touch, such as `secretInternalNote` and `createdAt`, and the response leaks the note back.
```csharp
// BAD: binds the entity
app.MapPost("/api/bad/todos", async (TodoItem item, TodoContext db) =>
{
    db.TodoItems.Add(item);
    await db.SaveChangesAsync();
    return Results.Ok(item);                       // also returns SecretInternalNote
});

// GOOD: separate input and output DTOs, explicit mapping
public record CreateTodoItemDto([Required, StringLength(200)] string? Name, bool IsComplete);
public record TodoItemDto(long Id, string? Name, bool IsComplete);

app.MapPost("/api/todos", async (CreateTodoItemDto dto, TodoContext db) =>
{
    var item = new TodoItem { Name = dto.Name, IsComplete = dto.IsComplete };   // only allowed fields
    db.TodoItems.Add(item);
    await db.SaveChangesAsync();
    return Results.Created($"/api/todos/{item.Id}", new TodoItemDto(item.Id, item.Name, item.IsComplete));
});
```
Attacker request:
```json
{ "name": "x", "isComplete": false, "createdAt": "2000-01-01T00:00:00Z", "secretInternalNote": "set by attacker" }
```
| Endpoint | Stored CreatedAt | Stored SecretInternalNote | Response contains the note? |
|---|---|---|---|
| /api/bad/todos | 2000-01-01 | set by attacker | yes |
| /api/todos | server time (now) | NULL | no, the DTO has no such field |

**Why it matters:** the DTO is the allow-list. Extra JSON properties are simply ignored. Mapping by hand is fine for small DTOs; AutoMapper or Mapperly only save typing.

### Example 2 — Pagination with a page-size cap, filtering and safe sorting
**Problem:** the note's version trusts `pageSize` (a client can ask for 1,000,000 rows) and calls `_mapper.Map` inside the query, which EF Core cannot translate to SQL. Cap the size, whitelist the sort fields, and project with `Select`.
```csharp
public record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount)
{
    public int TotalPages => (int)Math.Ceiling(TotalCount / (double)PageSize);
}

app.MapGet("/api/todos", async (TodoContext db, int page = 1, int pageSize = 10,
                                bool? isComplete = null, string sort = "createdAt") =>
{
    page = Math.Max(page, 1);
    pageSize = Math.Clamp(pageSize, 1, 50);

    var query = db.TodoItems.AsNoTracking();
    if (isComplete is { } done) query = query.Where(t => t.IsComplete == done);

    IOrderedQueryable<TodoItem> ordered = sort switch        // whitelist: no user input in OrderBy
    {
        "name"  => query.OrderBy(t => t.Name),
        "-name" => query.OrderByDescending(t => t.Name),
        _       => query.OrderBy(t => t.CreatedAt)
    };
    ordered = ordered.ThenBy(t => t.Id);                     // tie-breaker keeps pages stable

    var total = await query.CountAsync();
    var items = await ordered
        .Skip((page - 1) * pageSize).Take(pageSize)
        .Select(t => new TodoItemDto(t.Id, t.Name, t.IsComplete))
        .ToListAsync();

    return Results.Ok(new PagedResult<TodoItemDto>(items, page, pageSize, total));
});
```
`GET /api/todos?page=3&pageSize=1000&isComplete=false&sort=-name` with 130 incomplete todos (pageSize becomes 50):
```json
{
  "items": [ { "id": 31, "name": "Water plants", "isComplete": false } ],
  "page": 3,
  "pageSize": 50,
  "totalCount": 130,
  "totalPages": 3
}
```
(`items` is shortened here; page 3 holds the last 30 rows.)

**Why it matters:** the response carries its own paging data, so the client does not need the `X-Total-Count` header. If you do use headers, write `Response.Headers["X-Total-Count"] = ...`, because `Headers.Add` throws when the header already exists.

### Example 3 — A FluentValidation rule that does not crash on null, and its unit test
**Problem:** in the note the second rule calls `name.Contains(...)`. By default FluentValidation runs every rule even after one failed, so for `Name = null` the `Must` runs on null and throws a NullReferenceException. Stop the chain at the first failure.
```csharp
using FluentValidation;

public class CreateTodoItemDtoValidator : AbstractValidator<CreateTodoItemDto>
{
    public CreateTodoItemDtoValidator()
    {
        RuleFor(x => x.Name)
            .Cascade(CascadeMode.Stop)                       // stop at the first failing rule
            .NotEmpty().WithMessage("Name is required")
            .MaximumLength(200)
            .Must(name => !name!.Contains("badword", StringComparison.OrdinalIgnoreCase))
                .WithMessage("Inappropriate name");
    }
}
```
```csharp
using FluentValidation.TestHelper;
using Xunit;

public class CreateTodoItemDtoValidatorTests
{
    private readonly CreateTodoItemDtoValidator _validator = new();

    [Fact]
    public void Null_name_gives_required_error_and_does_not_throw()
    {
        var result = _validator.TestValidate(new CreateTodoItemDto(null, false));
        result.ShouldHaveValidationErrorFor(x => x.Name).WithErrorMessage("Name is required");
    }

    [Fact]
    public void Bad_word_is_rejected_case_insensitively()
    {
        var result = _validator.TestValidate(new CreateTodoItemDto("My BadWord list", false));
        result.ShouldHaveValidationErrorFor(x => x.Name).WithErrorMessage("Inappropriate name");
    }

    [Fact]
    public void Normal_name_is_valid()
    {
        _validator.TestValidate(new CreateTodoItemDto("Buy milk", false)).ShouldNotHaveAnyValidationErrors();
    }
}
```
```text
Passed Null_name_gives_required_error_and_does_not_throw
Passed Bad_word_is_rejected_case_insensitively
Passed Normal_name_is_valid
```
> [!TIP]
> The `FluentValidation.AspNetCore` auto-validation package is no longer actively developed. Register the validators with `AddValidatorsFromAssemblyContaining<...>()` and call `await validator.ValidateAsync(dto)` in the endpoint, returning `Results.ValidationProblem(result.ToDictionary())`.

**Why it matters:** validators are plain classes, so you can test every rule without starting a web server.

### Example 4 — JWT with the key in user-secrets and role checks (401 vs 403 vs 200)
**Problem:** the note puts the signing key in `appsettings.json`, which ends up in source control, and builds tokens with `DateTime.Now`. Keep the key outside the repo during development and always use UTC.
```bash
dotnet user-secrets init
dotnet user-secrets set "Jwt:Key" "replace-with-at-least-32-random-characters!"
# In production the same key comes from an environment variable or Key Vault: Jwt__Key
```
```csharp
app.MapPost("/api/auth/login", (LoginDto login, IConfiguration config) =>
{
    // Demo user check only: use ASP.NET Core Identity or a user service in a real app
    var role = login.Username switch { "admin" => "Admin", "test" => "User", _ => null };
    if (role is null || login.Password != "pass123") return Results.Unauthorized();

    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
    var token = new JwtSecurityToken(
        issuer: config["Jwt:Issuer"],
        audience: config["Jwt:Audience"],
        claims: [new Claim(ClaimTypes.Name, login.Username), new Claim(ClaimTypes.Role, role)],
        expires: DateTime.UtcNow.AddMinutes(30),                      // UtcNow, not Now
        signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

    return Results.Ok(new { token = new JwtSecurityTokenHandler().WriteToken(token) });
});

app.MapPut("/api/todos/{id:long}", (long id, UpdateTodoItemDto dto) => Results.NoContent())
   .RequireAuthorization(p => p.RequireRole("Admin"));
```
```text
PUT /api/todos/1                         (no token)              -> 401 Unauthorized
PUT /api/todos/1  Bearer <token of "test", role User>            -> 403 Forbidden
PUT /api/todos/1  Bearer <token of "admin", role Admin>          -> 204 No Content
```
**Why it matters:** 401 means "not authenticated", 403 means "authenticated but not allowed". The signing key never appears in the repository.

### Example 5 — Liveness vs readiness health checks
**Problem:** a single `/health` endpoint that checks the database makes an orchestrator restart a perfectly healthy API whenever SQL Server is briefly down. Separate "the process is alive" from "it can serve traffic".
```csharp
using Microsoft.AspNetCore.Diagnostics.HealthChecks;

builder.Services.AddHealthChecks()
    .AddDbContextCheck<TodoContext>("database", tags: ["ready"]);

app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false                                  // run no checks: just "the app answers"
});

app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")       // database check only
});
```
```text
Database up:
GET /health/live   -> 200 Healthy
GET /health/ready  -> 200 Healthy

Database down:
GET /health/live   -> 200 Healthy      (do not restart the container)
GET /health/ready  -> 503 Unhealthy    (remove the instance from the load balancer)
```
**Why it matters:** in Kubernetes or Azure Container Apps, point the liveness probe at `/health/live` and the readiness probe at `/health/ready`. A restart does not fix a database outage, but pulling the instance out of rotation avoids user-facing errors.

### Practice
1. Why does `.Select(x => _mapper.Map<TodoItemDto>(x))` inside an EF Core query fail, and how do you fix it?
   **Answer:** EF cannot translate a method call into SQL. Project with `.Select(t => new TodoItemDto(t.Id, t.Name, t.IsComplete))`, or use AutoMapper's `ProjectTo<TodoItemDto>(config)`.
2. Call version 2.0 of the API with the header reader configured in the note.
   **Answer:** `curl -H "x-api-version: 2.0" https://localhost:5001/api/todos`. With `AssumeDefaultVersionWhenUnspecified = true`, a request without the header or URL segment gets version 1.0.
3. A client sends `pageSize=0`. What does `Math.Clamp(pageSize, 1, 50)` return, and why is that better than rejecting?
   **Answer:** 1. The API stays predictable for bad input without throwing, and the cap (50) protects the database from huge pages.
<!-- examples:end -->
