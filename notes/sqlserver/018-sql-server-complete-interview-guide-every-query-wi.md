<!-- part: Query Practice with Output -->
# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)
> From your notes · Claude · updated 7 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Every query is shown as sample data, then query, then actual output, across 21 topics. Use it to verify you can predict results.

```mermaid
flowchart LR
    A["Guide with outputs"] --> B["Select, joins, aggregation"]
    A --> C["Subqueries, windows, CTEs"]
    A --> D["Set operations, PIVOT"]
    A --> E["String and date functions"]
    A --> F["Views, procs, functions, triggers"]
    A --> G["Transactions, indexes"]
    A --> H["NULL, CASE, paging"]
    A --> I["Rollup and gotchas"]
```

### Key points
- **Anti-join** - LEFT JOIN with IS NULL finds rows with no match.
- **Self join** - employee to manager using two aliases.
- **UNION vs UNION ALL** - UNION removes duplicates and sorts; UNION ALL is faster.
- **EXCEPT / INTERSECT** - set difference and overlap.
- **PIVOT** - rows to columns with an aggregate.
- **COALESCE / NULLIF** - NULL defaults and divide-by-zero guards.
- **OFFSET FETCH** - pagination needs ORDER BY.
- **ROLLUP / GROUPING SETS** - subtotals and grand totals in one query.
- **NOT IN with NULL** - returns no rows; the classic gotcha.

### Quick example
```sql
SELECT DeptId, COUNT(*) AS Cnt FROM Employees GROUP BY ROLLUP (DeptId);
-- DeptId  Cnt
-- 1       3
-- 2       2
-- NULL    5
```

> [!TIP]
> If a query unexpectedly returns zero rows, check NULLs in NOT IN, implicit conversions and join conditions moved to WHERE.
<!-- visual:end -->

## SQL Server Complete Interview Guide — Every Query WITH Output Shown

Unlike a plain query bank, every example here shows the **sample data → query → actual resulting output** so you can verify your understanding is correct, not just recognize the syntax. Covers every major SQL Server topic.

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

```sql
CREATE TABLE Departments (DeptId INT PRIMARY KEY, DeptName VARCHAR(50), Location VARCHAR(50));
CREATE TABLE Employees (EmpId INT PRIMARY KEY, Name VARCHAR(50), DeptId INT, ManagerId INT NULL, Salary DECIMAL(10,2), HireDate DATE, Gender CHAR(1));
CREATE TABLE Orders (OrderId INT PRIMARY KEY, EmpId INT, OrderDate DATE, Amount DECIMAL(10,2));
```

**Departments**

| DeptId | DeptName | Location |
|---|---|---|
| 1 | IT | Chennai |
| 2 | HR | Bangalore |
| 3 | Finance | Mumbai |

**Employees**

| EmpId | Name | DeptId | ManagerId | Salary | HireDate | Gender |
|---|---|---|---|---|---|---|
| 1 | Raj | 1 | NULL | 90000 | 2018-03-01 | M |
| 2 | Kumar | 1 | 1 | 65000 | 2020-06-15 | M |
| 3 | Anita | 2 | NULL | 55000 | 2019-01-10 | F |
| 4 | Priya | 3 | NULL | 70000 | 2021-09-23 | F |
| 5 | Vikram | 1 | 1 | 60000 | 2022-02-14 | M |

**Orders**

| OrderId | EmpId | OrderDate | Amount |
|---|---|---|---|
| 101 | 1 | 2026-01-05 | 5000 |
| 102 | 2 | 2026-01-10 | 3000 |
| 103 | 1 | 2026-02-01 | 7000 |
| 104 | 4 | 2026-02-15 | 2000 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT Name, Salary FROM Employees WHERE Salary > 60000 ORDER BY Salary DESC;
```
**Output:**

| Name | Salary |
|---|---|
| Raj | 90000 |
| Priya | 70000 |
| Kumar | 65000 |

**Query:**
```sql
SELECT Name FROM Employees WHERE ManagerId IS NULL;
```
**Output:**

| Name |
|---|
| Raj |
| Anita |
| Priya |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

## INNER JOIN
```sql
SELECT e.Name, d.DeptName FROM Employees e INNER JOIN Departments d ON e.DeptId = d.DeptId;
```
**Output:**

| Name | DeptName |
|---|---|
| Raj | IT |
| Kumar | IT |
| Anita | HR |
| Priya | Finance |
| Vikram | IT |

## LEFT JOIN (showing departments with zero employees would appear if one existed — here all match)
```sql
SELECT d.DeptName, e.Name FROM Departments d LEFT JOIN Employees e ON d.DeptId = e.DeptId;
```
**Output:** (identical to INNER JOIN here since every department has employees; the difference shows up when a department has none — that row would show `NULL` for `Name` instead of being excluded)

| DeptName | Name |
|---|---|
| IT | Raj |
| IT | Kumar |
| IT | Vikram |
| HR | Anita |
| Finance | Priya |

## SELF JOIN (employee → manager)
```sql
SELECT e.Name AS Employee, m.Name AS Manager
FROM Employees e LEFT JOIN Employees m ON e.ManagerId = m.EmpId;
```
**Output:**

| Employee | Manager |
|---|---|
| Raj | NULL |
| Kumar | Raj |
| Anita | NULL |
| Priya | NULL |
| Vikram | Raj |

## Employees who never placed an order (anti-join)
```sql
SELECT e.Name FROM Employees e LEFT JOIN Orders o ON e.EmpId = o.EmpId WHERE o.OrderId IS NULL;
```
**Output:**

| Name |
|---|
| Anita |
| Vikram |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT DeptId, COUNT(*) AS EmpCount, AVG(Salary) AS AvgSalary FROM Employees GROUP BY DeptId;
```
**Output:**

| DeptId | EmpCount | AvgSalary |
|---|---|---|
| 1 | 3 | 71666.67 |
| 2 | 1 | 55000.00 |
| 3 | 1 | 70000.00 |

**Query (HAVING filters groups, not rows):**
```sql
SELECT DeptId, AVG(Salary) AS AvgSalary FROM Employees GROUP BY DeptId HAVING AVG(Salary) > 60000;
```
**Output:**

| DeptId | AvgSalary |
|---|---|
| 1 | 71666.67 |
| 3 | 70000.00 |

*(DeptId 2's average of 55000 was filtered out by HAVING)*

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query — employees earning above the company average:**
```sql
SELECT Name, Salary FROM Employees WHERE Salary > (SELECT AVG(Salary) FROM Employees);
```
Company average = (90000+65000+55000+70000+60000)/5 = **68000**

**Output:**

| Name | Salary |
|---|---|
| Raj | 90000 |
| Priya | 70000 |

**Query — highest earner per department (correlated subquery):**
```sql
SELECT e.Name, e.DeptId, e.Salary FROM Employees e
WHERE e.Salary = (SELECT MAX(e2.Salary) FROM Employees e2 WHERE e2.DeptId = e.DeptId);
```
**Output:**

| Name | DeptId | Salary |
|---|---|---|
| Raj | 1 | 90000 |
| Anita | 2 | 55000 |
| Priya | 3 | 70000 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query — rank employees by salary within department:**
```sql
SELECT Name, DeptId, Salary, RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS Rnk
FROM Employees;
```
**Output:**

| Name | DeptId | Salary | Rnk |
|---|---|---|---|
| Raj | 1 | 90000 | 1 |
| Kumar | 1 | 65000 | 2 |
| Vikram | 1 | 60000 | 3 |
| Anita | 2 | 55000 | 1 |
| Priya | 3 | 70000 | 1 |

**Query — 2nd highest salary overall using ROW_NUMBER:**
```sql
WITH Ranked AS (SELECT Name, Salary, ROW_NUMBER() OVER (ORDER BY Salary DESC) AS rn FROM Employees)
SELECT Name, Salary FROM Ranked WHERE rn = 2;
```
**Output:**

| Name | Salary |
|---|---|
| Priya | 70000 |

**Query — running total of order amounts by date:**
```sql
SELECT OrderDate, Amount, SUM(Amount) OVER (ORDER BY OrderDate ROWS UNBOUNDED PRECEDING) AS RunningTotal
FROM Orders;
```
**Output:**

| OrderDate | Amount | RunningTotal |
|---|---|---|
| 2026-01-05 | 5000 | 5000 |
| 2026-01-10 | 3000 | 8000 |
| 2026-02-01 | 7000 | 15000 |
| 2026-02-15 | 2000 | 17000 |

**Query — LAG to compare with previous employee's salary:**
```sql
SELECT Name, Salary, LAG(Salary) OVER (ORDER BY Salary) AS PrevSalary FROM Employees;
```
**Output:**

| Name | Salary | PrevSalary |
|---|---|---|
| Anita | 55000 | NULL |
| Vikram | 60000 | 55000 |
| Kumar | 65000 | 60000 |
| Priya | 70000 | 65000 |
| Raj | 90000 | 70000 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query — simple CTE for department totals:**
```sql
WITH DeptTotal AS (SELECT DeptId, SUM(Salary) AS Total FROM Employees GROUP BY DeptId)
SELECT d.DeptName, dt.Total FROM Departments d JOIN DeptTotal dt ON d.DeptId = dt.DeptId;
```
**Output:**

| DeptName | Total |
|---|---|
| IT | 215000 |
| HR | 55000 |
| Finance | 70000 |

**Query — recursive CTE for the management hierarchy:**
```sql
WITH OrgChart AS (
    SELECT EmpId, Name, ManagerId, 0 AS Level FROM Employees WHERE ManagerId IS NULL
    UNION ALL
    SELECT e.EmpId, e.Name, e.ManagerId, oc.Level + 1 FROM Employees e JOIN OrgChart oc ON e.ManagerId = oc.EmpId
)
SELECT * FROM OrgChart ORDER BY Level;
```
**Output:**

| EmpId | Name | ManagerId | Level |
|---|---|---|---|
| 1 | Raj | NULL | 0 |
| 3 | Anita | NULL | 0 |
| 4 | Priya | NULL | 0 |
| 2 | Kumar | 1 | 1 |
| 5 | Vikram | 1 | 1 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Sample second list for illustration — assume a `Contractors` table with names: Kumar, Suresh**

**Query — UNION (removes duplicates):**
```sql
SELECT Name FROM Employees UNION SELECT Name FROM Contractors;
```
**Output:**

| Name |
|---|
| Anita |
| Kumar |
| Priya |
| Raj |
| Suresh |
| Vikram |

*(Kumar appears only ONCE even though present in both tables)*

**Query — INTERSECT (common to both):**
```sql
SELECT Name FROM Employees INTERSECT SELECT Name FROM Contractors;
```
**Output:**

| Name |
|---|
| Kumar |

**Query — EXCEPT (in Employees but not in Contractors):**
```sql
SELECT Name FROM Employees EXCEPT SELECT Name FROM Contractors;
```
**Output:**

| Name |
|---|
| Anita |
| Priya |
| Raj |
| Vikram |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT Name, UPPER(Name) AS Upper, LEN(Name) AS Length, LEFT(Name, 2) AS FirstTwo, REVERSE(Name) AS Reversed
FROM Employees WHERE EmpId = 1;
```
**Output:**

| Name | Upper | Length | FirstTwo | Reversed |
|---|---|---|---|---|
| Raj | RAJ | 3 | Ra | jaR |

**Query — CONCAT and formatting:**
```sql
SELECT CONCAT(Name, ' - ', DeptId) AS Combined FROM Employees WHERE EmpId = 2;
```
**Output:**

| Combined |
|---|
| Kumar - 1 |

**Query — STRING_SPLIT:**
```sql
SELECT value FROM STRING_SPLIT('IT,HR,Finance', ',');
```
**Output:**

| value |
|---|
| IT |
| HR |
| Finance |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT Name, HireDate, DATEDIFF(YEAR, HireDate, '2026-08-07') AS YearsOfService FROM Employees;
```
**Output:**

| Name | HireDate | YearsOfService |
|---|---|---|
| Raj | 2018-03-01 | 8 |
| Kumar | 2020-06-15 | 6 |
| Anita | 2019-01-10 | 7 |
| Priya | 2021-09-23 | 5 |
| Vikram | 2022-02-14 | 4 |

**Query — EOMONTH and DATEADD:**
```sql
SELECT EOMONTH('2026-02-10') AS LastDayOfFeb, DATEADD(DAY, 30, '2026-01-01') AS ThirtyDaysLater;
```
**Output:**

| LastDayOfFeb | ThirtyDaysLater |
|---|---|
| 2026-02-28 | 2026-01-31 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query — total salary per department, pivoted as columns:**
```sql
SELECT * FROM
(SELECT DeptId, Salary FROM Employees) AS Src
PIVOT (SUM(Salary) FOR DeptId IN ([1], [2], [3])) AS Pvt;
```
**Output:**

| 1 | 2 | 3 |
|---|---|---|
| 215000 | 55000 | 70000 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
CREATE VIEW vw_HighEarners AS SELECT Name, Salary, DeptId FROM Employees WHERE Salary > 60000;
SELECT * FROM vw_HighEarners;
```
**Output:**

| Name | Salary | DeptId |
|---|---|---|
| Raj | 90000 | 1 |
| Kumar | 65000 | 1 |
| Priya | 70000 | 3 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
CREATE PROCEDURE GetEmployeesByDept @DeptId INT
AS BEGIN SELECT Name, Salary FROM Employees WHERE DeptId = @DeptId; END;

EXEC GetEmployeesByDept @DeptId = 1;
```
**Output:**

| Name | Salary |
|---|---|
| Raj | 90000 |
| Kumar | 65000 |
| Vikram | 60000 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query — scalar function:**
```sql
CREATE FUNCTION GetAnnualSalary(@MonthlySalary DECIMAL(10,2)) RETURNS DECIMAL(10,2)
AS BEGIN RETURN @MonthlySalary * 12; END;

SELECT Name, dbo.GetAnnualSalary(Salary) AS Annual FROM Employees WHERE EmpId = 3;
```
**Output:**

| Name | Annual |
|---|---|
| Anita | 660000.00 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Setup:**
```sql
CREATE TRIGGER trg_PreventSalaryDecrease ON Employees AFTER UPDATE
AS BEGIN
    IF EXISTS (SELECT 1 FROM INSERTED i JOIN DELETED d ON i.EmpId = d.EmpId WHERE i.Salary < d.Salary)
    BEGIN RAISERROR('Salary cannot be decreased', 16, 1); ROLLBACK TRANSACTION; END
END;
```

**Attempted operation:**
```sql
UPDATE Employees SET Salary = 50000 WHERE EmpId = 1;   -- attempting to LOWER Raj's salary from 90000
```
**Output:**
```
Msg 50000, Level 16, State 1
Salary cannot be decreased
The statement has been terminated.
```
*(The row is NOT updated — Raj's salary remains 90000, demonstrating the trigger blocked the change)*

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
BEGIN TRANSACTION;
UPDATE Employees SET Salary = Salary + 5000 WHERE EmpId = 3;
SELECT Salary FROM Employees WHERE EmpId = 3;   -- inside the transaction, shows the NEW value
ROLLBACK TRANSACTION;
SELECT Salary FROM Employees WHERE EmpId = 3;   -- after rollback, shows the ORIGINAL value
```
**Output (first SELECT, inside transaction, before rollback):**

| Salary |
|---|
| 60000.00 |

**Output (second SELECT, after ROLLBACK):**

| Salary |
|---|
| 55000.00 |

*(Demonstrates the update was undone — Anita's salary returned to its original 55000 after ROLLBACK)*

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Without an index on DeptId:**
```sql
SELECT * FROM Employees WHERE DeptId = 1;
```
**Execution plan output (conceptual):** `Clustered Index Scan` — SQL Server reads EVERY row in the table to find matches, cost scales with table size.

**After creating an index:**
```sql
CREATE NONCLUSTERED INDEX IX_Employees_DeptId ON Employees(DeptId);
SELECT * FROM Employees WHERE DeptId = 1;
```
**Execution plan output (conceptual):** `Index Seek` — SQL Server jumps directly to matching rows using the index structure, cost stays low regardless of table size.

*(This is why interviewers often ask you to reason about Scan vs Seek — it's the visible proof an index is actually being used)*

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT Name, ManagerId, ISNULL(ManagerId, 0) AS ManagerIdSafe, COALESCE(ManagerId, -1) AS ManagerIdCoalesce
FROM Employees WHERE EmpId IN (1, 2);
```
**Output:**

| Name | ManagerId | ManagerIdSafe | ManagerIdCoalesce |
|---|---|---|---|
| Raj | NULL | 0 | -1 |
| Kumar | 1 | 1 | 1 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT Name, Salary,
    CASE WHEN Salary >= 80000 THEN 'Senior'
         WHEN Salary >= 60000 THEN 'Mid'
         ELSE 'Junior' END AS Level
FROM Employees;
```
**Output:**

| Name | Salary | Level |
|---|---|---|
| Raj | 90000 | Senior |
| Kumar | 65000 | Mid |
| Anita | 55000 | Junior |
| Priya | 70000 | Mid |
| Vikram | 60000 | Mid |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT Name, Salary FROM Employees ORDER BY Salary DESC OFFSET 1 ROWS FETCH NEXT 2 ROWS ONLY;
```
**Output:** *(skips the highest earner, takes the next 2 — page 2 with page size 2)*

| Name | Salary |
|---|---|
| Priya | 70000 |
| Kumar | 65000 |

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT DeptId, Gender, SUM(Salary) AS Total FROM Employees GROUP BY ROLLUP(DeptId, Gender);
```
**Output:**

| DeptId | Gender | Total |
|---|---|---|
| 1 | M | 215000 |
| 1 | NULL | 215000 |
| 2 | F | 55000 |
| 2 | NULL | 55000 |
| 3 | F | 70000 |
| 3 | NULL | 70000 |
| NULL | NULL | 340000 |

*(Rows with NULL in DeptId/Gender are the ROLLUP-generated subtotal/grand-total rows — DeptId=1,Gender=NULL is the IT department subtotal; the final row is the grand total across everyone)*

---

# SQL Server Joins Guide — Every Query with Sample Data and Output (Claude)

**Query:**
```sql
SELECT * FROM Employees WHERE ManagerId = NULL;
```
**Output:**

| EmpId | Name | DeptId | ManagerId | Salary | HireDate | Gender |
|---|---|---|---|---|---|---|
| *(no rows returned)* | | | | | | |

**Corrected query:**
```sql
SELECT * FROM Employees WHERE ManagerId IS NULL;
```
**Output:**

| EmpId | Name | DeptId | ManagerId | Salary | HireDate | Gender |
|---|---|---|---|---|---|---|
| 1 | Raj | 1 | NULL | 90000 | 2018-03-01 | M |
| 3 | Anita | 2 | NULL | 55000 | 2019-01-10 | F |
| 4 | Priya | 3 | NULL | 70000 | 2021-09-23 | F |

*(`= NULL` never matches anything in SQL, since NULL represents "unknown" — you can't say something equals "unknown." `IS NULL` is the only correct way to test for NULL)*

---

## Quick Reference — What Output Tells You What

| If you see... | It usually means... |
|---|---|
| Fewer rows than expected from a JOIN | Likely should have been a LEFT JOIN, or a WHERE clause accidentally filtered out NULL-extended rows |
| A subtotal row with NULL in the group column | ROLLUP/CUBE generated that row — use `GROUPING()` to distinguish it from a real NULL value |
| `Msg 50000...` or similar error | A trigger or RAISERROR blocked the operation — check business rule triggers |
| Same value repeated down a running-total column | The window function's ORDER BY or PARTITION BY may be missing/wrong |
| Zero rows from a `NOT IN` subquery you expected to match | The subquery's result probably contains a NULL — switch to `NOT EXISTS` |

---

## Final Interview Tips

1. When asked to write a query in an interview, **narrate the expected shape of the output before you finish typing** ("this should give me one row per department, with the average salary") — it shows you're reasoning about correctness, not just pattern-matching syntax.
2. For window function and ROLLUP questions specifically, **sketch the output table on paper/whiteboard first** — these are the topics where interviewers most often ask "what would this actually return?" as a follow-up, without letting you run it.
3. Always mention what happens with **NULL values** in your query's edge cases unprompted — it's the single most common source of "trick" interview questions (as shown in Section 21).

<!-- examples:start -->
## More examples & practice

The guide shows the output of each query on its sample data. These examples use the same `Departments`, `Employees` and `Orders` tables from the guide and go deeper on points the guide only states in words: the `NOT IN` trap, telling real NULLs from ROLLUP subtotals, comparing a row with its department, when a LEFT JOIN becomes an INNER JOIN, a safer trigger, and the real years-of-service calculation.

### Example 1 — NOT IN versus NOT EXISTS when the subquery has NULLs
The quick-reference table says to switch to `NOT EXISTS`. The guide's own `Employees.ManagerId` column contains NULLs, so you can see it. Question: who is not a manager?
```sql
-- Looks right, returns nothing
SELECT Name FROM Employees
WHERE EmpId NOT IN (SELECT ManagerId FROM Employees);

-- Correct
SELECT Name FROM Employees e
WHERE NOT EXISTS (SELECT 1 FROM Employees x WHERE x.ManagerId = e.EmpId);
```
First query: no rows. Second query:

| Name |
|---|
| Kumar |
| Anita |
| Priya |
| Vikram |

**Why it matters:** `EmpId NOT IN (1, 1, NULL)` expands to `EmpId <> 1 AND EmpId <> NULL`, and a comparison with NULL is never true. One NULL in the list makes the whole filter empty. `NOT EXISTS` is not affected.

### Example 2 — Telling subtotal rows from real NULLs with GROUPING()
The guide's ROLLUP output shows NULLs for subtotals. `GROUPING()` returns 1 on those generated rows, so you can label them.
```sql
SELECT CASE WHEN GROUPING(DeptId) = 1 THEN 'All depts' ELSE CAST(DeptId AS VARCHAR(10)) END AS Dept,
       CASE WHEN GROUPING(Gender) = 1 THEN 'All'       ELSE CAST(Gender AS VARCHAR(3))  END AS Gender,
       SUM(Salary) AS Total
FROM Employees
GROUP BY ROLLUP (DeptId, Gender)
ORDER BY GROUPING(DeptId), DeptId, GROUPING(Gender), Gender;
```
| Dept | Gender | Total |
|---|---|---|
| 1 | M | 215000.00 |
| 1 | All | 215000.00 |
| 2 | F | 55000.00 |
| 2 | All | 55000.00 |
| 3 | F | 70000.00 |
| 3 | All | 70000.00 |
| All depts | All | 340000.00 |

**Why it matters:** If `Gender` could be NULL in your data, a plain NULL check would mix real missing values with subtotals. `GROUPING()` never does.

### Example 3 — Compare each row with its department average
The guide uses a correlated subquery for the highest earner per department. A window function can also add the department average to every row without grouping rows away.
```sql
SELECT Name, DeptId, Salary,
       CAST(AVG(Salary) OVER (PARTITION BY DeptId) AS DECIMAL(10,2))          AS DeptAvg,
       Salary - CAST(AVG(Salary) OVER (PARTITION BY DeptId) AS DECIMAL(10,2)) AS Diff
FROM Employees
ORDER BY DeptId, Salary DESC;
```
| Name | DeptId | Salary | DeptAvg | Diff |
|---|---|---|---|---|
| Raj | 1 | 90000.00 | 71666.67 | 18333.33 |
| Kumar | 1 | 65000.00 | 71666.67 | -6666.67 |
| Vikram | 1 | 60000.00 | 71666.67 | -11666.67 |
| Anita | 2 | 55000.00 | 55000.00 | 0.00 |
| Priya | 3 | 70000.00 | 70000.00 | 0.00 |

**Why it matters:** `GROUP BY` collapses rows; `OVER (PARTITION BY ...)` keeps them. Use it whenever you need both the detail and the group value on the same row.

### Example 4 — A LEFT JOIN that quietly became an INNER JOIN
The quick reference warns about "a WHERE clause that filters out NULL-extended rows". Here it is on the guide data: list every department with its employees who earn more than 60000.
```sql
-- Condition in ON: keeps departments with no match
SELECT d.DeptName, e.Name
FROM Departments d
LEFT JOIN Employees e ON e.DeptId = d.DeptId AND e.Salary > 60000
ORDER BY d.DeptId, e.Name;

-- Condition in WHERE: HR disappears
SELECT d.DeptName, e.Name
FROM Departments d
LEFT JOIN Employees e ON e.DeptId = d.DeptId
WHERE e.Salary > 60000
ORDER BY d.DeptId, e.Name;
```
First query (condition in `ON`):

| DeptName | Name |
|---|---|
| IT | Kumar |
| IT | Raj |
| HR | NULL |
| Finance | Priya |

Second query (condition in `WHERE`): the same rows without the HR line, because `NULL > 60000` is not true.

**Why it matters:** For an outer join, conditions on the optional table belong in `ON`. Conditions on the preserved table can go in `WHERE`.

### Example 5 — A salary trigger that works on many rows
The guide's trigger uses `RAISERROR` and only demonstrates one failing row. This version uses `THROW` and is tested with a multi-row update.
```sql
CREATE OR ALTER TRIGGER trg_PreventSalaryDecrease
ON Employees
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.EmpId = i.EmpId
               WHERE i.Salary < d.Salary)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50001, 'Salary cannot be decreased.', 1;
    END
END
GO

UPDATE Employees SET Salary = 70000 WHERE EmpId = 2;          -- raise 65000 -> 70000: allowed

UPDATE Employees SET Salary = Salary - 10000
WHERE DeptId = 1;                                               -- cuts three people: blocked
SELECT Name, Salary FROM Employees WHERE DeptId = 1 ORDER BY EmpId;
```
```text
Msg 50001, Level 16, State 1
Salary cannot be decreased.
```
| Name | Salary |
|---|---|
| Raj | 90000.00 |
| Kumar | 70000.00 |
| Vikram | 60000.00 |

**Why it matters:** One bad row rolls back the whole statement, so nobody in the department is changed. The trigger compares `inserted` with `deleted` as sets, which is why it works for any number of rows.

### Example 6 — Years of service: DATEDIFF(YEAR) overcounts
The guide's Section 9 output says Priya has 5 years of service on 2026-08-07, but she was hired on 2021-09-23, so she has not reached 5 years yet. `DATEDIFF(YEAR, ...)` only counts year boundaries.
```sql
DECLARE @Today DATE = '2026-08-07';

SELECT Name, HireDate,
       DATEDIFF(YEAR, HireDate, @Today) AS NaiveYears,
       DATEDIFF(YEAR, HireDate, @Today)
         - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, HireDate, @Today), HireDate) > @Today
                THEN 1 ELSE 0 END AS Years
FROM Employees
ORDER BY EmpId;
```
| Name | HireDate | NaiveYears | Years |
|---|---|---|---|
| Raj | 2018-03-01 | 8 | 8 |
| Kumar | 2020-06-15 | 6 | 6 |
| Anita | 2019-01-10 | 7 | 7 |
| Priya | 2021-09-23 | 5 | 4 |
| Vikram | 2022-02-14 | 4 | 4 |

**Why it matters:** Only Priya's row differs: her anniversary (23 September) has not happened yet in 2026. Reviewing the output of "simple" queries like this is exactly what the guide is for.

### Practice
1. Which employees have placed at least one order? Use `EXISTS`.
   **Answer:** `SELECT Name FROM Employees e WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.EmpId = e.EmpId);` returns Raj, Kumar and Priya.
2. Show the total order amount per employee, with 0 for employees who have no orders.
   **Answer:**
   ```sql
   SELECT e.Name, COALESCE(SUM(o.Amount), 0) AS Total
   FROM Employees e LEFT JOIN Orders o ON o.EmpId = e.EmpId
   GROUP BY e.EmpId, e.Name;
   -- Raj 12000, Kumar 3000, Anita 0, Priya 2000, Vikram 0
   ```
3. Predict the result of `SELECT COUNT(*), COUNT(ManagerId) FROM Employees;`
   **Answer:** 5 and 2. `COUNT(*)` counts all rows; `COUNT(ManagerId)` skips the three NULL managers.
<!-- examples:end -->
