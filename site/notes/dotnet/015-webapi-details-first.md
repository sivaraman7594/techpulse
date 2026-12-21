<!-- part: Web API, MVC & Calling APIs -->
# Building a Controller-Based Web API in ASP.NET Core — Step-by-Step Tutorial
> From your notes · WebApi · updated 22 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A step-by-step tutorial for building a controller-based ASP.NET Core Web API (a Todo CRUD API with an in-memory database), following the official Microsoft guide.

```mermaid
flowchart LR
    A["dotnet new webapi"] --> B["Add model TodoItem"]
    B --> C["Add DbContext"]
    C --> D["Register in Program.cs"]
    D --> E["Add controller"]
    E --> F["Test with OpenAPI or http file"]
```

### Key points
- **Template** created with dotnet new webapi and the use-controllers option.
- **Model** is a plain class such as TodoItem.
- **DbContext** exposes DbSet properties; the InMemory provider is for learning only.
- **Program.cs** registers services with AddDbContext and AddControllers.
- **Controller** maps GET, POST, PUT and DELETE to CRUD actions.
- **CreatedAtAction** returns 201 with a Location header.
- **DTOs** avoid exposing the entity directly.
- **Production** needs a real database such as SQL Server or PostgreSQL.

### Quick example
```csharp
[ApiController]
[Route("api/[controller]")]
public class TodoItemsController(TodoContext db) : ControllerBase
{
    [HttpGet("{id}")]
    public async Task<ActionResult<TodoItem>> Get(long id)
    {
        var item = await db.TodoItems.FindAsync(id);
        return item is null ? NotFound() : item;
    }
}
// GET /api/todoitems/1 returns 200 with the item, or 404
```

> [!TIP]
> Mention returning DTOs and correct status codes; exposing entities directly is a common mistake.
<!-- visual:end -->

## Building a Web API in ASP.NET Core

Based on the official Microsoft documentation for ASP.NET Core 10.0 (as of 2026), here's a comprehensive guide to creating a controller-based Web API. This tutorial covers the basics of building a RESTful API that interacts with a database, supporting CRUD operations (Create, Read, Update, Delete). I'll include all steps, prerequisites, code examples, and explanations. The example builds a simple "Todo" API using an in-memory database for simplicity.

This is ideal for beginners to intermediate developers. For production, replace the in-memory database with a persistent one like SQL Server or PostgreSQL.

### Prerequisites
- **Visual Studio 2022** with the **ASP.NET and web development** workload installed (for Windows users).
- **.NET SDK 9.0 or later** (Standard Term Support; ASP.NET Core 10.0 aligns with .NET 10, but core steps are similar).
- For macOS/Linux/Windows (using Visual Studio Code): Install the .NET CLI and Visual Studio Code.
- Basic knowledge of C# and REST principles.

If using Visual Studio Code, install the C# extension for better IntelliSense.

### Step 1: Create a Web API Project
Start by creating a new ASP.NET Core Web API project. This template includes a basic structure with controllers and OpenAPI (Swagger) support.

#### Using Visual Studio
1. Open Visual Studio.
2. From the **File** menu, select **New** > **Project**.
3. In the search box, enter "Web API".
4. Select the **ASP.NET Core Web API** template and click **Next**.
5. Name the project **TodoApi** and click **Next**.
6. In the **Additional information** dialog:
   - Set **Framework** to **.NET 9.0 (Standard Term Support)** or the latest.
   - Check **Enable OpenAPI support**.
   - Check **Use controllers** (uncheck for Minimal APIs if preferred).
7. Click **Create**.

#### Using .NET CLI (Visual Studio Code or Terminal)
Open a terminal and run:
```bash
dotnet new webapi --use-controllers -o TodoApi
cd TodoApi
dotnet add package Microsoft.EntityFrameworkCore.InMemory  # For in-memory DB
code -r .  # Open in VS Code (optional)
```

This creates the project structure:
- `Program.cs`: Entry point for the app.
- `Controllers/WeatherForecastController.cs`: Sample controller (we'll replace this).
- `appsettings.json`: Configuration files.

### Step 2: Add a Model Class
Models represent the data entities. Create a `Models` folder in the project root.

Add a file `Models/TodoItem.cs`:
```csharp
namespace TodoApi.Models;

public class TodoItem
{
    public long Id { get; set; }
    public string? Name { get; set; }
    public bool IsComplete { get; set; }
    // Optional: Add a secret field for over-posting demo later
    // public string? Secret { get; set; }  // Sensitive data not exposed in API
}
```

This defines a simple Todo item with an ID, name, and completion status.

### Step 3: Add a Database Context
Use Entity Framework Core (EF Core) for database interactions. Add `Models/TodoContext.cs`:
```csharp
using Microsoft.EntityFrameworkCore;

namespace TodoApi.Models;

public class TodoContext : DbContext
{
    public TodoContext(DbContextOptions<TodoContext> options) : base(options) { }

    public DbSet<TodoItem> TodoItems { get; set; } = null!;
}
```

This is the EF Core context class that manages the TodoItems entity set.

### Step 4: Register the Database Context
Update `Program.cs` to register the DbContext with dependency injection. Use an in-memory database for testing:
```csharp
using Microsoft.EntityFrameworkCore;
using TodoApi.Models;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();  // For Swagger/OpenAPI
builder.Services.AddSwaggerGen();  // For Swagger UI

// Register the in-memory DbContext
builder.Services.AddDbContext<TodoContext>(opt =>
    opt.UseInMemoryDatabase("TodoList"));

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();

app.Run();
```

This sets up Swagger for API documentation and testing (accessible at `/swagger`).

### Step 5: Scaffold a Controller
Controllers handle HTTP requests. Scaffold an API controller using EF Core for CRUD operations.

#### Using Visual Studio
1. Right-click the **Controllers** folder > **Add** > **New Scaffolded Item**.
2. Select **API Controller with actions, using Entity Framework**.
3. Choose **Model class**: TodoItem.
4. Choose **Data context class**: TodoContext.
5. Click **Add**.

#### Using .NET CLI
First, install scaffolding tools (if not already):
```bash
dotnet add package Microsoft.VisualStudio.Web.CodeGeneration.Design
dotnet add package Microsoft.EntityFrameworkCore.Design
dotnet add package Microsoft.EntityFrameworkCore.Tools
dotnet tool install -g dotnet-aspnet-codegenerator  # Or update if installed
```

Then scaffold:
```bash
dotnet aspnet-codegenerator controller -name TodoItemsController -async -api -m TodoItem -dc TodoContext -outDir Controllers
```

This generates `Controllers/TodoItemsController.cs` with async CRUD methods.

### Step 6: Examine and Update the Controller
The generated controller looks like this (simplified; full code below). It uses `[ApiController]` for automatic validation and `[Route("api/[controller]")]` for routing.

Full `TodoItemsController.cs`:
```csharp
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TodoApi.Models;

namespace TodoApi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TodoItemsController : ControllerBase
    {
        private readonly TodoContext _context;

        public TodoItemsController(TodoContext context)
        {
            _context = context;
        }

        // GET: api/TodoItems
        [HttpGet]
        public async Task<ActionResult<IEnumerable<TodoItem>>> GetTodoItems()
        {
            return await _context.TodoItems.ToListAsync();
        }

        // GET: api/TodoItems/5
        [HttpGet("{id}")]
        public async Task<ActionResult<TodoItem>> GetTodoItem(long id)
        {
            var todoItem = await _context.TodoItems.FindAsync(id);

            if (todoItem == null)
            {
                return NotFound();
            }

            return todoItem;
        }

        // PUT: api/TodoItems/5
        [HttpPut("{id}")]
        public async Task<IActionResult> PutTodoItem(long id, TodoItem todoItem)
        {
            if (id != todoItem.Id)
            {
                return BadRequest();
            }

            _context.Entry(todoItem).State = EntityState.Modified;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!TodoItemExists(id))
                {
                    return NotFound();
                }
                else
                {
                    throw;
                }
            }

            return NoContent();
        }

        // POST: api/TodoItems
        [HttpPost]
        public async Task<ActionResult<TodoItem>> PostTodoItem(TodoItem todoItem)
        {
            _context.TodoItems.Add(todoItem);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetTodoItem), new { id = todoItem.Id }, todoItem);
        }

        // DELETE: api/TodoItems/5
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteTodoItem(long id)
        {
            var todoItem = await _context.TodoItems.FindAsync(id);
            if (todoItem == null)
            {
                return NotFound();
            }

            _context.TodoItems.Remove(todoItem);
            await _context.SaveChangesAsync();

            return NoContent();
        }

        private bool TodoItemExists(long id)
        {
            return _context.TodoItems.Any(e => e.Id == id);
        }
    }
}
```

- **GET /api/todoitems**: Returns all items (200 OK with array).
- **GET /api/todoitems/{id}**: Returns item by ID (200 OK or 404 Not Found).
- **POST /api/todoitems**: Creates new item (201 Created with Location header).
- **PUT /api/todoitems/{id}**: Updates item (204 No Content or 400/404 errors).
- **DELETE /api/todoitems/{id}**: Deletes item (204 No Content or 404 Not Found).

Update the POST method to use `nameof` for better refactoring:
```csharp
return CreatedAtAction(nameof(GetTodoItem), new { id = todoItem.Id }, todoItem);
```

### Step 7: Run and Test the API
#### Run the App
- In Visual Studio: Press Ctrl+F5 (run without debugging).
- In Terminal: `dotnet run --launch-profile https`.

The app runs on `https://localhost:<port>` (e.g., 7043) and `http://localhost:<port>`.

Trust HTTPS cert if prompted:
```bash
dotnet dev-certs https --trust
```

#### Test with Swagger
- Navigate to `https://localhost:<port>/swagger`.
- Use the UI to test endpoints:
  - POST: Send `{ "name": "Walk the dog", "isComplete": true }` → Expect 201 Created.
  - GET: Retrieve all or by ID.
  - PUT: Update an existing item.
  - DELETE: Remove by ID.

#### Test with HTTP Requests (e.g., Postman or curl)
- POST: 
  ```bash
  curl -X POST "https://localhost:7043/api/todoitems" -H "Content-Type: application/json" -d "{\"name\":\"Buy groceries\",\"isComplete\":false}"
  ```
- GET: 
  ```bash
  curl "https://localhost:7043/api/todoitems"
  ```
Expected JSON response for GET all:
```json
[
  {
    "id": 1,
    "name": "Walk the dog",
    "isComplete": true
  },
  {
    "id": 2,
    "name": "Buy groceries",
    "isComplete": false
  }
]
```

### Step 8: Prevent Over-Posting (Optional Security Enhancement)
To avoid exposing sensitive fields (e.g., a "Secret" property), use a DTO (Data Transfer Object).

Add `Models/TodoItemDTO.cs`:
```csharp
namespace TodoApi.Models;

public class TodoItemDTO
{
    public long Id { get; set; }
    public string? Name { get; set; }
    public bool IsComplete { get; set; }
}
```

Update the controller to use DTOs:
- Add a mapping method:
  ```csharp
  private static TodoItemDTO ItemToDTO(TodoItem todoItem) =>
      new TodoItemDTO
      {
          Id = todoItem.Id,
          Name = todoItem.Name,
          IsComplete = todoItem.IsComplete
      };
  ```
- Update GET methods to return DTOs.
- Update POST/PUT to map DTO to TodoItem.

This ensures clients can't set or see hidden fields like "Secret".

### Additional Features and Best Practices
- **Error Handling**: Use `[ApiController]` for automatic 400 Bad Request on invalid models.
- **Validation**: Add data annotations to models, e.g., `[Required]` on Name.
- **Production DB**: Replace `UseInMemoryDatabase` with `UseSqlServer(connectionString)`.
- **Authentication**: Add JWT or Azure AD for securing endpoints (see separate tutorials).
- **Deployment**: Publish to Azure App Service or Docker.
- **Performance**: Use async methods, caching, and pagination for large datasets.

### Common Endpoints and Responses
| API Method | Description | Request Body | Response |
|------------|-------------|--------------|----------|
| GET /api/todoitems | Get all items | None | 200 OK with array of items |
| GET /api/todoitems/{id} | Get by ID | None | 200 OK with item or 404 Not Found |
| POST /api/todoitems | Create item | JSON item | 201 Created with item and Location header |
| PUT /api/todoitems/{id} | Update item | JSON item | 204 No Content or 400/404 |
| DELETE /api/todoitems/{id} | Delete item | None | 204 No Content or 404 |

For more advanced topics like Minimal APIs, authentication, or deployment, refer to the official docs. If you need code for a specific feature (e.g., authentication), let me know!

<!-- examples:start -->
## More examples & practice

The note describes DTOs, validation, switching to a real database and paging in a few lines. These examples show each of them in code for the same Todo API (EF Core 8, controllers).

### Example 1 — Over-posting: why the DTO matters
The note says DTOs stop clients from setting hidden fields but shows only the mapping method. Suppose `TodoItem` has a `Secret` property. With the entity as the request body, a client can write it.
```csharp
public class TodoItem
{
    public long Id { get; set; }
    public string? Name { get; set; }
    public bool IsComplete { get; set; }
    public string? Secret { get; set; }       // internal only
}

// BAD: binds the entity directly
[HttpPost]
public async Task<ActionResult<TodoItem>> PostTodoItem(TodoItem item)
{
    _context.TodoItems.Add(item);
    await _context.SaveChangesAsync();
    return CreatedAtAction(nameof(GetTodoItem), new { id = item.Id }, item);
}
```
```text
POST /api/todoitems
{ "name": "Pay rent", "isComplete": false, "secret": "admin-only-value" }

201 Created
{ "id": 1, "name": "Pay rent", "isComplete": false, "secret": "admin-only-value" }
```
The client both set and read the secret. Now the same action with a DTO:
```csharp
public record TodoItemDto(long Id, string? Name, bool IsComplete);

private static TodoItemDto ToDto(TodoItem t) => new(t.Id, t.Name, t.IsComplete);

[HttpPost]
public async Task<ActionResult<TodoItemDto>> PostTodoItem(TodoItemDto dto)
{
    var item = new TodoItem { Name = dto.Name, IsComplete = dto.IsComplete };  // Id and Secret are never taken from the client
    _context.TodoItems.Add(item);
    await _context.SaveChangesAsync();
    return CreatedAtAction(nameof(GetTodoItem), new { id = item.Id }, ToDto(item));
}
```
```json
{ "id": 1, "name": "Pay rent", "isComplete": false }
```
**Why it matters:** The unknown `secret` field in the request is simply ignored, and the response can never leak it.

### Example 2 — Validation and the automatic 400 response
`[ApiController]` validates the model before your action runs. Add rules with data annotations and the framework returns a standard problem details body.
```csharp
public class CreateTodoRequest
{
    [Required, StringLength(100, MinimumLength = 3)]
    public string? Name { get; set; }

    public bool IsComplete { get; set; }
}

[HttpPost]
public async Task<ActionResult<TodoItemDto>> Create(CreateTodoRequest request)
{
    // Only reached when ModelState is valid
    var item = new TodoItem { Name = request.Name, IsComplete = request.IsComplete };
    _context.TodoItems.Add(item);
    await _context.SaveChangesAsync();
    return CreatedAtAction(nameof(GetTodoItem), new { id = item.Id }, ToDto(item));
}
```
```json
// POST /api/todoitems   { "name": "ab" }   ->   400 Bad Request
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "Name": [ "The field Name must be a string with a minimum length of 3 and a maximum length of 100." ]
  }
}
```
**Why it matters:** You write no `if (!ModelState.IsValid)` code, and every client gets the same error shape.

### Example 3 — Replace the in-memory database with SQL Server
The note says "use SQL Server in production". These are the exact steps, including migrations.
```bash
dotnet add package Microsoft.EntityFrameworkCore.SqlServer
dotnet add package Microsoft.EntityFrameworkCore.Design
dotnet tool install --global dotnet-ef

dotnet ef migrations add InitialCreate
dotnet ef database update
```
```csharp
// Program.cs  (replaces UseInMemoryDatabase)
builder.Services.AddDbContext<TodoContext>(opt =>
    opt.UseSqlServer(builder.Configuration.GetConnectionString("TodoDb")));
```
```json
// appsettings.Development.json
{
  "ConnectionStrings": {
    "TodoDb": "Server=(localdb)\\MSSQLLocalDB;Database=TodoDb;Trusted_Connection=True;TrustServerCertificate=True"
  }
}
```
> [!TIP]
> The in-memory provider does not enforce relational rules such as foreign keys or unique indexes, so a test can pass there and fail on SQL Server. Test against a real database before release.

### Example 4 — Paging and filtering the list endpoint
Returning every row (`ToListAsync()` on the whole table) will not scale. Add `page`, `pageSize` and a filter, and return the total count in a header.
```csharp
[HttpGet]
public async Task<ActionResult<IEnumerable<TodoItemDto>>> GetTodoItems(
    bool? isComplete, int page = 1, int pageSize = 20)
{
    pageSize = Math.Clamp(pageSize, 1, 100);          // protect the server
    page = Math.Max(page, 1);

    var query = _context.TodoItems.AsNoTracking();
    if (isComplete is not null)
        query = query.Where(t => t.IsComplete == isComplete);

    var total = await query.CountAsync();
    var items = await query
        .OrderBy(t => t.Id)                            // paging needs a stable order
        .Skip((page - 1) * pageSize)
        .Take(pageSize)
        .Select(t => new TodoItemDto(t.Id, t.Name, t.IsComplete))
        .ToListAsync();

    Response.Headers["X-Total-Count"] = total.ToString();
    return items;
}
```
```text
GET /api/todoitems?isComplete=false&page=2&pageSize=2

200 OK
X-Total-Count: 5
[ { "id": 3, "name": "Call bank", "isComplete": false },
  { "id": 4, "name": "Book flights", "isComplete": false } ]
```
**Why it matters:** `.Select` into the DTO also means EF only reads the three columns you need.

### Example 5 — The same endpoints as a minimal API
The tutorial is controller-based, but the "Use controllers" box can be unchecked. This is the same CRUD with minimal APIs and `TypedResults`.
```csharp
var todos = app.MapGroup("/api/todoitems");

todos.MapGet("/", async (TodoContext db) =>
    await db.TodoItems.Select(t => new TodoItemDto(t.Id, t.Name, t.IsComplete)).ToListAsync());

todos.MapGet("/{id:long}", async Task<Results<Ok<TodoItemDto>, NotFound>> (long id, TodoContext db) =>
    await db.TodoItems.FindAsync(id) is { } t
        ? TypedResults.Ok(new TodoItemDto(t.Id, t.Name, t.IsComplete))
        : TypedResults.NotFound());

todos.MapPost("/", async (TodoItemDto dto, TodoContext db) =>
{
    var item = new TodoItem { Name = dto.Name, IsComplete = dto.IsComplete };
    db.TodoItems.Add(item);
    await db.SaveChangesAsync();
    return TypedResults.Created($"/api/todoitems/{item.Id}", new TodoItemDto(item.Id, item.Name, item.IsComplete));
});

todos.MapDelete("/{id:long}", async Task<Results<NoContent, NotFound>> (long id, TodoContext db) =>
{
    if (await db.TodoItems.FindAsync(id) is not { } t) return TypedResults.NotFound();
    db.TodoItems.Remove(t);
    await db.SaveChangesAsync();
    return TypedResults.NoContent();
});
```
**Why it matters:** `Results<Ok<...>, NotFound>` is documented in OpenAPI automatically, so the possible status codes are part of the method signature.

### Practice
1. Which status code and header does the POST action return on success, and what is `nameof(GetTodoItem)` used for?
   **Answer:** 201 Created with a `Location` header such as `/api/TodoItems/1`. `CreatedAtAction` uses the action name to build that URL.
2. Add a rule that `Name` may not contain only spaces.
   **Answer:** Add `[RegularExpression(@".*\S.*", ErrorMessage = "Name cannot be blank.")]` to `Name`, or use `string.IsNullOrWhiteSpace` in a custom `IValidatableObject`.
3. Change the PUT action so it does not use `EntityState.Modified` on a client-supplied entity.
   **Answer:** Load first, then copy only the allowed fields: `var t = await _context.TodoItems.FindAsync(id); if (t is null) return NotFound(); t.Name = dto.Name; t.IsComplete = dto.IsComplete; await _context.SaveChangesAsync(); return NoContent();`
<!-- examples:end -->
