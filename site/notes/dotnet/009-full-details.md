<!-- part: Web API, MVC & Calling APIs -->
# Building and Consuming Web APIs in ASP.NET MVC and ASP.NET Core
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

<!-- examples:start -->
## More examples & practice

The note builds a small Products API with GET and POST only, and consumes it with a boolean result. These examples complete the CRUD set, show the Minimal API version, handle API errors properly on the client, use `SendAsync` and add Swagger.

### Example 1 — Completing the controller: PUT, DELETE and validation
The note's controller can read and create but not change or remove products. Here are the missing actions, with input validation and the correct status codes.
```csharp
public class ProductDto
{
    [Required, StringLength(50)] public string Name { get; set; } = "";
    [Range(0.01, 100000)] public decimal Price { get; set; }
}

// Inside ProductsController (same _products list and Product class as the note)

// POST: api/products  -> 201 Created + Location header, or 400 if invalid
[HttpPost]
[ProducesResponseType(StatusCodes.Status201Created)]
[ProducesResponseType(StatusCodes.Status400BadRequest)]
public ActionResult<Product> Create(ProductDto dto)      // [ApiController] validates automatically
{
    var product = new Product { Id = _products.Max(p => p.Id) + 1, Name = dto.Name, Price = dto.Price };
    _products.Add(product);
    return CreatedAtAction(nameof(Get), new { id = product.Id }, product);
}

// PUT: api/products/1  -> 204 No Content, or 404
[HttpPut("{id:int}")]
[ProducesResponseType(StatusCodes.Status204NoContent)]
[ProducesResponseType(StatusCodes.Status404NotFound)]
public IActionResult Update(int id, ProductDto dto)
{
    var product = _products.FirstOrDefault(p => p.Id == id);
    if (product is null) return NotFound();

    product.Name = dto.Name;
    product.Price = dto.Price;
    return NoContent();
}

// DELETE: api/products/1  -> 204 or 404
[HttpDelete("{id:int}")]
public IActionResult Delete(int id)
{
    var removed = _products.RemoveAll(p => p.Id == id);
    return removed == 0 ? NotFound() : NoContent();
}
```
Calls with curl:
```bash
curl -i -X POST https://localhost:7123/api/products -H "Content-Type: application/json" -d '{"name":"Keyboard","price":45}'
curl -i -X PUT  https://localhost:7123/api/products/3 -H "Content-Type: application/json" -d '{"name":"Keyboard Pro","price":60}'
curl -i -X DELETE https://localhost:7123/api/products/99
```
```text
HTTP/1.1 201 Created
Location: https://localhost:7123/api/products/3
{"id":3,"name":"Keyboard","price":45}

HTTP/1.1 204 No Content

HTTP/1.1 404 Not Found
```
**Why it matters:** using a separate input DTO means clients cannot set `Id` themselves, and `CreatedAtAction` returns the `Location` header that REST clients expect.

### Example 2 — The same API with Minimal APIs and typed results
The note's tip says minimal APIs are the lighter option. This is the products API as a route group. `TypedResults` also tells OpenAPI exactly which responses are possible.
```csharp
using Microsoft.AspNetCore.Http.HttpResults;

var products = app.MapGroup("/api/v2/products").WithTags("Products");

products.MapGet("/", (ProductStore store) => TypedResults.Ok(store.All()));
products.MapGet("/{id:int}", GetProduct);
products.MapPost("/", CreateProduct);
products.MapDelete("/{id:int}", (int id, ProductStore store) =>
    store.Remove(id) ? Results.NoContent() : Results.NotFound());

static Results<Ok<Product>, NotFound> GetProduct(int id, ProductStore store) =>
    store.Find(id) is { } p ? TypedResults.Ok(p) : TypedResults.NotFound();

static Results<Created<Product>, ValidationProblem> CreateProduct(ProductDto dto, ProductStore store)
{
    if (string.IsNullOrWhiteSpace(dto.Name) || dto.Price <= 0)
    {
        return TypedResults.ValidationProblem(new Dictionary<string, string[]>
        {
            ["Name"] = ["Name is required"],
            ["Price"] = ["Price must be positive"]
        });
    }
    var created = store.Add(dto.Name, dto.Price);
    return TypedResults.Created($"/api/v2/products/{created.Id}", created);
}

builder.Services.AddSingleton<ProductStore>();

public record ProductDto(string Name, decimal Price);

public class ProductStore
{
    private readonly List<Product> _items = [new() { Id = 1, Name = "Laptop", Price = 1200 }];
    public IReadOnlyList<Product> All() => _items;
    public Product? Find(int id) => _items.FirstOrDefault(p => p.Id == id);
    public Product Add(string name, decimal price)
    {
        var p = new Product { Id = _items.Max(x => x.Id) + 1, Name = name, Price = price };
        _items.Add(p);
        return p;
    }
    public bool Remove(int id) => _items.RemoveAll(p => p.Id == id) > 0;
}
```
```text
GET  /api/v2/products/1   -> 200 {"id":1,"name":"Laptop","price":1200}
GET  /api/v2/products/9   -> 404
POST /api/v2/products {"name":"","price":0} -> 400 {"errors":{"Name":["Name is required"],"Price":["Price must be positive"]}}
```
**Why it matters:** the return type `Results<Created<Product>, ValidationProblem>` documents the endpoint in code, and a compile error appears if you return a status that is not listed.

> [!TIP]
> Minimal APIs do not validate DTO attributes by default in .NET 8. Add manual checks, an endpoint filter, or a library such as MiniValidation.

### Example 3 — Reading API errors on the client instead of returning `bool`
The note's `CreateProductAsync` returns `IsSuccessStatusCode`, so the MVC page cannot tell the user why saving failed. This version returns the validation errors from the API so they show next to the form fields.
```csharp
public record CreateResult(bool Success, Product? Product, IDictionary<string, string[]>? Errors);

public class MyApiService(HttpClient http)
{
    public async Task<CreateResult> CreateProductAsync(Product product)
    {
        using var response = await http.PostAsJsonAsync("api/products", product);

        if (response.IsSuccessStatusCode)
            return new(true, await response.Content.ReadFromJsonAsync<Product>(), null);

        if (response.StatusCode == HttpStatusCode.BadRequest)
        {
            var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
            return new(false, null, problem?.Errors);
        }

        response.EnsureSuccessStatusCode();   // 401, 500 and others become exceptions
        return new(false, null, null);        // not reached
    }
}

// MVC controller
[HttpPost]
public async Task<IActionResult> AddProduct(Product product)
{
    var result = await _apiService.CreateProductAsync(product);
    if (result.Success)
    {
        TempData["Message"] = "Product added!";
        return RedirectToAction("Index");
    }

    foreach (var (field, messages) in result.Errors ?? new Dictionary<string, string[]>())
        foreach (var message in messages)
            ModelState.AddModelError(field, message);   // shows next to the input

    return View(product);                               // redisplay the form with errors
}
```
When the API answers `400 { "errors": { "Name": ["The Name field is required."] } }`, the form is shown again with that message under the `Name` input (using `asp-validation-for="Name"`).

**Why it matters:** the user sees a useful message, and unexpected failures (500, 401) still raise exceptions that your global error handling can log.

### Example 4 — `SendAsync` for custom requests: headers, PATCH and cancellation
The summary table lists `SendAsync` for "any verb, headers" without code. Use it when the convenience methods are not enough.
```csharp
public async Task<Product?> RenameAsync(int id, string newName, string correlationId, CancellationToken ct)
{
    using var request = new HttpRequestMessage(HttpMethod.Patch, $"api/products/{id}")
    {
        Content = JsonContent.Create(new { name = newName })
    };
    request.Headers.Add("X-Correlation-Id", correlationId);     // per-request header
    request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

    using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);

    if (response.StatusCode == HttpStatusCode.NotFound) return null;
    response.EnsureSuccessStatusCode();
    return await response.Content.ReadFromJsonAsync<Product>(ct);
}
```
```text
PATCH /api/products/3 HTTP/1.1
X-Correlation-Id: 7c1e...
Content-Type: application/json; charset=utf-8

{"name":"Keyboard Pro"}
```
**Why it matters:** `ResponseHeadersRead` starts reading as soon as headers arrive instead of buffering the whole body, which helps with large responses. Passing the `CancellationToken` stops the call if the user closes the page.

### Example 5 — Documenting the API with Swagger (Swashbuckle, .NET 8)
The note says "add Swagger/OpenAPI support". In the .NET 8 templates this is the Swashbuckle package, and `ProducesResponseType` attributes make the documentation accurate.
```bash
dotnet add package Swashbuckle.AspNetCore
```
```csharp
// Program.cs
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
    o.SwaggerDoc("v1", new OpenApiInfo { Title = "Products API", Version = "v1" }));

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();       // serves /swagger/v1/swagger.json
    app.UseSwaggerUI();     // serves the test page at /swagger
}
```
```text
https://localhost:7123/swagger
  GET    /api/Products          200
  GET    /api/Products/{id}     200, 404
  POST   /api/Products          201, 400
  PUT    /api/Products/{id}     204, 404
  DELETE /api/Products/{id}     204, 404
```
**Why it matters:** the Swagger page lets you test every endpoint from the browser, and frontend teams (or tools like NSwag and Refit generators) can build clients from `swagger.json`.

> [!WARNING]
> Enable Swagger UI only in Development, or protect it. It lists every endpoint of your API.

### Practice
1. What is wrong with `return Ok(product)` after creating a product, and what should the action return?
   **Answer:** it returns 200, but a create should return `201 Created` with a `Location` header: `return CreatedAtAction(nameof(Get), new { id = product.Id }, product);`
2. Change the Minimal API `MapGet("/")` so it supports `?minPrice=100` and returns only products at or above that price.
   **Answer:**
   ```csharp
   products.MapGet("/", (ProductStore store, decimal? minPrice) =>
       TypedResults.Ok(store.All().Where(p => minPrice is null || p.Price >= minPrice)));
   ```
3. Why is `_httpClient.DefaultRequestHeaders.Add("X-Correlation-Id", id)` a bad way to send a per-request header?
   **Answer:** the `HttpClient` is shared, so the header would be sent on later (and parallel) requests too. Put per-request headers on the `HttpRequestMessage`, as in Example 4.
<!-- examples:end -->
