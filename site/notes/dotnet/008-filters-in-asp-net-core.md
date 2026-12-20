<!-- part: Complete guides -->
# Filters in ASP.NET Core
> From your notes · filters in .net core · updated 10 Mar 2026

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
