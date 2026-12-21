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
