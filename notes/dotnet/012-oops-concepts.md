<!-- part: Data Access — ADO.NET & EF Core -->
# Data Access Choices for Architects — ADO.NET, ORMs & Hybrid Approaches
> From your notes · OOPS · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Despite its title, this note is an architect's guide to .NET data access: ADO.NET, ORMs, EF Core, how to choose between them, and a hybrid approach.

```mermaid
flowchart TD
    Q["Choose data access"] --> A["ADO.NET: max speed and control"]
    Q --> B["EF Core: productivity"]
    Q --> C["Hybrid"]
    C --> C1["EF Core for CRUD"]
    C --> C2["Raw SQL or Dapper for hot paths"]
    B --> D["ORM maps tables to classes"]
```

### Key points
- **ADO.NET** is the raw layer all other tools sit on; fast but verbose.
- **ORM** maps database rows to objects so you write less SQL plumbing.
- **EF Core** adds LINQ, change tracking and migrations.
- **Trade-off**: more abstraction means less control and some overhead.
- **Hybrid** architecture uses each tool where it fits best.
- **Parameterized queries** are required everywhere to stop SQL injection.
- **Decision matrix** compares speed, productivity and maintainability.

### Quick example
```csharp
// EF Core: read without tracking, then a raw SQL escape hatch
var users = await db.Users.AsNoTracking().Where(u => u.IsActive).ToListAsync();

var count = await db.Database
    .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Users WHERE IsActive = 1")
    .SingleAsync();
// users: active users; count: number of active users
```

> [!TIP]
> Give a balanced answer: EF Core for most work, raw SQL for measured performance bottlenecks.
<!-- visual:end -->

Hello. As a Senior Software Architect, I often see developers treat data access as an afterthought. However, the choice between **ADO.NET**, **Entity Framework Core (EF Core)**, and other ORMs is a critical architectural decision that impacts performance, maintainability, and scalability.

Here is a comprehensive breakdown of the .NET data access landscape, explained with real-world architectural context.

---

### 1. The Foundation: ADO.NET

Before discussing ORMs, you must understand ADO.NET. It is the raw data access layer provided by the .NET framework. It is the "metal" upon which all other tools (like EF Core, Dapper, NHibernate) are built.

#### Architectural Insight
ADO.NET provides a disconnected architecture. It is designed to be lightweight and incredibly fast because it is the closest layer to the database driver.

*   **Pros:** Maximum control, maximum performance, no "magic" overhead.
*   **Cons:** High code verbosity, manual mapping (mapping `DataReader` rows to C# objects), higher risk of SQL injection if not coded carefully.

#### Real-Time Example: High-Frequency Trading System
Imagine you are building a stock trading engine. You need to insert 5,000 trade records per second. An ORM adds too much overhead (tracking changes, generating SQL). You need raw speed.

#### Code Sample (ADO.NET)
```csharp
using System.Data;
using System.Data.SqlClient;

public class RawAdoNetRepository
{
    private readonly string _connectionString;

    public RawAdoNetRepository(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("DefaultConnection");
    }

    public async Task<User?> GetUserByIdAsync(int id)
    {
        using (var connection = new SqlConnection(_connectionString))
        {
            // 1. Create Command
            using (var command = new SqlCommand("sp_GetUserById", connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.Parameters.AddWithValue("@Id", id);

                await connection.OpenAsync();

                // 2. Execute and Read
                using (var reader = await command.ExecuteReaderAsync())
                {
                    if (await reader.ReadAsync())
                    {
                        // 3. Manual Mapping (The "Cost" of ADO.NET)
                        return new User
                        {
                            Id = Convert.ToInt32(reader["Id"]),
                            FirstName = reader["FirstName"].ToString(),
                            Email = reader["Email"].ToString(),
                            CreatedDate = Convert.ToDateTime(reader["CreatedDate"])
                        };
                    }
                }
            }
        }
        return null;
    }
}
```

---

### 2. The Concept: ORM (Object-Relational Mapping)

An ORM is a technique (and tool) that bridges the gap between object-oriented programming (C# classes) and relational databases (SQL Tables).

#### The "Impedance Mismatch"
As an architect, I deal with the "Impedance Mismatch."
*   **C# World:** Objects, Inheritance, Graphs (Parent/Child).
*   **SQL World:** Tables, Rows, Foreign Keys.

An ORM translates between these two worlds automatically.

---

### 3. The Standard: Entity Framework Core (EF Core)

EF Core is Microsoft's official, modern ORM. It acts as a "Unit of Work" and "Repository" pattern implementation out of the box.

#### Architectural Insight
EF Core uses a **Change Tracker**. When you load data, EF Core takes a "snapshot" of the object. When you call `SaveChanges()`, it compares the current state to the snapshot, generates the exact SQL (INSERT/UPDATE/DELETE) needed, and executes it.

*   **Pros:** Massive productivity boost, LINQ queries (write C#, get SQL), automatic migration management.
*   **Cons:** Steep learning curve for performance tuning, "Hidden N+1" query problems, slower than raw ADO.NET due to tracking overhead.

#### Real-Time Example: Enterprise CRM System
You are building a Customer Relationship Management system. You have complex relationships: `Customer -> Orders -> OrderItems -> Products`. Writing manual joins in ADO.NET for 50 different reports is a maintenance nightmare. EF Core handles these relationships via Navigation Properties.

#### Code Sample (EF Core)

**A. The Entity (Domain Model)**
```csharp
public class User
{
    public int Id { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    
    // Navigation Property (Relationship)
    public List<Order> Orders { get; set; }
}
```

**B. The DbContext (The Session)**
```csharp
using Microsoft.EntityFrameworkCore;

public class AppDbContext : DbContext
{
    public DbSet<User> Users { get; set; }
    public DbSet<Order> Orders { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        optionsBuilder.UseSqlServer("Your_Connection_String");
    }
}
```

**C. The Repository Logic**
```csharp
public class EfCoreRepository
{
    private readonly AppDbContext _context;

    public EfCoreRepository(AppDbContext context)
    {
        _context = context;
    }

    // SELECT: LINQ translates to SQL
    public async Task<List<User>> GetActiveUsersAsync()
    {
        return await _context.Users
                             .Where(u => u.Email.Contains("@gmail.com"))
                             .OrderBy(u => u.FirstName)
                             .ToListAsync();
    }

    // UPDATE: Change Tracking in action
    public async Task UpdateUserEmailAsync(int id, string newEmail)
    {
        var user = await _context.Users.FindAsync(id);
        if (user != null)
        {
            // Just change the property...
            user.Email = newEmail;
            
            // ...EF Core detects the change automatically
            await _context.SaveChangesAsync(); 
        }
    }
}
```

---

### 4. Architectural Comparison & Decision Matrix

When leading a team, I use the following matrix to decide which tool to use:

| Feature | ADO.NET | Entity Framework Core |
| :--- | :--- | :--- |
| **Speed** | Fastest (No overhead). | Fast, but has tracking overhead. |
| **Productivity** | Low (Manual mapping required). | High (Automatic mapping). |
| **Complexity** | High (Must write raw SQL/SPs). | Low (LINQ abstracts SQL). |
| **Maintainability** | Harder (SQL strings in code). | Easier (Code-first models). |
| **Bulk Operations** | Excellent. | Poor (unless using specific libraries). |
| **Change Tracking** | Manual. | Automatic. |

---

### 5. The "Hybrid" Architecture (Real-World Senior Advice)

In a modern microservices architecture, you don't have to pick just one.

**Scenario:**
You are architecting a large E-Commerce platform.

1.  **Use EF Core for the Catalog Service:**
    The product catalog has complex relationships (Categories, Variants, Images). Developers need to iterate quickly. EF Core makes querying nested object graphs trivial.
    *   *Code:* `_context.Categories.Include(c => c.Products).FirstOrDefault()`

2.  **Use Dapper/ADO.NET for the Reporting Service:**
    The finance team needs a massive monthly report joining 6 tables. EF Core might generate inefficient SQL or take too long to materialize objects.
    *   *Code:* Write a raw SQL query using Dapper (a Micro-ORM built on ADO.NET) to map directly to a flat DTO (Data Transfer Object). This is 10x faster.

#### Code Sample: The Hybrid Approach (Using EF Core + Raw SQL)

Did you know EF Core allows you to drop down to raw ADO.NET when needed?

```csharp
public class HybridService
{
    private readonly AppDbContext _context;

    public HybridService(AppDbContext context)
    {
        _context = context;
    }

    // Standard EF Core for CRUD
    public async Task AddOrderAsync(Order order)
    {
        _context.Orders.Add(order);
        await _context.SaveChangesAsync();
    }

    // Raw SQL for Performance (Complex Reporting)
    // This executes raw ADO.NET logic but maps results to a C# class
    public async Task<List<UserReportDto>> GetHeavyReportAsync()
    {
        var sql = @"
            SELECT u.FirstName, COUNT(o.Id) as OrderCount 
            FROM Users u 
            JOIN Orders o ON u.Id = o.UserId 
            GROUP BY u.FirstName";

        // EF Core exposes the Database connection
        var connection = _context.Database.GetDbConnection();
        await connection.OpenAsync();

        using (var command = connection.CreateCommand())
        {
            command.CommandText = sql;
            using (var reader = await command.ExecuteReaderAsync())
            {
                var results = new List<UserReportDto>();
                while (await reader.ReadAsync())
                {
                    results.Add(new UserReportDto
                    {
                        Name = reader.GetString(0),
                        OrderCount = reader.GetInt32(1)
                    });
                }
                return results;
            }
        }
    }
}
```

### Summary for the Architect

1.  **ADO.NET** is the transmission protocol. It is raw, manual, and efficient. Use it when performance is the absolute highest priority or for bulk data operations.
2.  **EF Core** is the productivity suite. It manages state, relationships, and schema migrations. Use it for 90% of standard application logic (CRUD).
3.  **The Trap:** Junior developers often use EF Core for Bulk Inserts (e.g., inserting 10,000 rows). This kills performance because EF tracks 10,000 objects in memory.
4.  **The Solution:** Use EF Core for what it's good at (Modeling/CRUD) and drop down to ADO.NET (or Dapper) for bulk operations or complex reporting queries.

This layered approach ensures you get developer velocity from EF Core and raw execution speed from ADO.NET.

<!-- examples:start -->
## More examples & practice

This note is really a data access guide: ADO.NET, EF Core, Dapper and a hybrid approach. These examples cover parts the note describes only in words or with a shortcut: proper DbContext setup, stored procedures with output parameters, concurrency, Dapper joins and sharing one transaction between EF Core and Dapper.

### Example 1 — Registering the DbContext properly (instead of a hard-coded connection string)
The note's `OnConfiguring` contains `"Your_Connection_String"`. In ASP.NET Core you configure the context through DI, read the connection string from configuration, and add retry for transient SQL errors.
```csharp
// Program.cs
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sql => sql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorNumbersToAdd: null)));

// AppDbContext: no OnConfiguring needed
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Order> Orders => Set<Order>();
}
```
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost;Database=Shop;Trusted_Connection=True;TrustServerCertificate=True"
  }
}
```
Create and apply the schema with migrations:
```bash
dotnet tool install --global dotnet-ef
dotnet ef migrations add InitialCreate
dotnet ef database update
```
```text
Build started...
Done. To undo this action, use 'ef migrations remove'
Applying migration '20261220101500_InitialCreate'.
Done.
```
**Why it matters:** `AddDbContext` registers the context as scoped (one per request), and the same code works in dev, test and production by changing only configuration.

### Example 2 — ADO.NET stored procedure with an output parameter
The note's ADO.NET sample calls a stored procedure to read a user. Creating a row and getting its new id back is the next common need, and it shows why typed parameters are better than `AddWithValue`.
```sql
CREATE OR ALTER PROCEDURE dbo.CreateUser
    @FirstName NVARCHAR(100),
    @Email     NVARCHAR(200),
    @NewId     INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO Users (FirstName, Email, CreatedDate)
    VALUES (@FirstName, @Email, SYSUTCDATETIME());
    SET @NewId = SCOPE_IDENTITY();
END
```
```csharp
using Microsoft.Data.SqlClient;
using System.Data;

public async Task<int> CreateUserAsync(string firstName, string email)
{
    await using var connection = new SqlConnection(_connectionString);
    await using var command = new SqlCommand("dbo.CreateUser", connection)
    {
        CommandType = CommandType.StoredProcedure
    };

    // Typed parameters: exact SQL type and size, so the index on Email can be used
    command.Parameters.Add("@FirstName", SqlDbType.NVarChar, 100).Value = firstName;
    command.Parameters.Add("@Email", SqlDbType.NVarChar, 200).Value = email;

    var newId = command.Parameters.Add("@NewId", SqlDbType.Int);
    newId.Direction = ParameterDirection.Output;

    await connection.OpenAsync();
    await command.ExecuteNonQueryAsync();

    return (int)newId.Value;
}
```
```text
await repo.CreateUserAsync("Asha", "asha@example.com");   // returns 1043
```
**Why it matters:** `AddWithValue` guesses the type from the C# value. A `string` becomes `NVARCHAR(n)` with `n` equal to the text length, which creates many plan variations and can cause implicit conversions that stop index use. Declaring type and size avoids both problems.

### Example 3 — Optimistic concurrency in EF Core (two people edit the same row)
The note's `UpdateUserEmailAsync` silently overwrites whatever is in the database. A `rowversion` column makes EF Core detect that someone else saved first.
```csharp
public class User
{
    public int Id { get; set; }
    public string FirstName { get; set; } = "";
    public string Email { get; set; } = "";

    [Timestamp]                       // SQL Server rowversion, changes on every update
    public byte[] RowVersion { get; set; } = [];
}

public async Task<bool> UpdateEmailAsync(int id, string newEmail)
{
    var user = await _context.Users.FindAsync(id);
    if (user is null) return false;

    user.Email = newEmail;
    try
    {
        await _context.SaveChangesAsync();
        return true;
    }
    catch (DbUpdateConcurrencyException ex)
    {
        var entry = ex.Entries.Single();
        var current = await entry.GetDatabaseValuesAsync();
        if (current is null) return false;                        // row was deleted
        var dbEmail = current.GetValue<string>(nameof(User.Email));
        _logger.LogWarning("Email was changed by someone else to {Email}", dbEmail);
        return false;                                             // tell the caller to reload
    }
}
```
SQL that EF Core sends (note the `RowVersion` check):
```sql
UPDATE [Users] SET [Email] = @p0
OUTPUT INSERTED.[RowVersion]
WHERE [Id] = @p1 AND [RowVersion] = @p2;
```
```text
Both users load row with RowVersion 0x...A1
User 1 saves  -> 1 row affected, RowVersion becomes 0x...A2
User 2 saves  -> 0 rows affected -> DbUpdateConcurrencyException
```
**Why it matters:** this is the "lost update" problem. The change tracker from the note makes updates easy, but without a concurrency token the last writer silently wins.

### Example 4 — Dapper multi-mapping: a join into a parent with children
The note says Dapper "maps directly to a flat DTO". Dapper can also build parent and child objects from one join, which is the Dapper version of EF Core's `Include`.
```csharp
public class User
{
    public int Id { get; set; }
    public string FirstName { get; set; } = "";
    public List<Order> Orders { get; set; } = new();     // must be initialised
}
public class Order { public int Id { get; set; } public int UserId { get; set; } public decimal Total { get; set; } }

public async Task<List<User>> GetUsersWithOrdersAsync()
{
    const string sql = """
        SELECT u.Id, u.FirstName,
               o.Id, o.UserId, o.Total
        FROM Users u
        LEFT JOIN Orders o ON o.UserId = u.Id
        ORDER BY u.Id
        """;

    var lookup = new Dictionary<int, User>();
    await using var conn = new SqlConnection(_connectionString);

    await conn.QueryAsync<User, Order, User>(
        sql,
        (user, order) =>
        {
            if (!lookup.TryGetValue(user.Id, out var existing))
                lookup[user.Id] = existing = user;
            if (order is not null) existing.Orders.Add(order);   // null when the user has no orders
            return existing;
        },
        splitOn: "Id");                                          // second Id starts the Order columns

    return lookup.Values.ToList();
}
```
```text
Ravi (2 orders), Asha (0 orders), Meena (1 order)
```
**Why it matters:** you control the exact SQL and avoid EF Core tracking, but you write the "stitching" yourself. For read-heavy report screens that trade-off is often worth it.

### Example 5 — One transaction shared by EF Core and Dapper
The note recommends a hybrid architecture. When both tools write in one request, they must use the same connection and transaction, or half of the work could be committed.
```csharp
using Dapper;
using Microsoft.EntityFrameworkCore.Storage;

public async Task PlaceOrderAsync(Order order)
{
    // With EnableRetryOnFailure, user transactions must run inside an execution strategy
    var strategy = _context.Database.CreateExecutionStrategy();

    await strategy.ExecuteAsync(async () =>
    {
        await using var tx = await _context.Database.BeginTransactionAsync();

        _context.Orders.Add(order);
        await _context.SaveChangesAsync();                       // EF Core part

        var conn = _context.Database.GetDbConnection();          // the SAME open connection
        await conn.ExecuteAsync(                                 // Dapper part
            "UPDATE Users SET OrderCount = OrderCount + 1 WHERE Id = @UserId",
            new { order.UserId },
            tx.GetDbTransaction());

        await tx.CommitAsync();                                  // both succeed or neither
    });
}
```
```text
Insert into Orders ......... done (EF Core)
Update Users.OrderCount .... done (Dapper, same transaction)
COMMIT
```
If the Dapper statement throws, `DisposeAsync` on `tx` rolls back, and the new order disappears as well.

**Why it matters:** a hybrid design is only safe if the transaction boundary is shared. Passing `tx.GetDbTransaction()` to Dapper is the key line.

### Practice
1. Why is `AddWithValue("@Id", id)` acceptable for an `int` but risky for a `string`?
   **Answer:** an `int` maps to exactly one SQL type. A `string` becomes `nvarchar` sized to the current text, which causes plan cache bloat and possible implicit conversions on `varchar` columns.
2. Add a read-only EF Core query that returns only `FirstName` and `Email` of users whose email ends with `@example.com`.
   **Answer:**
   ```csharp
   var rows = await _context.Users.AsNoTracking()
       .Where(u => u.Email.EndsWith("@example.com"))
       .Select(u => new { u.FirstName, u.Email })
       .ToListAsync();
   ```
3. What exception tells you another user updated the row first, and what column type supports it in SQL Server?
   **Answer:** `DbUpdateConcurrencyException`, with a `rowversion` (`[Timestamp]`) property on the entity.
<!-- examples:end -->
