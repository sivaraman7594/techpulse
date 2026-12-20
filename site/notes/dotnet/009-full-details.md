<!-- part: Complete guides -->
# Full details
> From your notes · API Calling · updated 30 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> This note covers building an ASP.NET Core Web API and then consuming it from MVC controllers or services. The main idea: expose resources with controllers and call them through IHttpClientFactory.

```mermaid
flowchart LR
    C["Client or MVC app"] -->|"HTTP + JSON"| API["Web API controller"]
    API --> SVC["Service layer"]
    SVC --> DB["Data store"]
    API -->|"ActionResult"| C
```

### Key points
- **ApiController** attribute enables automatic model validation and binding inference.
- **Route** attribute with [controller] maps URLs to controllers.
- **HttpGet, HttpPost** and similar attributes map verbs to actions.
- **ActionResult of T** lets you return either data or a status result.
- **Ok and NotFound** produce 200 and 404 responses.
- **Minimal APIs** are the lighter alternative to controllers.
- **Consuming** an API from MVC is done with HttpClient from IHttpClientFactory.

### Quick example
```csharp
var app = WebApplication.CreateBuilder(args).Build();
var items = new List<string> { "Laptop", "Mouse" };
app.MapGet("/api/items", () => items);
app.MapGet("/api/items/{i:int}", (int i) =>
    i < items.Count ? Results.Ok(items[i]) : Results.NotFound());
app.Run();
// GET /api/items/1 returns "Mouse"; /api/items/9 returns 404
```

> [!TIP]
> Return proper status codes (201 for create, 404 for missing) rather than always 200.
<!-- visual:end -->

Here’s a clear, up-to-date guide (as of 2026) on **building** and **consuming** APIs in ASP.NET (focusing on ASP.NET MVC + ASP.NET Web API / ASP.NET Core patterns), including common ways to **call APIs** from MVC controllers or services.

### 1. Building a Web API (ASP.NET Core recommended in 2026)

Use **ASP.NET Core Web API** (controller-based or Minimal APIs). Controller-based is still very common and similar to classic MVC style.

**Example: Simple Products API Controller** (ASP.NET Core)

```csharp
using Microsoft.AspNetCore.Mvc;

[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    private static readonly List<Product> _products = new()
    {
        new Product { Id = 1, Name = "Laptop", Price = 1200 },
        new Product { Id = 2, Name = "Mouse", Price = 25 }
    };

    // GET: api/products
    [HttpGet]
    public ActionResult<List<Product>> GetAll()
    {
        return Ok(_products);
    }

    // GET: api/products/1
    [HttpGet("{id}")]
    public ActionResult<Product> Get(int id)
    {
        var product = _products.FirstOrDefault(p => p.Id == id);
        if (product == null) return NotFound();
        return Ok(product);
    }

    // POST: api/products
    [HttpPost]
    public ActionResult<Product> Create([FromBody] Product product)
    {
        product.Id = _products.Max(p => p.Id) + 1;
        _products.Add(product);
        return CreatedAtAction(nameof(Get), new { id = product.Id }, product);
    }
}

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal Price { get; set; }
}
```

- Use proper **HTTP verbs** (GET, POST, PUT, DELETE, PATCH)
- Return **IActionResult** or specific types (Ok(), NotFound(), BadRequest(), etc.)
- Add **Swagger/OpenAPI** support for documentation (built-in in recent .NET versions)

### 2. Consuming / Calling an API from ASP.NET MVC (or ASP.NET Core MVC)

The standard & recommended way in modern .NET (including ASP.NET Core MVC) is to use **`IHttpClientFactory`** + **`HttpClient`** (never new HttpClient() directly in controllers → socket exhaustion risk).

**Step 1: Register HttpClient in Program.cs / Startup.cs**

```csharp
// Program.cs (ASP.NET Core)
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews();

// Named client (recommended)
builder.Services.AddHttpClient("MyApiClient", client =>
{
    client.BaseAddress = new Uri("https://localhost:7123/"); // your API base URL
    client.DefaultRequestHeaders.Add("Accept", "application/json");
    // client.DefaultRequestHeaders.Authorization = ... (if token needed)
});

// Or typed client (even better for clean code)
builder.Services.AddHttpClient<MyApiService>("MyApiClient");
```

**Step 2: Create a Service to call the API** (clean separation)

```csharp
public class MyApiService
{
    private readonly HttpClient _httpClient;

    public MyApiService(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<List<Product>?> GetProductsAsync()
    {
        var response = await _httpClient.GetFromJsonAsync<List<Product>>("api/products");
        return response;
    }

    public async Task<Product?> GetProductAsync(int id)
    {
        return await _httpClient.GetFromJsonAsync<Product>($"api/products/{id}");
    }

    public async Task<bool> CreateProductAsync(Product product)
    {
        var response = await _httpClient.PostAsJsonAsync("api/products", product);
        return response.IsSuccessStatusCode;
    }
}
```

**Step 3: Use it in MVC Controller**

```csharp
public class HomeController : Controller
{
    private readonly MyApiService _apiService;

    public HomeController(MyApiService apiService)
    {
        _apiService = apiService;
    }

    public async Task<IActionResult> Index()
    {
        var products = await _apiService.GetProductsAsync();
        return View(products ?? new List<Product>());
    }

    [HttpPost]
    public async Task<IActionResult> AddProduct(Product product)
    {
        var success = await _apiService.CreateProductAsync(product);
        if (success)
        {
            TempData["Message"] = "Product added!";
        }
        return RedirectToAction("Index");
    }
}
```

### 3. Quick & Dirty (Direct HttpClient in Controller – not recommended for production)

```csharp
public async Task<IActionResult> Index()
{
    using var client = new HttpClient();
    client.BaseAddress = new Uri("https://your-api-url/");

    var response = await client.GetAsync("api/products");
    if (response.IsSuccessStatusCode)
    {
        var products = await response.Content.ReadFromJsonAsync<List<Product>>();
        return View(products);
    }

    return View(new List<Product>());
}
```

### 4. Common Calling Methods Summary (HttpClient techniques)

| Method                  | Use Case                              | Code Example                                      | Best Practice? |
|-------------------------|---------------------------------------|---------------------------------------------------|----------------|
| `GetAsync` / `GetFromJsonAsync`     | Fetch data (GET)                      | `await client.GetFromJsonAsync<T>("url")`         | Yes            |
| `PostAsJsonAsync`       | Create resource (POST)                | `await client.PostAsJsonAsync("url", obj)`        | Yes            |
| `PutAsJsonAsync`        | Update resource (PUT)                 | `await client.PutAsJsonAsync("url", obj)`         | Yes            |
| `DeleteAsync`           | Delete resource                       | `await client.DeleteAsync("url/id")`              | Yes            |
| `SendAsync`             | Custom request (any verb, headers)    | `var req = new HttpRequestMessage(...);`          | When needed    |
| `PatchAsync` (via JsonPatch) | Partial update                     | Use `JsonPatchDocument` + `PatchAsync`            | Advanced       |

### 5. Best Practices (2025–2026 style)

- Always use **IHttpClientFactory** (named or typed clients)
- Make calls **async / await** end-to-end
- Handle errors properly (`EnsureSuccessStatusCode()`, try-catch, ProblemDetails)
- Use **Polly** for retries, circuit breakers (add via `AddHttpClient().AddPolicyHandler(...)`)
- Add authentication (Bearer token, API key) via `DefaultRequestHeaders` or `DelegatingHandler`
- Use **record** types or DTOs for API models
- Log requests/responses (Serilog, ILogger)
- For large apps → use **Refit** or **Flurl.Http** libraries for cleaner syntax

If you're working on **classic ASP.NET MVC 5** (not Core), the same `HttpClient` logic applies, but register it manually or use a static instance carefully.

Let me know your exact scenario (classic MVC 5 or ASP.NET Core? Internal API or external? Authentication needed?), and I can give more tailored code!
