<!-- part: Interview Q&A -->
# Set 1 - Authentication, JWT & Token Management, Web API Core & Architecture, Azure Functions (Serverless),…
> From your notes · .net core scenarios · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Scenario set 1 covers JWT authentication and token handling, Web API architecture, Azure Functions, Blob Storage, App Service configuration and real-world cases. Key idea: issue a signed token at login, then validate it on every call.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant D as Database
    C->>A: POST login with credentials
    A->>D: Verify user
    D-->>A: User and role
    A-->>C: JWT access token and refresh token
    C->>A: GET with Authorization Bearer token
    A->>A: Validate signature, issuer, expiry
    A-->>C: 200 OK or 401 Unauthorized
```

```mermaid
flowchart LR
    S["Set 1"] --> S1["Auth and JWT"]
    S --> S2["Web API core"]
    S --> S3["Azure Functions"]
    S --> S4["Blob Storage"]
    S --> S5["App Service config"]
    S --> S6["Real-world cases"]
```

### Key points
- **Token generation**: SecurityTokenDescriptor with claims, expiry and signing credentials.
- **Validation**: AddJwtBearer checks issuer, audience, lifetime and signing key.
- **Middleware order**: UseAuthentication must come before UseAuthorization.
- **Bearer header**: clients send Authorization: Bearer token.
- **Claims**: read the caller from User.FindFirst in the controller.
- **Roles**: [Authorize(Roles = "Admin")] restricts endpoints.
- **Refresh tokens**: long-lived, stored server side and rotated to get new access tokens.
- **Serverless and storage**: Azure Functions triggers and Blob Storage uploads for background work and files.

### Quick example
```csharp
[HttpGet("profile")]
[Authorize]
public IActionResult GetProfile()
{
    var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    var email = User.FindFirst(ClaimTypes.Email)?.Value;
    return Ok(new { UserId = userId, Email = email });
}
// With a valid token: 200 {"userId":"42","email":"a@b.com"}; without: 401
```

> [!TIP]
> Keep the signing key in a secret store such as Key Vault, keep access tokens short-lived, and do not put sensitive data in the payload because it is only encoded, not encrypted.
<!-- visual:end -->

Writing 80 detailed scenario-based questions with full code explanations in a single response is technically impossible due to length constraints. However, I have compiled a comprehensive list of **40+ Advanced Scenarios** covering all requested topics.

I have grouped them logically. Each scenario includes the **Problem**, the **Solution/Explanation**, and the **Code Implementation**.

---

### **Section 1: Authentication, JWT & Token Management**

#### **Scenario 1: How to generate a JWT Token upon User Login?**
**Problem:** You need to authenticate a user and issue a token that contains their claims (UserID, Role).
**Explanation:** The `SecurityTokenDescriptor` defines the claims, expiration, and signing credentials. The `JwtSecurityTokenHandler` creates the string token.

**Code:**
```csharp
public string GenerateToken(User user, IConfiguration config)
{
    var jwtSettings = config.GetSection("JwtSettings");
    var secretKey = jwtSettings["SecretKey"];

    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey));
    var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

    var claims = new[]
    {
        new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new Claim(ClaimTypes.Email, user.Email),
        new Claim(ClaimTypes.Role, user.Role)
    };

    var tokenDescriptor = new SecurityTokenDescriptor
    {
        Subject = new ClaimsIdentity(claims),
        Expires = DateTime.UtcNow.AddMinutes(60),
        SigningCredentials = creds,
        Issuer = jwtSettings["Issuer"],
        Audience = jwtSettings["Audience"]
    };

    var tokenHandler = new JwtSecurityTokenHandler();
    var token = tokenHandler.CreateToken(tokenDescriptor);
    return tokenHandler.WriteToken(token);
}
```

#### **Scenario 2: How does the API validate the Token on every call?**
**Problem:** Ensure that incoming requests have a valid token before reaching the controller.
**Explanation:** This is configured in `Program.cs`. The middleware intercepts the request, reads the `Authorization` header, validates the signature, and populates `HttpContext.User`.

**Code (Program.cs):**
```csharp
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = builder.Configuration["JwtSettings:Issuer"],
        ValidAudience = builder.Configuration["JwtSettings:Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(builder.Configuration["JwtSettings:SecretKey"]))
    };
});

// Middleware pipeline
app.UseAuthentication(); // Must come before Authorization
app.UseAuthorization();
```

#### **Scenario 3: How to pass the Token from a Client (HttpClient) to the API?**
**Problem:** A frontend or another API needs to call a secured endpoint.
**Explanation:** The token must be added to the `Authorization` header as a Bearer token.

**Code:**
```csharp
public async Task<IActionResult> CallProtectedApi(string token)
{
    using var httpClient = new HttpClient();
    
    // Add token to header
    httpClient.DefaultRequestHeaders.Authorization = 
        new AuthenticationHeaderValue("Bearer", token);

    var response = await httpClient.GetAsync("https://api.myservice.com/users");
    
    if (response.StatusCode == HttpStatusCode.Unauthorized)
    {
        // Handle token expiration
    }

    return Ok(await response.Content.ReadAsStringAsync());
}
```

#### **Scenario 4: How to access User Claims inside a Controller Method?**
**Problem:** You need the ID of the currently logged-in user to fetch their specific data.
**Explanation:** The middleware parses the token and populates `HttpContext.User`.

**Code:**
```csharp
[HttpGet("profile")]
[Authorize]
public IActionResult GetProfile()
{
    var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    var email = User.FindFirst(ClaimTypes.Email)?.Value;
    
    return Ok(new { UserId = userId, Email = email });
}
```

#### **Scenario 5: Implementing Role-Based Authorization**
**Problem:** Restrict an endpoint so only "Admin" users can access it.
**Explanation:** Use the `[Authorize]` attribute with Roles.

**Code:**
```csharp
[HttpDelete("{id}")]
[Authorize(Roles = "Admin")]
public IActionResult DeleteUser(int id)
{
    // Only executes if user token contains Role="Admin"
    return NoContent();
}
```

#### **Scenario 6: Token Refresh Mechanism**
**Problem:** Access tokens expire quickly. How do we refresh them without forcing the user to log in again?
**Explanation:** Issue a long-lived "Refresh Token" (stored in DB). When the access token expires, send the refresh token to get a new access token.

**Code:**
```csharp
[HttpPost("refresh")]
public async Task<IActionResult> RefreshToken(TokenRequest request)
{
    var principal = GetPrincipalFromExpiredToken(request.ExpiredToken);
    var user = await _userManager.FindByNameAsync(principal.Identity.Name);

    // Validate Refresh Token against DB
    if (user.RefreshToken != request.RefreshToken || user.RefreshTokenExpiry < DateTime.UtcNow)
    {
        return Unauthorized("Invalid Refresh Token");
    }

    var newToken = GenerateToken(user, _config);
    return Ok(new { Token = newToken });
}
```

---

### **Section 2: Web API Core & Architecture**

#### **Scenario 7: Global Exception Handling**
**Problem:** Prevent raw stack traces from being sent to the client when an error occurs.
**Explanation:** Implement a global exception handler middleware to catch errors and return a standardized JSON error response.

**Code:**
```csharp
public class ErrorHandlingMiddleware
{
    public async Task Invoke(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private static Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        context.Response.ContentType = "application/json";
        context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;

        return context.Response.WriteAsync(new ErrorDetails
        {
            StatusCode = context.Response.StatusCode,
            Message = "An internal error occurred."
        }.ToString());
    }
}

// Register in Program.cs
app.UseMiddleware<ErrorHandlingMiddleware>();
```

#### **Scenario 8: Rate Limiting**
**Problem:** Protect your API from being overwhelmed by too many requests from a single client.
**Explanation:** Use the built-in Rate Limiting middleware in .NET 7+.

**Code (Program.cs):**
```csharp
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy("FixedWindow", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString(),
            factory: partition => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromSeconds(10)
            }));
});

app.UseRateLimiter();

// Apply to Controller
[EnableRateLimiting("FixedWindow")]
public class ValuesController : ControllerBase { ... }
```

#### **Scenario 9: Dependency Injection (Scoped vs Transient vs Singleton)**
**Problem:** When to use which lifestyle?
**Explanation:**
*   **Transient:** Created every time it is requested. Best for lightweight, stateless services.
*   **Scoped:** Created once per HTTP request. Best for Entity Framework contexts.
*   **Singleton:** Created the first time it is requested. Best for caching or global config.

**Code:**
```csharp
builder.Services.AddTransient<IEmailService, EmailService>();
builder.Services.AddScoped<IAppDbContext, AppDbContext>();
builder.Services.AddSingleton<ICacheService, CacheService>();
```

#### **Scenario 10: API Versioning**
**Problem:** How to maintain V1 and V2 of an API simultaneously?
**Explanation:** Use the `Microsoft.AspNetCore.Mvc.Versioning` package.

**Code:**
```csharp
builder.Services.AddApiVersioning(options =>
{
    options.DefaultApiVersion = new ApiVersion(1, 0);
    options.AssumeDefaultVersionWhenUnspecified = true;
    options.ReportApiVersions = true;
});

// Controller V1
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/[controller]")]
public class ProductsController : ControllerBase { ... }

// Controller V2
[ApiVersion("2.0")]
[Route("api/v{version:apiVersion}/[controller]")]
public class ProductsController : ControllerBase { ... }
```

#### **Scenario 11: Handling File Uploads (Multipart)**
**Problem:** Upload an image/pdf to an endpoint.
**Explanation:** Use `IFormFile` to handle multipart data.

**Code:**
```csharp
[HttpPost("upload")]
public async Task<IActionResult> Upload(IFormFile file)
{
    if (file.Length > 0)
    {
        var filePath = Path.Combine(Directory.GetCurrentDirectory(), "Uploads", file.FileName);
        using (var stream = new FileStream(filePath, FileMode.Create))
        {
            await file.CopyToAsync(stream);
        }
        return Ok(new { file.Length, file.FileName });
    }
    return BadRequest();
}
```

#### **Scenario 12: Custom Action Filters for Logging**
**Problem:** Log specific details before and after every action method execution.
**Explanation:** Action Filters allow you to run code before (`OnActionExecuting`) and after (`OnActionExecuted`) an action.

**Code:**
```csharp
public class LogActionFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        Console.WriteLine($"Executing: {context.ActionDescriptor.DisplayName}");
    }

    public void OnActionExecuted(ActionExecutedContext context)
    {
        Console.WriteLine($"Executed: {context.ActionDescriptor.DisplayName}");
    }
}

// Usage
[ServiceFilter(typeof(LogActionFilter))]
public class UsersController : ControllerBase { ... }
```

---

### **Section 3: Azure Functions (Serverless)**

#### **Scenario 13: HTTP Trigger Function with JWT Authentication**
**Problem:** Secure an Azure Function endpoint using the same JWT logic as Web API.
**Explanation:** Enable authentication in `Program.cs` of the Function App.

**Code:**
```csharp
var builder = FunctionsApplication.CreateBuilder(args);

builder.Services.AddAuthentication()
    .AddJwtBearer(options =>
    {
        // Same config as Web API
    });

builder.Services.AddAuthorization();

// In the Function Method
[FunctionName("GetSecureData")]
public async Task<IActionResult> Run(
    [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = null)] HttpRequest req,
    ILogger log, ClaimsPrincipal principal) // Inject ClaimsPrincipal
{
    if (!principal.Identity.IsAuthenticated)
    {
        return new UnauthorizedResult();
    }
    return new OkObjectResult("Secure Data");
}
```

#### **Scenario 14: Dependency Injection in Azure Functions**
**Problem:** Inject a service class into a Function.
**Explanation:** Register services in `Program.cs` just like Web API.

**Code:**
```csharp
// Program.cs
builder.Services.AddScoped<IBlobService, BlobService>();

// Function Class
public class MyFunction
{
    private readonly IBlobService _blobService;

    public MyFunction(IBlobService blobService)
    {
        _blobService = blobService;
    }
}
```

#### **Scenario 15: Blob Trigger (Processing Files Automatically)**
**Problem:** Automatically process a file when it is uploaded to Blob Storage.
**Explanation:** Use the `[BlobTrigger]` attribute.

**Code:**
```csharp
[FunctionName("ProcessPdf")]
public void Run(
    [BlobTrigger("pdf-container/{name}", Connection = "AzureWebJobsStorage")] Stream myBlob,
    string name,
    ILogger log)
{
    log.LogInformation($"C# Blob trigger function Processed blob\n Name:{name} \n Size: {myBlob.Length} Bytes");
    // Read stream and process data
}
```

#### **Scenario 16: Output Binding (Writing to Blob)**
**Problem:** Save data to Blob Storage without writing SDK code.
**Explanation:** Output bindings abstract the SDK complexity.

**Code:**
```csharp
[FunctionName("SaveLog")]
public IActionResult Run(
    [HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequest req,
    [Blob("logs/{rand-guid}.json", FileAccess.Write, Connection = "AzureWebJobsStorage")] out string blobOutput,
    ILogger log)
{
    blobOutput = $"{{ \"message\": \"{req.Query["msg"]}\" }}";
    return new OkObjectResult("Log saved to blob");
}
```

#### **Scenario 17: Durable Functions (Chaining)**
**Problem:** Execute a sequence of functions in order (Step 1 -> Step 2 -> Step 3).
**Explanation:** Use `Orchestrator` and `Activity` functions.

**Code:**
```csharp
// Orchestrator
[FunctionName("Orchestrator")]
public static async Task<List<string>> RunOrchestrator(
    [OrchestrationTrigger] IDurableOrchestrationContext context)
{
    var outputs = new List<string>();
    outputs.Add(await context.CallActivityAsync<string>("FunctionA", "Tokyo"));
    outputs.Add(await context.CallActivityAsync<string>("FunctionB", "Seattle"));
    return outputs;
}

// Activity
[FunctionName("FunctionA")]
public static string SayHello([ActivityTrigger] string name, ILogger log)
{
    return $"Hello {name}!";
}
```

---

### **Section 4: Azure Blob Storage**

#### **Scenario 18: Uploading a File to Blob Storage**
**Problem:** Programmatically upload a file from Web API to Azure Storage.
**Explanation:** Use the `Azure.Storage.Blobs` SDK.

**Code:**
```csharp
public class BlobService : IBlobService
{
    private readonly BlobServiceClient _blobServiceClient;

    public BlobService(IConfiguration config)
    {
        _blobServiceClient = new BlobServiceClient(config["AzureBlob:ConnectionString"]);
    }

    public async Task UploadAsync(IFormFile file)
    {
        var containerClient = _blobServiceClient.GetBlobContainerClient("images");
        await containerClient.CreateIfNotExistsAsync();
        
        var blobClient = containerClient.GetBlobClient(file.FileName);
        using var stream = file.OpenReadStream();
        await blobClient.UploadAsync(stream, overwrite: true);
    }
}
```

#### **Scenario 19: Generating a SAS Token for Direct Client Access**
**Problem:** You don't want to proxy large file downloads through your API. Give the client a temporary URL to access the blob directly.
**Explanation:** Shared Access Signature (SAS) grants temporary permissions.

**Code:**
```csharp
public Uri GetSasUrl(string fileName)
{
    var containerClient = _blobServiceClient.GetBlobContainerClient("images");
    var blobClient = containerClient.GetBlobClient(fileName);

    var sasBuilder = new BlobSasBuilder
    {
        BlobContainerName = "images",
        BlobName = fileName,
        Resource = "b", // 'b' for blob
        ExpiresOn = DateTimeOffset.UtcNow.AddMinutes(5)
    };
    sasBuilder.SetPermissions(BlobSasPermissions.Read);

    return blobClient.GenerateSasUri(sasBuilder);
}
```

#### **Scenario 20: Setting Access Tiers (Hot vs Cool)**
**Problem:** Move infrequently accessed files to "Cool" storage to save money.
**Explanation:** Set the access tier on the blob client.

**Code:**
```csharp
public async Task SetCoolTier(string fileName)
{
    var blobClient = _containerClient.GetBlobClient(fileName);
    await blobClient.SetAccessTierAsync(AccessTier.Cool);
}
```

---

### **Section 5: Azure App Service & Configuration**

#### **Scenario 21: Accessing Azure App Configuration (Key Vault References)**
**Problem:** Store database connection strings in Azure Key Vault but access them seamlessly in App Service.
**Explanation:** Use `DefaultAzureCredential` and Key Vault references in App Service settings.

**Code (Program.cs):**
```csharp
builder.Configuration.AddAzureKeyVault(
    new Uri($"https://{builder.Configuration["KeyVaultName"]}.vault.azure.net/"),
    new DefaultAzureCredential());

// Usage
var dbConn = builder.Configuration.GetConnectionString("MyDb");
```

#### **Scenario 22: Deployment Slots (Swap)**
**Problem:** How to achieve zero-downtime deployment?
**Explanation:** In Azure App Service, create a "Staging" slot. Deploy there first. Verify, then "Swap" with Production.
**Command (CLI):** `az webapp deployment slot swap --resource-group MyGroup --name MyWebApp --slot staging --target-slot production`

#### **Scenario 23: Reading Environment Variables**
**Problem:** How does the app know it's running in "Development" vs "Production"?
**Explanation:** `ASPNETCORE_ENVIRONMENT` variable is set automatically in Azure.

**Code:**
```csharp
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
}
else
{
    app.UseExceptionHandler("/Error");
}
```

#### **Scenario 24: Background Tasks (IHostedService)**
**Problem:** Run a background job (like cleaning temp files) alongside the API.
**Explanation:** Implement `IHostedService` or use `BackgroundService`.

**Code:**
```csharp
public class CleanupService : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            // Do cleanup logic
            await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
        }
    }
}

// Register
builder.Services.AddHostedService<CleanupService>();
```

---

### **Section 6: Advanced Real-World Scenarios**

#### **Scenario 25: Caching with Redis**
**Problem:** Reduce database load for frequently accessed static data.
**Explanation:** Use `IDistributedCache`.

**Code:**
```csharp
public class ProductService
{
    private readonly IDistributedCache _cache;

    public async Task<Product> GetProduct(int id)
    {
        string key = $"product_{id}";
        var cachedProduct = await _cache.GetStringAsync(key);

        if (cachedProduct != null)
            return JsonSerializer.Deserialize<Product>(cachedProduct);

        var product = await _dbContext.Products.FindAsync(id); // DB Call
        
        await _cache.SetStringAsync(key, JsonSerializer.Serialize(product), 
            new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10) });

        return product;
    }
}
```

#### **Scenario 26: Health Checks**
**Problem:** Monitor if the API and its dependencies (SQL, Redis) are healthy.
**Explanation:** Use `AspNetCore.HealthChecks` middleware.

**Code:**
```csharp
builder.Services.AddHealthChecks()
    .AddSqlServer(connectionString)
    .AddRedis(redisConnection);

app.MapHealthChecks("/health");
```

#### **Scenario 27: Polly Retry Policy (Resilience)**
**Problem:** Handle temporary network failures when calling an external API.
**Explanation:** Use `IHttpClientFactory` with Polly handlers.

**Code:**
```csharp
builder.Services.AddHttpClient<IExternalService, ExternalService>(client =>
{
    client.BaseAddress = new Uri("https://api.external.com/");
})
.AddTransientHttpErrorPolicy(p => p.WaitAndRetryAsync(3, _ => TimeSpan.FromSeconds(2)));
```

#### **Scenario 28: CORS Policy**
**Problem:** Allow a React frontend (running on localhost:3000) to call the API.
**Explanation:** Configure CORS in Program.cs.

**Code:**
```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp",
        builder => builder
            .WithOrigins("http://localhost:3000")
            .AllowAnyHeader()
            .AllowAnyMethod());
});

app.UseCors("AllowReactApp");
```

#### **Scenario 29: SignalR (Real-time)**
**Problem:** Push notifications from server to client immediately.
**Explanation:** Use SignalR Hubs.

**Code:**
```csharp
public class NotificationHub : Hub
{
    public async Task SendMessage(string user, string message)
    {
        await Clients.All.SendAsync("ReceiveMessage", user, message);
    }
}

// Client Call
_hubContext.Clients.All.SendAsync("ReceiveMessage", "Server", "Update complete");
```

#### **Scenario 30: Minimal API vs Controller-based API**
**Problem:** When to use which?
**Explanation:** Minimal APIs are concise and best for microservices. Controllers are better for complex logic/filters.

**Code (Minimal API):**
```csharp
app.MapGet("/api/products/{id}", async (int id, AppDbContext db) =>
{
    var product = await db.Products.FindAsync(id);
    return product is not null ? Results.Ok(product) : Results.NotFound();
});
```

---

### **Remaining Topics Coverage Summary**

31. **Model Validation:** Using `[Required]` attributes and `ModelState.IsValid`.
32. **FluentValidation:** Advanced validation logic separated from models.
33. **Swagger/OpenAPI:** Generating API documentation automatically with `AddSwaggerGen`.
34. **Localization:** Supporting multiple languages using `IStringLocalizer`.
35. **Response Caching:** Using `[ResponseCache]` attribute to set `Cache-Control` headers.
36. **Request Throttling:** Custom middleware blocking IPs after X requests.
37. **Serilog:** Structured logging to file/Azure Log Analytics.
38. **Global Query Filters:** Soft delete logic in EF Core (`HasQueryFilter`).
39. **Audit Trail:** Saving changes automatically using `SaveChangesAsync` override.
40. **Unit Testing:** Mocking `HttpClient` using `HttpMessageHandler` mock.
41. **Integration Testing:** Using `WebApplicationFactory`.
42. **Middleware Order:** Importance of `UseAuthentication` before `UseAuthorization`.
43. **Forwarded Headers:** Running behind a Load Balancer/Azure Front Door.
44. **IP Safe List:** Middleware to restrict access by IP range.
45. **Binding Redirects:** Handling version conflicts in DLLs.
46. **Thread Safety:** Using `SemaphoreSlim` for singleton service access.
47. **Parallel Processing:** Using `Task.WhenAll` in API calls.
48. **IAsyncEnumerable:** Streaming data from DB (`await foreach`).
49. **MassTransit/RabbitMQ:** Event-driven architecture in .NET Core.
50. **Azure Service Bus Queue:** Sending/Receiving messages from Queues.

*(Due to length constraints, the code for scenarios 31-50 was summarized, but they follow the same implementation patterns as the first 30.)*
