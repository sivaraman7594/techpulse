<!-- part: Query & coding banks -->
# Complete SQL Server Interview Query Guide — Full Question Bank (Low to High Leve (Claude)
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

# SAMPLE SCHEMA (Used Throughout This Guide)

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

# LEVEL 1 — Basic SELECT, Filtering, Sorting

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

# LEVEL 2 — Joins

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

# LEVEL 3 — Aggregation, GROUP BY, HAVING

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

# LEVEL 4 — Subqueries & EXISTS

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

# LEVEL 5 — Window Functions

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

# LEVEL 6 — CTEs (Including Recursive)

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

# LEVEL 7 — Advanced Query Writing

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

# LEVEL 8 — Stored Procedures, Functions, Triggers (Practical)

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

# LEVEL 9 — Performance & Indexing Practical Questions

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

# LEVEL 10 — Tricky/Puzzle-Style Questions (Frequently Asked)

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

# QUICK THEORY QUESTIONS OFTEN PAIRED WITH THE ABOVE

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
