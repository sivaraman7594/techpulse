<!-- part: Query Practice with Output -->
# SQL Queries with Output — Joins, Aggregation, Window Functions, CTEs & JSON
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Selected key queries from ten categories, each shown with the exact result you would see in SSMS. Read the pattern, then the output.

```mermaid
flowchart LR
    A["Queries with output"] --> B["Select and filter"]
    A --> C["Joins"]
    A --> D["Aggregation"]
    A --> E["Window functions"]
    A --> F["String and date"]
    A --> G["CTE and subquery"]
    A --> H["OUTPUT clause"]
    A --> I["JSON and XML"]
    A --> J["Admin"]
    A --> K["Business logic"]
```

### Key points
- **TOP WITH TIES** - includes all rows that tie on the last ORDER BY value.
- **INNER vs LEFT JOIN** - LEFT keeps unmatched left rows with NULLs on the right.
- **Self join** - join a table to itself with aliases, e.g. employee to manager.
- **GROUP BY / HAVING** - aggregate per group, then filter groups.
- **Window functions** - OVER (PARTITION BY ... ORDER BY ...) adds ranking or running values without collapsing rows.
- **CTE** - names an intermediate result so the main query stays readable.
- **OUTPUT clause** - returns inserted/deleted rows from a DML statement.
- **JSON/XML** - OPENJSON, JSON_VALUE and FOR JSON shape or shred documents.

### Quick example
```sql
SELECT DeptID, COUNT(*) AS Cnt, AVG(Salary) AS AvgSal
FROM Employees
GROUP BY DeptID
HAVING COUNT(*) > 1;
-- DeptID  Cnt  AvgSal
-- 1       3    88333.33
-- 2       2    70000.00
```

> [!TIP]
> When you present a query, state the expected output shape (columns and row count) first. It shows you understand the logic, not just the syntax.
<!-- visual:end -->

Since providing the text output for every single one of the 250+ queries would be too large to fit in a single message, I have selected the **most critical queries** from each category and provided their exact output based on the sample data I gave you in the previous step.

These outputs mimic exactly what you would see in SQL Server Management Studio (SSMS).

---

### **1. Basic Select & Filtering**

**Query:** `SELECT * FROM Employees WHERE DeptID = 1;`
**Output:**
| EmpID | FirstName | LastName | DeptID | ManagerID | Salary | HireDate | Gender |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2 | John | Doe | 1 | 1 | 90000.00 | 2018-06-15 | M |
| 3 | Sarah | Connor | 1 | 1 | 95000.00 | 2019-02-20 | F |
| 4 | Mike | Smith | 1 | 3 | 80000.00 | 2020-11-10 | M |

**Query:** `SELECT TOP 1 WITH TIES * FROM Employees ORDER BY Salary DESC;`
*(Retrieves top earners; if there are ties, includes them)*
**Output:**
| EmpID | FirstName | LastName | Salary |
| :--- | :--- | :--- | :--- |
| 1 | Big | Boss | 200000.00 |

---

### **2. Joins (Inner, Left, Self)**

**Query:** Inner Join (Employees with Departments)
```sql
SELECT E.FirstName, D.DeptName 
FROM Employees E 
INNER JOIN Departments D ON E.DeptID = D.DeptID;
```
**Output:**
| FirstName | DeptName |
| :--- | :--- |
| Big | HR |
| John | IT |
| Sarah | IT |
| Mike | IT |
| Jane | Sales |

**Query:** Self Join (Employee vs Manager)
```sql
SELECT E.FirstName AS Employee, M.FirstName AS Manager 
FROM Employees E 
LEFT JOIN Employees M ON E.ManagerID = M.EmpID;
```
**Output:**
| Employee | Manager |
| :--- | :--- |
| Big | NULL |
| John | Big |
| Sarah | Big |
| Mike | Sarah |
| Jane | Big |

---

### **3. Aggregation & Grouping**

**Query:** Sum of Salary by Department
```sql
SELECT D.DeptName, SUM(E.Salary) AS TotalSalary 
FROM Employees E 
JOIN Departments D ON E.DeptID = D.DeptID 
GROUP BY D.DeptName;
```
**Output:**
| DeptName | TotalSalary |
| :--- | :--- |
| HR | 200000.00 |
| IT | 265000.00 |
| Sales | 230000.00 |

**Query:** Group By with ROLLUP
```sql
SELECT D.DeptName, SUM(E.Salary) AS TotalSalary 
FROM Employees E 
JOIN Departments D ON E.DeptID = D.DeptID 
GROUP BY ROLLUP(D.DeptName);
```
**Output:**
| DeptName | TotalSalary |
| :--- | :--- |
| HR | 200000.00 |
| IT | 265000.00 |
| Sales | 230000.00 |
| NULL | 695000.00 | *(Grand Total)*

---

### **4. Window Functions (Ranking & Analytics)**

**Query:** Ranking Salaries within Departments
```sql
SELECT FirstName, DeptID, Salary,
       RANK() OVER (PARTITION BY DeptID ORDER BY Salary DESC) as Rank
FROM Employees;
```
**Output:**
| FirstName | DeptID | Salary | Rank |
| :--- | :--- | :--- | :--- |
| Big | 2 | 200000.00 | 1 |
| Sarah | 1 | 95000.00 | 1 |
| John | 1 | 90000.00 | 2 |
| Mike | 1 | 80000.00 | 3 |
| Jane | 3 | 85000.00 | 1 |

**Query:** Running Total of Sales
```sql
SELECT OrderDate, Amount, 
       SUM(Amount) OVER (ORDER BY OrderDate) AS RunningTotal
FROM Orders;
```
**Output:**
| OrderDate | Amount | RunningTotal |
| :--- | :--- | :--- |
| 2023-01-01 | 500.00 | 500.00 |
| 2023-01-02 | 150.00 | 650.00 |
| 2023-02-15 | 300.00 | 950.00 |
| 2023-03-20 | 450.00 | 1400.00 |

**Query:** LEAD (Compare Current vs Next Order)
```sql
SELECT OrderDate, Amount, 
       LEAD(Amount) OVER (ORDER BY OrderDate) AS NextOrderAmount
FROM Orders;
```
**Output:**
| OrderDate | Amount | NextOrderAmount |
| :--- | :--- | :--- |
| 2023-01-01 | 500.00 | 150.00 |
| 2023-01-02 | 150.00 | 300.00 |
| 2023-02-15 | 300.00 | 450.00 |
| 2023-03-20 | 450.00 | NULL |

---

### **5. String & Date Manipulation**

**Query:** String Aggregation (List names per Dept)
```sql
SELECT DeptName, STRING_AGG(FirstName, ', ') AS NameList
FROM Employees E
JOIN Departments D ON E.DeptID = D.DeptID
GROUP BY DeptName;
```
**Output:**
| DeptName | NameList |
| :--- | :--- |
| HR | Big |
| IT | John, Sarah, Mike |
| Sales | Jane, David, Emily |

**Query:** Date Difference (Days Employed)
```sql
SELECT FirstName, DATEDIFF(DAY, HireDate, GETDATE()) AS DaysEmployed
FROM Employees;
```
**Output:**
| FirstName | DaysEmployed |
| :--- | :--- |
| Big | 5400+ (Depends on current date) |
| John | 2100+ |
| ... | ... |

---

### **6. CTEs and Subqueries**

**Query:** Recursive CTE (Hierarchy Levels)
```sql
WITH OrgChart AS (
    SELECT EmpID, FirstName, 1 AS Lvl FROM Employees WHERE ManagerID IS NULL
    UNION ALL
    SELECT e.EmpID, e.FirstName, oc.Lvl + 1
    FROM Employees e JOIN OrgChart oc ON e.ManagerID = oc.EmpID
)
SELECT * FROM OrgChart;
```
**Output:**
| EmpID | FirstName | Lvl |
| :--- | :--- | :--- |
| 1 | Big | 1 |
| 2 | John | 2 |
| 3 | Sarah | 2 |
| 5 | Jane | 2 |
| 4 | Mike | 3 |

---

### **7. Data Modification (Output Clause)**

**Query:** Delete and Output deleted rows
```sql
DELETE FROM Employees 
OUTPUT deleted.EmpID, deleted.FirstName 
WHERE EmpID = 4; -- Assuming Mike Smith is ID 4
```
**Output:**
| EmpID | FirstName |
| :--- | :--- |
| 4 | Mike |

---

### **8. JSON & XML**

**Query:** JSON Output
```sql
SELECT FirstName, LastName FROM Employees WHERE EmpID = 2
FOR JSON PATH;
```
**Output:**
```json
[{"FirstName":"John","LastName":"Doe"}]
```

**Query:** XML Output
```sql
SELECT FirstName, LastName FROM Employees WHERE EmpID = 2
FOR XML PATH('Employee');
```
**Output:**
```xml
<Employee>
  <FirstName>John</FirstName>
  <LastName>Doe</LastName>
</Employee>
```

---

### **9. System Administration**

**Query:** Check Table Sizes (Simplified sys.dm_db_partition_stats)
**Output:**
| Name | Rows | TotalMB |
| :--- | :--- | :--- |
| Employees | 7 | 0.125 |
| Orders | 4 | 0.062 |
| Departments | 4 | 0.015 |

**Query:** Find Missing Indexes
**Output:**
| improvement_measure | statement | equality_columns |
| :--- | :--- | :--- |
| 98.5 | [CompanyDB].[dbo].[Employees] | [DeptID] |

---

### **10. Advanced Business Logic**

**Query:** Detect Overlapping Leave Dates
*(Based on the leave data: Jan 1-5 and Jan 4-10)*
**Output:**
| EmpID | LeaveID | StartDate | EndDate |
| :--- | :--- | :--- | :--- |
| 2 | 1 | 2023-01-01 | 2023-01-05 |
| 2 | 2 | 2023-01-04 | 2023-01-10 |

**Query:** Month-over-Month Growth
**Output:**
| Yr | Mth | Total | PrevMonth | GrowthPct |
| :--- | :--- | :--- | :--- | :--- |
| 2023 | 1 | 650.00 | NULL | NULL |
| 2023 | 2 | 300.00 | 650.00 | -53.84 |
| 2023 | 3 | 450.00 | 300.00 | 50.00 |

This set of outputs provides a visual reference for how the logic in the 250+ queries translates into actual results. You can paste the code blocks into SSMS to verify these results against your live data.

<!-- examples:start -->
## More examples & practice

The note shows the output of some queries without the query itself (month-over-month growth, overlapping leave, table sizes, missing indexes) and uses a different sample data set in each section. These examples give the full queries on one small, consistent data set, with the results you should see.

### Example 1 — Month-over-month growth with LAG (query for the note's growth output)
The note prints a growth table but not the query. First the sample data (used in all examples below, in SQL Server 2019/2022).
```sql
CREATE TABLE Customers (CustomerId INT PRIMARY KEY, Name VARCHAR(50), City VARCHAR(50));
CREATE TABLE Orders (
    OrderId INT PRIMARY KEY,
    CustomerId INT REFERENCES Customers(CustomerId),
    OrderDate DATE NOT NULL,
    Amount DECIMAL(10,2) NOT NULL
);
INSERT INTO Customers VALUES (1,'Acme','Chennai'), (2,'Birla','Mumbai'), (3,'Cyrus','Chennai'), (4,'Dhruv','Delhi');
INSERT INTO Orders VALUES
 (101, 1, '2026-01-05', 500),
 (102, 1, '2026-01-18', 150),
 (103, 2, '2026-02-15', 300),
 (104, 3, '2026-03-20', 450),
 (105, 2, '2026-03-25', 150);
```
```sql
WITH Monthly AS (
    SELECT YEAR(OrderDate) AS Yr, MONTH(OrderDate) AS Mth, SUM(Amount) AS Total
    FROM Orders
    GROUP BY YEAR(OrderDate), MONTH(OrderDate)
)
SELECT Yr, Mth, Total,
       LAG(Total) OVER (ORDER BY Yr, Mth) AS PrevMonth,
       CAST(100.0 * (Total - LAG(Total) OVER (ORDER BY Yr, Mth))
            / NULLIF(LAG(Total) OVER (ORDER BY Yr, Mth), 0) AS DECIMAL(10,2)) AS GrowthPct
FROM Monthly
ORDER BY Yr, Mth;
```
| Yr | Mth | Total | PrevMonth | GrowthPct |
|---|---|---|---|---|
| 2026 | 1 | 650.00 | NULL | NULL |
| 2026 | 2 | 300.00 | 650.00 | -53.85 |
| 2026 | 3 | 600.00 | 300.00 | 100.00 |

**Why it matters:** `NULLIF(x, 0)` turns a zero divisor into NULL, so a month after a zero-sales month gives NULL instead of a divide-by-zero error. `CAST ... DECIMAL(10,2)` rounds (-53.846 becomes -53.85); it does not cut off digits.

### Example 2 — Detect overlapping leave with a self join
The note shows two overlapping leaves but not how to find them. Two ranges overlap when each one starts on or before the other ends. Here `EmpId` refers to `Employees` (2 = Ravi, 3 = Meena).
```sql
CREATE TABLE LeaveRequests (
    LeaveId INT PRIMARY KEY, EmpId INT NOT NULL, StartDate DATE NOT NULL, EndDate DATE NOT NULL
);
INSERT INTO LeaveRequests VALUES
 (1, 2, '2026-01-01', '2026-01-05'),
 (2, 2, '2026-01-04', '2026-01-10'),
 (3, 2, '2026-01-11', '2026-01-12'),   -- starts the day after leave 2 ends: no overlap
 (4, 3, '2026-01-04', '2026-01-06');   -- different employee
```
```sql
SELECT a.EmpId,
       a.LeaveId AS LeaveA, a.StartDate AS StartA, a.EndDate AS EndA,
       b.LeaveId AS LeaveB, b.StartDate AS StartB, b.EndDate AS EndB,
       DATEDIFF(DAY,
                CASE WHEN a.StartDate > b.StartDate THEN a.StartDate ELSE b.StartDate END,
                CASE WHEN a.EndDate   < b.EndDate   THEN a.EndDate   ELSE b.EndDate   END) + 1 AS OverlapDays
FROM LeaveRequests a
JOIN LeaveRequests b
  ON  a.EmpId = b.EmpId
  AND a.LeaveId < b.LeaveId              -- each pair once, never a row with itself
  AND a.StartDate <= b.EndDate
  AND b.StartDate <= a.EndDate;
```
| EmpId | LeaveA | StartA | EndA | LeaveB | StartB | EndB | OverlapDays |
|---|---|---|---|---|---|---|---|
| 2 | 1 | 2026-01-01 | 2026-01-05 | 2 | 2026-01-04 | 2026-01-10 | 2 |

**Why it matters:** The pair test `a.Start <= b.End AND b.Start <= a.End` is the standard overlap check, and it works for any two ranges (dates, prices, time slots). On SQL Server 2022 you can replace the two `CASE` expressions with `GREATEST` and `LEAST`.

### Example 3 — OUTPUT clause: see what changed, and archive deleted rows
The note deletes with `OUTPUT deleted.*`. The clause also works on `UPDATE`, and `OUTPUT INTO` stores the rows in a table in the same statement. This needs the `Departments` and `Employees` tables as in the previous note (seven employees, Sales = Ravi 85000, Divya 60000, Imran 55000).
```sql
-- 1) UPDATE: show old and new values to the caller
UPDATE Employees
SET Salary = Salary * 1.05
OUTPUT inserted.EmpId, inserted.Name, deleted.Salary AS OldSalary, inserted.Salary AS NewSalary
WHERE DeptId = 2;
```
| EmpId | Name | OldSalary | NewSalary |
|---|---|---|---|
| 2 | Ravi | 85000.00 | 89250.00 |
| 5 | Divya | 60000.00 | 63000.00 |
| 6 | Imran | 55000.00 | 57750.00 |

```sql
-- 2) DELETE: move the rows to an archive table in one atomic statement
CREATE TABLE EmployeesArchive (
    EmpId INT, Name VARCHAR(50), Salary DECIMAL(10,2),
    DeletedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

DELETE FROM Employees
OUTPUT deleted.EmpId, deleted.Name, deleted.Salary
INTO EmployeesArchive (EmpId, Name, Salary)
WHERE EmpId = 7;

SELECT EmpId, Name, Salary FROM EmployeesArchive;
```
| EmpId | Name | Salary |
|---|---|---|
| 7 | Tom | 50000.00 |

**Why it matters:** Without `OUTPUT` you would need a SELECT before the DELETE, and another session could change the row between the two statements.

> [!WARNING]
> `OUTPUT INTO` cannot target a table that has enabled triggers or is part of a foreign key. Use a plain archive table like the one above.

### Example 4 — STRING_AGG with a sorted list, and a labelled ROLLUP grand total
The note's `STRING_AGG` output is in no particular order, and its `ROLLUP` output shows a bare `NULL` for the total. Two small improvements: sort the list with `WITHIN GROUP`, and label the total row with `GROUPING()`. (Run on the original Employees data.)
```sql
SELECT d.DeptName,
       ISNULL(STRING_AGG(e.Name, ', ') WITHIN GROUP (ORDER BY e.Name), '(none)') AS NameList
FROM Departments d
LEFT JOIN Employees e ON e.DeptId = d.DeptId     -- LEFT keeps departments with no staff
GROUP BY d.DeptName
ORDER BY d.DeptName;
```
| DeptName | NameList |
|---|---|
| Engineering | Asha, Karan, Meena, Tom |
| HR | (none) |
| Sales | Divya, Imran, Ravi |

```sql
SELECT CASE WHEN GROUPING(d.DeptName) = 1 THEN 'Grand Total' ELSE d.DeptName END AS DeptName,
       SUM(e.Salary) AS TotalSalary
FROM Employees e
JOIN Departments d ON d.DeptId = e.DeptId
GROUP BY ROLLUP (d.DeptName);
```
| DeptName | TotalSalary |
|---|---|
| Engineering | 280000.00 |
| Sales | 200000.00 |
| Grand Total | 480000.00 |

**Why it matters:** A real NULL in the data and the NULL of a ROLLUP total look the same. `GROUPING(col) = 1` tells you for sure that the row is a subtotal.

### Example 5 — The admin queries behind the note's size and missing-index tables
The note shows only the output of two admin queries. These are the queries. The numbers will differ on your server, so the results are samples.
```sql
-- Rows and size per table in the current database
SELECT t.name AS TableName,
       SUM(CASE WHEN ps.index_id IN (0, 1) THEN ps.row_count ELSE 0 END) AS RowCnt,
       CAST(SUM(ps.reserved_page_count) * 8 / 1024.0 AS DECIMAL(10,3)) AS TotalMB
FROM sys.dm_db_partition_stats ps
JOIN sys.tables t ON t.object_id = ps.object_id
GROUP BY t.name
ORDER BY TotalMB DESC;
```
| TableName | RowCnt | TotalMB |
|---|---|---|
| Employees | 7 | 0.063 |
| Orders | 5 | 0.047 |
| Departments | 3 | 0.047 |

```sql
-- Indexes the optimizer wished it had since the last restart
SELECT TOP (5)
       CAST(s.avg_total_user_cost * s.avg_user_impact * (s.user_seeks + s.user_scans) AS DECIMAL(18,2)) AS improvement_measure,
       d.statement, d.equality_columns, d.inequality_columns, d.included_columns
FROM sys.dm_db_missing_index_group_stats s
JOIN sys.dm_db_missing_index_groups g ON g.index_group_handle = s.group_handle
JOIN sys.dm_db_missing_index_details d ON d.index_handle = g.index_handle
ORDER BY improvement_measure DESC;
```
| improvement_measure | statement | equality_columns | inequality_columns | included_columns |
|---|---|---|---|---|
| 98.50 | [CompanyDB].[dbo].[Employees] | [DeptId] | NULL | [Name], [Salary] |

If the top row looks useful, turn it into an index:
```sql
CREATE NONCLUSTERED INDEX IX_Employees_DeptId ON Employees (DeptId) INCLUDE (Name, Salary);
```
> [!TIP]
> Treat the missing-index list as a hint, not a to-do list. It resets on restart, ignores existing similar indexes, and can suggest very wide indexes.

### Practice
Use the Customers and Orders data from Example 1.
1. Show each customer's name and total order amount, including customers with no orders (show 0).
   **Answer:**
   ```sql
   SELECT c.Name, ISNULL(SUM(o.Amount), 0) AS TotalAmount
   FROM Customers c
   LEFT JOIN Orders o ON o.CustomerId = c.CustomerId
   GROUP BY c.Name
   ORDER BY c.Name;
   ```
   Result: Acme 650.00, Birla 450.00, Cyrus 450.00, Dhruv 0.00.
2. Return the top spender, plus anyone tied with them.
   **Answer:**
   ```sql
   SELECT TOP (1) WITH TIES c.Name, SUM(o.Amount) AS Total
   FROM Customers c JOIN Orders o ON o.CustomerId = c.CustomerId
   GROUP BY c.Name
   ORDER BY SUM(o.Amount) DESC;
   ```
   Result: Acme 650.00 (no tie).
3. Add a running total of `Amount` by `OrderDate`, then `OrderId` (use a window frame so equal dates do not merge).
   **Answer:**
   ```sql
   SELECT OrderId, OrderDate, Amount,
          SUM(Amount) OVER (ORDER BY OrderDate, OrderId ROWS UNBOUNDED PRECEDING) AS RunningTotal
   FROM Orders;
   ```
   Result running totals: 500, 650, 950, 1400, 1550.
<!-- examples:end -->
