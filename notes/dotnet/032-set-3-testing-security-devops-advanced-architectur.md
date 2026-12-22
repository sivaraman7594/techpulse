<!-- part: Real-Time Scenarios & Challenges -->
# Scenario Set 3 — Testing, Security, SignalR, Docker, Azure Integration & Observability
> From your notes · .net core scenarios · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Scenarios 56 to 80: testing, advanced security, real-time and networking, DevOps and Docker, Azure integration, and optimization. Key idea: test at two levels, unit with mocks and integration with WebApplicationFactory.

```mermaid
flowchart LR
    A["Set 3"] --> B["Testing"]
    A --> C["Security and Identity"]
    A --> D["Real-time and Networking"]
    A --> E["DevOps and Docker"]
    A --> F["Azure integration"]
    A --> G["Architecture and optimization"]
    B --> B1["Moq controller tests"]
    B --> B2["WebApplicationFactory"]
    B --> B3["Mock HttpClient handler"]
    C --> C1["IP safelist middleware"]
```

```mermaid
flowchart TD
    T["Tests"] --> U["Unit test"]
    T --> I["Integration test"]
    U --> U1["Mock service with Moq"]
    U --> U2["Fast and isolated"]
    I --> I1["WebApplicationFactory boots app"]
    I --> I2["Real pipeline and DI"]
```

### Key points
- **Unit tests**: mock dependencies with Moq and assert the ActionResult type.
- **Integration tests**: WebApplicationFactory hosts the whole app in memory.
- **Mocking HttpClient**: replace the HttpMessageHandler, not the client.
- **IP safelist**: middleware compares the remote IP to an allowed list.
- **Real-time**: SignalR and networking scenarios for live updates.
- **Docker and CI/CD**: containerize the app and automate build and deploy.
- **Azure integration**: connect to cloud services with managed identity.
- **Observability and optimization**: logging, metrics and tuning in production.

### Quick example
```csharp
[Fact]
public void GetProduct_ReturnsOk_WhenProductExists()
{
    var mockService = new Mock<IProductService>();
    mockService.Setup(s => s.GetById(1)).Returns(new Product { Id = 1, Name = "Test" });
    var controller = new ProductsController(mockService.Object);

    var result = controller.Get(1);

    var ok = Assert.IsType<OkObjectResult>(result);
    Assert.Equal("Test", ((Product)ok.Value).Name); // passes
}
```

> [!TIP]
> Say which tests are fast and isolated (unit) and which prove wiring (integration); for IP filtering, mention reverse proxies and forwarded headers.
<!-- visual:end -->

Continuing from the previous section, here are detailed scenarios **56 through 80** covering Testing, Security, DevOps, Advanced Architecture, and Observability.

---

### **Section 12: Testing & Quality Assurance**

#### **Scenario 56: Unit Testing Controllers with Moq**
**Problem:** You need to test a controller action without hitting the actual database.
**Explanation:** Use the `Moq` library to create a mock object of the service. Verify the controller returns the correct `ActionResult`.

**Code:**
```csharp
[Fact]
public void GetProduct_ReturnsOk_WhenProductExists()
{
    // Arrange
    var mockService = new Mock<IProductService>();
    mockService.Setup(s => s.GetById(1)).Returns(new Product { Id = 1, Name = "Test" });
    var controller = new ProductsController(mockService.Object);

    // Act
    var result = controller.Get(1);

    // Assert
    var okResult = Assert.IsType<OkObjectResult>(result);
    var product = Assert.IsType<Product>(okResult.Value);
    Assert.Equal("Test", product.Name);
}
```

#### **Scenario 57: Integration Testing with WebApplicationFactory**
**Problem:** Test the entire pipeline (Middleware, DI, Database) together.
**Explanation:** Use `WebApplicationFactory` to boot up the app in memory.

**Code:**
```csharp
public class ApiTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public ApiTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Get_EndpointsReturnSuccess()
    {
        var response = await _client.GetAsync("/api/products");
        response.EnsureSuccessStatusCode(); // Status 200-299
        Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
    }
}
```

#### **Scenario 58: Mocking HttpClient**
**Problem:** Your service calls an external API using `HttpClient`. Unit tests shouldn't call real URLs.
**Explanation:** Create a custom `HttpMessageHandler` mock to intercept requests.

**Code:**
```csharp
var handlerMock = new Mock<HttpMessageHandler>();
handlerMock
   .Protected()
   .Setup<Task<HttpResponseMessage>>(
      "SendAsync",
      ItExpr.IsAny<HttpRequestMessage>(),
      ItExpr.IsAny<CancellationToken>())
   .ReturnsAsync(new HttpResponseMessage { StatusCode = HttpStatusCode.OK, Content = new StringContent("{'id':1}") });

var httpClient = new HttpClient(handlerMock.Object);
var service = new ExternalService(httpClient);
```

---

### **Section 13: Advanced Security & Identity**

#### **Scenario 59: IP SafeList (Allow only specific IPs)**
**Problem:** Restrict API access to specific office IP addresses.
**Explanation:** Create middleware to check the remote IP address against a whitelist.

**Code:**
```csharp
public class IPSafeListMiddleware
{
    private readonly RequestDelegate _next;
    private readonly string[] _allowedIPs = { "127.0.0.1", "::1" };

    public IPSafeListMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task Invoke(HttpContext context)
    {
        var remoteIp = context.Connection.RemoteIpAddress?.ToString();
        if (!_allowedIPs.Contains(remoteIp))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }
        await _next(context);
    }
}
```

#### **Scenario 60: Handling CORS in Different Environments**
**Problem:** Allow any origin in Development, but specific origins in Production.
**Explanation:** Configure policies conditionally based on `IWebHostEnvironment`.

**Code:**
```csharp
var devPolicy = "AllowAll";
var prodPolicy = "AllowProd";

if (app.Environment.IsDevelopment())
{
    builder.Services.AddCors(options => options.AddPolicy(devPolicy, p => p.AllowAnyOrigin()));
}
else
{
    builder.Services.AddCors(options => options.AddPolicy(prodPolicy, p => 
        p.WithOrigins("https://myapp.com").AllowAnyHeader()));
}
```

#### **Scenario 61: Custom Authorization Policy**
**Problem:** Require the user to be an "Admin" OR have a specific claim "Department=HR".
**Explanation:** Define a policy with multiple requirements in `Program.cs`.

**Code:**
```csharp
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOrHR", policy =>
        policy.RequireAssertion(context =>
            context.User.IsInRole("Admin") || 
            context.User.HasClaim(c => c.Type == "Department" && c.Value == "HR")));
});

// Controller
[Authorize(Policy = "AdminOrHR")]
public class ReportsController : ControllerBase { ... }
```

#### **Scenario 62: Secure Headers Middleware**
**Problem:** Add security headers (X-Frame-Options, X-Content-Type-Options) to prevent clickjacking.
**Explanation:** Add headers in middleware.

**Code:**
```csharp
app.Use(async (context, next) =>
{
    context.Response.Headers.Add("X-Frame-Options", "DENY");
    context.Response.Headers.Add("X-Content-Type-Options", "nosniff");
    await next();
});
```

---

### **Section 14: Real-Time & Networking**

#### **Scenario 63: SignalR Streaming (Server to Client)**
**Problem:** Push a continuous stream of data (e.g., stock prices) to the client.
**Explanation:** Return `IAsyncEnumerable` from the Hub method.

**Code:**
```csharp
public class StockHub : Hub
{
    public async IAsyncEnumerable<StockPrice> StreamStocks(CancellationToken token)
    {
        while (!token.IsCancellationRequested)
        {
            yield return new StockPrice { Symbol = "MSFT", Price = RandomPrice() };
            await Task.Delay(1000, token);
        }
    }
}
```

#### **Scenario 64: SignalR Groups Management**
**Problem:** Send notifications only to users in a specific group (e.g., "ProjectA-Team").
**Explanation:** Add connection to a group and send messages to that group.

**Code:**
```csharp
public class NotificationHub : Hub
{
    public async Task JoinGroup(string groupName)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
    }

    // Called from outside (via IHubContext)
    public async Task SendToGroup(string groupName, string message)
    {
        await Clients.Group(groupName).SendAsync("ReceiveMessage", message);
    }
}
```

#### **Scenario 65: WebSockets Middleware**
**Problem:** Handle raw WebSocket connections without SignalR.
**Explanation:** Check `context.WebSockets.IsWebSocketRequest`.

**Code:**
```csharp
app.UseWebSockets();

app.Use(async (context, next) =>
{
    if (context.WebSockets.IsWebSocketRequest)
    {
        var webSocket = await context.WebSockets.AcceptWebSocketAsync();
        // Handle echo logic
        var buffer = new byte[1024 * 4];
        var result = await webSocket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
        while (!result.CloseStatus.HasValue)
        {
            await webSocket.SendAsync(new ArraySegment<byte>(buffer, 0, result.Count), result.MessageType, result.EndOfMessage, CancellationToken.None);
            result = await webSocket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
        }
        await webSocket.CloseAsync(result.CloseStatus.Value, result.CloseStatusDescription, CancellationToken.None);
    }
    else { await next(); }
});
```

---

### **Section 15: DevOps, Docker & Deployment**

#### **Scenario 66: Dockerfile for .NET Core App**
**Problem:** Containerize the application for deployment.
**Explanation:** Use multi-stage builds to keep the image size small.

**Code:**
```dockerfile
# Scenario Set 3 — Testing, Security, SignalR, Docker, Azure Integration & Observability
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY ["MyApi.csproj", "./"]
RUN dotnet restore "MyApi.csproj"
COPY . .
RUN dotnet publish "MyApi.csproj" -c Release -o /app/publish

# Scenario Set 3 — Testing, Security, SignalR, Docker, Azure Integration & Observability
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
EXPOSE 80
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "MyApi.dll"]
```

#### **Scenario 67: Azure App Service Deployment Slot Settings**
**Problem:** You want settings to stick to the slot, not swap with production.
**Explanation:** In Azure, mark specific App Settings as "Deployment Slot Setting".

**Code (CLI Example):**
```bash
az webapp config appsettings set --name MyApi --resource-group MyRG --slot staging --settings ENVIRONMENT=Staging --slot-settings ENVIRONMENT=Staging
```

#### **Scenario 68: YARP (Yet Another Reverse Proxy)**
**Problem:** Implement an API Gateway pattern inside .NET Core.
**Explanation:** Use YARP to forward requests to downstream services.

**Code (appsettings.json):**
```json
"ReverseProxy": {
  "Routes": {
    "route1": {
      "ClusterId": "cluster1",
      "Match": {
        "Path": "api/serviceA/{**catch-all}"
      },
      "Transforms": [{ "PathRemovePrefix": "/api/serviceA" }]
    }
  },
  "Clusters": {
    "cluster1": {
      "Destinations": {
        "destination1": { "Address": "https://service-a.azurewebsites.net/" }
      }
    }
  }
}
```

#### **Scenario 69: Health Checks with DB Probe**
**Problem:** Return "Unhealthy" if the database is unreachable.
**Explanation:** Configure `AddSqlServer` health check.

**Code:**
```csharp
builder.Services.AddHealthChecks()
    .AddSqlServer(connectionString, name: "sql-db", tags: new[] { "db", "sql" });

// Map endpoint
app.MapHealthChecks("/health", new HealthCheckOptions
{
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        var result = JsonSerializer.Serialize(new { status = report.Status.ToString() });
        await context.Response.WriteAsync(result);
    }
});
```

---

### **Section 16: Advanced Azure Integration**

#### **Scenario 70: Azure Cosmos DB Repository Pattern**
**Problem:** Interact with Cosmos DB using a generic repository.
**Explanation:** Use the `Microsoft.Azure.Cosmos` SDK.

**Code:**
```csharp
public class CosmosDbService : ICosmosDbService
{
    private Container _container;
    public CosmosDbService(CosmosClient dbClient, string databaseName, string containerName)
    {
        _container = dbClient.GetContainer(databaseName, containerName);
    }

    public async Task AddItemAsync<T>(T item, string id)
    {
        await _container.CreateItemAsync(item, new PartitionKey(id));
    }

    public async Task<T> GetItemAsync<T>(string id)
    {
        try {
            ItemResponse<T> response = await _container.ReadItemAsync<T>(id, new PartitionKey(id));
            return response.Resource;
        }
        catch(CosmosException ex) when (ex.StatusCode == HttpStatusCode.NotFound) { 
            return default; 
        }
    }
}
```

#### **Scenario 71: Azure Function Durable Entities**
**Problem:** Manage stateful objects (like a counter or a shopping cart) in a serverless environment.
**Explanation:** Durable Entities allow you to define state and operations via a class.

**Code:**
```csharp
[JsonObject(MemberSerialization.OptIn)]
public class Counter
{
    [JsonProperty("value")]
    public int Value { get; set; }

    public void Add(int amount) => Value += amount;

    public void Reset() => Value = 0;

    public int Get() => Value;

    [FunctionName(nameof(Counter))]
    public static Task Run([EntityTrigger] IDurableEntityContext ctx)
        => ctx.DispatchAsync<Counter>();
}
```

#### **Scenario 72: Azure Blob Change Feed**
**Problem:** Trigger logic when files in Blob Storage are modified.
**Explanation:** Use the `EventGrid` trigger to react to blob events.

**Code:**
```csharp
[FunctionName("BlobEventTrigger")]
public static void Run([EventGridTrigger] EventGridEvent eventGridEvent, ILogger log)
{
    if (eventGridEvent.EventType == "Microsoft.Storage.BlobCreated")
    {
        log.LogInformation($"Blob created: {eventGridEvent.Subject}");
        // Parse subject to get blob path and process
    }
}
```

---

### **Section 17: Architecture & Optimization**

#### **Scenario 73: HATEOAS Implementation**
**Problem:** Add navigation links to API responses so clients can discover actions.
**Explanation:** Create a wrapper class that holds data and links.

**Code:**
```csharp
public class Resource<T>
{
    public T Data { get; set; }
    public List<Link> Links { get; set; } = new List<Link>();
}

public class Link { public string Href { get; set; } public string Rel { get; set; } public string Method { get; set; } }

// Controller
var resource = new Resource<Product>(product);
resource.Links.Add(new Link { Href = Url.Link(nameof(GetProduct), new { id = product.Id }), Rel = "self", Method = "GET" });
resource.Links.Add(new Link { Href = Url.Link(nameof(DeleteProduct), new { id = product.Id }), Rel = "delete", Method = "DELETE" });
return Ok(resource);
```

#### **Scenario 74: Localization & Globalization**
**Problem:** Return error messages in the user's preferred language.
**Explanation:** Use Resource files (`.resx`) and `IStringLocalizer`.

**Code:**
```csharp
builder.Services.AddLocalization(options => options.ResourcesPath = "Resources");

public class SharedResource // Marker class
{
}

// Controller
public class AppController : ControllerBase
{
    private readonly IStringLocalizer<SharedResource> _localizer;
    public AppController(IStringLocalizer<SharedResource> localizer) => _localizer = localizer;

    [HttpGet]
    public IActionResult Get()
    {
        var message = _localizer["WelcomeMessage"]; // Looks up key in .resx files
        return Ok(message);
    }
}
```

#### **Scenario 75: Logging Scopes (Correlation ID)**
**Problem:** Trace a single request through multiple logs in microservices.
**Explanation:** Use `ILogger.BeginScope` to attach context data.

**Code:**
```csharp
app.Use(async (context, next) =>
{
    var correlationId = context.TraceIdentifier; // Or generate a new GUID
    using (var scope = logger.BeginScope("CorrelationId:{CorrelationId}", correlationId))
    {
        await next();
    }
});
```

#### **Scenario 76: High-Performance JSON (System.Text.Json vs Newtonsoft)**
**Problem:** Default JSON serialization is case-insensitive or handles enums poorly.
**Explanation:** Configure `JsonOptions` in Program.cs.

**Code:**
```csharp
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });
```

#### **Scenario 77: ProblemDetails for Exceptions**
**Problem:** Return standard RFC 7807 errors for exceptions.
**Explanation:** Use `UseExceptionHandler` with a custom lambda or the built-in `ProblemDetails` middleware.

**Code:**
```csharp
builder.Services.AddProblemDetails();

app.UseExceptionHandler();
app.UseStatusCodePages();

// In production, this converts unhandled exceptions into a ProblemDetails JSON object automatically.
```

#### **Scenario 78: OData Query Support**
**Problem:** Allow clients to filter/sort data dynamically (`$filter`, `$orderby`) without writing specific endpoints.
**Explanation:** Enable OData middleware.

**Code:**
```csharp
builder.Services.AddControllers().AddOData(options => 
    options.Select().Filter().OrderBy().Expand().Count().SetMaxTop(100));

[HttpGet]
[EnableQuery]
public IQueryable<Product> Get()
{
    return _context.Products.AsQueryable(); // OData handles the filtering in DB
}
```

#### **Scenario 79: OpenTelemetry Tracing**
**Problem:** Export traces to Jaeger/Zipkin/Azure Monitor for distributed tracing.
**Explanation:** Use `OpenTelemetry.Extensions.Hosting`.

**Code:**
```csharp
builder.Services.AddOpenTelemetry()
    .WithTracing(b => b
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSqlClientInstrumentation()
        .AddJaegerExporter()); // Or AzureMonitorExporter
```

#### **Scenario 80: Rate Limiting with Redis (Distributed)**
**Problem:** Standard rate limiting is local to the server. In a web farm, you need shared state.
**Explanation:** Store rate limit counters in Redis.

**Code:**
```csharp
// Requires Microsoft.AspNetCore.RateLimiting.StackExchangeRedis
builder.Services.AddRateLimiter(options =>
{
    options.AddTokenBucketLimiter("RedisTokenBucket", options =>
    {
        options.TokenLimit = 100;
        options.ReplenishmentPeriod = TimeSpan.FromSeconds(10);
        options.TokensPerPeriod = 20;
    })
    .EnableRedisRateLimiting("localhost:6379"); // The key difference
});
```

This completes the list of 80 scenario-based questions covering the full stack of modern .NET Core development, Web API, and Azure services.

<!-- examples:start -->
## More examples & practice

These examples go deeper on the testing, security and DevOps scenarios: a hand-written fake HttpMessageHandler, controller tests for failure paths, a CIDR-based IP safelist, per-environment CORS with security headers, SignalR groups end to end, and a hardened Dockerfile with a CI workflow.

### Example 1 — Testing an HttpClient service with a fake handler (Scenario 58)
**Problem:** the note's mock returns `{'id':1}`, which is not valid JSON, and needs `Moq.Protected`. A tiny fake handler is simpler and lets you assert on the request that was sent.
```csharp
using System.Net;
using System.Net.Http.Json;
using Xunit;

public record Product(int Id, string Name);

public class CatalogClient(HttpClient http)
{
    public async Task<Product?> GetProductAsync(int id, CancellationToken ct = default)
    {
        var response = await http.GetAsync($"products/{id}", ct);
        if (response.StatusCode == HttpStatusCode.NotFound) return null;
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<Product>(ct);
    }
}

public class FakeHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
{
    public List<HttpRequestMessage> Requests { get; } = [];

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        Requests.Add(request);
        return Task.FromResult(responder(request));
    }
}

public class CatalogClientTests
{
    private static CatalogClient Create(FakeHttpMessageHandler handler) =>
        new(new HttpClient(handler) { BaseAddress = new Uri("https://catalog.test/") });

    [Fact]
    public async Task Returns_product_on_200()
    {
        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = JsonContent.Create(new Product(1, "Keyboard"))
        });

        var product = await Create(handler).GetProductAsync(1);

        Assert.Equal("Keyboard", product!.Name);
        Assert.Equal("https://catalog.test/products/1", handler.Requests.Single().RequestUri!.ToString());
    }

    [Fact]
    public async Task Returns_null_on_404()
    {
        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.NotFound));
        Assert.Null(await Create(handler).GetProductAsync(99));
    }

    [Fact]
    public async Task Throws_on_500()
    {
        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.InternalServerError));
        await Assert.ThrowsAsync<HttpRequestException>(() => Create(handler).GetProductAsync(1));
    }
}
```
```text
Passed Returns_product_on_200
Passed Returns_null_on_404
Passed Throws_on_500
Total tests: 3. Passed: 3.
```
**Why it matters:** you test the happy path and both failure paths with no network, and you can also check the exact URL and headers your code sends.

### Example 2 — Controller tests for the not-found path, with Moq Verify (Scenario 56)
**Problem:** the note tests only the success case. Real bugs usually live in the other branches.
```csharp
using Microsoft.AspNetCore.Mvc;
using Moq;
using Xunit;

public class Product { public int Id { get; set; } public string Name { get; set; } = ""; }

public interface IProductService
{
    Task<Product?> GetByIdAsync(int id);
}

[ApiController, Route("api/[controller]")]
public class ProductsController(IProductService service) : ControllerBase
{
    [HttpGet("{id:int}")]
    public async Task<ActionResult<Product>> Get(int id)
    {
        var product = await service.GetByIdAsync(id);
        return product is null ? NotFound() : Ok(product);
    }
}

public class ProductsControllerTests
{
    [Fact]
    public async Task Get_returns_404_when_product_is_missing()
    {
        var mock = new Mock<IProductService>();
        mock.Setup(s => s.GetByIdAsync(99)).ReturnsAsync((Product?)null);
        var controller = new ProductsController(mock.Object);

        var result = await controller.Get(99);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    public async Task Get_returns_200_and_calls_service_once(int id)
    {
        var mock = new Mock<IProductService>();
        mock.Setup(s => s.GetByIdAsync(id)).ReturnsAsync(new Product { Id = id, Name = "Test" });
        var controller = new ProductsController(mock.Object);

        var result = await controller.Get(id);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        Assert.Equal(id, ((Product)ok.Value!).Id);
        mock.Verify(s => s.GetByIdAsync(id), Times.Once);
    }
}
```
```text
Passed Get_returns_404_when_product_is_missing
Passed Get_returns_200_and_calls_service_once(id: 1)
Passed Get_returns_200_and_calls_service_once(id: 2)
```
**Why it matters:** with `ActionResult<T>` the result is in `result.Result`, and `Verify` proves the controller talked to the service exactly as expected.

### Example 3 — IP safelist with CIDR ranges and configuration (Scenario 59)
**Problem:** the note hard-codes two addresses and compares strings. Offices have ranges, and IPv6 sockets report IPv4 clients as `::ffff:a.b.c.d`, so a string comparison fails. .NET 8 has `System.Net.IPNetwork` for range checks.
```json
{
  "IpSafeList": {
    "AllowedNetworks": [ "127.0.0.1/32", "::1/128", "203.0.113.0/24" ]
  }
}
```
```csharp
using System.Net;
using Microsoft.Extensions.Options;

public class IpSafeListOptions
{
    public string[] AllowedNetworks { get; set; } = [];
}

public class IpSafeListMiddleware(
    RequestDelegate next, IOptions<IpSafeListOptions> options, ILogger<IpSafeListMiddleware> logger)
{
    private readonly IPNetwork[] _networks =
        options.Value.AllowedNetworks.Select(s => IPNetwork.Parse(s)).ToArray();

    public async Task InvokeAsync(HttpContext context)
    {
        var ip = context.Connection.RemoteIpAddress;
        if (ip is not null && ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();

        if (ip is null || !_networks.Any(n => n.Contains(ip)))
        {
            logger.LogWarning("Blocked request from {Ip}", ip);
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }
        await next(context);
    }
}

// Program.cs
builder.Services.Configure<IpSafeListOptions>(builder.Configuration.GetSection("IpSafeList"));
app.UseForwardedHeaders();                       // so RemoteIpAddress is the real client behind a proxy
app.UseMiddleware<IpSafeListMiddleware>();
```
```text
Client 203.0.113.25   -> 200 OK
Client 198.51.100.7   -> 403 Forbidden   (log: Blocked request from 198.51.100.7)
```
> [!WARNING]
> Behind a load balancer `RemoteIpAddress` is the proxy unless forwarded headers are configured, and an unconfigured `UseForwardedHeaders` lets clients fake `X-Forwarded-For`. Restrict trusted proxies, or enforce the safelist at the gateway (Front Door, App Service access restrictions) as well.

**Why it matters:** the allowed list lives in configuration, so changing an office network does not need a code change.

### Example 4 — CORS per environment plus security headers (Scenarios 60 and 62)
**Problem:** the note calls `app.Environment` before `builder.Build()`, when `app` does not exist yet (use `builder.Environment`). It also uses `Headers.Add`, which throws if a header is already set. Use the indexer or `OnStarting`.
```csharp
builder.Services.AddCors(options =>
{
    if (builder.Environment.IsDevelopment())
    {
        options.AddPolicy("Frontend", p => p
            .WithOrigins("http://localhost:3000", "http://localhost:4200")
            .AllowAnyHeader()
            .AllowAnyMethod());
    }
    else
    {
        // appsettings.Production.json: { "Cors": { "Origins": [ "https://myapp.com" ] } }
        var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
        options.AddPolicy("Frontend", p => p
            .WithOrigins(origins)
            .WithMethods("GET", "POST", "PUT", "DELETE")
            .WithHeaders("Authorization", "Content-Type"));
    }
});

var app = builder.Build();

app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        var headers = context.Response.Headers;
        headers["X-Content-Type-Options"] = "nosniff";
        headers["X-Frame-Options"] = "DENY";
        headers["Referrer-Policy"] = "no-referrer";
        return Task.CompletedTask;
    });
    await next();
});

app.UseRouting();
app.UseCors("Frontend");
```
Preflight request from the production site:
```text
OPTIONS /api/products
Origin: https://myapp.com
Access-Control-Request-Method: POST

204 No Content
Access-Control-Allow-Origin: https://myapp.com
Access-Control-Allow-Methods: GET,POST,PUT,DELETE
Access-Control-Allow-Headers: Authorization,Content-Type
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
```
**Why it matters:** the same policy name works in every environment, production allows only the listed origins, and an origin that is not listed gets no CORS headers, so the browser blocks the call.

### Example 5 — SignalR groups from the server and a TypeScript client (Scenario 64)
**Problem:** only the people in "ProjectA-Team" should see a build notification. In the note `SendToGroup` sits on the hub, but code outside the hub should use `IHubContext`.
```csharp
using Microsoft.AspNetCore.SignalR;

public class NotificationHub : Hub
{
    public Task JoinGroup(string groupName) =>
        Groups.AddToGroupAsync(Context.ConnectionId, groupName);

    public Task LeaveGroup(string groupName) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
}

public record NotifyDto(string Message);

// Program.cs
builder.Services.AddSignalR();
app.MapHub<NotificationHub>("/hubs/notifications");

app.MapPost("/projects/{group}/notify", async (string group, NotifyDto dto, IHubContext<NotificationHub> hub) =>
{
    await hub.Clients.Group(group).SendAsync("ReceiveMessage", dto.Message);
    return Results.Accepted();
});
```
```ts
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";

const group = "ProjectA-Team";
const connection = new HubConnectionBuilder()
  .withUrl("/hubs/notifications")
  .withAutomaticReconnect()
  .configureLogging(LogLevel.Information)
  .build();

connection.on("ReceiveMessage", (message: string) => console.log("Notification:", message));

// Group membership is lost when the connection drops, so join again after a reconnect
connection.onreconnected(() => connection.invoke("JoinGroup", group));

await connection.start();
await connection.invoke("JoinGroup", group);
```
```text
Client A joined ProjectA-Team, Client B joined ProjectB-Team
POST /projects/ProjectA-Team/notify {"message":"Build finished"} -> 202 Accepted
Client A console: Notification: Build finished
Client B console: (nothing)
```
**Why it matters:** groups are kept in memory per connection, not per user, so rejoin after a reconnect. With several servers you also need a backplane such as Azure SignalR Service.

### Example 6 — A hardened Dockerfile and a CI workflow (Scenario 66)
**Problem:** the note's image runs as root and exposes port 80. Since .NET 8 the images listen on port 8080 and include a non-root user.
```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY MyApi.csproj ./
RUN dotnet restore                       # cached until the csproj changes
COPY . .
RUN dotnet publish MyApi.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
USER $APP_UID                            # non-root user provided by the base image
EXPOSE 8080
ENTRYPOINT ["dotnet", "MyApi.dll"]
```
```bash
docker build -t myapi:1.0 .
docker run --rm -p 8080:8080 myapi:1.0
```
```text
info: Microsoft.Hosting.Lifetime[14]
      Now listening on: http://[::]:8080
```
GitHub Actions workflow that builds, tests and builds the image on every push:
```yaml
name: ci
on:
  push:
    branches: [main]
  pull_request:

jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: 8.0.x
      - run: dotnet restore
      - run: dotnet build --no-restore -c Release
      - run: dotnet test --no-build -c Release --verbosity normal
      - run: docker build -t myapi:${{ github.sha }} .
```
**Why it matters:** copying the `.csproj` and restoring first makes rebuilds fast, and a non-root container limits the damage if the app is compromised.

### Practice
1. In a Moq test, how do you assert that `Delete` was never called on the service?
   **Answer:** `mock.Verify(s => s.Delete(It.IsAny<int>()), Times.Never);`
2. Why must `UseForwardedHeaders()` run before the IP safelist middleware?
   **Answer:** Behind a proxy, `RemoteIpAddress` is the proxy's address until the forwarded-headers middleware replaces it with the client address from `X-Forwarded-For`. Without it, every request looks like it comes from the proxy.
3. Write a policy "AdminOrHR" test expectation: which status does a signed-in user with role "User" and no Department claim get on `[Authorize(Policy = "AdminOrHR")]`?
   **Answer:** 403 Forbidden. The user is authenticated but fails the policy (401 is only for missing or invalid credentials).
<!-- examples:end -->
