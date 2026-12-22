<!-- part: Data Access — ADO.NET & EF Core -->
# ADO.NET & EF Core — Foundations, ORM Concepts & Decision Matrix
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

<!-- examples:start -->
## More examples & practice

The note compares ADO.NET and EF Core in words and warns about bulk inserts, N+1 and reporting. These examples show each of those points in code, with the EF Core 8 features that make the hybrid approach easier.

### Example 1 — Bulk insert: EF Core loop vs SqlBulkCopy
The note says EF Core "kills performance" for 10,000 rows. Here is the slow way and the fast ADO.NET way, using the same `Trades` table.
```csharp
// SLOW: 10,000 tracked entities, many round trips for batches
foreach (var t in trades) db.Trades.Add(t);
await db.SaveChangesAsync();

// FAST: SqlBulkCopy streams all rows in one operation
using Microsoft.Data.SqlClient;
using System.Data;

public static async Task BulkInsertAsync(string cs, IEnumerable<Trade> trades)
{
    var table = new DataTable();
    table.Columns.Add("Symbol", typeof(string));
    table.Columns.Add("Quantity", typeof(int));
    table.Columns.Add("Price", typeof(decimal));

    foreach (var t in trades)
        table.Rows.Add(t.Symbol, t.Quantity, t.Price);

    using var bulk = new SqlBulkCopy(cs)
    {
        DestinationTableName = "dbo.Trades",
        BatchSize = 5000
    };
    bulk.ColumnMappings.Add("Symbol", "Symbol");
    bulk.ColumnMappings.Add("Quantity", "Quantity");
    bulk.ColumnMappings.Add("Price", "Price");

    await bulk.WriteToServerAsync(table);
}

public record Trade(string Symbol, int Quantity, decimal Price);
```
Typical timing for 100,000 rows on a local SQL Server (numbers will vary):
```text
EF Core AddRange + SaveChanges : ~8-15 seconds
SqlBulkCopy                    : ~0.5-1 second
```
**Why it matters:** SqlBulkCopy uses the bulk-load protocol and skips change tracking, so it is the right tool for imports and trade feeds.

> [!TIP]
> Prefer the `Microsoft.Data.SqlClient` package. `System.Data.SqlClient`, used in the note, is in maintenance mode and does not get new features.

### Example 2 — The hidden N+1 problem and three ways to fix it
The note warns about "Hidden N+1" queries. Here a screen lists users with their order counts. Assume `User` has `List<Order> Orders` and `Order` has `Total`.
```csharp
// BAD: 1 query for users + 1 query PER user (lazy loading or a loop with queries)
var users = await db.Users.ToListAsync();
foreach (var u in users)
{
    var count = await db.Orders.CountAsync(o => o.UserId == u.Id);   // N extra queries
    Console.WriteLine($"{u.FirstName}: {count}");
}

// FIX 1: Include loads the related rows in the same query
var withOrders = await db.Users.AsNoTracking()
    .Include(u => u.Orders)
    .ToListAsync();

// FIX 2 (best for read screens): project to a DTO, only the columns you need
var rows = await db.Users.AsNoTracking()
    .Select(u => new UserOrderCountDto(u.FirstName, u.Orders.Count, u.Orders.Sum(o => o.Total)))
    .ToListAsync();

// FIX 3: many collections at once? split the query to avoid a huge join
var split = await db.Users.AsNoTracking()
    .Include(u => u.Orders)
    .AsSplitQuery()
    .ToListAsync();

public record UserOrderCountDto(string FirstName, int OrderCount, decimal TotalSpent);
```
Query count for 100 users:
```text
BAD    : 101 queries
FIX 1  : 1 query (JOIN, but loads all order columns)
FIX 2  : 1 query (GROUP-style SELECT of 3 columns)
FIX 3  : 2 queries (users, then orders)
```
**Why it matters:** the number of database round trips, not the C# code, is usually what makes a page slow. Turn on `LogTo(Console.WriteLine)` while developing to count queries.

### Example 3 — Replacing the manual DataReader with SqlQuery in EF Core 8
The note's hybrid example opens the connection and maps each column by index. EF Core 8 can run raw SQL and map to any class, with parameters.
```csharp
public record UserReportDto(string Name, int OrderCount);

public class ReportService(AppDbContext db)
{
    public Task<List<UserReportDto>> GetHeavyReportAsync(int minOrders)
    {
        // Interpolated values become real SQL parameters (safe from injection)
        return db.Database.SqlQuery<UserReportDto>($"""
                SELECT u.FirstName AS Name, COUNT(o.Id) AS OrderCount
                FROM Users u
                JOIN Orders o ON u.Id = o.UserId
                GROUP BY u.FirstName
                HAVING COUNT(o.Id) >= {minOrders}
                ORDER BY OrderCount DESC
                """)
            .ToListAsync();
    }
}
```
The generated command is parameterized:
```text
exec sp_executesql N'SELECT u.FirstName AS Name, COUNT(o.Id) AS OrderCount ...
HAVING COUNT(o.Id) >= @p0 ...', N'@p0 int', @p0=5
```
**Why it matters:** you keep raw SQL speed for the report but drop about 15 lines of manual mapping. Column names must match the DTO property names.

> [!WARNING]
> Never build the SQL with `string.Format` or `+`. Use `SqlQuery` with an interpolated string (not `SqlQueryRaw` with concatenation) so values stay parameters.

### Example 4 — Set-based updates with ExecuteUpdate (no tracking, one statement)
The note's `UpdateUserEmailAsync` loads an entity and then saves it, which costs two round trips. For simple changes on many rows, EF Core 7+ can run one `UPDATE`.
```csharp
// Deactivate every user who has not logged in for a year, in ONE statement
var cutoff = DateTime.UtcNow.AddYears(-1);

int affected = await db.Users
    .Where(u => u.LastLogin < cutoff && u.IsActive)
    .ExecuteUpdateAsync(s => s
        .SetProperty(u => u.IsActive, false)
        .SetProperty(u => u.DeactivatedOn, DateTime.UtcNow));

Console.WriteLine($"{affected} users deactivated");

// Delete old log rows the same way
await db.AuditLogs.Where(l => l.CreatedOn < cutoff).ExecuteDeleteAsync();
```
SQL sent to the server:
```sql
UPDATE [u]
SET [u].[IsActive] = CAST(0 AS bit),
    [u].[DeactivatedOn] = @p
FROM [Users] AS [u]
WHERE [u].[LastLogin] < @cutoff AND [u].[IsActive] = CAST(1 AS bit)
```
```text
1342 users deactivated
```
**Why it matters:** no entities are loaded and nothing is tracked. Remember that `ExecuteUpdate` bypasses change tracking and `SaveChanges` interceptors, so already-loaded entities in the same context will be stale.

### Example 5 — ADO.NET transaction and Dapper side by side
The note says Dapper is "a micro ORM on ADO.NET" but shows no code. This shows a transfer between two accounts with a manual ADO.NET transaction, and the same read with Dapper.
```csharp
using Dapper;
using Microsoft.Data.SqlClient;

public class AccountRepository(IConfiguration config)
{
    private readonly string _cs = config.GetConnectionString("DefaultConnection")!;

    public async Task TransferAsync(int fromId, int toId, decimal amount)
    {
        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();
        try
        {
            // Dapper extension methods accept the transaction
            await conn.ExecuteAsync(
                "UPDATE Accounts SET Balance = Balance - @amount WHERE Id = @fromId AND Balance >= @amount",
                new { amount, fromId }, tx);
            await conn.ExecuteAsync(
                "UPDATE Accounts SET Balance = Balance + @amount WHERE Id = @toId",
                new { amount, toId }, tx);

            await tx.CommitAsync();       // both updates succeed together
        }
        catch
        {
            await tx.RollbackAsync();     // or neither
            throw;
        }
    }

    public async Task<IEnumerable<UserDto>> GetUsersByCityAsync(string city)
    {
        await using var conn = new SqlConnection(_cs);
        // Dapper maps columns to properties by name: no reader loop
        return await conn.QueryAsync<UserDto>(
            "SELECT Id, FirstName, Email FROM Users WHERE City = @city", new { city });
    }
}

public record UserDto(int Id, string FirstName, string Email);
```
**Why it matters:** the same `SqlConnection` and transaction work under EF Core, Dapper and plain ADO.NET. In EF Core the equivalent is `db.Database.BeginTransactionAsync()`, and `SaveChanges` already wraps its own changes in a transaction.

### Practice
1. Make this read-only query faster without changing the result: `await db.Users.Where(u => u.IsActive).ToListAsync();`
   **Answer:** `await db.Users.AsNoTracking().Where(u => u.IsActive).ToListAsync();` because no change tracking snapshots are created.
2. What is wrong with this code, and how do you fix it?
   `var cmd = new SqlCommand("SELECT * FROM Users WHERE Name = '" + name + "'", conn);`
   **Answer:** it is open to SQL injection. Use a parameter:
   ```csharp
   var cmd = new SqlCommand("SELECT * FROM Users WHERE Name = @name", conn);
   cmd.Parameters.Add("@name", SqlDbType.NVarChar, 100).Value = name;
   ```
3. Write one EF Core statement that deletes all orders with `Total = 0`.
   **Answer:** `await db.Orders.Where(o => o.Total == 0).ExecuteDeleteAsync();`
<!-- examples:end -->
