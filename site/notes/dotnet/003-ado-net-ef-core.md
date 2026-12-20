<!-- part: Complete guides -->
# ADO.net & EF Core
> From your notes · EF & ADO · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> ADO.NET is the raw, fastest data access layer; EF Core and Dapper are built on top of it. Choose by trade-off: control and speed versus productivity.

```mermaid
flowchart TD
    APP["Application code"] --> EF["EF Core (full ORM)"]
    APP --> DP["Dapper (micro ORM)"]
    APP --> ADO["ADO.NET (raw)"]
    EF --> ADO
    DP --> ADO
    ADO --> DRV["Database driver"]
    DRV --> DB["SQL Server"]
```

### Key points
- **ADO.NET** gives maximum control and speed but needs manual mapping and more code.
- **Parameters** (not string concatenation) prevent SQL injection in every layer.
- **EF Core** maps entities to tables, tracks changes and generates SQL from LINQ.
- **Change tracking** has a cost; use AsNoTracking for read-only queries.
- **Dapper** maps query results to objects with little overhead.
- **Migrations** in EF Core version the database schema alongside code.
- **Hybrid approach** is common: EF Core for CRUD, raw SQL or Dapper for hot paths.

### Quick example
```csharp
// ADO.NET with a parameter
using var conn = new SqlConnection(cs);
using var cmd = new SqlCommand("SELECT Email FROM Users WHERE Id = @Id", conn);
cmd.Parameters.AddWithValue("@Id", 5);
await conn.OpenAsync();
var email = (string?)await cmd.ExecuteScalarAsync();

// EF Core equivalent
var email2 = await db.Users.AsNoTracking()
    .Where(u => u.Id == 5).Select(u => u.Email).FirstOrDefaultAsync();
// Both return the same email
```

> [!TIP]
> Do not say one tool is always better. Explain the trade-off and name a scenario for each.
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
