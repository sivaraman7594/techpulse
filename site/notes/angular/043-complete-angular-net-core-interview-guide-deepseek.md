<!-- part: Interview Question Banks -->
# Complete Angular + .NET Core Interview Guide — Full-Stack Questions (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A 44-question full-stack guide: .NET Core and EF Core on the backend, Angular fundamentals and RxJS on the frontend, then integration (CORS, JWT, interceptors), architecture patterns and DevOps. The core idea is how an Angular client and an ASP.NET Core API fit together securely.

```mermaid
flowchart LR
    A["Angular app"] -->|"HTTP + JWT"| I["Interceptor adds token"]
    I --> M["ASP.NET Core middleware pipeline"]
    M --> C["Controller or Minimal API"]
    C --> S["Service and repository"]
    S --> E["EF Core"]
    E --> D[("SQL database")]
```

```mermaid
flowchart TD
    R["Request"] --> M1["Exception handling"]
    M1 --> M2["Authentication"]
    M2 --> M3["Authorization"]
    M3 --> M4["Endpoint"]
```

### Key points
- **DI lifetimes**: Transient is new per use, Scoped is one per request, Singleton is one per app.
- **Middleware** runs in the order registered; order matters (auth before authorization).
- **EF Core N+1** is fixed with `Include` or projection; use `AsNoTracking` for read-only queries.
- **IQueryable** builds SQL and runs in the database; **IEnumerable** filters in memory.
- **JWT** is a signed token; the API validates it on every request.
- **Interceptors** attach the token and handle 401 and errors globally.
- **Subject types**: Subject has no memory, BehaviorSubject keeps the latest, ReplaySubject replays several.
- **Outbox and Saga** patterns keep distributed data consistent and messages reliable.
- **Signals and OnPush** reduce change detection work in large apps.

### Quick example
```csharp
builder.Services.AddScoped<IOrderRepository, OrderRepository>(); // one per HTTP request
var app = builder.Build();
app.UseAuthentication();   // who are you?
app.UseAuthorization();    // what may you do?
app.MapGet("/api/ping", () => "pong").RequireAuthorization();
// GET /api/ping without a valid JWT -> 401
```

> [!TIP]
> Never inject a Scoped service into a Singleton; it captures one request's instance for the whole app lifetime.
<!-- visual:end -->

## Complete Angular + .NET Core Interview Guide

**A Comprehensive Guide Covering All Topics, Challenges, and Real-World Scenarios**

---

## Table of Contents
1. [.NET Core & C# Fundamentals](#1-net-core--c-fundamentals)
2. [ASP.NET Core Web API](#2-aspnet-core-web-api)
3. [Entity Framework Core](#3-entity-framework-core)
4. [Angular Fundamentals](#4-angular-fundamentals)
5. [Angular Advanced Topics](#5-angular-advanced-topics)
6. [Full-Stack Integration](#6-full-stack-integration)
7. [Real-World Challenges & Solutions](#7-real-world-challenges--solutions)
8. [Architecture & Design Patterns](#8-architecture--design-patterns)
9. [Cloud Deployment & DevOps](#9-cloud-deployment--devops)
10. [Senior-Level Scenario Questions](#10-senior-level-scenario-questions)
11. [Summary: Quick Reference Tables](#summary-quick-reference-tables)

---

## 1. .NET Core & C# Fundamentals

### Question 1: What are the differences between .NET Framework, .NET Core, and .NET 5+?

**Answer:**
.NET Core is cross-platform, open-source, modular, and faster than the traditional .NET Framework, which is Windows-only and not suitable for microservices. Starting from .NET 5, Microsoft unified these into a single platform called ".NET".

| Aspect | .NET Framework | .NET Core | .NET 5+ |
| --- | --- | --- | --- |
| **Cross-Platform** | ❌ Windows-only | ✅ Windows, Linux, macOS | ✅ All platforms |
| **Open Source** | Partial | ✅ Fully open source | ✅ Fully open source |
| **Performance** | Slower | Faster | Optimized |
| **Microservices** | Not suitable | ✅ Ideal | ✅ Ideal |
| **Deployment** | Machine-wide install | Self-contained apps | Self-contained/ReadyToRun |

### Question 2: Explain Dependency Injection (DI) in .NET Core and the different service lifetimes.

**Answer:**
Dependency Injection is a design pattern where the framework creates and injects dependencies automatically rather than you instantiating them manually. In .NET Core, services are registered in the `ConfigureServices` method and injected into constructors.

**Service Lifetimes:**

| Lifetime | Description | Use Case |
| --- | --- | --- |
| **Transient** | New instance every time | Lightweight, stateless services |
| **Scoped** | One instance per HTTP request | Per-request services, DbContext |
| **Singleton** | One instance for entire application | Caching, configuration, logging |

**Code Example:**

```csharp
// Program.cs - Register services
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddTransient<ITransientService, TransientService>();
builder.Services.AddScoped<IScopedService, ScopedService>();
builder.Services.AddSingleton<ISingletonService, SingletonService>();

// Controller using DI
[ApiController]
[Route("api/[controller]")]
public class OrderController : ControllerBase
{
    private readonly IOrderService _orderService;
    private readonly ILogger<OrderController> _logger;

    public OrderController(IOrderService orderService, ILogger<OrderController> logger)
    {
        _orderService = orderService;  // Injected automatically
        _logger = logger;              // DI container provides instance
    }

    [HttpGet]
    public async Task<IEnumerable<Order>> GetOrders()
    {
        return await _orderService.GetAllOrdersAsync();
    }
}
```

### Question 3: What is the difference between `AddScoped`, `AddTransient`, and `AddSingleton`?

**Answer:**
- **Transient**: A new instance is created every time it's requested. Best for lightweight, stateless services.
- **Scoped**: One instance is created per HTTP request. All services within the same request share the same instance. This is the default lifetime for EF Core's DbContext.
- **Singleton**: A single instance is created and shared across the entire application. Best for caching, configuration, and logging services.

**Scenario: Which Lifetime to Choose?**

```csharp
// Singleton - Configuration service (needs to be shared)
services.AddSingleton<IConfigurationService, ConfigurationService>();

// Scoped - DbContext (should be per request to avoid concurrency issues)
services.AddScoped<AppDbContext>();

// Transient - Service with no shared state
services.AddTransient<IEmailService, EmailService>();
```

### Question 4: Explain Middleware in ASP.NET Core and its execution order.

**Answer:**
Middleware are components that sit in the request pipeline and process HTTP requests/responses. Each middleware can pass the request to the next middleware or short-circuit the pipeline.

**Key Points:**
- The order of middleware registration is critical
- Request flows through middleware in registration order
- Response flows back in reverse order
- `Use` registers middleware, `Run` is terminal middleware

**Order Best Practice:**

```csharp
var app = builder.Build();

// 1. Exception handling should be first
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/error");
    app.UseHsts();
}

// 2. Static files (so static content doesn't go through all middleware)
app.UseStaticFiles();

// 3. Routing must come before endpoints
app.UseRouting();

// 4. Authentication BEFORE Authorization
app.UseAuthentication();    // ✅ Must be before UseAuthorization
app.UseAuthorization();     // ✅ Must be after UseAuthentication

// 5. Custom middleware after authentication/authorization
app.UseMiddleware<RequestLoggingMiddleware>();

// 6. Endpoints last
app.MapControllers();
```

### Question 5: What is the Repository Pattern and why use it?

**Answer:**
The Repository Pattern abstracts data access logic, removing direct dependency on EF Core from controllers. This provides cleaner code, easier testing, and separation of concerns.

**Implementation Example:**

```csharp
// Repository Interface
public interface IOrderRepository
{
    Task<Order> GetByIdAsync(int id);
    Task<IEnumerable<Order>> GetOrdersByCustomerAsync(int customerId);
    Task<Order> AddAsync(Order order);
    Task UpdateAsync(Order order);
    Task DeleteAsync(int id);
}

// Repository Implementation
public class OrderRepository : IOrderRepository
{
    private readonly AppDbContext _context;

    public OrderRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<Order> GetByIdAsync(int id)
    {
        return await _context.Orders
            .Include(o => o.Customer)
            .Include(o => o.OrderItems)
            .FirstOrDefaultAsync(o => o.Id == id);
    }

    public async Task<Order> AddAsync(Order order)
    {
        _context.Orders.Add(order);
        await _context.SaveChangesAsync();
        return order;
    }
}
```

---

## 2. ASP.NET Core Web API

### Question 6: How does Entity Framework Core work?

**Answer:**
EF Core is an Object-Relational Mapper (ORM) that maps C# classes to database tables, allowing developers to work with relational data using domain-specific objects.

**Example:**

```csharp
// Model
public class Product
{
    public int Id { get; set; }
    public string Name { get; set; }
    public decimal Price { get; set; }
    public string Category { get; set; }
}

// DbContext
public class AppDbContext : DbContext
{
    public DbSet<Product> Products { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Product>()
            .Property(p => p.Name)
            .IsRequired()
            .HasMaxLength(100);
    }
}

// Querying
var expensiveProducts = await context.Products
    .Where(p => p.Price > 100)
    .OrderBy(p => p.Name)
    .Select(p => new { p.Name, p.Price })
    .ToListAsync();
```

### Question 7: How do you secure an API endpoint in .NET Core?

**Answer:**
Use the `[Authorize]` attribute to secure endpoints with JWT authentication.

**JWT Authentication Setup:**

```csharp
// Program.cs
var builder = WebApplication.CreateBuilder(args);

// 1. Add Authentication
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
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]))
        };
    });

builder.Services.AddAuthorization();
```

### Question 8: What is JWT Authentication and how does it work?

**Answer:**
JWT (JSON Web Token) is a token-based authentication system where the server issues a signed token that clients use for subsequent requests.

**JWT Generation Example:**

```csharp
public string GenerateToken(User user)
{
    var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]));
    var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

    var claims = new[]
    {
        new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
        new Claim(JwtRegisteredClaimNames.Email, user.Email),
        new Claim(ClaimTypes.Role, user.Role),
        new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
    };

    var token = new JwtSecurityToken(
        issuer: _configuration["Jwt:Issuer"],
        audience: _configuration["Jwt:Audience"],
        claims: claims,
        expires: DateTime.UtcNow.AddHours(1),
        signingCredentials: credentials
    );

    return new JwtSecurityTokenHandler().WriteToken(token);
}
```

### Question 9: What are the differences between Minimal APIs and MVC Controllers?

| Aspect | Minimal APIs | MVC Controllers |
| --- | --- | --- |
| **Complexity** | Simple, minimal code | Structured, opinionated |
| **Performance** | Slightly faster | Slightly slower |
| **Configuration** | Inline setup | Separate files |
| **Best For** | Simple endpoints, microservices | Large applications, structured APIs |

### Question 10: Explain async/await and how it improves performance.

**Answer:**
`async/await` enables asynchronous programming, freeing threads from blocking I/O operations, which improves application throughput.

```csharp
// ❌ Bad - Blocking operations
public IActionResult GetOrders()
{
    var orders = _db.Orders.ToList();  // Blocks thread
    return Ok(orders);
}

// ✅ Good - Async operations
public async Task<IActionResult> GetOrders()
{
    var orders = await _db.Orders.ToListAsync();  // Releases thread
    return Ok(orders);
}
```

---

## 3. Entity Framework Core

### Question 11: What is the N+1 Query Problem and how do you solve it?

**Answer:**
The N+1 query problem occurs when you retrieve data from the database using a query that returns N results, and then for each result you execute an additional query to load related data.

**Solutions:**

```csharp
// Solution 1: Include (Eager Loading)
var orders = await context.Orders
    .Include(o => o.Customer)  // Loads customers in one query
    .ToListAsync();

// Solution 2: Projection (Select specific fields)
var orders = await context.Orders
    .Select(o => new OrderDto
    {
        Id = o.Id,
        CustomerName = o.Customer.Name,
        Total = o.OrderItems.Sum(oi => oi.Product.Price * oi.Quantity)
    })
    .ToListAsync();
```

### Question 12: Explain the differences between `Include`, `ThenInclude`, and `AsNoTracking`.

- `Include`: Eager loads related entities in a single query.
- `ThenInclude`: Chains multiple levels of includes for nested navigation properties.
- `AsNoTracking`: Disables change tracking for read-only queries, improving performance.

### Question 13: What are the differences between `IEnumerable` and `IQueryable`?

- `IEnumerable` executes queries in-memory, all data is loaded into memory first.
- `IQueryable` executes queries at the database level, filters and transformations are translated to SQL.

### Question 14: How do you handle database migrations in production?

**Safe Migration Strategies:**
- Use migration scripts (`dotnet ef migrations script --idempotent`)
- Apply migrations at application startup with caution
- For zero-downtime, use multiple deployment steps (deploy compatible code -> migrate -> deploy new code)

### Question 15: When would you choose Dapper over Entity Framework Core?

Choose Dapper when you need maximum performance, have complex raw SQL queries, and need fine-grained control over SQL execution. Choose EF Core for complex object mapping, automatic change tracking, and built-in migrations.

---

## 4. Angular Fundamentals

### Question 16: What is Angular and how is it different from AngularJS?

Angular is a TypeScript-based open-source web application framework led by Google. It's a complete rewrite of AngularJS, moving from a controller-based architecture to a component-based architecture.

### Question 17: Explain the Component Architecture in Angular.

Angular's component architecture divides the application UI into reusable components consisting of a TypeScript class, HTML template, and CSS styles.

### Question 18: What are Services in Angular and how does Dependency Injection work?

Services are singleton objects that encapsulate logic and data fetching. Dependency Injection allows components to receive these services via the `inject()` function or constructor without creating them directly.

### Question 19: What are Angular Lifecycle Hooks?

| Hook | Timing | Use Case |
| --- | --- | --- |
| **ngOnInit** | After first `ngOnChanges` | Initialize component, fetch data |
| **ngOnChanges** | Before `ngOnInit`, when input changes | React to input property changes |
| **ngAfterViewInit** | After view is initialized | DOM manipulation |
| **ngOnDestroy** | Before component is destroyed | Cleanup, unsubscribe |

### Question 20: What is two-way binding in Angular?

Two-way binding combines property binding and event binding to synchronize data between the component and the template using the `[(ngModel)]` syntax.

---

## 5. Angular Advanced Topics

### Question 21: What are Observables and how do they differ from Promises?

Observables handle asynchronous data streams over time, are lazy (execute on subscribe), cancellable, and have a rich set of operators. Promises handle a single value, execute immediately, and cannot be cancelled.

### Question 22: Explain Subject vs BehaviorSubject vs ReplaySubject.

- **Subject**: Multicasts values to subscribers.
- **BehaviorSubject**: Stores the latest value and emits it immediately to new subscribers.
- **ReplaySubject**: Stores N previous values and replays them to new subscribers.

### Question 23: What are the differences between `switchMap`, `mergeMap`, `concatMap`, and `exhaustMap`?

- **switchMap**: Cancels previous inner observable (great for search/autocomplete).
- **mergeMap**: Runs inner observables concurrently.
- **concatMap**: Runs inner observables sequentially.
- **exhaustMap**: Ignores new events while an inner observable is active (prevents duplicate requests).

### Question 24: What are Angular Standalone Components?

Standalone components simplify Angular application structure by removing the need for NgModules. They can be lazy-loaded directly and imported into other components directly.

### Question 25: How does Change Detection work in Angular and how do you optimize it?

Optimize by using `ChangeDetectionStrategy.OnPush`, the `AsyncPipe`, detaching/reattaching `ChangeDetectorRef`, or using Signals for fine-grained updates.

### Question 26: How do you handle memory leaks in Angular?

Always unsubscribe when the component is destroyed using the `AsyncPipe`, manual unsubscription in `ngOnDestroy`, or the `takeUntil` pattern.

### Question 27: What is `trackBy` in Angular and why is it important?

`trackBy` is used with `*ngFor` (or `track` in `@for`) to improve rendering performance by tracking items by a unique identifier, preventing Angular from destroying and recreating the entire DOM list when the array changes.

### Question 28: What is Lazy Loading in Angular?

Lazy loading loads feature modules or components only when the user navigates to them, reducing the initial bundle size and improving first paint time.

---

## 6. Full-Stack Integration

### Question 29: How do you handle CORS issues between Angular and .NET Core API?

Configure CORS in .NET Core `Program.cs` using `AddCors` and `UseCors`, specifying the Angular app's origin. Alternatively, use a `proxy.conf.json` file in Angular for development environments.

### Question 30: How do you implement Authentication with JWT in Angular + .NET Core?

The .NET backend generates a JWT upon successful login. The Angular frontend stores the token (e.g., in `localStorage`) and attaches it to subsequent requests using an HTTP Interceptor.

### Question 31: How do you handle HTTP Interceptors for error handling and authentication?

Use Angular's `HttpInterceptorFn` to globally intercept requests to add Authorization headers, and intercept responses to catch 401/403/500 errors and route the user to login or error pages accordingly.

---

## 7. Real-World Challenges & Solutions

### Question 32: How do you prevent duplicate message processing in event-driven systems?

Implement idempotency using the **Inbox Pattern**, where you store processed message IDs in a database/cache and check against them before processing a new message.

### Question 33: How do you optimize slow EF Core queries?

- Use `AsNoTracking()` for read-only queries.
- Use projection (`Select`) to fetch only required columns.
- Use `Include`/`ThenInclude` or `AsSplitQuery()` to avoid N+1 problems.
- Ensure proper database indexing.

### Question 34: How do you handle configuration across multiple environments?

Use `appsettings.json`, `appsettings.{Environment}.json`, Environment Variables, and Azure Key Vault for production secrets.

### Question 35: How do you implement Role-Based Access Control (RBAC) in Angular?

Include roles/permissions in the JWT claims. In Angular, decode the token, store the user's roles, and use Route Guards (`CanActivateFn`) to check if the user has the required role/permission before allowing navigation.

### Question 36: How do you troubleshoot message processing delays?

Monitor queue metrics (Active vs DeadLetter counts), implement distributed tracing using Correlation IDs across the Angular frontend and .NET backend, and check for database locks or slow external API calls.

### Question 37: What is the Saga Pattern?

The Saga Pattern manages distributed transactions across microservices by using a sequence of local transactions. If one step fails, compensating transactions are executed to undo the preceding steps.

---

## 8. Architecture & Design Patterns

### Question 38: Explain Clean Architecture.

Clean Architecture separates concerns into concentric layers: **Domain** (Entities, core logic), **Application** (Use cases, interfaces), **Infrastructure** (EF Core, external services), and **API** (Controllers). Dependencies point inwards towards the Domain.

### Question 39: What is the Outbox Pattern?

The Outbox Pattern ensures reliable message delivery in event-driven systems. When saving an entity to the database, an "Outbox Message" is saved in the same database transaction. A background worker then reads the outbox table and publishes the messages to the message broker.

---

## 9. Cloud Deployment & DevOps

### Question 40: How do you containerize a .NET application using Docker?

Use a multi-stage Dockerfile:
1. **Build stage**: Use the .NET SDK image to restore and publish the app.
2. **Runtime stage**: Use the lighter .NET ASP.NET runtime image, copy the published files, expose ports, and set the entrypoint.

### Question 41: How do you implement CI/CD pipelines for Angular + .NET Core?

Use GitHub Actions or Azure DevOps to:
1. Build and test the .NET API.
2. Build the Angular app (`npm run build -- --configuration production`).
3. Deploy the API to Azure App Service / Containers.
4. Deploy the Angular `dist` folder to Azure Static Web Apps or Blob Storage.

### Question 42: Common challenges hosting Angular + .NET Core on Azure Linux App Service?

- **SPA Routing**: Linux App Service doesn't have IIS URL Rewrite by default. You must configure a fallback middleware in .NET to serve `index.html` for 404s on extension-less paths.
- **File Paths**: Ensure Angular build outputs to the correct `wwwroot` folder structure expected by the .NET static file middleware.

---

## 10. Senior-Level Scenario Questions

### Question 43: Explain change detection strategy for large Angular applications.

For large apps, use `ChangeDetectionStrategy.OnPush` universally. Utilize RxJS `AsyncPipe` or Angular Signals to ensure components only re-render when their specific inputs or signals change. For high-frequency events (like animations), run them outside the Angular Zone using `NgZone.runOutsideAngular()`.

### Question 44: What are Signals and how do they change Angular development?

Signals are Angular's new reactive primitive for managing state with fine-grained reactivity. They allow Angular to know exactly which parts of the DOM depend on which pieces of state, paving the way for zoneless change detection and massive performance improvements without the boilerplate of RxJS for simple state management.

---

## Summary: Quick Reference Tables

### .NET Core Quick Reference

| Topic | Key Concept | Example |
| --- | --- | --- |
| DI Lifetimes | Transient, Scoped, Singleton | `services.AddScoped<IOrderService, OrderService>()` |
| Middleware | Request pipeline | `app.UseAuthentication(); app.UseAuthorization();` |
| JWT | Token-based auth | `[Authorize]` attribute |
| CORS | Cross-origin requests | `app.UseCors("AllowAngular")` |
| EF Core | ORM | `context.Products.ToListAsync()` |

### Angular Quick Reference

| Topic | Key Concept | Example |
| --- | --- | --- |
| Components | UI building blocks | `@Component({...})` |
| Services | Business logic | `@Injectable({ providedIn: 'root' })` |
| RxJS | Reactive programming | `observable.pipe(map())` |
| Routing | Navigation | `router.navigate(['/orders'])` |
| Forms | Template/Reactive | `[(ngModel)]` or `FormGroup` |
| Signals | Reactive state | `signal(0)` |

### Full-Stack Integration Quick Reference

| Topic | Key Concept | Example |
| --- | --- | --- |
| CORS | Allow origins | `WithOrigins("http://localhost:4200")` |
| JWT | Token auth | `Bearer ${token}` in header |
| Interceptors | HTTP middleware | `authInterceptor` for tokens |
| Proxy | Development routing | `proxy.conf.json` for dev |

---

*This comprehensive guide covers everything you need to prepare for full-stack .NET Core + Angular interviews, from fundamentals to advanced architecture patterns.*

<!-- examples:start -->
## More examples & practice

Many answers in this guide are explained in words only. These examples give code-backed answers for six of them: CORS and the dev proxy, the JWT interceptor with 401 handling, role-based route guards, the Outbox pattern, SPA hosting on .NET, and a multi-stage Dockerfile.

### Example 1 — Q29: CORS in ASP.NET Core and the Angular dev proxy
Two ways to stop the browser error "blocked by CORS policy": allow the Angular origin on the server, or avoid cross-origin calls in development with a proxy.
```csharp
// Program.cs (.NET 8)
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular", policy => policy
        .WithOrigins("http://localhost:4200", "https://app.contoso.com")
        .WithMethods("GET", "POST", "PUT", "DELETE")
        .WithHeaders("Authorization", "Content-Type"));
        // add .AllowCredentials() only when using cookies; it cannot be used with AllowAnyOrigin
});

var app = builder.Build();
app.UseRouting();
app.UseCors("AllowAngular");      // after UseRouting, before UseAuthentication
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
```
```json
// proxy.conf.json - requests to /api from ng serve are forwarded, so no CORS in dev
{
  "/api": {
    "target": "https://localhost:5001",
    "secure": false,
    "changeOrigin": true
  }
}
```
```bash
ng serve --proxy-config proxy.conf.json
# the Angular code calls the relative URL: this.http.get('/api/orders')
```
**Why it matters:** CORS is enforced by the browser, not by the API, so Postman works while the browser fails. The proxy makes the browser see one origin.

> [!WARNING]
> `AllowAnyOrigin()` together with `AllowCredentials()` is rejected by ASP.NET Core. List the exact origins instead.

### Example 2 — Q30 and Q31: Auth interceptor that adds the token and handles 401
The answer says "use an interceptor". Here is a complete functional one that only sends the token to your own API, refreshes once on 401, and logs out if that fails.
```ts
import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!req.url.startsWith('/api') || req.url.startsWith('/api/auth')) {
    return next(req);                         // do not add the token elsewhere
  }

  return next(withToken(req, auth.accessToken())).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        return auth.refresh().pipe(          // calls POST /api/auth/refresh
          switchMap(token => next(withToken(req, token))),
          catchError(e => {
            auth.logout();
            router.navigate(['/login']);
            return throwError(() => e);
          }),
        );
      }
      if (err.status === 403) router.navigate(['/forbidden']);
      return throwError(() => err);
    }),
  );
};
```
```text
GET /api/orders -> 401 (token expired)
POST /api/auth/refresh -> 200 { accessToken }
GET /api/orders (retry with new token) -> 200
```
**Why it matters:** the check on the URL stops your token from leaking to third-party APIs, and one central place handles all 401s.

### Example 3 — Q35: Role-based route guard from JWT claims (both sides)
The guide says "decode the token and use `CanActivateFn`". Here is the matching server rule and the Angular guard.
```csharp
// Server: role in the token, role checked on the endpoint
var claims = new[] { new Claim(ClaimTypes.Role, user.Role) };

app.MapDelete("/api/orders/{id:int}", (int id) => Results.NoContent())
   .RequireAuthorization(p => p.RequireRole("Admin"));
```
```ts
// auth.service.ts
roles = computed<string[]>(() => {
  const token = this.accessToken();
  if (!token) return [];
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  // ASP.NET Core writes the role under the long claim name unless mapping is changed
  const raw = payload['role'] ?? payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'];
  return raw ? ([] as string[]).concat(raw) : [];
});

// role.guard.ts
export const hasRole = (...allowed: string[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  return allowed.some(r => auth.roles().includes(r)) || inject(Router).createUrlTree(['/forbidden']);
};

// routes
{ path: 'admin', canActivate: [hasRole('Admin')], loadComponent: () => import('./admin.component').then(m => m.AdminComponent) }
```
> [!IMPORTANT]
> The guard only improves the user experience. The token can be read and the browser code changed by anyone, so the API check (`RequireRole`) is the real security.

**Why it matters:** `hasRole('Admin', 'Manager')` is a guard factory, so one function covers every route.

### Example 4 — Q39: Outbox pattern with EF Core and a background publisher
The answer describes the idea. This code saves the entity and the message in one transaction, and a worker publishes later.
```csharp
public class OutboxMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Type { get; set; } = default!;
    public string Payload { get; set; } = default!;
    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedUtc { get; set; }
}

// 1) Same SaveChanges: either both rows are saved or none
public async Task PlaceOrderAsync(Order order, CancellationToken ct)
{
    db.Orders.Add(order);
    db.OutboxMessages.Add(new OutboxMessage
    {
        Type = nameof(OrderPlaced),
        Payload = JsonSerializer.Serialize(new OrderPlaced(order.Id, order.Total))
    });
    await db.SaveChangesAsync(ct);
}

// 2) Background worker publishes pending messages
public class OutboxPublisher(IServiceScopeFactory scopes, IMessageBus bus) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        while (!stop.IsCancellationRequested)
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var batch = await db.OutboxMessages
                .Where(m => m.ProcessedUtc == null)
                .OrderBy(m => m.CreatedUtc).Take(20).ToListAsync(stop);

            foreach (var m in batch)
            {
                await bus.PublishAsync(m.Type, m.Payload, messageId: m.Id, stop); // at-least-once
                m.ProcessedUtc = DateTime.UtcNow;
            }
            await db.SaveChangesAsync(stop);
            await Task.Delay(TimeSpan.FromSeconds(2), stop);
        }
    }
}
```
**Why it matters:** publishing can fail and retry, so a message may arrive twice. The consumer must use the message `Id` as an inbox check (Q32) to stay idempotent.

### Example 5 — Q42: Serve the Angular build from ASP.NET Core with deep-link fallback
On Linux App Service there is no IIS rewrite, so refreshing `/orders/5` returns 404 unless the API serves `index.html` for unknown paths.
```csharp
// Program.cs
var app = builder.Build();

app.UseDefaultFiles();        // serves wwwroot/index.html for "/"
app.UseStaticFiles();         // js, css, assets
app.UseRouting();
app.MapControllers();          // /api/... endpoints

// Anything that is not an API route or a real file goes to Angular's router
app.MapFallbackToFile("index.html");
app.Run();
```
```text
GET /api/orders      -> JSON from the controller
GET /main-4F2A.js    -> static file
GET /orders/5        -> index.html (Angular router shows the page)
```
```bash
# Angular 17+ writes the browser build to dist/<project>/browser
ng build --configuration production
cp -r dist/my-app/browser/* ../Api/wwwroot/
```
> [!TIP]
> `MapFallbackToFile` skips URLs that look like files (they contain a dot), so a missing `main.js` correctly returns 404 instead of HTML.

**Why it matters:** the same fix works in Docker and on Linux. Without it, only the home page works after a browser refresh.

### Example 6 — Q40: Multi-stage Dockerfile for Angular plus .NET 8
Build the Angular app and the API in separate stages, then copy only the results into the small runtime image.
```dockerfile
# ---- Stage 1: Angular build
FROM node:20-alpine AS web
WORKDIR /web
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build -- --configuration production

# ---- Stage 2: .NET build
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Api/*.csproj Api/
RUN dotnet restore Api/Api.csproj
COPY Api/ Api/
RUN dotnet publish Api/Api.csproj -c Release -o /app/publish --no-restore

# ---- Stage 3: runtime image (no SDK, no Node)
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
COPY --from=web /web/dist/my-app/browser ./wwwroot
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER app
ENTRYPOINT ["dotnet", "Api.dll"]
```
```bash
docker build -t orders-app .
docker run -p 8080:8080 orders-app
```
**Why it matters:** the final image is a few hundred MB smaller because the SDK and `node_modules` are left in earlier stages. Copying the `.csproj` and `package.json` first lets Docker cache the restore layers.

### Practice
1. Write the RxJS line that makes a search box cancel the previous request (Q23).
   **Answer:** `term$.pipe(debounceTime(300), distinctUntilChanged(), switchMap(t => this.http.get('/api/search', { params: { q: t } })))`
2. Show the difference between `Subject` and `BehaviorSubject` (Q22) with output.
   **Answer:**
   ```ts
   const s = new Subject<number>(); s.next(1); s.subscribe(v => console.log('S', v));        // prints nothing
   const b = new BehaviorSubject<number>(1); b.subscribe(v => console.log('B', v));          // prints B 1 immediately
   ```
3. Which DI lifetime must the `OutboxPublisher` use for `AppDbContext`, and why does it create a scope?
   **Answer:** `AppDbContext` is Scoped and `BackgroundService` is Singleton. The worker creates a scope for each loop with `IServiceScopeFactory`, so it never keeps one context for the whole app life.
<!-- examples:end -->
