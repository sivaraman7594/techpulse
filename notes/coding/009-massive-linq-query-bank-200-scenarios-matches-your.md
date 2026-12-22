<!-- part: LINQ Guide & Query Banks -->
# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)
> From your notes · Claude · updated 1 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 200+ LINQ scenarios in fifteen categories that mirror the SQL Server query bank, so each SQL pattern has a LINQ equivalent.

```mermaid
flowchart LR
    A["LINQ bank"] --> B["Shaping"]
    A --> C["Combining"]
    A --> D["Testing and slicing"]
    A --> E["EF Core and business"]
    B --> B1["Filter and project"]
    B --> B2["Ordering"]
    C --> C1["Join and GroupJoin"]
    C --> C2["GroupBy and aggregates"]
    C --> C3["Set operations"]
    D --> D1["Any All Contains"]
    D --> D2["Take Skip Chunk"]
    D --> D3["First Single ElementAt"]
    E --> E1["Include, AsNoTracking, async"]
    E --> E2["Modification and scenarios"]
```

### Key points
- **WHERE / SELECT** - Where and Select.
- **INNER JOIN** - Join; **LEFT JOIN** - GroupJoin plus DefaultIfEmpty.
- **GROUP BY / HAVING** - GroupBy then Where on the group.
- **EXISTS / IN** - Any and Contains.
- **UNION / INTERSECT / EXCEPT** - Union, Intersect, Except.
- **OFFSET FETCH** - Skip and Take.
- **ROW_NUMBER / RANK** - OrderBy then Select with index, or group and rank.
- **EF Core** - AsNoTracking for reads, Include to avoid N+1, async methods.

### Quick example
```csharp
var result = employees
    .GroupBy(e => e.DeptId)
    .Select(g => new { Dept = g.Key, Count = g.Count(), Avg = g.Average(e => e.Salary) })
    .Where(x => x.Count > 1);
// Dept=1, Count=3, Avg=88333.33
// Dept=2, Count=2, Avg=70000
// SQL: GROUP BY DeptId HAVING COUNT(*) > 1
```

> [!TIP]
> When translating SQL to LINQ, name the clause you are replacing; and in EF Core avoid methods that cannot translate to SQL inside the query.
<!-- visual:end -->

## MASSIVE LINQ Query Bank — 200+ Scenarios (Matches Your SQL Server Query Bank)

Same 5 schemas as your SQL bank (HR, E-Commerce, Banking, Library, Hospital), translated to C# — so every SQL query you practiced has a direct LINQ equivalent here.

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// HR
class Department { public int DeptId; public string DeptName; public string Location; public decimal Budget; }
class Employee { public int EmpId; public string Name; public int DeptId; public int? ManagerId; public decimal Salary; public DateTime HireDate; public string Email; public char Gender; }

// E-Commerce
class Customer { public int CustomerId; public string Name; public string City; public DateTime JoinDate; public List<Order> Orders; }
class Product { public int ProductId; public string ProductName; public decimal Price; public int CategoryId; public int Stock; }
class Order { public int OrderId; public int CustomerId; public DateTime OrderDate; public string Status; public List<OrderItem> Items; }
class OrderItem { public int OrderId; public int ProductId; public int Quantity; public decimal UnitPrice; }

// Banking
class Account { public int AccountId; public string CustomerName; public decimal Balance; public string AccountType; }
class Transaction { public int TxnId; public int AccountId; public DateTime TxnDate; public decimal Amount; public string TxnType; }

// Library
class Book { public int BookId; public string Title; public int AuthorId; public string Genre; }
class Author { public int AuthorId; public string AuthorName; }
class Loan { public int LoanId; public int BookId; public int MemberId; public DateTime LoanDate; public DateTime? ReturnDate; }

// Hospital
class Patient { public int PatientId; public string Name; public DateTime DOB; public string City; }
class Doctor { public int DoctorId; public string Name; public string Specialty; }
class Appointment { public int ApptId; public int PatientId; public int DoctorId; public DateTime ApptDate; public decimal Fee; }
```

Assume `List<T>` collections named `employees`, `departments`, `customers`, `products`, `orders`, `orderItems`, `accounts`, `transactions`, `books`, `authors`, `loans`, `patients`, `doctors`, `appointments` exist (or `context.Employees` etc. for EF Core / IQueryable versions).

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 1. Employees earning more than 50000
var q1 = employees.Where(e => e.Salary > 50000);

// 2. Distinct cities
var q2 = customers.Select(c => c.City).Distinct();

// 3. Orders in the last 30 days
var q3 = orders.Where(o => o.OrderDate >= DateTime.Now.AddDays(-30));

// 4. Products priced between 500 and 2000
var q4 = products.Where(p => p.Price >= 500 && p.Price <= 2000);

// 5. Patients whose name contains 'an'
var q5 = patients.Where(p => p.Name.Contains("an"));

// 6. Accounts with balance NOT between 1000 and 5000
var q6 = accounts.Where(a => a.Balance < 1000 || a.Balance > 5000);

// 7. Books in Fiction or Mystery genres
var q7 = books.Where(b => new[] { "Fiction", "Mystery" }.Contains(b.Genre));

// 8. Top 5 most recently hired employees
var q8 = employees.OrderByDescending(e => e.HireDate).Take(5);

// 9. Employees with email domain 'co.com'
var q9 = employees.Where(e => e.Email.EndsWith("@co.com"));

// 10. Orders with status Pending or Processing
var q10 = orders.Where(o => o.Status == "Pending" || o.Status == "Processing");

// 11. Select only Name and Salary (projection to anonymous type)
var q11 = employees.Select(e => new { e.Name, e.Salary });

// 12. Select employee names as uppercase
var q12 = employees.Select(e => e.Name.ToUpper());

// 13. Employees whose name starts with 'R'
var q13 = employees.Where(e => e.Name.StartsWith("R"));

// 14. Employees hired in 2022
var q14 = employees.Where(e => e.HireDate.Year == 2022);

// 15. Products with stock less than 10 (low inventory)
var q15 = products.Where(p => p.Stock < 10);

// 16. Employees with null manager (top-level)
var q16 = employees.Where(e => e.ManagerId == null);

// 17. Female employees earning above average (two-step: compute avg first)
var avgSalary = employees.Average(e => e.Salary);
var q17 = employees.Where(e => e.Gender == 'F' && e.Salary > avgSalary);

// 18. Project a DTO-shaped object
var q18 = employees.Select(e => new EmployeeDto { Id = e.EmpId, FullName = e.Name });

// 19. Customers who joined this year
var q19 = customers.Where(c => c.JoinDate.Year == DateTime.Now.Year);

// 20. Doctors with a specific specialty
var q20 = doctors.Where(d => d.Specialty == "Cardiology");

// 21. Select first 3 characters of each product name
var q21 = products.Select(p => p.ProductName.Substring(0, Math.Min(3, p.ProductName.Length)));

// 22. Filter using multiple AND/OR conditions combined
var q22 = employees.Where(e => (e.Salary > 50000 && e.DeptId == 1) || e.Gender == 'F');

// 23. Case-insensitive search
var q23 = employees.Where(e => e.Name.ToLower().Contains("raj"));

// 24. Employees NOT in a specific department
var q24 = employees.Where(e => e.DeptId != 2);

// 25. Select with index (element position)
var q25 = employees.Select((e, index) => new { index, e.Name });
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 26. Order employees by salary descending
var q26 = employees.OrderByDescending(e => e.Salary);

// 27. Order by department, then by salary within department (multi-level sort)
var q27 = employees.OrderBy(e => e.DeptId).ThenByDescending(e => e.Salary);

// 28. Order products by category, then price ascending
var q28 = products.OrderBy(p => p.CategoryId).ThenBy(p => p.Price);

// 29. Order customers alphabetically
var q29 = customers.OrderBy(c => c.Name);

// 30. Order orders by most recent first
var q30 = orders.OrderByDescending(o => o.OrderDate);

// 31. Reverse the current order of a list
var q31 = employees.AsEnumerable().Reverse();

// 32. Order by computed value (age)
var q32 = patients.OrderBy(p => DateTime.Now.Year - p.DOB.Year);

// 33. Order by string length
var q33 = products.OrderBy(p => p.ProductName.Length);

// 34. Order with null values placed last
var q34 = employees.OrderBy(e => e.ManagerId == null).ThenBy(e => e.ManagerId);

// 35. Order by multiple descending fields
var q35 = orders.OrderByDescending(o => o.OrderDate).ThenByDescending(o => o.OrderId);
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 36. Inner join - employees with department names
var q36 = employees.Join(departments, e => e.DeptId, d => d.DeptId, (e, d) => new { e.Name, d.DeptName });

// 37. Left join equivalent - all departments with employee count (including zero)
var q37 = departments.GroupJoin(employees, d => d.DeptId, e => e.DeptId, (d, emps) => new { d.DeptName, Count = emps.Count() });

// 38. Departments with NO employees (left join + empty check)
var q38 = departments.GroupJoin(employees, d => d.DeptId, e => e.DeptId, (d, emps) => new { d, emps })
    .Where(x => !x.emps.Any())
    .Select(x => x.d.DeptName);

// 39. Self-join - employee with manager name
var q39 = employees.GroupJoin(employees, e => e.ManagerId, m => (int?)m.EmpId, (e, mgrs) => new { e.Name, Manager = mgrs.FirstOrDefault() != null ? mgrs.First().Name : "No Manager" });

// 40. Customers who never placed an order
var q40 = customers.Where(c => !orders.Any(o => o.CustomerId == c.CustomerId));

// 41. Products never ordered
var q41 = products.Where(p => !orderItems.Any(oi => oi.ProductId == p.ProductId));

// 42. Multi-table join - order details with product & customer names
var q42 = from o in orders
          join c in customers on o.CustomerId equals c.CustomerId
          join oi in orderItems on o.OrderId equals oi.OrderId
          join p in products on oi.ProductId equals p.ProductId
          select new { o.OrderId, c.Name, p.ProductName, oi.Quantity };

// 43. SelectMany - flatten all order items across all orders
var q43 = orders.SelectMany(o => o.Items);

// 44. SelectMany with result selector - order + each item combined
var q44 = orders.SelectMany(o => o.Items, (o, item) => new { o.OrderId, item.ProductId, item.Quantity });

// 45. Cross join equivalent - all doctor-patient combos
var q45 = doctors.SelectMany(d => patients, (d, p) => new { Doctor = d.Name, Patient = p.Name });

// 46. Authors who wrote more than 1 book
var q46 = authors.Join(books, a => a.AuthorId, b => b.AuthorId, (a, b) => new { a, b })
    .GroupBy(x => x.a.AuthorName)
    .Where(g => g.Count() > 1)
    .Select(g => g.Key);

// 47. Books currently on loan (not returned)
var q47 = loans.Where(l => l.ReturnDate == null)
    .Join(books, l => l.BookId, b => b.BookId, (l, b) => new { b.Title, l.MemberId });

// 48. Left join with default value using DefaultIfEmpty (query syntax)
var q48 = from e in employees
          join d in departments on e.DeptId equals d.DeptId into deptGroup
          from d in deptGroup.DefaultIfEmpty()
          select new { e.Name, DeptName = d != null ? d.DeptName : "No Department" };

// 49. Patients with appointments across more than one doctor
var q49 = appointments.GroupBy(a => a.PatientId)
    .Where(g => g.Select(a => a.DoctorId).Distinct().Count() > 1)
    .Select(g => g.Key);

// 50. Join three collections (Orders -> OrderItems -> Products) to get total per order
var q50 = orders.Select(o => new
{
    o.OrderId,
    Total = o.Items.Sum(i => i.Quantity * i.UnitPrice)
});

// 51. Employees paired within the same department (self-join with condition)
var q51 = from e1 in employees
          from e2 in employees
          where e1.DeptId == e2.DeptId && e1.EmpId < e2.EmpId
          select new { Emp1 = e1.Name, Emp2 = e2.Name };

// 52. Find orphaned OrderItems (product deleted but item still exists) - anti-join
var q52 = orderItems.Where(oi => !products.Any(p => p.ProductId == oi.ProductId));

// 53. GroupJoin with nested projection - department with employee names list
var q53 = departments.GroupJoin(employees, d => d.DeptId, e => e.DeptId,
    (d, emps) => new { d.DeptName, EmployeeNames = emps.Select(e => e.Name).ToList() });

// 54. Nested SelectMany - all products across all categories a customer has ordered
var q54 = customers.SelectMany(c => c.Orders.SelectMany(o => o.Items.Select(i => i.ProductId))).Distinct();

// 55. Join with multiple conditions (composite key join)
var q55 = orderItems.Join(products, oi => new { oi.ProductId }, p => new { p.ProductId }, (oi, p) => new { p.ProductName, oi.Quantity });
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 56. Average salary per department
var q56 = employees.GroupBy(e => e.DeptId).Select(g => new { DeptId = g.Key, AvgSalary = g.Average(e => e.Salary) });

// 57. Departments with average salary above 60000 (HAVING equivalent)
var q57 = employees.GroupBy(e => e.DeptId)
    .Where(g => g.Average(e => e.Salary) > 60000)
    .Select(g => new { DeptId = g.Key, Avg = g.Average(e => e.Salary) });

// 58. Count employees per manager
var q58 = employees.Where(e => e.ManagerId != null)
    .GroupBy(e => e.ManagerId)
    .Select(g => new { ManagerId = g.Key, TeamSize = g.Count() });

// 59. Total order amount per customer, only customers with more than 2 orders
var q59 = orders.GroupBy(o => o.CustomerId)
    .Where(g => g.Count() > 2)
    .Select(g => new { CustomerId = g.Key, OrderCount = g.Count() });

// 60. Total revenue per category
var q60 = products.Join(orderItems, p => p.ProductId, oi => oi.ProductId, (p, oi) => new { p.CategoryId, Revenue = oi.Quantity * oi.UnitPrice })
    .GroupBy(x => x.CategoryId)
    .Select(g => new { CategoryId = g.Key, TotalRevenue = g.Sum(x => x.Revenue) });

// 61. Gender-wise headcount and average salary
var q61 = employees.GroupBy(e => e.Gender)
    .Select(g => new { Gender = g.Key, Headcount = g.Count(), AvgSalary = g.Average(e => e.Salary) });

// 62. Monthly revenue trend
var q62 = orders.SelectMany(o => o.Items.Select(i => new { o.OrderDate, Amount = i.Quantity * i.UnitPrice }))
    .GroupBy(x => new { x.OrderDate.Year, x.OrderDate.Month })
    .Select(g => new { g.Key.Year, g.Key.Month, Total = g.Sum(x => x.Amount) });

// 63. Deposit vs withdrawal totals per account (conditional aggregation)
var q63 = transactions.GroupBy(t => t.AccountId)
    .Select(g => new
    {
        AccountId = g.Key,
        Deposits = g.Where(t => t.TxnType == "Deposit").Sum(t => t.Amount),
        Withdrawals = g.Where(t => t.TxnType == "Withdrawal").Sum(t => t.Amount)
    });

// 64. Customers who spent more than 50000 total
var q64 = orders.SelectMany(o => o.Items.Select(i => new { o.CustomerId, Amount = i.Quantity * i.UnitPrice }))
    .GroupBy(x => x.CustomerId)
    .Where(g => g.Sum(x => x.Amount) > 50000)
    .Select(g => new { CustomerId = g.Key, Total = g.Sum(x => x.Amount) });

// 65. Loan count per genre
var q65 = loans.Join(books, l => l.BookId, b => b.BookId, (l, b) => b.Genre)
    .GroupBy(genre => genre)
    .Select(g => new { Genre = g.Key, Count = g.Count() });

// 66. Group with multiple keys (composite grouping)
var q66 = employees.GroupBy(e => new { e.DeptId, e.Gender })
    .Select(g => new { g.Key.DeptId, g.Key.Gender, Count = g.Count() });

// 67. Min and Max salary per department in one query
var q67 = employees.GroupBy(e => e.DeptId)
    .Select(g => new { DeptId = g.Key, Min = g.Min(e => e.Salary), Max = g.Max(e => e.Salary) });

// 68. Product categories with avg price > 1000 AND total stock < 100
var q68 = products.GroupBy(p => p.CategoryId)
    .Where(g => g.Average(p => p.Price) > 1000 && g.Sum(p => p.Stock) < 100)
    .Select(g => g.Key);

// 69. Count distinct products ordered per customer
var q69 = orders.GroupBy(o => o.CustomerId)
    .Select(g => new { CustomerId = g.Key, DistinctProducts = g.SelectMany(o => o.Items).Select(i => i.ProductId).Distinct().Count() });

// 70. Group by computed key (year of hire)
var q70 = employees.GroupBy(e => e.HireDate.Year)
    .Select(g => new { Year = g.Key, Count = g.Count() });

// 71. Aggregate() custom accumulation - concatenate employee names
var q71 = employees.Select(e => e.Name).Aggregate((acc, name) => acc + ", " + name);

// 72. Find total, using Sum with a selector
var q72 = orderItems.Sum(oi => oi.Quantity * oi.UnitPrice);

// 73. Word frequency counter (classic coding question with LINQ)
string text = "the quick brown fox the lazy dog the fox";
var q73 = text.Split(' ').GroupBy(w => w).ToDictionary(g => g.Key, g => g.Count());

// 74. GroupBy then order groups by count descending
var q74 = employees.GroupBy(e => e.DeptId).OrderByDescending(g => g.Count());

// 75. Nested grouping - department -> gender -> count
var q75 = employees.GroupBy(e => e.DeptId)
    .Select(g => new { DeptId = g.Key, ByGender = g.GroupBy(e => e.Gender).Select(gg => new { Gender = gg.Key, Count = gg.Count() }) });

// 76. Percentage contribution per department (uses total from another aggregate)
var totalSalary = employees.Sum(e => e.Salary);
var q76 = employees.GroupBy(e => e.DeptId)
    .Select(g => new { DeptId = g.Key, PercentOfTotal = g.Sum(e => e.Salary) * 100.0m / totalSalary });

// 77. Find duplicate employee emails
var q77 = employees.GroupBy(e => e.Email).Where(g => g.Count() > 1).Select(g => g.Key);

// 78. Count() with a predicate (conditional count without GroupBy)
var q78 = employees.Count(e => e.Salary > 50000);

// 79. GroupBy with ToLookup for indexed access
var lookup = employees.ToLookup(e => e.DeptId);
var q79 = lookup[1];   // all employees in DeptId 1, immediate execution

// 80. Aggregate with seed value - running product
var q80 = new[] { 1, 2, 3, 4 }.Aggregate(1, (acc, x) => acc * x);
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 81. Employees earning more than average (LINQ "subquery" via variable)
var avg = employees.Average(e => e.Salary);
var q81 = employees.Where(e => e.Salary > avg);

// 82. Employee(s) with highest salary per department (correlated subquery equivalent)
var q82 = employees.Where(e => e.Salary == employees.Where(e2 => e2.DeptId == e.DeptId).Max(e2 => e2.Salary));

// 83. Departments with at least one employee earning over 70000 (EXISTS equivalent)
var q83 = departments.Where(d => employees.Any(e => e.DeptId == d.DeptId && e.Salary > 70000));

// 84. Employees who earn more than their own manager
var q84 = employees.Where(e => e.ManagerId != null &&
    e.Salary > employees.First(m => m.EmpId == e.ManagerId).Salary);

// 85. Nth highest salary (3rd highest) without OrderBy+Skip trick shown separately
var q85 = employees.Select(e => e.Salary).Distinct().OrderByDescending(s => s).Skip(2).First();

// 86. Members who never returned any book (NOT EXISTS equivalent)
var q86 = loans.Select(l => l.MemberId).Distinct()
    .Where(m => !loans.Any(l => l.MemberId == m && l.ReturnDate != null));

// 87. Employees with same salary as someone in a different department
var q87 = employees.Where(e1 => employees.Any(e2 => e2.Salary == e1.Salary && e2.DeptId != e1.DeptId));

// 88. Most recent transaction per account (correlated subquery)
var q88 = transactions.Where(t => t.TxnDate == transactions.Where(t2 => t2.AccountId == t.AccountId).Max(t2 => t2.TxnDate));

// 89. Patients who never had an appointment
var q89 = patients.Where(p => !appointments.Any(a => a.PatientId == p.PatientId));

// 90. Accounts with balance higher than ALL savings accounts (ALL equivalent)
var savingsBalances = accounts.Where(a => a.AccountType == "Savings").Select(a => a.Balance);
var q90 = accounts.Where(a => savingsBalances.All(sb => a.Balance > sb));

// 91. Products priced higher than ANY product in category 2 (ANY equivalent)
var cat2Prices = products.Where(p => p.CategoryId == 2).Select(p => p.Price);
var q91 = products.Where(p => cat2Prices.Any(price => p.Price > price));

// 92. Customers whose city has more than 5 customers (subquery in filter)
var bigCities = customers.GroupBy(c => c.City).Where(g => g.Count() > 5).Select(g => g.Key);
var q92 = customers.Where(c => bigCities.Contains(c.City));

// 93. Find the employee with 2nd highest salary using nested query
var q93 = employees.OrderByDescending(e => e.Salary).Skip(1).First();

// 94. Doctors with the MOST appointments (nested Max)
var apptCounts = appointments.GroupBy(a => a.DoctorId).Select(g => new { DoctorId = g.Key, Count = g.Count() });
var maxCount = apptCounts.Max(x => x.Count);
var q94 = apptCounts.Where(x => x.Count == maxCount);

// 95. Employees not assigned to any department that no longer exists (orphan check)
var q95 = employees.Where(e => !departments.Any(d => d.DeptId == e.DeptId));

// 96. Find products that appear in EVERY order (relational division equivalent)
var allOrderIds = orders.Select(o => o.OrderId).ToList();
var q96 = products.Where(p => allOrderIds.All(oid => orderItems.Any(oi => oi.OrderId == oid && oi.ProductId == p.ProductId)));

// 97. Books written by authors who have at least 3 books (subquery filter)
var prolificAuthors = books.GroupBy(b => b.AuthorId).Where(g => g.Count() >= 3).Select(g => g.Key);
var q97 = books.Where(b => prolificAuthors.Contains(b.AuthorId));

// 98. Employees hired before their manager (odd data check)
var q98 = employees.Where(e => e.ManagerId != null &&
    e.HireDate < employees.First(m => m.EmpId == e.ManagerId).HireDate);

// 99. Customers whose total spend is in the top 10%
var spendList = customers.Select(c => orders.Where(o => o.CustomerId == c.CustomerId).SelectMany(o => o.Items).Sum(i => i.Quantity * i.UnitPrice)).OrderByDescending(s => s).ToList();
var threshold = spendList.ElementAt((int)(spendList.Count * 0.10));
var q99 = customers.Where(c => orders.Where(o => o.CustomerId == c.CustomerId).SelectMany(o => o.Items).Sum(i => i.Quantity * i.UnitPrice) >= threshold);

// 100. Find employees whose department has the highest total salary (nested aggregation)
var deptTotals = employees.GroupBy(e => e.DeptId).Select(g => new { DeptId = g.Key, Total = g.Sum(e => e.Salary) });
var topDeptId = deptTotals.OrderByDescending(d => d.Total).First().DeptId;
var q100 = employees.Where(e => e.DeptId == topDeptId);
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 101. Check if any employee earns above 100000
var q101 = employees.Any(e => e.Salary > 100000);

// 102. Check if all products are in stock
var q102 = products.All(p => p.Stock > 0);

// 103. Check if a specific email exists
var q103 = employees.Any(e => e.Email == "raj@co.com");

// 104. Check if a list contains a specific value
var validStatuses = new[] { "Pending", "Processing", "Shipped" };
var q104 = orders.Where(o => validStatuses.Contains(o.Status));

// 105. Check if department has ANY employee at all
var q105 = departments.Where(d => employees.Any(e => e.DeptId == d.DeptId));

// 106. Check if ALL employees in a department earn above a threshold
var q106 = departments.Where(d => employees.Where(e => e.DeptId == d.DeptId).All(e => e.Salary > 40000));

// 107. Any() vs Count() > 0 performance pattern (prefer Any for existence checks)
bool hasOrders = orders.Any();      // GOOD - short-circuits at first match
bool hasOrdersSlow = orders.Count() > 0;   // Works but less efficient on large/deferred sequences

// 108. Check if collection is empty
var q108 = !employees.Any();

// 109. Check if any order has zero items (data integrity check)
var q109 = orders.Any(o => !o.Items.Any());

// 110. Contains with custom equality (case-insensitive)
var q110 = employees.Select(e => e.Name.ToLower()).Contains("raj");
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 111. Distinct department IDs from employees
var q111 = employees.Select(e => e.DeptId).Distinct();

// 112. Union of two customer lists (removes duplicates)
var q112 = list1.Union(list2);

// 113. Customers who ordered in BOTH January and February (Intersect)
var janCustomers = orders.Where(o => o.OrderDate.Month == 1).Select(o => o.CustomerId);
var febCustomers = orders.Where(o => o.OrderDate.Month == 2).Select(o => o.CustomerId);
var q113 = janCustomers.Intersect(febCustomers);

// 114. Customers who ordered in January but NOT February (Except)
var q114 = janCustomers.Except(febCustomers);

// 115. Distinct with custom IEqualityComparer (distinct by a specific property)
var q115 = employees.GroupBy(e => e.Email).Select(g => g.First());   // common workaround for DistinctBy pre-.NET 6

// 116. DistinctBy (native, .NET 6+)
var q116 = employees.DistinctBy(e => e.DeptId);

// 117. Concat (keeps duplicates, unlike Union)
var q117 = list1.Concat(list2);

// 118. SequenceEqual - compare two ordered lists for exact equality
var q118 = list1.OrderBy(x => x).SequenceEqual(list2.OrderBy(x => x));

// 119. Find all unique product categories across all products
var q119 = products.Select(p => p.CategoryId).Distinct().ToList();

// 120. Symmetric difference (in either list but not both) - combine Except both ways
var q120 = janCustomers.Except(febCustomers).Union(febCustomers.Except(janCustomers));
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 121. First page of results (pagination)
var q121 = products.Skip(0).Take(10);

// 122. Second page of results
var q122 = products.Skip(10).Take(10);

// 123. TakeWhile - take elements until condition fails (stops at FIRST failure)
var q123 = new[] { 1, 2, 3, 10, 1, 2 }.TakeWhile(n => n < 5);   // 1,2,3 only

// 124. SkipWhile - skip elements until condition fails, then take the rest
var q124 = new[] { 1, 2, 3, 10, 1, 2 }.SkipWhile(n => n < 5);   // 10,1,2

// 125. Chunk into groups of 3 (.NET 6+)
var q125 = products.Chunk(3);

// 126. Take the last 5 elements
var q126 = employees.OrderByDescending(e => e.HireDate).Take(5);

// 127. Skip the first N and take the rest
var q127 = orders.OrderBy(o => o.OrderId).Skip(5);

// 128. TakeLast / SkipLast (.NET Core 2.0+)
var q128 = orders.OrderBy(o => o.OrderDate).TakeLast(3);

// 129. Paging helper method (generic, reusable)
static IEnumerable<T> GetPage<T>(IEnumerable<T> source, int pageNumber, int pageSize)
    => source.Skip((pageNumber - 1) * pageSize).Take(pageSize);

// 130. Batch processing pattern using Chunk for bulk operations
foreach (var batch in employees.Chunk(100))
{
    // process 100 at a time
}
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 131. First employee (throws if empty)
var q131 = employees.First();

// 132. FirstOrDefault with condition
var q132 = employees.FirstOrDefault(e => e.Email == "raj@co.com");

// 133. Single employee matching unique condition (throws if 0 or 2+ matches)
var q133 = employees.Single(e => e.EmpId == 5);

// 134. SingleOrDefault (null if 0 matches, throws if 2+)
var q134 = employees.SingleOrDefault(e => e.Email == "unique@co.com");

// 135. Last employee hired
var q135 = employees.OrderBy(e => e.HireDate).Last();

// 136. ElementAt - get item at specific index
var q136 = products.ElementAt(2);

// 137. ElementAtOrDefault - safe version, no exception if out of range
var q137 = products.ElementAtOrDefault(999);

// 138. FirstOrDefault with a fallback default value (.NET 6+)
var q138 = employees.FirstOrDefault(e => e.DeptId == 99, new Employee { Name = "Unknown" });

// 139. DefaultIfEmpty - use in outer joins or provide fallback
var q139 = employees.Where(e => e.DeptId == 99).DefaultIfEmpty();

// 140. Single row expected from aggregation subquery pattern
var q140 = employees.Where(e => e.DeptId == 1).Select(e => e.Salary).SingleOrDefault();
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 141. Rank employees by salary within department (manual ranking via grouping)
var q141 = employees.GroupBy(e => e.DeptId)
    .SelectMany(g => g.OrderByDescending(e => e.Salary)
        .Select((e, index) => new { e.Name, g.Key, Rank = index + 1 }));

// 142. Row number equivalent - assign sequence number to each order
var q142 = orders.OrderBy(o => o.OrderDate).Select((o, index) => new { o.OrderId, RowNum = index + 1 });

// 143. Top N per group - best-selling product per category
var q143 = products.GroupBy(p => p.CategoryId)
    .Select(g => g.OrderByDescending(p => p.Price).First());

// 144. 2nd highest salary per department (LINQ equivalent of window function)
var q144 = employees.GroupBy(e => e.DeptId)
    .Select(g => g.OrderByDescending(e => e.Salary).Skip(1).FirstOrDefault())
    .Where(e => e != null);

// 145. Running total (manual cumulative sum using Select with index + Sum of prior)
var sortedOrders = orders.OrderBy(o => o.OrderDate).ToList();
var q145 = sortedOrders.Select((o, i) => new { o.OrderId, RunningTotal = sortedOrders.Take(i + 1).Sum(x => x.Items.Sum(it => it.Quantity * it.UnitPrice)) });

// 146. LAG equivalent - compare each employee's salary to the previous one in sorted order
var sortedEmps = employees.OrderBy(e => e.Salary).ToList();
var q146 = sortedEmps.Select((e, i) => new { e.Name, e.Salary, PrevSalary = i > 0 ? sortedEmps[i - 1].Salary : (decimal?)null });

// 147. LEAD equivalent - next employee's salary
var q147 = sortedEmps.Select((e, i) => new { e.Name, NextSalary = i < sortedEmps.Count - 1 ? sortedEmps[i + 1].Salary : (decimal?)null });

// 148. NTILE equivalent - split employees into 4 salary quartiles
var ordered = employees.OrderBy(e => e.Salary).ToList();
int quartileSize = (int)Math.Ceiling(ordered.Count / 4.0);
var q148 = ordered.Select((e, i) => new { e.Name, Quartile = (i / quartileSize) + 1 });

// 149. DENSE_RANK equivalent using Distinct salaries
var distinctSalaries = employees.Select(e => e.Salary).Distinct().OrderByDescending(s => s).ToList();
var q149 = employees.Select(e => new { e.Name, DenseRank = distinctSalaries.IndexOf(e.Salary) + 1 });

// 150. Percentage of total per group
var totalRevenue = orderItems.Sum(oi => oi.Quantity * oi.UnitPrice);
var q150 = products.GroupBy(p => p.CategoryId)
    .Select(g => new { CategoryId = g.Key, PercentOfTotal = g.SelectMany(p => orderItems.Where(oi => oi.ProductId == p.ProductId)).Sum(oi => oi.Quantity * oi.UnitPrice) * 100.0m / totalRevenue });

// 151. Cumulative distinct count (customer growth curve pattern)
var firstOrders = orders.GroupBy(o => o.CustomerId).Select(g => g.Min(o => o.OrderDate)).OrderBy(d => d).ToList();
var q151 = firstOrders.Select((date, index) => new { Date = date, CumulativeCount = index + 1 });

// 152. Gap between consecutive appointments per doctor
var apptsSorted = appointments.OrderBy(a => a.DoctorId).ThenBy(a => a.ApptDate).ToList();
var q152 = apptsSorted.Zip(apptsSorted.Skip(1), (curr, next) =>
    curr.DoctorId == next.DoctorId ? new { curr.DoctorId, Gap = next.ApptDate - curr.ApptDate } : null)
    .Where(x => x != null);

// 153. First value per group (FIRST_VALUE equivalent)
var q153 = appointments.GroupBy(a => a.PatientId).Select(g => new { PatientId = g.Key, FirstAppt = g.OrderBy(a => a.ApptDate).First().ApptDate });

// 154. Last value per group (LAST_VALUE equivalent)
var q154 = appointments.GroupBy(a => a.PatientId).Select(g => new { PatientId = g.Key, LastAppt = g.OrderByDescending(a => a.ApptDate).First().ApptDate });

// 155. Difference from group max (gap-from-top-performer pattern)
var q155 = employees.GroupBy(e => e.DeptId)
    .SelectMany(g => g.Select(e => new { e.Name, GapFromTop = g.Max(x => x.Salary) - e.Salary }));
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 156. Eager loading with Include
var q156 = await context.Orders.Include(o => o.Items).ToListAsync();

// 157. Multiple Include (multiple navigation properties)
var q157 = await context.Orders.Include(o => o.Items).Include(o => o.Customer).ToListAsync();

// 158. ThenInclude - nested navigation property
var q158 = await context.Orders.Include(o => o.Items).ThenInclude(i => i.Product).ToListAsync();

// 159. AsNoTracking for read-only query (performance optimization)
var q159 = await context.Employees.AsNoTracking().Where(e => e.DeptId == 1).ToListAsync();

// 160. Async filtering and materialization
var q160 = await context.Products.Where(p => p.Stock < 10).ToListAsync();

// 161. FirstOrDefaultAsync
var q161 = await context.Employees.FirstOrDefaultAsync(e => e.Email == "raj@co.com");

// 162. CountAsync
var q162 = await context.Orders.CountAsync(o => o.Status == "Pending");

// 163. AnyAsync for existence check
var q163 = await context.Employees.AnyAsync(e => e.Email == "raj@co.com");

// 164. SumAsync
var q164 = await context.OrderItems.SumAsync(oi => oi.Quantity * oi.UnitPrice);

// 165. Explicit loading (load navigation property after initial query)
var order = await context.Orders.FindAsync(1);
await context.Entry(order).Collection(o => o.Items).LoadAsync();

// 166. Projection to DTO directly in the query (avoids over-fetching columns)
var q166 = await context.Employees.Select(e => new EmployeeDto { Id = e.EmpId, Name = e.Name }).ToListAsync();

// 167. Split queries to avoid cartesian explosion (EF Core 5+)
var q167 = await context.Orders.Include(o => o.Items).AsSplitQuery().ToListAsync();

// 168. Raw SQL query via EF Core (for complex queries LINQ can't easily express)
var q168 = await context.Employees.FromSqlRaw("SELECT * FROM Employees WHERE Salary > {0}", 50000).ToListAsync();

// 169. FromSqlInterpolated (safer, parameterized automatically)
decimal minSalary = 50000;
var q169 = await context.Employees.FromSqlInterpolated($"SELECT * FROM Employees WHERE Salary > {minSalary}").ToListAsync();

// 170. Tracking a single entity, then updating and saving
var emp = await context.Employees.FindAsync(1);
emp.Salary += 5000;
await context.SaveChangesAsync();

// 171. ExecuteUpdateAsync (EF Core 7+, bulk update without loading entities)
await context.Employees.Where(e => e.DeptId == 1).ExecuteUpdateAsync(s => s.SetProperty(e => e.Salary, e => e.Salary * 1.1m));

// 172. ExecuteDeleteAsync (EF Core 7+, bulk delete without loading entities)
await context.Orders.Where(o => o.Status == "Cancelled" && o.OrderDate < DateTime.Now.AddYears(-1)).ExecuteDeleteAsync();

// 173. Paginated async query
var q173 = await context.Products.OrderBy(p => p.ProductId).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();

// 174. ToListAsync with cancellation token (for responsive cancellation in web APIs)
var q174 = await context.Employees.ToListAsync(cancellationToken);

// 175. Query with global query filter bypass (IgnoreQueryFilters, e.g., for soft-delete)
var q175 = await context.Orders.IgnoreQueryFilters().ToListAsync();
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 176. Add a new entity
context.Employees.Add(new Employee { Name = "New Hire", DeptId = 1, Salary = 50000 });
await context.SaveChangesAsync();

// 177. Add multiple entities at once
context.Products.AddRange(newProducts);
await context.SaveChangesAsync();

// 178. Update an entity (tracked, modify then save)
var emp = await context.Employees.FindAsync(1);
emp.Salary = 65000;
await context.SaveChangesAsync();

// 179. Remove an entity
var product = await context.Products.FindAsync(10);
context.Products.Remove(product);
await context.SaveChangesAsync();

// 180. Bulk update using LINQ result + loop (pre-EF Core 7 approach)
var employeesToRaise = await context.Employees.Where(e => e.DeptId == 1).ToListAsync();
foreach (var e in employeesToRaise) e.Salary *= 1.1m;
await context.SaveChangesAsync();

// 181. Conditional insert-or-update (upsert pattern)
var existing = await context.Products.FirstOrDefaultAsync(p => p.ProductName == "Widget");
if (existing == null) context.Products.Add(new Product { ProductName = "Widget", Price = 100 });
else existing.Price = 100;
await context.SaveChangesAsync();

// 182. Transaction wrapping multiple SaveChanges calls
using var transaction = await context.Database.BeginTransactionAsync();
try
{
    context.Orders.Add(newOrder);
    await context.SaveChangesAsync();
    context.OrderItems.AddRange(newItems);
    await context.SaveChangesAsync();
    await transaction.CommitAsync();
}
catch { await transaction.RollbackAsync(); throw; }

// 183. Soft delete pattern (update a flag instead of removing)
var order = await context.Orders.FindAsync(5);
order.Status = "Cancelled";
await context.SaveChangesAsync();

// 184. Attach and update a detached entity (common in Web API PUT scenarios)
context.Employees.Attach(updatedEmployee);
context.Entry(updatedEmployee).State = EntityState.Modified;
await context.SaveChangesAsync();

// 185. Remove range of entities matching a condition
var oldOrders = await context.Orders.Where(o => o.OrderDate < DateTime.Now.AddYears(-5)).ToListAsync();
context.Orders.RemoveRange(oldOrders);
await context.SaveChangesAsync();
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 186. Customer retention - ordered in both Jan and Feb
var q186 = janCustomers.Intersect(febCustomers);

// 187. Churn detection - customers who ordered before but not in last 90 days
var recentCustomerIds = orders.Where(o => o.OrderDate >= DateTime.Now.AddDays(-90)).Select(o => o.CustomerId).Distinct();
var q187 = customers.Where(c => orders.Any(o => o.CustomerId == c.CustomerId) && !recentCustomerIds.Contains(c.CustomerId));

// 188. Sales funnel - count of orders per status
var q188 = orders.GroupBy(o => o.Status).Select(g => new { Status = g.Key, Count = g.Count() });

// 189. Best-selling product PER MONTH (top-1-per-group)
var q189 = orders.SelectMany(o => o.Items.Select(i => new { o.OrderDate, i.ProductId, i.Quantity }))
    .GroupBy(x => new { x.OrderDate.Year, x.OrderDate.Month, x.ProductId })
    .Select(g => new { g.Key.Year, g.Key.Month, g.Key.ProductId, Total = g.Sum(x => x.Quantity) })
    .GroupBy(x => new { x.Year, x.Month })
    .Select(g => g.OrderByDescending(x => x.Total).First());

// 190. Inventory alert - stock below 10% of avg monthly sales
var avgSalesPerProduct = orderItems.GroupBy(oi => oi.ProductId).Select(g => new { ProductId = g.Key, AvgQty = g.Average(oi => oi.Quantity) });
var q190 = products.Join(avgSalesPerProduct, p => p.ProductId, a => a.ProductId, (p, a) => new { p, a })
    .Where(x => x.p.Stock < x.a.AvgQty * 0.10)
    .Select(x => x.p);

// 191. Fraud detection - more than 5 withdrawals in a single day
var q191 = transactions.Where(t => t.TxnType == "Withdrawal")
    .GroupBy(t => new { t.AccountId, Day = t.TxnDate.Date })
    .Where(g => g.Count() > 5)
    .Select(g => new { g.Key.AccountId, g.Key.Day, Count = g.Count() });

// 192. Doctor utilization - minutes booked this month
var q192 = appointments.Where(a => a.ApptDate.Month == DateTime.Now.Month)
    .GroupBy(a => a.DoctorId)
    .Select(g => new { DoctorId = g.Key, MinutesBooked = g.Count() * 30 });

// 193. Late book returns - overdue by more than 14 days
var q193 = loans.Where(l => l.ReturnDate == null && (DateTime.Now - l.LoanDate).TotalDays > 14)
    .Select(l => new { l.BookId, l.MemberId, DaysOut = (DateTime.Now - l.LoanDate).Days });

// 194. Year-over-year revenue comparison
var yearlyRevenue = orders.SelectMany(o => o.Items.Select(i => new { Year = o.OrderDate.Year, Amount = i.Quantity * i.UnitPrice }))
    .GroupBy(x => x.Year)
    .Select(g => new { Year = g.Key, Revenue = g.Sum(x => x.Amount) })
    .OrderBy(x => x.Year).ToList();
var q194 = yearlyRevenue.Select((y, i) => new { y.Year, y.Revenue, PrevYear = i > 0 ? yearlyRevenue[i - 1].Revenue : (decimal?)null });

// 195. Customer segmentation - High/Medium/Low value
var q195 = customers.Select(c => new
{
    c.Name,
    TotalSpend = orders.Where(o => o.CustomerId == c.CustomerId).SelectMany(o => o.Items).Sum(i => i.Quantity * i.UnitPrice)
}).Select(x => new { x.Name, x.TotalSpend, Segment = x.TotalSpend > 100000 ? "High" : x.TotalSpend > 30000 ? "Medium" : "Low" });

// 196. Employees eligible for 5-year service award this month
var q196 = employees.Where(e => e.HireDate.Month == DateTime.Now.Month && (DateTime.Now.Year - e.HireDate.Year) >= 5);

// 197. Cohort analysis - customers who ordered within 30 days of signup
var q197 = customers.Select(c => new
{
    Cohort = new DateTime(c.JoinDate.Year, c.JoinDate.Month, 1),
    OrderedWithin30Days = orders.Where(o => o.CustomerId == c.CustomerId).Any(o => (o.OrderDate - c.JoinDate).TotalDays <= 30)
}).GroupBy(x => x.Cohort)
  .Select(g => new { Cohort = g.Key, Total = g.Count(), Converted = g.Count(x => x.OrderedWithin30Days) });

// 198. Products frequently bought together (basic market basket pattern)
var q198 = orders.SelectMany(o => o.Items.SelectMany(i1 => o.Items.Where(i2 => i2.ProductId != i1.ProductId)
    .Select(i2 => new { Product1 = i1.ProductId, Product2 = i2.ProductId })))
    .GroupBy(x => x)
    .OrderByDescending(g => g.Count())
    .Take(10);

// 199. Average order value trend by week
var q199 = orders.GroupBy(o => System.Globalization.ISOWeek.GetWeekOfYear(o.OrderDate))
    .Select(g => new { Week = g.Key, AvgOrderValue = g.Average(o => o.Items.Sum(i => i.Quantity * i.UnitPrice)) });

// 200. New vs returning customer split per month
var q200 = orders.GroupBy(o => new { o.OrderDate.Year, o.OrderDate.Month })
    .Select(g => new
    {
        g.Key.Year, g.Key.Month,
        NewCustomers = g.Count(o => orders.Where(o2 => o2.CustomerId == o.CustomerId).Min(o2 => o2.OrderDate) == o.OrderDate),
        ReturningCustomers = g.Count(o => orders.Where(o2 => o2.CustomerId == o.CustomerId).Min(o2 => o2.OrderDate) != o.OrderDate)
    });
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 201. Extract email domain
var q201 = employees.Select(e => new { e.Email, Domain = e.Email.Substring(e.Email.IndexOf('@') + 1) });

// 202. Employees with name longer than 6 characters
var q202 = employees.Where(e => e.Name.Length > 6);

// 203. Title case conversion
var q203 = products.Select(p => char.ToUpper(p.ProductName[0]) + p.ProductName.Substring(1).ToLower());

// 204. Patient age calculation
var q204 = patients.Select(p => new { p.Name, Age = DateTime.Now.Year - p.DOB.Year - (DateTime.Now.DayOfYear < p.DOB.DayOfYear ? 1 : 0) });

// 205. Orders placed on a weekend
var q205 = orders.Where(o => o.OrderDate.DayOfWeek == DayOfWeek.Saturday || o.OrderDate.DayOfWeek == DayOfWeek.Sunday);

// 206. Mask email for display
var q206 = employees.Select(e => e.Email.Substring(0, 2) + "***@" + e.Email.Substring(e.Email.IndexOf('@') + 1));

// 207. Last day of the month for each order
var q207 = orders.Select(o => new { o.OrderDate, MonthEnd = new DateTime(o.OrderDate.Year, o.OrderDate.Month, DateTime.DaysInMonth(o.OrderDate.Year, o.OrderDate.Month)) });

// 208. Trim and clean whitespace
var q208 = employees.Select(e => e.Name.Trim());

// 209. Employees hired on the same weekday as today
var q209 = employees.Where(e => e.HireDate.DayOfWeek == DateTime.Now.DayOfWeek);

// 210. Format date as string for display/grouping
var q210 = orders.Select(o => o.OrderDate.ToString("yyyy-MM"));
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

```csharp
// 211a. Method syntax
var q211a = employees.Where(e => e.DeptId == 1).OrderBy(e => e.Salary).Select(e => e.Name);
// 211b. Query syntax (equivalent)
var q211b = from e in employees where e.DeptId == 1 orderby e.Salary select e.Name;

// 212a. Method syntax - join
var q212a = employees.Join(departments, e => e.DeptId, d => d.DeptId, (e, d) => new { e.Name, d.DeptName });
// 212b. Query syntax - join
var q212b = from e in employees join d in departments on e.DeptId equals d.DeptId select new { e.Name, d.DeptName };

// 213a. Method syntax - group by
var q213a = employees.GroupBy(e => e.DeptId).Select(g => new { DeptId = g.Key, Count = g.Count() });
// 213b. Query syntax - group by
var q213b = from e in employees group e by e.DeptId into g select new { DeptId = g.Key, Count = g.Count() };

// 214. 'let' keyword (query syntax only) - store intermediate calculation
var q214 = from e in employees
           let bonus = e.Salary * 0.1m
           where bonus > 5000
           select new { e.Name, bonus };

// 215. Mixed - query syntax with method syntax chained on the result
var q215 = (from e in employees where e.DeptId == 1 select e).OrderByDescending(e => e.Salary).Take(5);
```

---

# Massive LINQ Query Bank — 200+ Scenarios Mirroring the SQL Query Bank (Claude)

| SQL | LINQ |
|---|---|
| SELECT | Select |
| WHERE | Where |
| ORDER BY | OrderBy / OrderByDescending |
| GROUP BY | GroupBy |
| HAVING | Where (after GroupBy) |
| JOIN | Join |
| LEFT JOIN | GroupJoin + SelectMany + DefaultIfEmpty |
| DISTINCT | Distinct |
| TOP N | Take(N) |
| OFFSET/FETCH | Skip().Take() |
| IN | Contains |
| EXISTS | Any |
| NOT EXISTS | !Any(...) |
| UNION | Union |
| INTERSECT | Intersect |
| EXCEPT | Except |
| COUNT/SUM/AVG/MIN/MAX | Count/Sum/Average/Min/Max |
| CASE WHEN | Ternary (`?:`) inside Select |

---

## Final Practice Tips

1. Practice writing the **same query in both method and query syntax** (Category 15) until switching between them is automatic.
2. **Category 10 (ranking patterns)** is the hardest to recall under pressure — LINQ has no native RANK()/ROW_NUMBER(), so knowing the GroupBy+OrderBy+Select(index) trick cold is a big differentiator.
3. For EF Core interviews specifically, be ready to explain **why `ExecuteUpdateAsync`/`ExecuteDeleteAsync` (EF Core 7+) are faster** than loading entities and looping — no change tracking overhead.
4. Always mention whether a query would translate to **IQueryable (server-side SQL)** or force **client-side evaluation** — this is a favorite "gotcha" follow-up question interviewers ask after any LINQ query you write against EF Core.

<!-- examples:start -->
## More examples & practice

The bank lists queries without data or output. These examples run a few of its trickiest ones on small data with results: real RANK and DENSE_RANK, running totals, the N+1 problem, bulk update, First vs Single, and keyset paging.

### Example 1 — RANK and DENSE_RANK with ties (scenarios 141 and 149)
Scenario 141 uses the index in `Select`, which behaves like ROW_NUMBER: tied salaries get different numbers. Real RANK gives ties the same number.
```csharp
record Emp(string Name, int DeptId, decimal Salary);

var employees = new List<Emp>
{
    new("Asha", 1, 90000), new("Ravi", 1, 90000), new("Meena", 1, 70000),
    new("Kiran", 2, 60000), new("Dev", 2, 55000),
};

var ranked = employees
    .GroupBy(e => e.DeptId)
    .SelectMany(g => g.Select(e => new
    {
        e.Name, Dept = g.Key, e.Salary,
        Rank      = g.Count(x => x.Salary > e.Salary) + 1,                       // RANK
        DenseRank = g.Where(x => x.Salary > e.Salary)
                     .Select(x => x.Salary).Distinct().Count() + 1               // DENSE_RANK
    }))
    .OrderBy(x => x.Dept).ThenBy(x => x.Rank);

foreach (var r in ranked)
    Console.WriteLine($"{r.Dept} {r.Name,-6} {r.Salary,6} rank={r.Rank} dense={r.DenseRank}");
```
```text
1 Asha   90000 rank=1 dense=1
1 Ravi   90000 rank=1 dense=1
1 Meena  70000 rank=3 dense=2
2 Kiran  60000 rank=1 dense=1
2 Dev    55000 rank=2 dense=2
```
**Why it matters:** Rank skips a number after a tie (1, 1, 3), dense rank does not (1, 1, 2). This is LINQ to Objects only; EF Core cannot translate this shape, so rank in SQL with `ROW_NUMBER()` or in memory after loading.

### Example 2 — Running total in O(n), plus LAG with Zip (scenarios 145 and 146)
Scenario 145 calls `Take(i + 1).Sum(...)` for every row, which is O(n squared). A running variable does it in one pass.
```csharp
record Ord(int OrderId, DateTime OrderDate, decimal Amount);

var orders = new List<Ord>
{
    new(1, new DateTime(2026, 1, 1), 100m),
    new(2, new DateTime(2026, 1, 2), 250m),
    new(3, new DateTime(2026, 1, 3),  50m),
};

decimal running = 0;
var withTotals = orders
    .OrderBy(o => o.OrderDate)
    .Select(o => new { o.OrderId, o.Amount, RunningTotal = running += o.Amount })
    .ToList();                                   // materialize ONCE (the lambda has a side effect)

withTotals.ForEach(x => Console.WriteLine($"#{x.OrderId} {x.Amount,4} -> {x.RunningTotal}"));

// LAG: change versus the previous order
var amounts = orders.Select(o => o.Amount).ToList();
var diffs = amounts.Zip(amounts.Skip(1), (prev, cur) => cur - prev);
Console.WriteLine(string.Join(", ", diffs));
```
```text
#1  100 -> 100
#2  250 -> 350
#3   50 -> 400
150, -200
```
> [!WARNING]
> Do not enumerate the `Select` with the side effect twice (no `Count()` then `foreach`). The running variable would keep growing. Calling `ToList()` once avoids this.

### Example 3 — The N+1 problem vs one projected query (EF Core category 11)
The bank shows `Include` and projection separately. This puts a slow and a fast version side by side for "orders per customer".
```csharp
// Simplified models: Customer { CustomerId, Name, Orders }, Order { OrderId, CustomerId, Amount }

// BAD: 1 query for customers + 1 query per customer
var customers = await db.Customers.AsNoTracking().ToListAsync();
foreach (var c in customers)
{
    int count = await db.Orders.CountAsync(o => o.CustomerId == c.CustomerId);
    Console.WriteLine($"{c.Name}: {count}");
}

// GOOD: one query, only the columns we need
var report = await db.Customers
    .AsNoTracking()
    .Select(c => new
    {
        c.Name,
        OrderCount = c.Orders.Count,
        Total      = c.Orders.Sum(o => (decimal?)o.Amount) ?? 0m
    })
    .ToListAsync();
```
```sql
-- GOOD version, simplified SQL Server output
SELECT [c].[Name],
       (SELECT COUNT(*) FROM [Orders] AS [o] WHERE [c].[CustomerId] = [o].[CustomerId]) AS [OrderCount],
       COALESCE((SELECT SUM([o0].[Amount]) FROM [Orders] AS [o0]
                 WHERE [c].[CustomerId] = [o0].[CustomerId]), 0.0) AS [Total]
FROM [Customers] AS [c]
```
| Name | OrderCount | Total |
|---|---|---|
| Asha | 2 | 350.00 |
| Ravi | 0 | 0.00 |

**Why it matters:** For 1,000 customers the bad version makes 1,001 round trips; the good one makes 1. The `(decimal?)` cast with `?? 0m` is what keeps `Sum` safe for customers with no orders.

### Example 4 — ExecuteUpdate vs load, modify and save (scenarios 171 and 180)
Scenario 180 loads every row into memory. EF Core 7+ can send a single UPDATE.
```csharp
// Old way: SELECT all rows, change in memory, then one UPDATE per row
var team = await db.Employees.Where(e => e.DeptId == 1).ToListAsync();
foreach (var e in team) e.Salary *= 1.10m;
await db.SaveChangesAsync();

// New way: one statement, nothing loaded
int rows = await db.Employees
    .Where(e => e.DeptId == 1)
    .ExecuteUpdateAsync(s => s.SetProperty(e => e.Salary, e => e.Salary * 1.10m));
Console.WriteLine($"{rows} rows updated");
```
```sql
UPDATE [e]
SET [e].[Salary] = [e].[Salary] * 1.10
FROM [Employees] AS [e]
WHERE [e].[DeptId] = 1
```
```text
3 rows updated
```
> [!WARNING]
> `ExecuteUpdate` bypasses the change tracker. Entities already loaded in the same `DbContext` keep their old values, and `SaveChanges` interceptors do not run for it.

### Example 5 — First, Single and their OrDefault versions on the same data (category 9)
Interviewers ask which one throws and when. This shows each case with the message.
```csharp
var nums = new List<int> { 1, 2, 3, 2 };

Console.WriteLine(nums.First(x => x > 1));            // first match
Console.WriteLine(nums.Single(x => x > 2));           // exactly one match
Console.WriteLine(nums.SingleOrDefault(x => x > 9));  // none -> default(int)

try { nums.First(x => x > 9); }
catch (InvalidOperationException ex) { Console.WriteLine(ex.Message); }

try { nums.Single(x => x == 2); }
catch (InvalidOperationException ex) { Console.WriteLine(ex.Message); }
```
```text
2
3
0
Sequence contains no matching element
Sequence contains more than one matching element
```
**Why it matters:** `FirstOrDefault` never throws for "none" and never checks for duplicates. `SingleOrDefault` still throws when there are two or more matches. Use `Single` when duplicates would mean a data bug.

### Example 6 — Keyset paging instead of Skip/Take (scenario 173)
`Skip((page - 1) * pageSize)` makes SQL Server read and throw away all earlier rows, so deep pages get slower. Keyset paging remembers the last key.
```csharp
// Page after the last ProductId the client already has (0 for the first page)
static Task<List<Product>> NextPageAsync(AppDbContext db, int lastId, int pageSize) =>
    db.Products
      .AsNoTracking()
      .Where(p => p.ProductId > lastId)
      .OrderBy(p => p.ProductId)
      .Take(pageSize)
      .ToListAsync();

var page1 = await NextPageAsync(db, 0, 3);
var page2 = await NextPageAsync(db, page1[^1].ProductId, 3);
Console.WriteLine(string.Join(",", page2.Select(p => p.ProductId)));
```
```sql
SELECT TOP(@p1) [p].[ProductId], [p].[ProductName], [p].[Price]
FROM [Products] AS [p]
WHERE [p].[ProductId] > @lastId
ORDER BY [p].[ProductId]
```
```text
4,5,6
```
**Why it matters:** The cost per page stays flat with an index on the key. The trade-off is that users cannot jump to page 50 directly.

### Practice
1. Using the data in Example 1, return the employees whose salary equals the highest salary in their department.
   **Answer:** `employees.GroupBy(e => e.DeptId).SelectMany(g => g.Where(e => e.Salary == g.Max(x => x.Salary)))` returns Asha, Ravi and Kiran.
2. Write a LINQ query for the LEAD value: each order's amount and the next order's amount (null for the last).
   **Answer:** `var list = orders.OrderBy(o => o.OrderDate).ToList(); list.Select((o, i) => new { o.Amount, Next = i + 1 < list.Count ? list[i + 1].Amount : (decimal?)null });`
3. Make `context.Orders.Include(o => o.Items).ThenInclude(i => i.Product)` safer against a very large result.
   **Answer:** add `.AsNoTracking().AsSplitQuery()` so EF Core runs separate queries instead of one big join, and avoids duplicating order columns for every item row.
<!-- examples:end -->
