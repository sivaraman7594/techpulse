<!-- part: Query & coding banks -->
# MASSIVE SQL Server Interview Query Bank — All Topics, All Scenarios (100+ Querie (Claude)
> From your notes · Claude · updated 1 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A 100+ query bank over five schemas (HR, e-commerce, banking, library, hospital) in eleven categories. Learn the patterns, not each query.

```mermaid
flowchart LR
    A["Query bank"] --> B["1 Filtering"]
    A --> C["2 Joins"]
    A --> D["3 Aggregation"]
    A --> E["4 Subqueries"]
    A --> F["5 Window functions"]
    A --> G["6 CTE and recursion"]
    A --> H["7 String and date"]
    A --> I["8 Data modification"]
    A --> J["9 Procs and triggers"]
    A --> K["10 Business scenarios"]
    A --> L["11 JSON and XML"]
```

### Key points
- **Filtering** - DISTINCT, TOP, LIKE, IN, BETWEEN, NULL checks.
- **Joins** - inner, left, right, full, cross, self; anti-join with IS NULL.
- **Aggregation** - GROUP BY then HAVING; conditional counts with CASE.
- **Subqueries** - scalar, correlated, EXISTS; prefer EXISTS over IN for NULL safety.
- **Window pattern** - PARTITION BY group, ORDER BY metric, then rank or running total.
- **Recursion** - anchor member UNION ALL recursive member.
- **Dates** - DATEDIFF, DATEADD, EOMONTH, FORMAT.
- **Modification** - UPDATE with JOIN, MERGE, DELETE duplicates via CTE.
- **Programmability** - procedures with TRY...CATCH, triggers using inserted/deleted.
- **JSON/XML** - OPENJSON, FOR JSON, nodes() and value().

### Quick example
```sql
WITH Org AS (
  SELECT EmpId, Name, ManagerId, 0 AS Lvl FROM Employees WHERE ManagerId IS NULL
  UNION ALL
  SELECT e.EmpId, e.Name, e.ManagerId, o.Lvl + 1
  FROM Employees e JOIN Org o ON e.ManagerId = o.EmpId)
SELECT * FROM Org;
-- EmpId  Name  ManagerId  Lvl
-- 1      Boss  NULL       0
-- 2      John  1          1
```

> [!TIP]
> Use the "Which category to revise" table near the end to target weak areas instead of reading top to bottom.
<!-- visual:end -->

## MASSIVE SQL Server Interview Query Bank — All Topics, All Scenarios (100+ Queries)

This is the big one — every SQL topic, multiple realistic schemas (HR, E-Commerce, Banking, Library, Hospital), and 100+ ready-to-practice queries with full solutions. Organized by category so you can drill whichever topic you're weak on.

---

# SCHEMAS USED IN THIS GUIDE

## Schema A — HR (Employees/Departments)
```sql
CREATE TABLE Departments (DeptId INT PRIMARY KEY IDENTITY, DeptName VARCHAR(50), Location VARCHAR(50), Budget DECIMAL(12,2));
CREATE TABLE Employees (
    EmpId INT PRIMARY KEY IDENTITY, Name VARCHAR(100), DeptId INT FOREIGN KEY REFERENCES Departments(DeptId),
    ManagerId INT NULL, Salary DECIMAL(10,2), HireDate DATE, Email VARCHAR(100) UNIQUE, Gender CHAR(1)
);
```

## Schema B — E-Commerce
```sql
CREATE TABLE Customers (CustomerId INT PRIMARY KEY IDENTITY, Name VARCHAR(100), City VARCHAR(50), JoinDate DATE);
CREATE TABLE Products (ProductId INT PRIMARY KEY IDENTITY, ProductName VARCHAR(100), Price DECIMAL(10,2), CategoryId INT, Stock INT);
CREATE TABLE Orders (OrderId INT PRIMARY KEY IDENTITY, CustomerId INT FOREIGN KEY REFERENCES Customers(CustomerId), OrderDate DATE, Status VARCHAR(20));
CREATE TABLE OrderItems (OrderId INT, ProductId INT, Quantity INT, UnitPrice DECIMAL(10,2), PRIMARY KEY (OrderId, ProductId));
```

## Schema C — Banking
```sql
CREATE TABLE Accounts (AccountId INT PRIMARY KEY IDENTITY, CustomerName VARCHAR(100), Balance DECIMAL(12,2), AccountType VARCHAR(20));
CREATE TABLE Transactions (TxnId INT PRIMARY KEY IDENTITY, AccountId INT FOREIGN KEY REFERENCES Accounts(AccountId), TxnDate DATETIME, Amount DECIMAL(12,2), TxnType VARCHAR(10));
```

## Schema D — Library
```sql
CREATE TABLE Books (BookId INT PRIMARY KEY IDENTITY, Title VARCHAR(150), AuthorId INT, Genre VARCHAR(50));
CREATE TABLE Authors (AuthorId INT PRIMARY KEY IDENTITY, AuthorName VARCHAR(100));
CREATE TABLE Loans (LoanId INT PRIMARY KEY IDENTITY, BookId INT, MemberId INT, LoanDate DATE, ReturnDate DATE NULL);
```

## Schema E — Hospital
```sql
CREATE TABLE Patients (PatientId INT PRIMARY KEY IDENTITY, Name VARCHAR(100), DOB DATE, City VARCHAR(50));
CREATE TABLE Doctors (DoctorId INT PRIMARY KEY IDENTITY, Name VARCHAR(100), Specialty VARCHAR(50));
CREATE TABLE Appointments (ApptId INT PRIMARY KEY IDENTITY, PatientId INT, DoctorId INT, ApptDate DATETIME, Fee DECIMAL(10,2));
```

---

# CATEGORY 1: BASIC FILTERING, SORTING, DISTINCT (10 Queries)

**1.** Get all employees earning more than 50000, sorted by salary descending.
```sql
SELECT * FROM Employees WHERE Salary > 50000 ORDER BY Salary DESC;
```

**2.** Get distinct cities where customers live.
```sql
SELECT DISTINCT City FROM Customers;
```

**3.** Get orders placed in the last 30 days.
```sql
SELECT * FROM Orders WHERE OrderDate >= DATEADD(DAY, -30, GETDATE());
```

**4.** Get products priced between 500 and 2000.
```sql
SELECT * FROM Products WHERE Price BETWEEN 500 AND 2000;
```

**5.** Find patients whose name contains 'an' anywhere.
```sql
SELECT * FROM Patients WHERE Name LIKE '%an%';
```

**6.** Get accounts with balance NOT between 1000 and 5000.
```sql
SELECT * FROM Accounts WHERE Balance NOT BETWEEN 1000 AND 5000;
```

**7.** Find books belonging to 'Fiction' or 'Mystery' genres.
```sql
SELECT * FROM Books WHERE Genre IN ('Fiction', 'Mystery');
```

**8.** Get the 5 most recently hired employees.
```sql
SELECT TOP 5 * FROM Employees ORDER BY HireDate DESC;
```

**9.** Find employees whose email domain is 'co.com'.
```sql
SELECT * FROM Employees WHERE Email LIKE '%@co.com';
```

**10.** Get orders with status either 'Pending' or 'Processing' (not yet completed).
```sql
SELECT * FROM Orders WHERE Status IN ('Pending', 'Processing');
```

---

# CATEGORY 2: JOINS — ALL VARIATIONS (12 Queries)

**11.** List each order with customer name and total amount.
```sql
SELECT o.OrderId, c.Name, SUM(oi.Quantity * oi.UnitPrice) AS TotalAmount
FROM Orders o
JOIN Customers c ON o.CustomerId = c.CustomerId
JOIN OrderItems oi ON o.OrderId = oi.OrderId
GROUP BY o.OrderId, c.Name;
```

**12.** Find customers who have NEVER placed an order (LEFT JOIN + NULL check).
```sql
SELECT c.Name FROM Customers c
LEFT JOIN Orders o ON c.CustomerId = o.CustomerId
WHERE o.OrderId IS NULL;
```

**13.** Find products that have never been ordered.
```sql
SELECT p.ProductName FROM Products p
LEFT JOIN OrderItems oi ON p.ProductId = oi.ProductId
WHERE oi.ProductId IS NULL;
```

**14.** List doctors along with the count of appointments they have (include doctors with zero appointments).
```sql
SELECT d.Name, COUNT(a.ApptId) AS ApptCount
FROM Doctors d
LEFT JOIN Appointments a ON d.DoctorId = a.DoctorId
GROUP BY d.Name;
```

**15.** Self-join: find pairs of employees who work in the same department.
```sql
SELECT e1.Name AS Emp1, e2.Name AS Emp2, e1.DeptId
FROM Employees e1
JOIN Employees e2 ON e1.DeptId = e2.DeptId AND e1.EmpId < e2.EmpId;
```

**16.** Full Outer Join: List all books and all loans, matched where possible (find orphaned records either side).
```sql
SELECT b.Title, l.LoanId
FROM Books b
FULL OUTER JOIN Loans l ON b.BookId = l.BookId;
```

**17.** Cross Join: Generate all possible doctor-patient combinations (for scheduling matrix).
```sql
SELECT d.Name AS Doctor, p.Name AS Patient
FROM Doctors d
CROSS JOIN Patients p;
```

**18.** Find authors who have written more than one book (join + group).
```sql
SELECT a.AuthorName, COUNT(b.BookId) AS BookCount
FROM Authors a
JOIN Books b ON a.AuthorId = b.AuthorId
GROUP BY a.AuthorName
HAVING COUNT(b.BookId) > 1;
```

**19.** Find books currently on loan (not yet returned) with member and title.
```sql
SELECT b.Title, l.MemberId, l.LoanDate
FROM Loans l
JOIN Books b ON l.BookId = b.BookId
WHERE l.ReturnDate IS NULL;
```

**20.** Multi-table join: List order details with product name, customer name, and order date.
```sql
SELECT o.OrderId, c.Name AS Customer, p.ProductName, oi.Quantity, o.OrderDate
FROM Orders o
JOIN Customers c ON o.CustomerId = c.CustomerId
JOIN OrderItems oi ON o.OrderId = oi.OrderId
JOIN Products p ON oi.ProductId = p.ProductId;
```

**21.** Find employees and their managers, including employees who HAVE no manager (top of hierarchy).
```sql
SELECT e.Name AS Employee, ISNULL(m.Name, 'No Manager') AS Manager
FROM Employees e
LEFT JOIN Employees m ON e.ManagerId = m.EmpId;
```

**22.** Find patients who have appointments with more than one doctor.
```sql
SELECT p.Name, COUNT(DISTINCT a.DoctorId) AS DoctorCount
FROM Patients p
JOIN Appointments a ON p.PatientId = a.PatientId
GROUP BY p.Name
HAVING COUNT(DISTINCT a.DoctorId) > 1;
```

---

# CATEGORY 3: AGGREGATION & GROUPING (10 Queries)

**23.** Total revenue per product category.
```sql
SELECT p.CategoryId, SUM(oi.Quantity * oi.UnitPrice) AS Revenue
FROM Products p
JOIN OrderItems oi ON p.ProductId = oi.ProductId
GROUP BY p.CategoryId;
```

**24.** Average appointment fee per doctor specialty.
```sql
SELECT d.Specialty, AVG(a.Fee) AS AvgFee
FROM Doctors d
JOIN Appointments a ON d.DoctorId = a.DoctorId
GROUP BY d.Specialty;
```

**25.** Count of transactions per account type.
```sql
SELECT AccountType, COUNT(t.TxnId) AS TxnCount
FROM Accounts a
JOIN Transactions t ON a.AccountId = t.AccountId
GROUP BY AccountType;
```

**26.** Find days with more than 5 orders placed (HAVING with date grouping).
```sql
SELECT OrderDate, COUNT(*) AS OrderCount
FROM Orders
GROUP BY OrderDate
HAVING COUNT(*) > 5;
```

**27.** Total loan count per genre.
```sql
SELECT b.Genre, COUNT(l.LoanId) AS LoanCount
FROM Books b
JOIN Loans l ON b.BookId = l.BookId
GROUP BY b.Genre;
```

**28.** Find the total deposit vs withdrawal amount per account.
```sql
SELECT AccountId,
       SUM(CASE WHEN TxnType = 'Deposit' THEN Amount ELSE 0 END) AS TotalDeposits,
       SUM(CASE WHEN TxnType = 'Withdrawal' THEN Amount ELSE 0 END) AS TotalWithdrawals
FROM Transactions
GROUP BY AccountId;
```

**29.** Find customers who spent more than 50,000 in total.
```sql
SELECT c.Name, SUM(oi.Quantity * oi.UnitPrice) AS TotalSpent
FROM Customers c
JOIN Orders o ON c.CustomerId = o.CustomerId
JOIN OrderItems oi ON o.OrderId = oi.OrderId
GROUP BY c.Name
HAVING SUM(oi.Quantity * oi.UnitPrice) > 50000;
```

**30.** Gender-wise average salary and headcount.
```sql
SELECT Gender, COUNT(*) AS Headcount, AVG(Salary) AS AvgSalary
FROM Employees
GROUP BY Gender;
```

**31.** Monthly appointment revenue trend.
```sql
SELECT FORMAT(ApptDate, 'yyyy-MM') AS Month, SUM(Fee) AS Revenue
FROM Appointments
GROUP BY FORMAT(ApptDate, 'yyyy-MM')
ORDER BY Month;
```

**32.** Find product categories with average price above 1000 but total stock below 100.
```sql
SELECT CategoryId, AVG(Price) AS AvgPrice, SUM(Stock) AS TotalStock
FROM Products
GROUP BY CategoryId
HAVING AVG(Price) > 1000 AND SUM(Stock) < 100;
```

---

# CATEGORY 4: SUBQUERIES (10 Queries)

**33.** Find customers who spent more than the average customer spend.
```sql
SELECT c.Name, SUM(oi.Quantity * oi.UnitPrice) AS Spent
FROM Customers c
JOIN Orders o ON c.CustomerId = o.CustomerId
JOIN OrderItems oi ON o.OrderId = oi.OrderId
GROUP BY c.Name
HAVING SUM(oi.Quantity * oi.UnitPrice) > (
    SELECT AVG(TotalSpent) FROM (
        SELECT SUM(oi2.Quantity * oi2.UnitPrice) AS TotalSpent
        FROM Orders o2 JOIN OrderItems oi2 ON o2.OrderId = oi2.OrderId
        GROUP BY o2.CustomerId
    ) AS CustomerSpend
);
```

**34.** Find the doctor with the most appointments (subquery with MAX).
```sql
SELECT d.Name, COUNT(a.ApptId) AS ApptCount
FROM Doctors d
JOIN Appointments a ON d.DoctorId = a.DoctorId
GROUP BY d.Name
HAVING COUNT(a.ApptId) = (
    SELECT MAX(cnt) FROM (SELECT COUNT(*) AS cnt FROM Appointments GROUP BY DoctorId) AS x
);
```

**35.** Find accounts with a balance higher than ALL 'Savings' accounts.
```sql
SELECT * FROM Accounts
WHERE Balance > ALL (SELECT Balance FROM Accounts WHERE AccountType = 'Savings');
```

**36.** Find products priced higher than ANY product in category 2.
```sql
SELECT * FROM Products
WHERE Price > ANY (SELECT Price FROM Products WHERE CategoryId = 2);
```

**37.** Find members who have borrowed books but never returned any (correlated NOT EXISTS).
```sql
SELECT DISTINCT MemberId FROM Loans l1
WHERE NOT EXISTS (SELECT 1 FROM Loans l2 WHERE l2.MemberId = l1.MemberId AND l2.ReturnDate IS NOT NULL);
```

**38.** Find employees earning the same salary as someone in a DIFFERENT department.
```sql
SELECT e1.Name, e1.Salary, e1.DeptId
FROM Employees e1
WHERE EXISTS (
    SELECT 1 FROM Employees e2
    WHERE e2.Salary = e1.Salary AND e2.DeptId <> e1.DeptId
);
```

**39.** Find the most recent transaction for each account (correlated subquery).
```sql
SELECT t.* FROM Transactions t
WHERE t.TxnDate = (SELECT MAX(t2.TxnDate) FROM Transactions t2 WHERE t2.AccountId = t.AccountId);
```

**40.** Find patients who have never had an appointment.
```sql
SELECT Name FROM Patients
WHERE PatientId NOT IN (SELECT DISTINCT PatientId FROM Appointments WHERE PatientId IS NOT NULL);
```

**41.** Find the 3rd most expensive product using a nested subquery.
```sql
SELECT MIN(Price) FROM (SELECT DISTINCT TOP 3 Price FROM Products ORDER BY Price DESC) AS Top3;
```

**42.** Find customers whose city has more than 5 registered customers (subquery in WHERE).
```sql
SELECT * FROM Customers
WHERE City IN (SELECT City FROM Customers GROUP BY City HAVING COUNT(*) > 5);
```

---

# CATEGORY 5: WINDOW FUNCTIONS — ALL VARIATIONS (12 Queries)

**43.** Rank products within each category by price.
```sql
SELECT ProductName, CategoryId, Price,
       RANK() OVER (PARTITION BY CategoryId ORDER BY Price DESC) AS PriceRank
FROM Products;
```

**44.** Find each customer's first and most recent order date.
```sql
SELECT CustomerId,
       MIN(OrderDate) OVER (PARTITION BY CustomerId) AS FirstOrder,
       MAX(OrderDate) OVER (PARTITION BY CustomerId) AS LastOrder
FROM Orders;
```

**45.** Calculate a running balance for each account, ordered by transaction date.
```sql
SELECT AccountId, TxnDate, Amount,
       SUM(CASE WHEN TxnType = 'Deposit' THEN Amount ELSE -Amount END)
           OVER (PARTITION BY AccountId ORDER BY TxnDate ROWS UNBOUNDED PRECEDING) AS RunningBalance
FROM Transactions;
```

**46.** Find the percentage each product's revenue contributes to total revenue.
```sql
SELECT ProductName, SUM(oi.Quantity * oi.UnitPrice) AS Revenue,
       SUM(oi.Quantity * oi.UnitPrice) * 100.0 / SUM(SUM(oi.Quantity * oi.UnitPrice)) OVER () AS PercentOfTotal
FROM Products p JOIN OrderItems oi ON p.ProductId = oi.ProductId
GROUP BY ProductName;
```

**47.** Find month-over-month revenue growth (LAG comparison).
```sql
WITH MonthlyRevenue AS (
    SELECT FORMAT(OrderDate, 'yyyy-MM') AS Month, SUM(oi.Quantity * oi.UnitPrice) AS Revenue
    FROM Orders o JOIN OrderItems oi ON o.OrderId = oi.OrderId
    GROUP BY FORMAT(OrderDate, 'yyyy-MM')
)
SELECT Month, Revenue,
       Revenue - LAG(Revenue) OVER (ORDER BY Month) AS GrowthFromPrevMonth
FROM MonthlyRevenue;
```

**48.** Find the first appointment each patient ever had (FIRST_VALUE).
```sql
SELECT DISTINCT PatientId,
       FIRST_VALUE(ApptDate) OVER (PARTITION BY PatientId ORDER BY ApptDate) AS FirstAppt
FROM Appointments;
```

**49.** Assign a row number to each order per customer to find their "3rd order ever."
```sql
SELECT * FROM (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY OrderDate) AS OrderSeq
    FROM Orders
) AS Ranked
WHERE OrderSeq = 3;
```

**50.** Find products where price is above the category average (window function instead of subquery).
```sql
SELECT ProductName, CategoryId, Price,
       AVG(Price) OVER (PARTITION BY CategoryId) AS CategoryAvg
FROM Products
WHERE Price > AVG(Price) OVER (PARTITION BY CategoryId);   -- Note: needs a CTE wrap in real SQL Server since window functions can't be in WHERE directly
```
```sql
-- Corrected version (window functions can't be used directly in WHERE)
WITH ProductAvg AS (
    SELECT ProductName, CategoryId, Price,
           AVG(Price) OVER (PARTITION BY CategoryId) AS CategoryAvg
    FROM Products
)
SELECT * FROM ProductAvg WHERE Price > CategoryAvg;
```

**51.** Cumulative distinct customer count per month (customer growth curve).
```sql
WITH FirstOrders AS (
    SELECT CustomerId, MIN(OrderDate) AS FirstOrderDate FROM Orders GROUP BY CustomerId
)
SELECT FORMAT(FirstOrderDate, 'yyyy-MM') AS Month, COUNT(*) AS NewCustomers,
       SUM(COUNT(*)) OVER (ORDER BY FORMAT(FirstOrderDate, 'yyyy-MM')) AS CumulativeCustomers
FROM FirstOrders
GROUP BY FORMAT(FirstOrderDate, 'yyyy-MM');
```

**52.** Find the gap between consecutive appointments for each doctor (LEAD).
```sql
SELECT DoctorId, ApptDate,
       DATEDIFF(MINUTE, ApptDate, LEAD(ApptDate) OVER (PARTITION BY DoctorId ORDER BY ApptDate)) AS GapMinutes
FROM Appointments;
```

**53.** Bucket employees into salary bands using NTILE.
```sql
SELECT Name, Salary, NTILE(3) OVER (ORDER BY Salary) AS SalaryBand   -- 1=Low, 2=Mid, 3=High
FROM Employees;
```

**54.** Find the difference between each employee's salary and the department's highest salary.
```sql
SELECT Name, DeptId, Salary,
       MAX(Salary) OVER (PARTITION BY DeptId) - Salary AS GapFromTop
FROM Employees;
```

---

# CATEGORY 6: CTEs & RECURSION (6 Queries)

**55.** Build the full employee reporting hierarchy with indentation level.
```sql
WITH OrgChart AS (
    SELECT EmpId, Name, ManagerId, 0 AS Lvl, CAST(Name AS VARCHAR(500)) AS Path
    FROM Employees WHERE ManagerId IS NULL
    UNION ALL
    SELECT e.EmpId, e.Name, e.ManagerId, oc.Lvl + 1, CAST(oc.Path + ' > ' + e.Name AS VARCHAR(500))
    FROM Employees e JOIN OrgChart oc ON e.ManagerId = oc.EmpId
)
SELECT * FROM OrgChart ORDER BY Path;
```

**56.** Generate a sequence of dates for the last 30 days (recursive CTE for calendar generation).
```sql
WITH DateSeries AS (
    SELECT CAST(GETDATE() AS DATE) AS DateValue
    UNION ALL
    SELECT DATEADD(DAY, -1, DateValue) FROM DateSeries WHERE DateValue > DATEADD(DAY, -29, CAST(GETDATE() AS DATE))
)
SELECT * FROM DateSeries OPTION (MAXRECURSION 100);
```

**57.** Use CTE to calculate each department's rank by total salary.
```sql
WITH DeptSalary AS (
    SELECT DeptId, SUM(Salary) AS TotalSalary FROM Employees GROUP BY DeptId
)
SELECT DeptId, TotalSalary, RANK() OVER (ORDER BY TotalSalary DESC) AS DeptRank
FROM DeptSalary;
```

**58.** Recursive CTE to find all books by authors who have written in the 'Fiction' genre (traverse author -> book -> author's other genres).
```sql
WITH FictionAuthors AS (
    SELECT DISTINCT AuthorId FROM Books WHERE Genre = 'Fiction'
)
SELECT b.Title, b.Genre FROM Books b
JOIN FictionAuthors fa ON b.AuthorId = fa.AuthorId;
```

**59.** Multiple CTEs chained together — top spending customer per city.
```sql
WITH CustomerSpend AS (
    SELECT c.CustomerId, c.Name, c.City, SUM(oi.Quantity * oi.UnitPrice) AS Spend
    FROM Customers c JOIN Orders o ON c.CustomerId = o.CustomerId
    JOIN OrderItems oi ON o.OrderId = oi.OrderId
    GROUP BY c.CustomerId, c.Name, c.City
),
RankedSpend AS (
    SELECT *, RANK() OVER (PARTITION BY City ORDER BY Spend DESC) AS CityRank
    FROM CustomerSpend
)
SELECT * FROM RankedSpend WHERE CityRank = 1;
```

**60.** Recursive CTE — factorial calculation (pure logic exercise, common puzzle question).
```sql
WITH Factorial AS (
    SELECT 1 AS n, CAST(1 AS BIGINT) AS fact
    UNION ALL
    SELECT n + 1, fact * (n + 1) FROM Factorial WHERE n < 10
)
SELECT * FROM Factorial;
```

---

# CATEGORY 7: STRING & DATE FUNCTIONS (10 Queries)

**61.** Extract the domain from employee email addresses.
```sql
SELECT Email, SUBSTRING(Email, CHARINDEX('@', Email) + 1, LEN(Email)) AS Domain
FROM Employees;
```

**62.** Find employees whose name has more than 6 characters.
```sql
SELECT Name FROM Employees WHERE LEN(Name) > 6;
```

**63.** Format all product names in Title Case (SQL Server doesn't have built-in, use UPPER/LOWER combo).
```sql
SELECT ProductName,
       UPPER(LEFT(ProductName, 1)) + LOWER(SUBSTRING(ProductName, 2, LEN(ProductName))) AS TitleCase
FROM Products;
```

**64.** Find the age of each patient in years.
```sql
SELECT Name, DATEDIFF(YEAR, DOB, GETDATE()) -
       CASE WHEN (MONTH(DOB) > MONTH(GETDATE())) OR
                 (MONTH(DOB) = MONTH(GETDATE()) AND DAY(DOB) > DAY(GETDATE()))
            THEN 1 ELSE 0 END AS Age
FROM Patients;
```

**65.** Find orders placed on a weekend.
```sql
SELECT * FROM Orders WHERE DATENAME(WEEKDAY, OrderDate) IN ('Saturday', 'Sunday');
```

**66.** Mask employee emails for a report (show first 2 chars + ***).
```sql
SELECT LEFT(Email, 2) + '***@' + SUBSTRING(Email, CHARINDEX('@', Email) + 1, LEN(Email)) AS MaskedEmail
FROM Employees;
```

**67.** Find the last day of the month for each order date.
```sql
SELECT OrderDate, EOMONTH(OrderDate) AS MonthEnd FROM Orders;
```

**68.** Remove extra spaces from a text field (trim + collapse internal spaces).
```sql
SELECT LTRIM(RTRIM(Name)) AS CleanName FROM Employees;
```

**69.** Find employees hired on the same weekday as today.
```sql
SELECT * FROM Employees WHERE DATENAME(WEEKDAY, HireDate) = DATENAME(WEEKDAY, GETDATE());
```

**70.** Calculate business days (excluding weekends) between two dates (approximate calculation).
```sql
SELECT DATEDIFF(DAY, '2026-07-01', '2026-07-31')
     - (DATEDIFF(WEEK, '2026-07-01', '2026-07-31') * 2) AS ApproxBusinessDays;
```

---

# CATEGORY 8: DATA MODIFICATION SCENARIOS (10 Queries)

**71.** Give a 10% raise to all employees who haven't gotten a raise in over 2 years (assume LastRaiseDate column exists).
```sql
UPDATE Employees
SET Salary = Salary * 1.10
WHERE DATEDIFF(YEAR, HireDate, GETDATE()) > 2;
```

**72.** Insert a new order and its items in a single transaction.
```sql
BEGIN TRANSACTION;
INSERT INTO Orders (CustomerId, OrderDate, Status) VALUES (5, GETDATE(), 'Pending');
DECLARE @NewOrderId INT = SCOPE_IDENTITY();
INSERT INTO OrderItems (OrderId, ProductId, Quantity, UnitPrice) VALUES (@NewOrderId, 3, 2, 499.00);
COMMIT TRANSACTION;
```

**73.** Delete customers who registered more than 3 years ago and never placed an order.
```sql
DELETE c FROM Customers c
LEFT JOIN Orders o ON c.CustomerId = o.CustomerId
WHERE o.OrderId IS NULL AND c.JoinDate < DATEADD(YEAR, -3, GETDATE());
```

**74.** Update stock quantity after an order is placed (decrement).
```sql
UPDATE p
SET p.Stock = p.Stock - oi.Quantity
FROM Products p
JOIN OrderItems oi ON p.ProductId = oi.ProductId
WHERE oi.OrderId = 105;
```

**75.** Use MERGE to synchronize a staging table into the main Products table (upsert).
```sql
MERGE Products AS target
USING StagingProducts AS source
ON target.ProductId = source.ProductId
WHEN MATCHED THEN
    UPDATE SET target.Price = source.Price, target.Stock = source.Stock
WHEN NOT MATCHED THEN
    INSERT (ProductName, Price, CategoryId, Stock) VALUES (source.ProductName, source.Price, source.CategoryId, source.Stock);
```

**76.** Bulk insert test data using a loop (for demo/seed data purposes).
```sql
DECLARE @i INT = 1;
WHILE @i <= 100
BEGIN
    INSERT INTO Products (ProductName, Price, CategoryId, Stock) VALUES ('Product ' + CAST(@i AS VARCHAR), @i * 10, 1, 50);
    SET @i += 1;
END;
```

**77.** Update employee department based on a lookup table (UPDATE ... FROM).
```sql
UPDATE e
SET e.DeptId = d.DeptId
FROM Employees e
JOIN Departments d ON e.Email LIKE '%' + LOWER(d.DeptName) + '%';
```

**78.** Soft-delete pattern: mark orders as cancelled instead of deleting.
```sql
UPDATE Orders SET Status = 'Cancelled' WHERE OrderId = 205;
```

**79.** Copy data from one table to a new archive table (SELECT INTO).
```sql
SELECT * INTO Orders_Archive_2025
FROM Orders
WHERE OrderDate < '2025-01-01';
```

**80.** Delete duplicate transaction records, keeping the earliest.
```sql
WITH DupTxns AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY AccountId, TxnDate, Amount ORDER BY TxnId) AS rn
    FROM Transactions
)
DELETE FROM DupTxns WHERE rn > 1;
```

---

# CATEGORY 9: STORED PROCEDURES, FUNCTIONS, TRIGGERS (8 Queries)

**81.** Stored procedure that returns a customer's full order history.
```sql
CREATE PROCEDURE GetCustomerOrderHistory @CustomerId INT
AS
BEGIN
    SELECT o.OrderId, o.OrderDate, p.ProductName, oi.Quantity, oi.UnitPrice
    FROM Orders o
    JOIN OrderItems oi ON o.OrderId = oi.OrderId
    JOIN Products p ON oi.ProductId = p.ProductId
    WHERE o.CustomerId = @CustomerId
    ORDER BY o.OrderDate DESC;
END;
```

**82.** Table-valued function returning top N products by revenue.
```sql
CREATE FUNCTION GetTopProducts(@N INT)
RETURNS TABLE
AS
RETURN (
    SELECT TOP (@N) p.ProductName, SUM(oi.Quantity * oi.UnitPrice) AS Revenue
    FROM Products p JOIN OrderItems oi ON p.ProductId = oi.ProductId
    GROUP BY p.ProductName
    ORDER BY Revenue DESC
);
```

**83.** Trigger to auto-log every salary change into an audit table.
```sql
CREATE TRIGGER trg_SalaryAudit ON Employees
AFTER UPDATE
AS
BEGIN
    IF UPDATE(Salary)
    INSERT INTO SalaryAudit (EmpId, OldSalary, NewSalary, ChangedOn)
    SELECT i.EmpId, d.Salary, i.Salary, GETDATE()
    FROM INSERTED i JOIN DELETED d ON i.EmpId = d.EmpId
    WHERE i.Salary <> d.Salary;
END;
```

**84.** Stored procedure implementing pagination.
```sql
CREATE PROCEDURE GetProductsPaged @PageNumber INT, @PageSize INT
AS
BEGIN
    SELECT * FROM Products
    ORDER BY ProductId
    OFFSET (@PageNumber - 1) * @PageSize ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
```

**85.** Trigger preventing deletion of accounts with a non-zero balance.
```sql
CREATE TRIGGER trg_PreventAccountDelete ON Accounts
INSTEAD OF DELETE
AS
BEGIN
    IF EXISTS (SELECT 1 FROM DELETED WHERE Balance <> 0)
    BEGIN
        RAISERROR('Cannot delete account with non-zero balance', 16, 1);
        RETURN;
    END
    DELETE FROM Accounts WHERE AccountId IN (SELECT AccountId FROM DELETED);
END;
```

**86.** Function to check if a book is currently available (not on loan).
```sql
CREATE FUNCTION IsBookAvailable(@BookId INT)
RETURNS BIT
AS
BEGIN
    RETURN CASE WHEN EXISTS (
        SELECT 1 FROM Loans WHERE BookId = @BookId AND ReturnDate IS NULL
    ) THEN 0 ELSE 1 END;
END;
```

**87.** Stored procedure with dynamic SQL for flexible sorting.
```sql
CREATE PROCEDURE GetEmployeesSorted @SortColumn VARCHAR(50)
AS
BEGIN
    DECLARE @sql NVARCHAR(MAX);
    SET @sql = N'SELECT * FROM Employees ORDER BY ' + QUOTENAME(@SortColumn);  -- QUOTENAME prevents SQL injection on identifier
    EXEC sp_executesql @sql;
END;
```

**88.** Stored procedure to process monthly interest on savings accounts.
```sql
CREATE PROCEDURE ApplyMonthlyInterest @Rate DECIMAL(5,4)
AS
BEGIN
    UPDATE Accounts
    SET Balance = Balance + (Balance * @Rate)
    WHERE AccountType = 'Savings';
END;
```

---

# CATEGORY 10: REAL-WORLD BUSINESS SCENARIOS (10 Queries)

**89.** Customer retention: find customers who ordered in both January AND February 2026.
```sql
SELECT CustomerId FROM Orders WHERE OrderDate BETWEEN '2026-01-01' AND '2026-01-31'
INTERSECT
SELECT CustomerId FROM Orders WHERE OrderDate BETWEEN '2026-02-01' AND '2026-02-28';
```

**90.** Cohort analysis: group customers by signup month and count how many ordered within 30 days.
```sql
WITH Cohorts AS (
    SELECT c.CustomerId, FORMAT(c.JoinDate, 'yyyy-MM') AS CohortMonth,
           MIN(o.OrderDate) AS FirstOrderDate
    FROM Customers c
    LEFT JOIN Orders o ON c.CustomerId = o.CustomerId
    GROUP BY c.CustomerId, FORMAT(c.JoinDate, 'yyyy-MM'), c.JoinDate
)
SELECT CohortMonth,
       COUNT(*) AS TotalCustomers,
       SUM(CASE WHEN DATEDIFF(DAY, CohortMonth, FirstOrderDate) <= 30 THEN 1 ELSE 0 END) AS OrderedWithin30Days
FROM Cohorts
GROUP BY CohortMonth;
```

**91.** Churn detection: customers who ordered before but not in the last 90 days.
```sql
SELECT DISTINCT c.CustomerId, c.Name
FROM Customers c
JOIN Orders o ON c.CustomerId = o.CustomerId
WHERE c.CustomerId NOT IN (
    SELECT CustomerId FROM Orders WHERE OrderDate >= DATEADD(DAY, -90, GETDATE())
);
```

**92.** Sales funnel: count of orders at each status stage.
```sql
SELECT Status, COUNT(*) AS Count FROM Orders GROUP BY Status;
```

**93.** Find the best-selling product PER MONTH (top 1 per group — common analytics interview question).
```sql
WITH MonthlyProductSales AS (
    SELECT FORMAT(o.OrderDate, 'yyyy-MM') AS Month, p.ProductName,
           SUM(oi.Quantity) AS TotalQty,
           RANK() OVER (PARTITION BY FORMAT(o.OrderDate, 'yyyy-MM') ORDER BY SUM(oi.Quantity) DESC) AS rnk
    FROM Orders o
    JOIN OrderItems oi ON o.OrderId = oi.OrderId
    JOIN Products p ON oi.ProductId = p.ProductId
    GROUP BY FORMAT(o.OrderDate, 'yyyy-MM'), p.ProductName
)
SELECT Month, ProductName, TotalQty FROM MonthlyProductSales WHERE rnk = 1;
```

**94.** Inventory alert: find products with stock below 10% of their average monthly sales.
```sql
WITH AvgMonthlySales AS (
    SELECT ProductId, AVG(Quantity) AS AvgQty
    FROM OrderItems
    GROUP BY ProductId
)
SELECT p.ProductName, p.Stock, a.AvgQty
FROM Products p
JOIN AvgMonthlySales a ON p.ProductId = a.ProductId
WHERE p.Stock < (a.AvgQty * 0.10);
```

**95.** Fraud detection pattern: accounts with more than 5 withdrawals in a single day.
```sql
SELECT AccountId, CAST(TxnDate AS DATE) AS TxnDay, COUNT(*) AS WithdrawalCount
FROM Transactions
WHERE TxnType = 'Withdrawal'
GROUP BY AccountId, CAST(TxnDate AS DATE)
HAVING COUNT(*) > 5;
```

**96.** Doctor utilization report: total appointment hours booked per doctor this month (assuming 30-min slots).
```sql
SELECT DoctorId, COUNT(*) * 30 AS MinutesBooked
FROM Appointments
WHERE MONTH(ApptDate) = MONTH(GETDATE())
GROUP BY DoctorId;
```

**97.** Late book returns report: books overdue by more than 14 days.
```sql
SELECT b.Title, l.MemberId, l.LoanDate,
       DATEDIFF(DAY, l.LoanDate, GETDATE()) AS DaysOut
FROM Loans l
JOIN Books b ON l.BookId = b.BookId
WHERE l.ReturnDate IS NULL AND DATEDIFF(DAY, l.LoanDate, GETDATE()) > 14;
```

**98.** Year-over-year revenue comparison.
```sql
WITH YearlyRevenue AS (
    SELECT YEAR(o.OrderDate) AS Yr, SUM(oi.Quantity * oi.UnitPrice) AS Revenue
    FROM Orders o JOIN OrderItems oi ON o.OrderId = oi.OrderId
    GROUP BY YEAR(o.OrderDate)
)
SELECT Yr, Revenue, LAG(Revenue) OVER (ORDER BY Yr) AS PrevYearRevenue,
       Revenue - LAG(Revenue) OVER (ORDER BY Yr) AS YoYGrowth
FROM YearlyRevenue;
```

**99.** Customer segmentation: classify customers into High/Medium/Low value based on total spend.
```sql
WITH CustomerSpend AS (
    SELECT c.CustomerId, c.Name, SUM(oi.Quantity * oi.UnitPrice) AS TotalSpend
    FROM Customers c JOIN Orders o ON c.CustomerId = o.CustomerId
    JOIN OrderItems oi ON o.OrderId = oi.OrderId
    GROUP BY c.CustomerId, c.Name
)
SELECT *,
       CASE WHEN TotalSpend > 100000 THEN 'High'
            WHEN TotalSpend > 30000 THEN 'Medium'
            ELSE 'Low' END AS Segment
FROM CustomerSpend;
```

**100.** Find employees eligible for a "5-year service award" this month.
```sql
SELECT Name, HireDate FROM Employees
WHERE MONTH(HireDate) = MONTH(GETDATE())
AND DATEDIFF(YEAR, HireDate, GETDATE()) >= 5;
```

---

# CATEGORY 11: BONUS — JSON & XML IN SQL SERVER (4 Queries)

**101.** Return query results as JSON.
```sql
SELECT EmpId, Name, Salary FROM Employees FOR JSON AUTO;
```

**102.** Parse a JSON string parameter into rows.
```sql
DECLARE @json NVARCHAR(MAX) = '[{"Name":"Raj","Age":28},{"Name":"Kumar","Age":30}]';
SELECT * FROM OPENJSON(@json) WITH (Name VARCHAR(100), Age INT);
```

**103.** Return query results as XML.
```sql
SELECT EmpId, Name FROM Employees FOR XML AUTO, ELEMENTS;
```

**104.** Extract a value from a JSON column stored in a table.
```sql
SELECT EmpId, JSON_VALUE(MetaData, '$.address.city') AS City
FROM Employees
WHERE MetaData IS NOT NULL;
```

---

# QUICK REFERENCE: WHICH CATEGORY TO REVISE BASED ON INTERVIEW LEVEL

| Experience Level | Focus Categories |
|---|---|
| 0-2 years | Categories 1, 2, 3, 7 |
| 2-5 years | Categories 4, 5, 6, 8 |
| 5+ years / Senior | Categories 9, 10, 11 + performance tuning from your concepts guide |

---

## Final Tips for Using This Bank

1. **Don't just read — type every query out** in SSMS/Azure Data Studio against a real seeded database. Muscle memory matters far more than recognition for live coding rounds.
2. When asked a query question, **narrate your JOIN choice out loud** ("I'll use a LEFT JOIN here because I need to include customers with zero orders") — this is what separates a pass from a borderline pass.
3. **Category 10 (real-world scenarios)** questions are what separates mid-level from senior candidates — practice these until you can write them without hesitation.
4. If you get stuck mid-query, **say your plan in English first**, then translate to SQL piece by piece — this recovers points even if you don't finish.
