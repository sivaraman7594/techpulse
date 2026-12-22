<!-- part: LINQ Guide & Query Banks -->
# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)
> From your notes · Claude · updated 4 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A full LINQ guide: query vs method syntax, deferred execution, every standard operator category, null handling, IEnumerable vs IQueryable, PLINQ and pitfalls.

```mermaid
flowchart LR
    A["LINQ"] --> B["Syntax"]
    A --> C["Execution"]
    A --> D["Operators"]
    A --> E["Providers"]
    B --> B1["Query syntax"]
    B --> B2["Method syntax"]
    C --> C1["Deferred"]
    C --> C2["Immediate"]
    D --> D1["Filter, project, order, group"]
    D --> D2["Join, set, partition"]
    D --> D3["Aggregate, quantify, element"]
    E --> E1["Objects, EF, XML, PLINQ"]
```

### Key points
- **Query vs method syntax** - same result; method syntax covers every operator.
- **Deferred execution** - Where, Select, OrderBy run when enumerated.
- **Immediate execution** - ToList, Count, Sum, First run right away.
- **IEnumerable vs IQueryable** - in-memory delegates vs expression trees translated to SQL.
- **First vs Single** - First takes the first match; Single throws if not exactly one.
- **OrDefault variants** - return default instead of throwing.
- **GroupBy** - yields groups with a Key; use Select to aggregate.
- **SelectMany** - flattens nested collections.
- **Pitfalls** - multiple enumeration, closures over changing variables, ToList too early.

### Quick example
```csharp
var people = new[] { ("Asha", 30), ("Ravi", 25), ("Meena", 30) };
var q = people.Where(p => p.Item2 >= 30).Select(p => p.Item1);  // not run yet
foreach (var n in q) Console.WriteLine(n);
// Asha
// Meena
```

> [!TIP]
> The classic question is deferred execution: show that changing the source after defining the query changes the result.
<!-- visual:end -->

## Complete LINQ Guide — All Topics, Details & Sample Code

LINQ = **Language Integrated Query**. It lets you query collections (in-memory, databases, XML) using a consistent, SQL-like syntax directly in C#.

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

## 1.1 Why LINQ?
- Unified query syntax across different data sources (objects, SQL, XML, JSON).
- Compile-time type checking and IntelliSense support.
- Less code than manual loops/filters.

## 1.2 LINQ Providers (Flavors)

| Provider | Data Source |
|---|---|
| LINQ to Objects | In-memory collections (List, Array, etc.) |
| LINQ to Entities | Entity Framework / databases |
| LINQ to SQL | SQL Server (legacy, older ORM) |
| LINQ to XML | XML documents (XDocument, XElement) |
| PLINQ | Parallel LINQ — multi-threaded queries on in-memory data |

## 1.3 Namespaces Required

```csharp
using System;
using System.Linq;
using System.Collections.Generic;
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

LINQ can be written in two equivalent styles.

**Query Syntax (SQL-like):**
```csharp
var result = from emp in employees
             where emp.Salary > 50000
             orderby emp.Name
             select emp;
```

**Method Syntax (Lambda/Fluent):**
```csharp
var result = employees
                .Where(emp => emp.Salary > 50000)
                .OrderBy(emp => emp.Name);
```

| Aspect | Query Syntax | Method Syntax |
|---|---|---|
| Readability | Closer to SQL, good for complex joins | More concise for simple filters |
| Compiler | Translated internally into method syntax anyway | Native |
| Some operators (e.g. Aggregate, Count-with-index) | Not available directly | Available |

> Both compile down to the same IL — choice is mostly about readability. Method syntax is more common in real-world code because it supports every LINQ operator.

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

```csharp
// Syntax: (parameters) => expression
Func<int, int> square = x => x * x;
Func<int, int, int> add = (a, b) => a + b;
Action<string> print = msg => Console.WriteLine(msg);
Predicate<int> isEven = n => n % 2 == 0;
```

- `x => x.Age > 18` — used inside `Where`, `Select`, etc.
- Lambdas capture outer variables (closures) — be careful in loops:

```csharp
// Common pitfall (fixed in C# 5+, but still worth knowing)
var funcs = new List<Func<int>>();
for (int i = 0; i < 3; i++)
{
    int local = i;              // capture local copy
    funcs.Add(() => local);
}
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

This is one of the MOST asked LINQ interview topics.

| Deferred (Lazy) | Immediate (Eager) |
|---|---|
| Where, Select, OrderBy, GroupBy, Join, Take, Skip | ToList(), ToArray(), ToDictionary(), Count(), Sum(), First(), Any() |
| Query is NOT run until enumerated (foreach or ToList) | Runs immediately when called |

```csharp
var numbers = new List<int> { 1, 2, 3 };
var query = numbers.Where(n => n > 1);   // NOT executed yet

numbers.Add(4);                           // list changed

foreach (var n in query)                  // executed HERE
    Console.WriteLine(n);                 // Output: 2, 3, 4 (includes the new item!)
```

**Why it matters:** If the underlying data source changes before enumeration, deferred queries reflect the updated data — this can cause subtle bugs if not understood.

```csharp
var listSnapshot = numbers.Where(n => n > 1).ToList(); // executes NOW, snapshot taken
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

## 5.1 Filtering

### Where
```csharp
var adults = people.Where(p => p.Age >= 18);
```

### OfType<T>
Filters elements of a specific type from a non-generic or mixed collection.
```csharp
ArrayList mixed = new ArrayList { 1, "two", 3, "four" };
var onlyStrings = mixed.OfType<string>();  // "two", "four"
```

---

## 5.2 Projection

### Select
Transforms each element.
```csharp
var names = employees.Select(e => e.Name);
var summary = employees.Select(e => new { e.Name, e.Salary }); // anonymous type
```

### SelectMany
Flattens nested collections into a single sequence.
```csharp
class Department { public string Name; public List<string> Employees; }

var departments = new List<Department>
{
    new Department { Name = "IT", Employees = new List<string> { "Raj", "Kumar" } },
    new Department { Name = "HR", Employees = new List<string> { "Anita" } }
};

var allEmployees = departments.SelectMany(d => d.Employees);
// Result: Raj, Kumar, Anita (flattened single list)
```

**Select vs SelectMany:**

| Aspect | Select | SelectMany |
|---|---|---|
| Output shape | Same structure (list of lists stays list of lists) | Flattens into one single sequence |
| Use case | Simple projection | Nested/child collections |

---

## 5.3 Ordering

```csharp
var sortedAsc = employees.OrderBy(e => e.Salary);
var sortedDesc = employees.OrderByDescending(e => e.Salary);

// Multi-level sorting
var multiSort = employees.OrderBy(e => e.Department).ThenBy(e => e.Name);

var reversed = employees.Reverse(); // reverses current order (not sorting)
```

| Method | Purpose |
|---|---|
| OrderBy / OrderByDescending | Primary sort |
| ThenBy / ThenByDescending | Secondary sort (used after OrderBy) |
| Reverse | Reverses order of elements as-is |

---

## 5.4 Grouping

```csharp
var groups = employees.GroupBy(e => e.Department);

foreach (var group in groups)
{
    Console.WriteLine($"Department: {group.Key}");
    foreach (var emp in group)
        Console.WriteLine($"  {emp.Name}");
}
```

### GroupBy with aggregation
```csharp
var deptSalary = employees
    .GroupBy(e => e.Department)
    .Select(g => new { Department = g.Key, TotalSalary = g.Sum(e => e.Salary) });
```

### ToLookup
Similar to GroupBy but executes immediately (not deferred) and supports indexer access.
```csharp
var lookup = employees.ToLookup(e => e.Department);
var itEmployees = lookup["IT"];  // immediate indexed access
```

---

## 5.5 Joining

### Join (Inner Join)
```csharp
var result = employees.Join(
    departments,
    emp => emp.DeptId,
    dept => dept.Id,
    (emp, dept) => new { emp.Name, dept.Name }
);
```

### GroupJoin (like SQL LEFT JOIN / grouped join)
```csharp
var result = departments.GroupJoin(
    employees,
    dept => dept.Id,
    emp => emp.DeptId,
    (dept, empGroup) => new { Department = dept.Name, Employees = empGroup }
);
```

| Aspect | Join | GroupJoin |
|---|---|---|
| Result shape | Flat, one row per match (like SQL INNER JOIN) | Grouped, nested collection per outer element |
| No match | Excludes it (inner join behavior) | Includes with empty group (can simulate LEFT JOIN) |

### Simulating LEFT JOIN
```csharp
var leftJoin = departments
    .GroupJoin(employees, d => d.Id, e => e.DeptId, (d, empGroup) => new { d, empGroup })
    .SelectMany(
        x => x.empGroup.DefaultIfEmpty(),
        (x, emp) => new { Department = x.d.Name, Employee = emp?.Name ?? "No Employee" }
    );
```

---

## 5.6 Set Operations

```csharp
var list1 = new[] { 1, 2, 3, 4 };
var list2 = new[] { 3, 4, 5, 6 };

var union = list1.Union(list2);        // 1,2,3,4,5,6 (distinct combined)
var intersect = list1.Intersect(list2); // 3,4 (common elements)
var except = list1.Except(list2);       // 1,2 (in list1 but not list2)
var distinct = list1.Concat(list1).Distinct(); // removes duplicates
```

| Method | Result |
|---|---|
| Union | Combines both, removes duplicates |
| Intersect | Only common elements |
| Except | Elements in first but not second |
| Distinct | Removes duplicate elements |

---

## 5.7 Partitioning

```csharp
var firstThree = numbers.Take(3);
var skipFirstTwo = numbers.Skip(2);
var takeWhileSmall = numbers.TakeWhile(n => n < 5);   // stops at first failure
var skipWhileSmall = numbers.SkipWhile(n => n < 5);   // skips until first failure, then takes rest
var page2 = numbers.Skip(10).Take(10);                 // pagination pattern

// C# 8+ 
var chunks = numbers.Chunk(3); // splits into groups of 3
```

**TakeWhile vs Where (important distinction):**
```csharp
var nums = new[] { 1, 2, 3, 10, 1, 2 };
var takeWhile = nums.TakeWhile(n => n < 5); // 1,2,3 (STOPS at 10, ignores rest even though later 1,2 also < 5)
var where = nums.Where(n => n < 5);          // 1,2,3,1,2 (checks EVERY element)
```

---

## 5.8 Aggregation

```csharp
int count = employees.Count();
int countFiltered = employees.Count(e => e.Salary > 50000);
decimal totalSalary = employees.Sum(e => e.Salary);
decimal avgSalary = employees.Average(e => e.Salary);
decimal maxSalary = employees.Max(e => e.Salary);
decimal minSalary = employees.Min(e => e.Salary);

// Aggregate - custom accumulation
int product = new[] { 1, 2, 3, 4 }.Aggregate((acc, x) => acc * x); // 24
string csv = new[] { "a", "b", "c" }.Aggregate((acc, x) => acc + "," + x); // "a,b,c"

// Aggregate with seed value
int sumPlusTen = new[] { 1, 2, 3 }.Aggregate(10, (acc, x) => acc + x); // 16
```

---

## 5.9 Quantifiers (return bool)

```csharp
bool anyOver50k = employees.Any(e => e.Salary > 50000);
bool allAdults = people.All(p => p.Age >= 18);
bool containsRaj = names.Contains("Raj");
bool hasAny = employees.Any(); // just checks if collection has elements at all
```

---

## 5.10 Element Operators

```csharp
var first = employees.First();                 // throws if empty
var firstOrNull = employees.FirstOrDefault();   // returns null/default if empty
var last = employees.Last();
var lastOrNull = employees.LastOrDefault();
var single = employees.Single(e => e.Id == 5);       // throws if 0 or 2+ matches
var singleOrNull = employees.SingleOrDefault(e => e.Id == 5); // null if 0, throws if 2+
var third = employees.ElementAt(2);              // throws if out of range
var thirdSafe = employees.ElementAtOrDefault(2);  // returns default if out of range
```

| Method | Empty collection | Multiple matches |
|---|---|---|
| First() | Throws | Returns first |
| FirstOrDefault() | Returns default | Returns first |
| Single() | Throws | Throws |
| SingleOrDefault() | Returns default | Throws |
| Last() | Throws | Returns last |
| ElementAt(i) | Throws if out of range | N/A |

---

## 5.11 Conversion Methods

```csharp
List<Employee> list = query.ToList();
Employee[] array = query.ToArray();
Dictionary<int, Employee> dict = employees.ToDictionary(e => e.Id);
HashSet<int> set = numbers.ToHashSet();
IEnumerable<Employee> asEnum = dbSet.AsEnumerable();  // forces client-side evaluation
IQueryable<Employee> asQuery = list.AsQueryable();    // wraps as queryable
IEnumerable<object> casted = objList.Cast<object>();  // casts each element
```

---

## 5.12 Generation Methods (static, don't operate on existing collection)

```csharp
var range = Enumerable.Range(1, 5);        // 1,2,3,4,5
var repeated = Enumerable.Repeat("Hi", 3); // "Hi","Hi","Hi"
var empty = Enumerable.Empty<int>();        // empty sequence, useful for defaults
```

---

## 5.13 Concatenation & Equality

```csharp
var combined = list1.Concat(list2);           // appends, KEEPS duplicates (unlike Union)
bool equal = list1.SequenceEqual(list2);       // true if same elements in same order
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

Used to store intermediate results within a query expression.

```csharp
var result = from e in employees
             let bonus = e.Salary * 0.1m
             where bonus > 5000
             select new { e.Name, bonus };
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

```csharp
var projected = employees.Select(e => new { e.Name, e.Department });
foreach (var item in projected)
    Console.WriteLine($"{item.Name} - {item.Department}");
```
Anonymous types are compiler-generated, immutable, and useful for temporary projections without creating a full class.

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

```csharp
var safeNames = employees?.Select(e => e.Name) ?? Enumerable.Empty<string>();

var validSalaries = employees
    .Where(e => e.Salary != null)
    .Select(e => e.Salary.Value);
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

| Aspect | IEnumerable | IQueryable |
|---|---|---|
| Execution | In-memory (LINQ to Objects) | Translated to SQL (LINQ to Entities/SQL) |
| Filtering location | Client-side (after data pulled) | Server-side (in the database) |
| Extending with custom logic | Any C# method works | Only expressions translatable to SQL work |

```csharp
// BAD - pulls entire table into memory THEN filters
IEnumerable<Employee> bad = dbContext.Employees.ToList().Where(e => e.Salary > 50000);

// GOOD - filter translated to SQL WHERE clause, only matching rows fetched
IQueryable<Employee> good = dbContext.Employees.Where(e => e.Salary > 50000);
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

Runs LINQ queries across multiple threads for CPU-bound, large in-memory collections.

```csharp
var result = numbers.AsParallel()
                     .Where(n => IsPrime(n))
                     .ToList();

// Preserve original ordering if needed (slight perf cost)
var ordered = numbers.AsParallel().AsOrdered().Where(n => n > 100).ToList();
```

**Caution:** PLINQ is only beneficial for CPU-heavy operations on large datasets; for small collections or I/O-bound work, overhead can make it slower.

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

```csharp
XElement root = new XElement("Employees",
    new XElement("Employee", new XAttribute("Id", 1), "Raj"),
    new XElement("Employee", new XAttribute("Id", 2), "Kumar")
);

var names = root.Elements("Employee").Select(e => e.Value);
var ids = root.Elements("Employee").Select(e => (int)e.Attribute("Id"));
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

1. **Multiple enumeration of deferred query** — a query re-runs every time it's enumerated (e.g., in a `foreach` and then `.Count()`), which can hit the database twice. Call `.ToList()` once if you need to reuse the result.

```csharp
var query = dbContext.Orders.Where(o => o.Total > 100); // deferred
var count = query.Count();     // hits DB
var list = query.ToList();     // hits DB AGAIN
// Fix: var list = query.ToList(); var count = list.Count;
```

2. **N+1 query problem** — accessing navigation properties in a loop without `.Include()` triggers a separate query per iteration (lazy loading trap).

```csharp
// BAD - N+1 queries
foreach (var order in dbContext.Orders)
    Console.WriteLine(order.Customer.Name); // separate query each time

// GOOD - single query with Include
foreach (var order in dbContext.Orders.Include(o => o.Customer))
    Console.WriteLine(order.Customer.Name);
```

3. **Using client-side methods inside IQueryable** — throws runtime exceptions because EF can't translate arbitrary C# methods to SQL.

```csharp
// Might fail: EF can't translate custom C# method to SQL
var result = dbContext.Employees.Where(e => MyCustomCheck(e)).ToList(); // BAD
```

4. **Comparing null incorrectly** — remember `== null` works fine in LINQ to Entities and is translated to `IS NULL`.

5. **Avoid `Count() > 0`; use `Any()` instead** — `Any()` short-circuits on the first match, `Count()` enumerates everything.

```csharp
if (list.Any())     // Efficient
if (list.Count() > 0) // Less efficient for large/deferred sequences
```

6. **OrderBy before GroupBy has no guaranteed effect** — ordering isn't preserved through grouping by default in all providers; re-sort after grouping if order matters.

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

```csharp
class Employee
{
    public int Id;
    public string Name;
    public string Department;
    public decimal Salary;
}

var employees = new List<Employee>
{
    new Employee { Id = 1, Name = "Raj", Department = "IT", Salary = 60000 },
    new Employee { Id = 2, Name = "Anita", Department = "HR", Salary = 45000 },
    new Employee { Id = 3, Name = "Kumar", Department = "IT", Salary = 75000 },
    new Employee { Id = 4, Name = "Priya", Department = "Finance", Salary = 55000 },
};

var report = employees
    .Where(e => e.Salary > 40000)                       // filter
    .GroupBy(e => e.Department)                          // group
    .Select(g => new
    {
        Department = g.Key,
        TotalSalary = g.Sum(e => e.Salary),               // aggregate
        AverageSalary = g.Average(e => e.Salary),
        TopEarner = g.OrderByDescending(e => e.Salary).First().Name  // nested query
    })
    .OrderByDescending(r => r.TotalSalary);                // final sort

foreach (var row in report)
{
    Console.WriteLine($"{row.Department}: Total={row.TotalSalary}, Avg={row.AverageSalary}, Top={row.TopEarner}");
}
```

---

# LINQ Complete Guide — Operators, Joins, Grouping & Sample Code (Claude)

| Category | Operators |
|---|---|
| Filtering | Where, OfType |
| Projection | Select, SelectMany |
| Ordering | OrderBy, OrderByDescending, ThenBy, ThenByDescending, Reverse |
| Grouping | GroupBy, ToLookup |
| Joining | Join, GroupJoin |
| Set Ops | Distinct, Union, Intersect, Except |
| Partitioning | Take, Skip, TakeWhile, SkipWhile, Chunk |
| Aggregation | Count, Sum, Average, Min, Max, Aggregate |
| Quantifiers | Any, All, Contains |
| Element | First(OrDefault), Last(OrDefault), Single(OrDefault), ElementAt(OrDefault) |
| Conversion | ToList, ToArray, ToDictionary, ToHashSet, AsEnumerable, AsQueryable, Cast |
| Generation | Range, Repeat, Empty |
| Concatenation/Equality | Concat, SequenceEqual |

---

## Interview Tips for LINQ Specifically

- Always mention **deferred vs immediate execution** — it's the single most commonly asked LINQ theory question.
- Be ready to explain the **N+1 problem** and how `.Include()` solves it.
- Know the difference between **IEnumerable and IQueryable** cold, with a "where does filtering happen" explanation.
- Practice writing a **GroupBy + aggregation** query live — it's a very common practical/whiteboard question.
- Understand **Any() vs Count() > 0** as a performance-awareness question.

<!-- examples:start -->
## More examples & practice

These examples run the less-obvious parts of the guide with real data and output: multiple enumeration, a left join with results, MaxBy/DistinctBy, ToDictionary pitfalls, and IQueryable translation.

### Example 1 — Multiple enumeration runs the query (and its side effects) twice
A query that does work in `Select` is re-run every time you enumerate it. Here each enumeration "calls the database" again.
```csharp
int calls = 0;
IEnumerable<int> ids = new[] { 1, 2, 3 }
    .Select(id => { calls++; return id * 10; });   // deferred

Console.WriteLine(ids.Any());      // enumerates (stops at first item)
Console.WriteLine(ids.Count());    // enumerates again, fully
Console.WriteLine($"calls = {calls}");

// Fix: materialize once
calls = 0;
var snapshot = ids.ToList();       // runs the lambda 3 times, once
Console.WriteLine(snapshot.Any());
Console.WriteLine(snapshot.Count);
Console.WriteLine($"calls = {calls}");
```
```text
True
3
calls = 4
True
3
calls = 3
```
**Why it matters:** `Any()` ran the lambda once and `Count()` ran it three more times. With a database or HTTP call inside the query, this doubles the cost silently.

### Example 2 — LEFT JOIN with sample data and output
The note shows the GroupJoin + DefaultIfEmpty pattern. Here it is with data, next to a plain inner `Join`.
```csharp
record Dept(int Id, string Name);
record Emp(string Name, int DeptId);

var depts = new List<Dept> { new(1, "IT"), new(2, "HR"), new(3, "Legal") };
var emps  = new List<Emp>  { new("Raj", 1), new("Kumar", 1), new("Anita", 2) };

var leftJoin = depts
    .GroupJoin(emps, d => d.Id, e => e.DeptId, (d, g) => new { d, g })
    .SelectMany(x => x.g.DefaultIfEmpty(),
                (x, e) => new { Dept = x.d.Name, Emp = e?.Name ?? "(none)" });

foreach (var r in leftJoin) Console.WriteLine($"{r.Dept,-6} {r.Emp}");

Console.WriteLine("-- inner join --");
foreach (var r in depts.Join(emps, d => d.Id, e => e.DeptId, (d, e) => $"{d.Name} {e.Name}"))
    Console.WriteLine(r);
```
```text
IT     Raj
IT     Kumar
HR     Anita
Legal  (none)
-- inner join --
IT Raj
IT Kumar
HR Anita
```
**Why it matters:** Legal has no employees. The inner join drops it, the left join keeps it with a placeholder.

### Example 3 — MaxBy, DistinctBy, GroupBy and ToDictionary together
Common "top item per group" tasks need fewer lines with the .NET 6+ `...By` operators.
```csharp
var emps = new[]
{
    new { Name = "Asha",  Dept = "IT", Salary = 90000 },
    new { Name = "Ravi",  Dept = "IT", Salary = 70000 },
    new { Name = "Meena", Dept = "HR", Salary = 60000 },
    new { Name = "Asha",  Dept = "HR", Salary = 65000 },
};

// Highest paid per department
var topPerDept = emps.GroupBy(e => e.Dept)
                     .Select(g => g.MaxBy(e => e.Salary)!);
foreach (var e in topPerDept) Console.WriteLine($"{e.Dept}: {e.Name} {e.Salary}");

// Unique by name (first one wins)
Console.WriteLine(string.Join(", ", emps.DistinctBy(e => e.Name).Select(e => e.Name)));

// ToDictionary throws on duplicate keys, ToLookup does not
try { emps.ToDictionary(e => e.Name); }
catch (ArgumentException) { Console.WriteLine("duplicate key 'Asha'"); }
var byName = emps.ToLookup(e => e.Name);
Console.WriteLine(byName["Asha"].Count());
```
```text
IT: Asha 90000
HR: Asha 65000
Asha, Ravi, Meena
duplicate key 'Asha'
2
```
**Why it matters:** `MaxBy` returns the whole element (not just the max value), and `ToLookup` is the safe choice when keys may repeat.

### Example 4 — IQueryable translates to SQL, IEnumerable does not
Calling `AsEnumerable()` too early pulls the whole table into memory before filtering.
```csharp
// EF Core 8, DbSet<Order> Orders
var good = await db.Orders
    .Where(o => o.Amount > 1000)          // becomes SQL WHERE
    .OrderByDescending(o => o.OrderDate)
    .Take(10)
    .ToListAsync();

var bad = db.Orders
    .AsEnumerable()                       // everything after this runs in C#
    .Where(o => o.Amount > 1000)
    .OrderByDescending(o => o.OrderDate)
    .Take(10)
    .ToList();
```
```sql
-- good: one filtered query
SELECT TOP(10) [o].[OrderId], [o].[CustomerId], [o].[OrderDate], [o].[Amount]
FROM [Orders] AS [o]
WHERE [o].[Amount] > 1000.0
ORDER BY [o].[OrderDate] DESC
-- bad: SELECT * FROM [Orders]  (all rows loaded, then filtered in memory)
```
> [!TIP]
> Keep the query as `IQueryable` until the last step, then call `ToListAsync()` once.

### Practice
1. What does this print, and why?
   `var nums = new List<int> {1,2,3}; var q = nums.Where(n => n > 1); nums.Clear(); Console.WriteLine(q.Count());`
   **Answer:** `0`. The query is deferred, so it runs at `Count()` against the now-empty list.
2. Write a query that returns the names of employees in the list from Example 3 whose salary is above the overall average, sorted by name.
   **Answer:** `var avg = emps.Average(e => e.Salary); var r = emps.Where(e => e.Salary > avg).Select(e => e.Name).OrderBy(n => n);` (compute the average first so it is not recalculated per element).
3. Turn `new[] {1,2,3,4,5,6,7}` into groups of 3 and print each group's sum.
   **Answer:** `foreach (var c in nums.Chunk(3)) Console.WriteLine(c.Sum());` prints 6, 15, 7.
<!-- examples:end -->
