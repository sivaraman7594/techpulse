<!-- part: Query Practice with Output -->
# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)
> From your notes · Claude · updated 30 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A query bank on one shared schema (Departments, Employees, Orders, Products) that climbs ten difficulty levels from SELECT to tricky puzzles.

```mermaid
flowchart LR
    A["Level 1 Select and filter"] --> B["Level 2 Joins"]
    B --> C["Level 3 Group and having"]
    C --> D["Level 4 Subqueries"]
    D --> E["Level 5 Window functions"]
    E --> F["Level 6 CTEs"]
    F --> G["Level 7 Advanced queries"]
    G --> H["Level 8 Procs and triggers"]
    H --> I["Level 9 Indexing"]
    I --> J["Level 10 Puzzles"]
```

### Key points
- **Nth highest salary** - DENSE_RANK in a CTE, or OFFSET/FETCH.
- **Duplicates** - GROUP BY with HAVING COUNT(*) > 1.
- **No match** - LEFT JOIN ... IS NULL or NOT EXISTS (safer than NOT IN with NULLs).
- **Top N per group** - ROW_NUMBER partitioned by group, filter rn <= N.
- **Hierarchy** - recursive CTE walks manager chains.
- **Running total** - SUM() OVER (ORDER BY ...).
- **Delete duplicates** - delete rows where ROW_NUMBER > 1 in a CTE.
- **SARGable filters** - avoid functions on indexed columns in WHERE.

### Quick example
```sql
SELECT DeptId, Name, Salary FROM (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS rn
  FROM Employees) x
WHERE rn <= 2;
-- DeptId  Name  Salary
-- 1       Asha  90000
-- 1       Ravi  85000
-- 2       Meena 80000
```

> [!TIP]
> Always ask whether ties matter: that decides between ROW_NUMBER, RANK and DENSE_RANK.
<!-- visual:end -->

## Complete SQL Server Interview Query Guide — Full Question Bank (Low to High Level)

A hands-on, query-writing companion to your SQL Server concepts guide. Uses one consistent sample schema throughout so every question builds on the same tables — exactly how interviewers structure a real SQL round.

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

```sql
CREATE TABLE Departments (
    DeptId INT PRIMARY KEY IDENTITY,
    DeptName VARCHAR(50),
    Location VARCHAR(50)
);

CREATE TABLE Employees (
    EmpId INT PRIMARY KEY IDENTITY,
    Name VARCHAR(100),
    DeptId INT FOREIGN KEY REFERENCES Departments(DeptId),
    ManagerId INT NULL,
    Salary DECIMAL(10,2),
    HireDate DATE,
    Email VARCHAR(100) UNIQUE
);

CREATE TABLE Orders (
    OrderId INT PRIMARY KEY IDENTITY,
    EmpId INT FOREIGN KEY REFERENCES Employees(EmpId),
    OrderDate DATE,
    Amount DECIMAL(10,2)
);

CREATE TABLE Products (
    ProductId INT PRIMARY KEY IDENTITY,
    ProductName VARCHAR(100),
    Price DECIMAL(10,2),
    CategoryId INT
);

CREATE TABLE OrderDetails (
    OrderId INT FOREIGN KEY REFERENCES Orders(OrderId),
    ProductId INT FOREIGN KEY REFERENCES Products(ProductId),
    Quantity INT,
    PRIMARY KEY (OrderId, ProductId)
);
```

```sql
-- Sample data
INSERT INTO Departments (DeptName, Location) VALUES
('IT', 'Chennai'), ('HR', 'Bangalore'), ('Finance', 'Mumbai');

INSERT INTO Employees (Name, DeptId, ManagerId, Salary, HireDate, Email) VALUES
('Raj', 1, NULL, 90000, '2018-03-01', 'raj@co.com'),
('Kumar', 1, 1, 65000, '2020-06-15', 'kumar@co.com'),
('Anita', 2, NULL, 55000, '2019-01-10', 'anita@co.com'),
('Priya', 3, NULL, 70000, '2021-09-23', 'priya@co.com'),
('Vikram', 1, 1, 60000, '2022-02-14', 'vikram@co.com');
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q1. Get all employees hired after 2020.**
```sql
SELECT * FROM Employees WHERE HireDate > '2020-12-31';
```

**Q2. Get employees whose name starts with 'R' or ends with 'a'.**
```sql
SELECT * FROM Employees WHERE Name LIKE 'R%' OR Name LIKE '%a';
```

**Q3. Get the top 3 highest paid employees.**
```sql
SELECT TOP 3 Name, Salary FROM Employees ORDER BY Salary DESC;
```

**Q4. List distinct departments that have employees.**
```sql
SELECT DISTINCT DeptId FROM Employees;
```

**Q5. Get employees with salary BETWEEN 55000 and 75000.**
```sql
SELECT * FROM Employees WHERE Salary BETWEEN 55000 AND 75000;
```

**Q6. Find employees with a NULL manager (i.e., top-level employees).**
```sql
SELECT * FROM Employees WHERE ManagerId IS NULL;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q7. List all employees with their department name.**
```sql
SELECT e.Name, d.DeptName
FROM Employees e
INNER JOIN Departments d ON e.DeptId = d.DeptId;
```

**Q8. List all departments and their employee count, including departments with ZERO employees.**
```sql
SELECT d.DeptName, COUNT(e.EmpId) AS EmpCount
FROM Departments d
LEFT JOIN Employees e ON d.DeptId = e.DeptId
GROUP BY d.DeptName;
```

**Q9. Find departments that have NO employees.**
```sql
SELECT d.DeptName
FROM Departments d
LEFT JOIN Employees e ON d.DeptId = e.DeptId
WHERE e.EmpId IS NULL;
```

**Q10. Self-Join: List each employee with their manager's name.**
```sql
SELECT emp.Name AS Employee, mgr.Name AS Manager
FROM Employees emp
LEFT JOIN Employees mgr ON emp.ManagerId = mgr.EmpId;
```

**Q11. Get employees who have placed at least one order (INNER JOIN with Orders).**
```sql
SELECT DISTINCT e.Name
FROM Employees e
INNER JOIN Orders o ON e.EmpId = o.EmpId;
```

**Q12. Get employees who have NEVER placed an order.**
```sql
SELECT e.Name
FROM Employees e
LEFT JOIN Orders o ON e.EmpId = o.EmpId
WHERE o.OrderId IS NULL;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q13. Find average salary per department.**
```sql
SELECT d.DeptName, AVG(e.Salary) AS AvgSalary
FROM Employees e
JOIN Departments d ON e.DeptId = d.DeptId
GROUP BY d.DeptName;
```

**Q14. Find departments where average salary is above 60000.**
```sql
SELECT d.DeptName, AVG(e.Salary) AS AvgSalary
FROM Employees e
JOIN Departments d ON e.DeptId = d.DeptId
GROUP BY d.DeptName
HAVING AVG(e.Salary) > 60000;
```

**Q15. Count employees per manager.**
```sql
SELECT ManagerId, COUNT(*) AS TeamSize
FROM Employees
WHERE ManagerId IS NOT NULL
GROUP BY ManagerId;
```

**Q16. Find the total order amount per employee, only for employees with more than 2 orders.**
```sql
SELECT e.Name, SUM(o.Amount) AS TotalOrders, COUNT(o.OrderId) AS OrderCount
FROM Employees e
JOIN Orders o ON e.EmpId = o.EmpId
GROUP BY e.Name
HAVING COUNT(o.OrderId) > 2;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q17. Find employees earning more than the company's average salary.**
```sql
SELECT Name, Salary FROM Employees
WHERE Salary > (SELECT AVG(Salary) FROM Employees);
```

**Q18. Find the employee(s) with the highest salary in each department (correlated subquery).**
```sql
SELECT e.Name, e.DeptId, e.Salary
FROM Employees e
WHERE e.Salary = (SELECT MAX(e2.Salary) FROM Employees e2 WHERE e2.DeptId = e.DeptId);
```

**Q19. Find departments that have at least one employee earning over 70000 (EXISTS).**
```sql
SELECT d.DeptName
FROM Departments d
WHERE EXISTS (SELECT 1 FROM Employees e WHERE e.DeptId = d.DeptId AND e.Salary > 70000);
```

**Q20. Find employees who earn more than their own manager.**
```sql
SELECT e.Name AS Employee, e.Salary, m.Name AS Manager, m.Salary AS ManagerSalary
FROM Employees e
JOIN Employees m ON e.ManagerId = m.EmpId
WHERE e.Salary > m.Salary;
```

**Q21. Find the Nth highest salary (without TOP/OFFSET) using a subquery.**
```sql
-- 3rd highest salary
SELECT MIN(Salary) FROM (
    SELECT DISTINCT TOP 3 Salary FROM Employees ORDER BY Salary DESC
) AS Top3;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q22. Rank employees by salary within each department.**
```sql
SELECT Name, DeptId, Salary,
       RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS SalaryRank
FROM Employees;
```

**Q23. Find the 2nd highest salary using ROW_NUMBER (very common interview question).**
```sql
WITH RankedSalaries AS (
    SELECT Name, Salary, ROW_NUMBER() OVER (ORDER BY Salary DESC) AS rn
    FROM Employees
)
SELECT Name, Salary FROM RankedSalaries WHERE rn = 2;
```

**Q24. Find the difference in salary between each employee and the next highest-paid employee (LAG/LEAD).**
```sql
SELECT Name, Salary,
       Salary - LEAD(Salary) OVER (ORDER BY Salary DESC) AS DiffFromNext
FROM Employees;
```

**Q25. Calculate a running total of order amounts per employee, ordered by date.**
```sql
SELECT o.EmpId, o.OrderDate, o.Amount,
       SUM(o.Amount) OVER (PARTITION BY o.EmpId ORDER BY o.OrderDate
                            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RunningTotal
FROM Orders o;
```

**Q26. Divide employees into 4 salary quartiles.**
```sql
SELECT Name, Salary, NTILE(4) OVER (ORDER BY Salary DESC) AS Quartile
FROM Employees;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q27. Use a CTE to find departments with total salary above 100000.**
```sql
WITH DeptTotals AS (
    SELECT DeptId, SUM(Salary) AS TotalSalary
    FROM Employees
    GROUP BY DeptId
)
SELECT d.DeptName, dt.TotalSalary
FROM Departments d
JOIN DeptTotals dt ON d.DeptId = dt.DeptId
WHERE dt.TotalSalary > 100000;
```

**Q28. Recursive CTE — Build the full management hierarchy (org chart) with levels.**
```sql
WITH OrgChart AS (
    SELECT EmpId, Name, ManagerId, 0 AS Level
    FROM Employees
    WHERE ManagerId IS NULL

    UNION ALL

    SELECT e.EmpId, e.Name, e.ManagerId, oc.Level + 1
    FROM Employees e
    JOIN OrgChart oc ON e.ManagerId = oc.EmpId
)
SELECT * FROM OrgChart ORDER BY Level;
```

**Q29. Recursive CTE — Find all employees reporting to a specific manager (direct + indirect reports).**
```sql
WITH Subordinates AS (
    SELECT EmpId, Name, ManagerId
    FROM Employees
    WHERE ManagerId = 1   -- start with manager EmpId = 1

    UNION ALL

    SELECT e.EmpId, e.Name, e.ManagerId
    FROM Employees e
    JOIN Subordinates s ON e.ManagerId = s.EmpId
)
SELECT * FROM Subordinates;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q30. Find duplicate employee emails (data quality check).**
```sql
SELECT Email, COUNT(*) AS Count
FROM Employees
GROUP BY Email
HAVING COUNT(*) > 1;
```

**Q31. Delete duplicate rows, keeping only one copy (using ROW_NUMBER + CTE).**
```sql
WITH CTE AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY Email ORDER BY EmpId) AS rn
    FROM Employees
)
DELETE FROM CTE WHERE rn > 1;
```

**Q32. Find employees who joined in the same month/year as their manager.**
```sql
SELECT e.Name AS Employee, m.Name AS Manager
FROM Employees e
JOIN Employees m ON e.ManagerId = m.EmpId
WHERE YEAR(e.HireDate) = YEAR(m.HireDate) AND MONTH(e.HireDate) = MONTH(m.HireDate);
```

**Q33. Pivot: Show total salary by department as columns (one column per department).**
```sql
SELECT * FROM
(SELECT DeptId, Salary FROM Employees) AS SourceTable
PIVOT (SUM(Salary) FOR DeptId IN ([1], [2], [3])) AS PivotResult;
```

**Q34. Find the month with the highest total order amount.**
```sql
SELECT FORMAT(OrderDate, 'yyyy-MM') AS Month, SUM(Amount) AS Total
FROM Orders
GROUP BY FORMAT(OrderDate, 'yyyy-MM')
ORDER BY Total DESC;
```

**Q35. Find employees who have ordered EVERY product in the Products table (relational division problem).**
```sql
SELECT o.EmpId
FROM Orders o
JOIN OrderDetails od ON o.OrderId = od.OrderId
GROUP BY o.EmpId
HAVING COUNT(DISTINCT od.ProductId) = (SELECT COUNT(*) FROM Products);
```

**Q36. Find the top 2 highest-selling products by total quantity ordered.**
```sql
SELECT TOP 2 p.ProductName, SUM(od.Quantity) AS TotalSold
FROM Products p
JOIN OrderDetails od ON p.ProductId = od.ProductId
GROUP BY p.ProductName
ORDER BY TotalSold DESC;
```

**Q37. Find employees whose salary is above their department's average (correlated subquery).**
```sql
SELECT e.Name, e.Salary, e.DeptId
FROM Employees e
WHERE e.Salary > (SELECT AVG(e2.Salary) FROM Employees e2 WHERE e2.DeptId = e.DeptId);
```

**Q38. Find gaps in a sequence of Order IDs (missing numbers).**
```sql
SELECT (t1.OrderId + 1) AS MissingStart
FROM Orders t1
WHERE NOT EXISTS (SELECT 1 FROM Orders t2 WHERE t2.OrderId = t1.OrderId + 1)
AND t1.OrderId < (SELECT MAX(OrderId) FROM Orders);
```

**Q39. Find consecutive days an employee placed orders (gaps-and-islands problem).**
```sql
WITH OrderedDates AS (
    SELECT EmpId, OrderDate,
           DATEDIFF(DAY, 0, OrderDate) - ROW_NUMBER() OVER (PARTITION BY EmpId ORDER BY OrderDate) AS Grp
    FROM Orders
)
SELECT EmpId, MIN(OrderDate) AS StreakStart, MAX(OrderDate) AS StreakEnd, COUNT(*) AS StreakLength
FROM OrderedDates
GROUP BY EmpId, Grp
HAVING COUNT(*) > 1
ORDER BY EmpId;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q40. Write a stored procedure to give a raise to all employees in a department.**
```sql
CREATE PROCEDURE GiveRaise
    @DeptId INT,
    @Percent DECIMAL(5,2)
AS
BEGIN
    UPDATE Employees
    SET Salary = Salary + (Salary * @Percent / 100)
    WHERE DeptId = @DeptId;
END;

EXEC GiveRaise @DeptId = 1, @Percent = 10;
```

**Q41. Write a scalar function to calculate an employee's tenure in years.**
```sql
CREATE FUNCTION GetTenureYears(@HireDate DATE)
RETURNS INT
AS
BEGIN
    RETURN DATEDIFF(YEAR, @HireDate, GETDATE());
END;

SELECT Name, dbo.GetTenureYears(HireDate) AS TenureYears FROM Employees;
```

**Q42. Write a trigger to prevent salary decreases.**
```sql
CREATE TRIGGER trg_PreventSalaryDecrease
ON Employees
AFTER UPDATE
AS
BEGIN
    IF EXISTS (
        SELECT 1 FROM INSERTED i JOIN DELETED d ON i.EmpId = d.EmpId
        WHERE i.Salary < d.Salary
    )
    BEGIN
        RAISERROR('Salary cannot be decreased', 16, 1);
        ROLLBACK TRANSACTION;
    END
END;
```

**Q43. Write a stored procedure with proper error handling using TRY/CATCH and transactions.**
```sql
CREATE PROCEDURE TransferBudget
    @FromDept INT, @ToDept INT, @Amount DECIMAL(10,2)
AS
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE Departments SET Budget = Budget - @Amount WHERE DeptId = @FromDept;
        UPDATE Departments SET Budget = Budget + @Amount WHERE DeptId = @ToDept;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q44. Rewrite this non-SARGable query to be index-friendly.**
```sql
-- BAD - function on column prevents index use
SELECT * FROM Employees WHERE YEAR(HireDate) = 2022;

-- GOOD - SARGable
SELECT * FROM Employees WHERE HireDate >= '2022-01-01' AND HireDate < '2023-01-01';
```

**Q45. Create an appropriate index for a query that filters by DeptId and sorts by Salary.**
```sql
CREATE NONCLUSTERED INDEX IX_Employees_Dept_Salary
ON Employees (DeptId, Salary DESC);
```

**Q46. Find unused/duplicate indexes (conceptual query using system views).**
```sql
SELECT i.name AS IndexName, s.user_seeks, s.user_scans, s.user_lookups, s.user_updates
FROM sys.dm_db_index_usage_stats s
JOIN sys.indexes i ON s.object_id = i.object_id AND s.index_id = i.index_id
WHERE OBJECT_NAME(s.object_id) = 'Employees';
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

**Q47. Swap the values of two columns for all rows without a temp column.**
```sql
UPDATE Employees
SET Salary = ManagerId, ManagerId = Salary;   -- (illustrative; real swap needs matching types or a CASE-based approach)
```

**Q48. Find the median salary.**
```sql
SELECT AVG(Salary) AS MedianSalary
FROM (
    SELECT Salary,
           ROW_NUMBER() OVER (ORDER BY Salary) AS RowAsc,
           ROW_NUMBER() OVER (ORDER BY Salary DESC) AS RowDesc
    FROM Employees
) AS Ranked
WHERE RowAsc IN (RowDesc, RowDesc - 1, RowDesc + 1);
```

**Q49. Find employees whose name appears more than once (case-insensitive).**
```sql
SELECT Name, COUNT(*) AS Count
FROM Employees
GROUP BY Name
HAVING COUNT(*) > 1;
```

**Q50. Transpose rows to columns manually without PIVOT (using conditional aggregation).**
```sql
SELECT
    SUM(CASE WHEN DeptId = 1 THEN Salary ELSE 0 END) AS IT_Total,
    SUM(CASE WHEN DeptId = 2 THEN Salary ELSE 0 END) AS HR_Total,
    SUM(CASE WHEN DeptId = 3 THEN Salary ELSE 0 END) AS Finance_Total
FROM Employees;
```

**Q51. Find the second most recent order date for each employee.**
```sql
SELECT EmpId, OrderDate FROM (
    SELECT EmpId, OrderDate, DENSE_RANK() OVER (PARTITION BY EmpId ORDER BY OrderDate DESC) AS rnk
    FROM Orders
) AS Ranked
WHERE rnk = 2;
```

**Q52. Find employees hired in the last 90 days.**
```sql
SELECT Name, HireDate FROM Employees
WHERE HireDate >= DATEADD(DAY, -90, GETDATE());
```

**Q53. Concatenate all employee names in a department into a single comma-separated string (STRING_AGG).**
```sql
SELECT DeptId, STRING_AGG(Name, ', ') AS Employees
FROM Employees
GROUP BY DeptId;
```

**Q54. Find the employee(s) with the longest tenure in each department.**
```sql
SELECT Name, DeptId, HireDate
FROM Employees e
WHERE HireDate = (SELECT MIN(HireDate) FROM Employees e2 WHERE e2.DeptId = e.DeptId);
```

---

# SQL Server Query Guide — Low to High Level Question Bank with One Schema (Claude)

| Question | Short Answer |
|---|---|
| Difference between WHERE and HAVING? | WHERE filters rows before grouping; HAVING filters groups after aggregation |
| Why use EXISTS instead of IN for large subqueries? | EXISTS stops at first match; IN evaluates the full list |
| What's a SARGable query? | One where a predicate allows the optimizer to use an index seek instead of a scan |
| Difference between RANK, DENSE_RANK, ROW_NUMBER? | RANK skips numbers after ties, DENSE_RANK doesn't, ROW_NUMBER is always unique |
| When would you use a CTE over a subquery? | When the same derived result is needed multiple times in a query, or for recursive queries |
| Clustered vs Non-Clustered index? | Clustered physically orders data (1 per table); Non-Clustered is a separate structure with pointers (many per table) |
| What is a gaps-and-islands problem? | Finding groups of consecutive/contiguous values (e.g., streaks of dates) — solved via ROW_NUMBER difference technique |

---

## Final Practice Tips

1. Always **run through the sample schema mentally** before writing a query — know your PK/FK relationships cold.
2. For any "find the Nth X" question, know **at least 2 ways** to solve it (ROW_NUMBER AND a subquery-based approach) — interviewers sometimes ask "can you do it another way?"
3. **Gaps-and-islands** and **relational division** (Q35, Q39) are advanced but commonly used to separate senior candidates — worth memorizing the pattern.
4. Practice writing the **recursive CTE for org hierarchy** (Q28) until you can do it without notes — it's one of the most repeated SQL interview questions across companies.
5. Always mention **index/performance implications** of your query if asked "how would you optimize this?" — shows senior-level thinking.

<!-- examples:start -->
## More examples & practice

The guide gives the queries but no data and no results, and a few answers have catches. These examples add a data set with a tie, show the results, and cover the NOT IN trap, the column-swap puzzle, the median, and a corrected transfer procedure.

### Example 1 — Nth highest salary when there are ties (Q21, Q23)
Q23 uses `ROW_NUMBER`, which is wrong when two people share a salary. Here are the setup and three approaches. (The data adds Meena with the same salary as Priya.)
```sql
CREATE TABLE Departments (DeptId int PRIMARY KEY, DeptName varchar(50), Location varchar(50));
CREATE TABLE Employees (EmpId int PRIMARY KEY, Name varchar(100), DeptId int, ManagerId int NULL,
                        Salary decimal(10,2), HireDate date);
INSERT INTO Departments VALUES (1,'IT','Chennai'), (2,'HR','Bangalore'), (3,'Finance','Mumbai');
INSERT INTO Employees VALUES
(1,'Raj',1,NULL,90000,'2018-03-01'), (2,'Kumar',1,1,65000,'2020-06-15'),
(3,'Anita',2,NULL,55000,'2019-01-10'), (4,'Priya',3,NULL,70000,'2021-09-23'),
(5,'Vikram',1,1,60000,'2022-02-14'), (6,'Meena',3,NULL,70000,'2023-04-03');

-- A. ROW_NUMBER: exactly one row, picks one of the tied people
SELECT Name, Salary FROM (
    SELECT Name, Salary, ROW_NUMBER() OVER (ORDER BY Salary DESC) AS rn FROM Employees) x
WHERE rn = 2;

-- B. DENSE_RANK: everyone with the 2nd highest salary VALUE
SELECT Name, Salary FROM (
    SELECT Name, Salary, DENSE_RANK() OVER (ORDER BY Salary DESC) AS rnk FROM Employees) x
WHERE rnk = 2;

-- C. OFFSET/FETCH: just the value
SELECT DISTINCT Salary FROM Employees
ORDER BY Salary DESC OFFSET 1 ROWS FETCH NEXT 1 ROWS ONLY;
```
A returns one row (Priya or Meena, not guaranteed which). B returns:

| Name | Salary |
|---|---|
| Priya | 70000.00 |
| Meena | 70000.00 |

C returns `70000.00`.

**Why it matters:** ask "do ties matter?" first. The question usually means the second highest salary value, so DENSE_RANK or DISTINCT with OFFSET is the right answer.

### Example 2 — "Employees with no orders": NOT IN fails when Orders has a NULL (Q12)
The guide's key points say NOT EXISTS is safer than NOT IN. Here is the proof, using the Employees from Example 1 and walk-in orders that have no employee.
```sql
CREATE TABLE Orders (OrderId int PRIMARY KEY, EmpId int NULL, OrderDate date, Amount decimal(10,2));
INSERT INTO Orders VALUES (1,1,'2026-01-05',200), (2,2,'2026-01-06',150), (3,NULL,'2026-01-07',80);

-- NOT IN: returns nothing because of the NULL EmpId
SELECT Name FROM Employees WHERE EmpId NOT IN (SELECT EmpId FROM Orders);

-- NOT EXISTS: correct
SELECT e.Name FROM Employees e
WHERE NOT EXISTS (SELECT 1 FROM Orders o WHERE o.EmpId = e.EmpId);

-- LEFT JOIN ... IS NULL: also correct
SELECT e.Name FROM Employees e
LEFT JOIN Orders o ON o.EmpId = e.EmpId
WHERE o.OrderId IS NULL;
```
The first query returns 0 rows. The other two return:

| Name |
|---|
| Anita |
| Priya |
| Vikram |
| Meena |

**Why it matters:** `x NOT IN (..., NULL)` is never true. One NULL in the subquery empties the result.

### Example 3 — The column swap puzzle done correctly (Q47)
The guide's swap mixes `Salary` and `ManagerId`, which is not a real swap. The classic version swaps two columns of the same type. In T-SQL all right-hand sides in one UPDATE are read from the original row, so no temp column is needed.
```sql
CREATE TABLE Pairs (Id int PRIMARY KEY, X int, Y int);
INSERT INTO Pairs VALUES (1, 10, 20), (2, 5, 7);

UPDATE Pairs SET X = Y, Y = X;

SELECT * FROM Pairs;
```
| Id | X | Y |
|---|---|---|
| 1 | 20 | 10 |
| 2 | 7 | 5 |

The same idea swaps a flag value with CASE:
```sql
-- Swap 'M' and 'F' in one pass
UPDATE People SET Gender = CASE Gender WHEN 'M' THEN 'F' WHEN 'F' THEN 'M' ELSE Gender END;
```
> [!WARNING]
> This is only true for columns. With variables, `SET @a = @b, @b = @a` runs left to right, so @b ends up equal to the new @a.

**Why it matters:** the puzzle tests whether you know that an UPDATE is evaluated as a set, not row by row, statement by statement.

### Example 4 — Median with PERCENTILE_CONT (Q48)
The guide's median uses two ROW_NUMBER calls. If salaries tie, the ascending and descending numbers may order the tied rows differently, so the pairing is not reliable. `PERCENTILE_CONT` is shorter and always right.
```sql
-- Company median (6 salaries: 55000, 60000, 65000, 70000, 70000, 90000)
SELECT DISTINCT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER () AS MedianSalary
FROM Employees;

-- Median per department
SELECT DISTINCT DeptId,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER (PARTITION BY DeptId) AS MedianSalary
FROM Employees
ORDER BY DeptId;
```
| MedianSalary |
|---|
| 67500 |

| DeptId | MedianSalary |
|---|---|
| 1 | 65000 |
| 2 | 55000 |
| 3 | 70000 |

**Why it matters:** with an even number of rows the median is the average of the two middle values (65000 and 70000 give 67500). PERCENTILE_CONT does that interpolation for you.

### Example 5 — A safe budget transfer procedure (Q43)
The guide's `TransferBudget` updates `Departments.Budget`, but the sample schema has no such column, and it never checks that the source has enough money. This version fixes both.
```sql
ALTER TABLE Departments ADD Budget decimal(12,2) NOT NULL CONSTRAINT DF_Dept_Budget DEFAULT (0);
UPDATE Departments SET Budget = 100000 WHERE DeptId = 1;   -- IT
UPDATE Departments SET Budget = 50000  WHERE DeptId = 2;   -- HR
GO

CREATE PROCEDURE dbo.TransferBudget
    @FromDept int, @ToDept int, @Amount decimal(12,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE Departments SET Budget = Budget - @Amount
        WHERE DeptId = @FromDept AND Budget >= @Amount;      -- check and debit in one atomic step
        IF @@ROWCOUNT = 0
            THROW 50001, 'Insufficient budget in source department.', 1;

        UPDATE Departments SET Budget = Budget + @Amount WHERE DeptId = @ToDept;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

EXEC dbo.TransferBudget @FromDept = 1, @ToDept = 2, @Amount = 30000;   -- ok
SELECT DeptName, Budget FROM Departments WHERE DeptId IN (1,2);

EXEC dbo.TransferBudget @FromDept = 1, @ToDept = 2, @Amount = 500000;  -- fails
```
| DeptName | Budget |
|---|---|
| IT | 70000.00 |
| HR | 80000.00 |

```text
Msg 50001, Level 16, State 1
Insufficient budget in source department.
```
(SSMS also prints the procedure name and line number. Balances are unchanged after the failure.)

**Why it matters:** putting the balance check inside the UPDATE's WHERE clause prevents two concurrent transfers from both passing a separate check and overdrawing the budget.

### Practice
1. Page through employees by salary, 2 per page, and return page 2 (data from Example 1).
   **Answer:**
   ```sql
   SELECT Name, Salary FROM Employees
   ORDER BY Salary DESC, EmpId
   OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;   -- Meena (70000), Kumar (65000)
   ```
2. Count orders per employee, showing 0 for employees without orders.
   **Answer:** `SELECT e.Name, COUNT(o.OrderId) AS OrderCount FROM Employees e LEFT JOIN Orders o ON o.EmpId = e.EmpId GROUP BY e.EmpId, e.Name;` COUNT of a right-table column ignores NULLs, so unmatched employees get 0.
3. List employees who earn more than their department's average, without a correlated subquery.
   **Answer:**
   ```sql
   WITH x AS (SELECT Name, DeptId, Salary, AVG(Salary) OVER (PARTITION BY DeptId) AS DeptAvg FROM Employees)
   SELECT Name, Salary FROM x WHERE Salary > DeptAvg;   -- Raj (IT average 71666.67)
   ```
<!-- examples:end -->
