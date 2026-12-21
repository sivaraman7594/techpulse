<!-- part: Web API, MVC & Calling APIs -->
# Filters in ASP.NET Core — Pipeline Order, Filter Types & Registration
> From your notes · filters in .net core · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Filters run code at fixed stages of the MVC and Web API pipeline, to handle cross-cutting concerns like logging, security and caching without cluttering action code.

```mermaid
flowchart TD
    R["Request"] --> A["Authorization filter"]
    A --> RS["Resource filter"]
    RS --> MB["Model binding"]
    MB --> AF["Action filter"]
    AF --> ACT["Controller action"]
    ACT --> RF["Result filter"]
    RF --> RES["Response"]
    ACT -.->|"on error"| EF["Exception filter"]
    EF --> RF
```

### Key points
- **Authorization filters** run first and decide whether the request may continue.
- **Resource filters** wrap model binding and are good for caching.
- **Action filters** run before and after the action method.
- **Exception filters** handle unhandled exceptions from actions and filters.
- **Result filters** run before and after the result executes.
- **Registration** can be per action, per controller or global.
- **Dependency injection** works with ServiceFilter and TypeFilter.
- **Filters versus middleware**: filters only see MVC context; middleware sees every request.

### Quick example
```csharp
public class LogFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext c) =>
        Console.WriteLine("Before " + c.ActionDescriptor.DisplayName);
    public void OnActionExecuted(ActionExecutedContext c) =>
        Console.WriteLine("After");
}
// builder.Services.AddControllers(o => o.Filters.Add<LogFilter>());
// Output per request: Before ...  then  After
```

> [!TIP]
> Know the pipeline order and the difference between filters and middleware; interviewers often ask both together.
<!-- visual:end -->

Here is a comprehensive guide to **.NET Core Filters**. Think of this as sitting down for a coffee while I explain the "behind-the-scenes" machinery of how .NET handles web requests.

---

### Part 1: What is a Filter? (The Concept)

Imagine a restaurant.
1.  **The Customer** sends an order (HTTP Request).
2.  **The Waiter** takes the order to the kitchen.
3.  **The Chef** cooks the food (The Controller Action).
4.  **The Waiter** brings the food back (HTTP Response).

In this analogy, **Filters** are specific checkpoints the waiter or manager handles *before* the food reaches the chef and *after* the food is cooked.

*   **Does the customer have a reservation?** (Authorization Filter)
*   **Did the customer pay the bill?** (Result Filter)
*   **Did the chef burn the food?** (Exception Filter)

Technically, **Filters** in .NET Core allow you to run code at specific stages of the request processing pipeline. They are used to implement **Cross-Cutting Concerns**—logic that applies to many parts of your application (like logging, security, caching) without cluttering your actual business logic.

---

### Part 2: The Filter Pipeline (The Order of Operations)

When a request hits your server, it goes through the filter pipeline in this exact order:

1.  **Authorization Filters:** Are you allowed in?
2.  **Resource Filters:** Pre-processing (caching, etc.) before model binding.
3.  **Model Binding:** (Framework maps data to objects).
4.  **Action Filters:** Before and after the controller action runs.
5.  **Exception Filters:** Catch errors if anything blows up.
6.  **Result Filters:** Before and after the result (HTML/JSON) is executed.

---

### Part 3: Types of Filters with Real-Time Scenarios & Code

Let's dive into each type with a "Real-Time Scenario" and a code sample.

#### 1. Authorization Filters
**The Gatekeepers.**

*   **When:** They run **first**.
*   **Purpose:** To determine if the user is authorized for the request. If this filter says "No," the pipeline short-circuits (stops immediately). The action method never runs.
*   **Real-Time Scenario:** You have an `[AdminOnly]` page. If a standard user tries to access it, they should get a `401 Unauthorized` error immediately.

**Code Sample:**
```csharp
public class CustomAuthFilter : Attribute, IAuthorizationFilter
{
    public void OnAuthorization(AuthorizationFilterContext context)
    {
        // Check if the user has a specific claim or role
        var user = context.HttpContext.User;

        if (!user.Identity.IsAuthenticated)
        {
            // Short-circuit the pipeline
            context.Result = new UnauthorizedResult(); 
        }
    }
}

// Usage in Controller
[CustomAuthFilter]
public IActionResult SecretDashboard()
{
    return View();
}
```

---

#### 2. Resource Filters
**The Performance Boosters.**

*   **When:** They run **after** Authorization but **before** Model Binding and the Action.
*   **Purpose:** They are perfect for caching or modifying the request state.
*   **Real-Time Scenario:** You have a heavy API that calculates tax rates. The tax rates change only once a year. Instead of calculating for every request, a Resource Filter checks if the result is already cached. If yes, it returns the cached data immediately without running the heavy calculation method.

**Code Sample:**
```csharp
public class CacheResourceFilter : IResourceFilter
{
    private static Dictionary<string, object> _cache = new Dictionary<string, object>();

    // Runs BEFORE the Action
    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        string key = context.HttpContext.Request.Path;
        
        if (_cache.ContainsKey(key))
        {
            // Found in cache! Stop the pipeline and return this value.
            context.Result = (IActionResult)_cache[key]; 
        }
    }

    // Runs AFTER the Action
    public void OnResourceExecuted(ResourceExecutedContext context)
    {
        // Save the result to cache for next time
        string key = context.HttpContext.Request.Path;
        if (!_cache.ContainsKey(key))
        {
            _cache.Add(key, context.Result);
        }
    }
}
```

---

#### 3. Action Filters
**The Manipulators.**

*   **When:** They run **immediately before and after** the Controller Action method executes.
*   **Purpose:** To change arguments passed into an action or change the result returned from an action.
*   **Real-Time Scenario:** You want to log exactly which parameters were sent to a method for auditing. Or, you want to trim all string inputs automatically before they hit your database logic.

**Code Sample:**
```csharp
public class LogActionFilter : IActionFilter
{
    // Runs AFTER the action executes
    public void OnActionExecuted(ActionExecutedContext context)
    {
        Console.WriteLine($"Action {context.ActionDescriptor.DisplayName} finished.");
    }

    // Runs BEFORE the action executes
    public void OnActionExecuting(ActionExecutingContext context)
    {
        // Log the parameters being passed
        foreach (var arg in context.ActionArguments)
        {
            Console.WriteLine($"Param: {arg.Key}, Value: {arg.Value}");
        }
    }
}

// Usage
[ServiceFilter(typeof(LogActionFilter))]
public IActionResult UpdateProfile(UserDto user)
{
    // Logic here
    return Ok();
}
```

---

#### 4. Exception Filters
**The Safety Net.**

*   **When:** They run **only if** an unhandled exception occurs in the pipeline.
*   **Purpose:** To catch errors and format the response nicely (e.g., returning a standardized JSON error object instead of a yellow screen of death).
*   **Real-Time Scenario:** An API throws a database connection error. You don't want the user to see the raw stack trace. You want to catch that and return a clean JSON object: `{ "error": "Database unavailable", "errorCode": 500 }`.

**Code Sample:**
```csharp
public class GlobalExceptionFilter : IExceptionFilter
{
    public void OnException(ExceptionContext context)
    {
        // Log the error to a file/database here
        
        // Create a clean response
        var response = new 
        {
            Message = "An error occurred processing your request.",
            Detail = context.Exception.Message // Be careful showing this in production
        };

        context.Result = new ObjectResult(response)
        {
            StatusCode = 500
        };
        
        // Mark exception as handled
        context.ExceptionHandled = true;
    }
}
```

---

#### 5. Result Filters
**The Final Touch.**

*   **When:** They run **before and after** the ActionResult (like `ViewResult` or `JsonResult`) is executed.
*   **Purpose:** To modify the HTTP response headers or the final output.
*   **Real-Time Scenario:** You want to add a custom header `X-Server-Name: MyWebServer` to every single response sent back to the client. Or you want to compress the response size.

**Code Sample:**
```csharp
public class AddHeaderResultFilter : IResultFilter
{
    // Runs BEFORE the result is written to the response body
    public void OnResultExecuting(ResultExecutingContext context)
    {
        context.HttpContext.Response.Headers.Add("X-Custom-Header", "MyServerInfo");
    }

    // Runs AFTER the result is written
    public void OnResultExecuted(ResultExecutedContext context)
    {
        // Cleanup or logging logic
        Console.WriteLine("Response sent to client.");
    }
}
```

---

### Part 4: How to Register Filters (The "Glue")

There are three ways to apply filters in .NET Core.

#### 1. Action Level (Specific to one method)
Use this for very specific logic that only applies to one button/action.
```csharp
[LogActionFilter]
public IActionResult CreateOrder() { ... }
```

#### 2. Controller Level (All methods in a class)
Use this when every action inside a controller needs the filter (e.g., an Admin Dashboard).
```csharp
[CustomAuthFilter]
public class AdminController : Controller
{
    public IActionResult Users() { ... }
    public IActionResult Settings() { ... }
}
```

#### 3. Global Level (Every request in the app)
Use this for error handling or logging. This is done in `Program.cs`.

```csharp
var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers(options =>
{
    // Registering the Global Exception Filter
    options.Filters.Add<GlobalExceptionFilter>(); 
});
```

---

### Part 5: Dependency Injection (Advanced Tip)

If your filter needs a service (like a Logger or a Database Repository), you cannot simply use an Attribute like `[MyFilter]` because Attributes cannot accept constructor parameters from the DI container.

**The Solution:** Use `ServiceFilter` or `TypeFilter`.

1.  Define the filter with a constructor argument.
2.  Register the filter in `Program.cs`.
3.  Apply it like this:

```csharp
// In Program.cs
builder.Services.AddScoped<LogActionFilter>(); // Register the filter

// In Controller
[ServiceFilter(typeof(LogActionFilter))]
public IActionResult Index()
{
    return View();
}
```

### Summary Table

| Filter Type | Interface | Real-Time Use Case |
| :--- | :--- | :--- |
| **Authorization** | `IAuthorizationFilter` | Checking roles, API keys, JWT tokens. |
| **Resource** | `IResourceFilter` | Caching responses, serving static files, setting culture info. |
| **Action** | `IActionFilter` | Validating inputs, Logging execution time, modifying arguments. |
| **Exception** | `IExceptionFilter` | Global error handling, converting exceptions to JSON responses. |
| **Result** | `IResultFilter` | Adding headers, modifying the JSON response format, compression. |

<!-- examples:start -->
## More examples & practice

The note explains the five filter types and how to register them. These examples show filters used in realistic jobs: timing with dependency injection, an API key gate with constructor arguments, automatic validation, the exact execution order, and the minimal API version of filters.

### Example 1 — Async action filter with DI: timing every action
The note's `LogActionFilter` writes to the console. A real filter uses `ILogger` from DI, wraps the action with `await next()`, and can see whether the action threw.
```csharp
public class TimingFilter(ILogger<TimingFilter> logger) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(
        ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var sw = Stopwatch.StartNew();

        ActionExecutedContext executed = await next();   // the action (and later filters) run here

        sw.Stop();
        logger.LogInformation("{Action} took {Ms} ms, exception: {Ex}",
            context.ActionDescriptor.DisplayName,
            sw.ElapsedMilliseconds,
            executed.Exception?.GetType().Name ?? "none");
    }
}

// Program.cs
builder.Services.AddScoped<TimingFilter>();                    // needed for ServiceFilter
builder.Services.AddControllers(o => o.Filters.AddService<TimingFilter>());   // global
```
Log output:
```text
info: TimingFilter[0]
      MyApp.Controllers.OrdersController.Get (MyApp) took 42 ms, exception: none
info: TimingFilter[0]
      MyApp.Controllers.OrdersController.Delete (MyApp) took 3 ms, exception: KeyNotFoundException
```
**Why it matters:** the async version (`IAsyncActionFilter`) is preferred because it can `await`, and one method wraps both "before" and "after" so a `Stopwatch` can stay in a local variable.

> [!TIP]
> Implement either the sync or the async interface of a filter type, not both. If both exist, only the async one runs.

### Example 2 — An API key authorization filter with constructor arguments
The note says attributes cannot receive services. `TypeFilterAttribute` solves this: it creates the filter through DI and lets you pass fixed arguments too.
```csharp
public class ApiKeyFilter(IConfiguration config, string headerName) : IAsyncAuthorizationFilter
{
    public Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        if (!context.HttpContext.Request.Headers.TryGetValue(headerName, out var supplied))
        {
            context.Result = new UnauthorizedResult();                         // 401: no key
            return Task.CompletedTask;
        }

        if (supplied != config["ApiKey"])
        {
            context.Result = new StatusCodeResult(StatusCodes.Status403Forbidden); // 403: wrong key
        }
        return Task.CompletedTask;   // not setting Result means: continue
    }
}

public class RequireApiKeyAttribute : TypeFilterAttribute
{
    public RequireApiKeyAttribute(string headerName = "X-Api-Key")
        : base(typeof(ApiKeyFilter)) => Arguments = new object[] { headerName };
}

[ApiController]
[Route("api/reports")]
public class ReportsController : ControllerBase
{
    [HttpGet]
    [RequireApiKey]
    public IActionResult Get() => Ok(new[] { "Q1", "Q2" });
}
```
```text
GET /api/reports                          -> 401 Unauthorized
GET /api/reports  X-Api-Key: wrong        -> 403 Forbidden
GET /api/reports  X-Api-Key: secret-123   -> 200 ["Q1","Q2"]
```
**Why it matters:** `config` comes from DI, `headerName` comes from the attribute, and setting `context.Result` short-circuits the pipeline so the action never runs.

### Example 3 — A validation filter for MVC controllers
With `[ApiController]` an invalid model returns 400 automatically. Plain MVC controllers and old projects do not, so a global filter removes the repeated `if (!ModelState.IsValid)` check.
```csharp
public class ValidateModelFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        if (!context.ModelState.IsValid)
        {
            context.Result = new BadRequestObjectResult(
                new ValidationProblemDetails(context.ModelState));   // short-circuit with 400
        }
    }
    public void OnActionExecuted(ActionExecutedContext context) { }
}

public class CreateUserDto
{
    [Required, EmailAddress] public string Email { get; set; } = "";
    [Range(18, 120)] public int Age { get; set; }
}

// Program.cs
builder.Services.AddControllers(o => o.Filters.Add<ValidateModelFilter>());

// Controller: no manual ModelState check
[HttpPost]
public IActionResult Create(CreateUserDto dto) => Created("/users/1", dto);
```
`POST` with `{ "email": "not-an-email", "age": 5 }`:
```json
{
  "title": "One or more validation errors occurred.",
  "status": null,
  "errors": {
    "Email": ["The Email field is not a valid e-mail address."],
    "Age": ["The field Age must be between 18 and 120."]
  }
}
```
**Why it matters:** the rule lives in one place, and the action method contains only business logic. The `status` is null because the filter did not set it, so you can add `Status = 400` to the `ValidationProblemDetails` initializer if clients need it.

### Example 4 — Seeing the real execution order (global, controller, action)
The note says filters can be registered at three levels but does not show how they nest. This small trace filter makes the order visible, and `Order` changes it.
```csharp
public class TraceAttribute(string name) : ActionFilterAttribute
{
    public override void OnActionExecuting(ActionExecutingContext c) =>
        Console.WriteLine($"{name}: before");
    public override void OnActionExecuted(ActionExecutedContext c) =>
        Console.WriteLine($"{name}: after");
}

// Program.cs
builder.Services.AddControllers(o => o.Filters.Add(new TraceAttribute("Global")));

[Trace("Controller")]
public class DemoController : ControllerBase
{
    [HttpGet("demo")]
    [Trace("Action")]
    public IActionResult Get()
    {
        Console.WriteLine("  ACTION RUNS");
        return Ok();
    }
}
```
```text
Global: before
Controller: before
Action: before
  ACTION RUNS
Action: after
Controller: after
Global: after
```
Now give the action filter `Order = -1` (`[Trace("Action", Order = -1)]`). Lower numbers run first on the way in, and the order is reversed on the way out:
```text
Action: before
Global: before
Controller: before
  ACTION RUNS
Controller: after
Global: after
Action: after
```
**Why it matters:** filters nest like layers of an onion. "Before" runs outside-in, "after" runs inside-out, and `Order` overrides the default scope ordering.

### Example 5 — Endpoint filters: the same idea for Minimal APIs
The note's filters belong to MVC. Minimal APIs have their own version, `AddEndpointFilter` (.NET 7+), which also answers "filter versus middleware": it sees the endpoint arguments, middleware does not.
```csharp
app.MapPost("/orders", (OrderDto dto) => Results.Created($"/orders/{dto.Sku}", dto))
   .AddEndpointFilter(async (context, next) =>
   {
       var dto = context.GetArgument<OrderDto>(0);        // typed access to the parameter

       if (dto.Quantity <= 0)
       {
           return Results.ValidationProblem(new Dictionary<string, string[]>
           {
               ["Quantity"] = new[] { "Quantity must be greater than zero." }
           });
       }

       var result = await next(context);                   // run the endpoint
       context.HttpContext.Response.Headers["X-Validated"] = "true";
       return result;
   });

// A reusable filter class applied to a whole group
var admin = app.MapGroup("/admin").AddEndpointFilter<AuditFilter>();

public record OrderDto(string Sku, int Quantity);

public class AuditFilter(ILogger<AuditFilter> logger) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        logger.LogInformation("Admin call {Path}", context.HttpContext.Request.Path);
        return await next(context);
    }
}
```
```text
POST /orders {"sku":"A1","quantity":0}  -> 400 {"title":"One or more validation errors occurred.","errors":{"Quantity":["Quantity must be greater than zero."]}}
POST /orders {"sku":"A1","quantity":2}  -> 201 Created
```
**Why it matters:** if you use minimal APIs there are no `IActionFilter`s at all. Endpoint filters give you the same "run before and after the handler" power.

### Practice
1. Write a result filter that adds the header `X-Server-Name: web-01` to every response, and register it globally.
   **Answer:**
   ```csharp
   public class ServerNameFilter : IResultFilter
   {
       public void OnResultExecuting(ResultExecutingContext context) =>
           context.HttpContext.Response.Headers["X-Server-Name"] = "web-01";
       public void OnResultExecuted(ResultExecutedContext context) { }
   }
   builder.Services.AddControllers(o => o.Filters.Add<ServerNameFilter>());
   ```
   (The indexer is safer than `Headers.Add` used in the note, which throws if the key already exists.)
2. In an authorization filter, what must you do to stop the request, and what happens if you do nothing?
   **Answer:** set `context.Result` to an `IActionResult` (for example `new UnauthorizedResult()`). If you do not set it, the pipeline continues to the action.
3. An exception thrown in a middleware before MVC runs is not caught by your `IExceptionFilter`. Why?
   **Answer:** exception filters only see exceptions from actions and other filters inside the MVC pipeline. Use exception-handling middleware (`UseExceptionHandler` or `IExceptionHandler`) for everything else.
<!-- examples:end -->
