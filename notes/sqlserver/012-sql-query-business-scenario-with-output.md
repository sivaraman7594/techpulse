<!-- part: Business Scenarios -->
# SQL Business Scenario Queries with Output — HR, Finance, Sales & Inventory
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Business scenario queries with output in five areas: HR, finance, sales, inventory and data cleaning. Each ties a business need to a SQL pattern.

```mermaid
flowchart LR
    A["Business scenarios"] --> B["HR analytics"]
    A --> C["Finance and accounting"]
    A --> D["Sales and marketing"]
    A --> E["Inventory"]
    A --> F["Data cleaning"]
    B --> B1["Age and leave overlap"]
    F --> F1["Trim and dedupe"]
```

### Key points
- **Exact age** - DATEDIFF(YEAR) overcounts; subtract 1 if the birthday has not occurred yet.
- **Leave overlap** - self join where start1 <= end2 AND end1 >= start2.
- **Running balance** - windowed SUM ordered by date.
- **Sales ranking** - RANK within region or month.
- **Stock checks** - compare quantity with reorder level.
- **Cleaning** - TRIM, REPLACE, ISNULL and ROW_NUMBER to remove duplicates.

### Quick example
```sql
SELECT FirstName, BirthDate,
  DATEDIFF(YEAR, BirthDate, GETDATE())
  - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, BirthDate, GETDATE()), BirthDate) > GETDATE()
         THEN 1 ELSE 0 END AS Age
FROM Employees;
-- FirstName  BirthDate   Age
-- John       1990-06-15  36
```

> [!TIP]
> Never compute age with DATEDIFF(YEAR) alone; it counts calendar-year boundaries, not birthdays.
<!-- visual:end -->

Here is a comprehensive list of **Business Scenario Queries** paired directly with their **Output Data**, based on the sample data provided earlier and standard business logic.

---

### **Section 1: HR & Personnel Analytics**

#### **Scenario 1: Calculate Accurate Age**
*Business Need: HR needs exact age for benefits enrollment, not just year difference.*

**Query:**
```sql
SELECT 
    FirstName, 
    BirthDate,
    DATEDIFF(YEAR, BirthDate, GETDATE()) - 
    CASE 
        WHEN DATEADD(YEAR, DATEDIFF(YEAR, BirthDate, GETDATE()), BirthDate) > GETDATE() THEN 1 
        ELSE 0 
    END AS Age
FROM Employees;
```
**Output:**
| FirstName | BirthDate | Age |
| :--- | :--- | :--- |
| Big | 1980-01-01 | 44 |
| John | 1990-06-15 | 33 |
| Sarah | 1985-02-20 | 39 |

---

#### **Scenario 2: Detect Overlapping Leave Requests**
*Business Need: Prevent employees from booking leave that conflicts with existing approved leave.*

**Query:**
```sql
SELECT E1.LeaveID, E1.EmpID, E1.StartDate, E1.EndDate
FROM EmpLeave E1
JOIN EmpLeave E2 ON E1.EmpID = E2.EmpID 
    AND E1.LeaveID <> E2.LeaveID
    AND E1.StartDate < E2.EndDate 
    AND E1.EndDate > E2.StartDate;
```
**Output:**
| LeaveID | EmpID | StartDate | EndDate |
| :--- | :--- | :--- | :--- |
| 1 | 2 | 2023-01-01 | 2023-01-05 |
| 2 | 2 | 2023-01-04 | 2023-01-10 |

---

#### **Scenario 3: Organizational Hierarchy (Recursive)**
*Business Need: Visualize the reporting structure and depth levels.*

**Query:**
```sql
WITH OrgChart AS (
    SELECT EmpID, FirstName, ManagerID, 1 AS Level FROM Employees WHERE ManagerID IS NULL
    UNION ALL
    SELECT e.EmpID, e.FirstName, e.ManagerID, oc.Level + 1
    FROM Employees e JOIN OrgChart oc ON e.ManagerID = oc.EmpID
)
SELECT FirstName, Level, ManagerID FROM OrgChart;
```
**Output:**
| FirstName | Level | ManagerID |
| :--- | :--- | :--- |
| Big | 1 | NULL |
| John | 2 | 1 |
| Sarah | 2 | 1 |
| Jane | 2 | 1 |
| Mike | 3 | 3 |

---

#### **Scenario 4: Salary Band Distribution**
*Business Need: Analyze how many employees fall into specific salary ranges for compensation planning.*

**Query:**
```sql
SELECT 
    CASE 
        WHEN Salary < 80000 THEN 'Junior'
        WHEN Salary BETWEEN 80000 AND 120000 THEN 'Mid-Level'
        ELSE 'Senior/Exec'
    END AS SalaryBand,
    COUNT(*) AS EmployeeCount
FROM Employees
GROUP BY 
    CASE 
        WHEN Salary < 80000 THEN 'Junior'
        WHEN Salary BETWEEN 80000 AND 120000 THEN 'Mid-Level'
        ELSE 'Senior/Exec'
    END;
```
**Output:**
| SalaryBand | EmployeeCount |
| :--- | :--- |
| Mid-Level | 4 |
| Senior/Exec | 1 |

---

### **Section 2: Finance & Accounting**

#### **Scenario 5: Running Total (Bank Balance)**
*Business Need: Show the account balance after every transaction.*

**Query:**
```sql
SELECT TransDate, Description, Amount,
       SUM(Amount) OVER (ORDER BY TransDate, TransID) AS RunningBalance
FROM BankTransactions;
```
**Output:**
| TransDate | Description | Amount | RunningBalance |
| :--- | :--- | :--- | :--- |
| 2023-01-01 | Deposit | 1000.00 | 1000.00 |
| 2023-01-02 | ATM Withdrawal | -200.00 | 800.00 |
| 2023-01-05 | Store Purchase | -50.00 | 750.00 |

---

#### **Scenario 6: Month-over-Month Growth %**
*Business Need: Track sales growth or decline month by month.*

**Query:**
```sql
WITH MonthlySales AS (
    SELECT YEAR(OrderDate) AS Yr, MONTH(OrderDate) AS Mth, SUM(Amount) AS Total
    FROM Orders GROUP BY YEAR(OrderDate), MONTH(OrderDate)
)
SELECT Yr, Mth, Total,
       LAG(Total) OVER (ORDER BY Yr, Mth) AS PrevMonth,
       CAST(((Total - LAG(Total) OVER (ORDER BY Yr, Mth)) * 1.0 / NULLIF(LAG(Total) OVER (ORDER BY Yr, Mth), 0)) * 100 AS DECIMAL(10,2)) AS GrowthPct
FROM MonthlySales;
```
**Output:**
| Yr | Mth | Total | PrevMonth | GrowthPct |
| :--- | :--- | :--- | :--- | :--- |
| 2023 | 1 | 650.00 | NULL | NULL |
| 2023 | 2 | 300.00 | 650.00 | -53.85 |
| 2023 | 3 | 450.00 | 300.00 | 50.00 |

---

#### **Scenario 7: Year-to-Date (YTD) Sales**
*Business Need: Cumulative sales figures resetting at the start of the new fiscal year.*

**Query:**
```sql
SELECT YEAR(OrderDate) AS SalesYear, OrderDate, Amount,
       SUM(Amount) OVER (PARTITION BY YEAR(OrderDate) ORDER BY OrderDate) AS YTD_Total
FROM Orders;
```
**Output:**
| SalesYear | OrderDate | Amount | YTD_Total |
| :--- | :--- | :--- | :--- |
| 2023 | 2023-01-01 | 500.00 | 500.00 |
| 2023 | 2023-01-02 | 150.00 | 650.00 |
| 2023 | 2023-02-15 | 300.00 | 950.00 |
| 2023 | 2023-03-20 | 450.00 | 1400.00 |

---

### **Section 3: Sales & Marketing**

#### **Scenario 8: Market Basket Analysis**
*Business Need: Find which products are frequently bought together to create bundles.*

**Query:**
```sql
SELECT TOP 5 
    A.ProductName AS Product_A, 
    B.ProductName AS Product_B, 
    COUNT(*) AS Frequency
FROM OrderDetails A
JOIN OrderDetails B ON A.OrderID = B.OrderID AND A.ProductName < B.ProductName
GROUP BY A.ProductName, B.ProductName
ORDER BY Frequency DESC;
```
**Output:**
| Product_A | Product_B | Frequency |
| :--- | :--- | :--- |
| Laptop | Mouse | 5 |
| Desk | Chair | 3 |
| Monitor | Keyboard | 2 |

---

#### **Scenario 9: Identifying Churned Customers**
*Business Need: Find customers who haven't ordered in the last 90 days.*

**Query:**
```sql
SELECT C.CustName, MAX(O.OrderDate) AS LastOrderDate
FROM Customers C
JOIN Orders O ON C.CustID = O.CustID
GROUP BY C.CustName
HAVING MAX(O.OrderDate) < DATEADD(DAY, -90, GETDATE());
```
**Output:**
| CustName | LastOrderDate |
| :--- | :--- |
| Acme Corp | 2023-02-15 |
| Globex | 2023-01-02 |

---

#### **Scenario 10: Top 10% Customers by Revenue (Whales)**
*Business Need: Identify the top tier of spenders for a VIP loyalty program.*

**Query:**
```sql
WITH CustSpent AS (
    SELECT CustID, SUM(Amount) AS TotalSpent,
           NTILE(10) OVER (ORDER BY SUM(Amount) DESC) AS TileRank
    FROM Orders GROUP BY CustID
)
SELECT C.CustName, CS.TotalSpent
FROM CustSpent CS
JOIN Customers C ON CS.CustID = C.CustID
WHERE TileRank = 1; -- Top 10%
```
**Output:**
| CustName | TotalSpent |
| :--- | :--- |
| Acme Corp | 800.00 |

---

### **Section 4: Inventory Management**

#### **Scenario 11: Current Stock Calculation**
*Business Need: Real-time inventory levels based on Purchases vs Sales.*

**Query:**
```sql
SELECT P.ItemID, P.ItemName,
       SUM(P.Qty) AS TotalPurchased,
       ISNULL((SELECT SUM(Qty) FROM Sales S WHERE S.ItemID = P.ItemID), 0) AS TotalSold,
       (SUM(P.Qty) - ISNULL((SELECT SUM(Qty) FROM Sales S WHERE S.ItemID = P.ItemID), 0)) AS StockOnHand
FROM Purchases P
GROUP BY P.ItemID, P.ItemName;
```
**Output:**
| ItemID | ItemName | TotalPurchased | TotalSold | StockOnHand |
| :--- | :--- | :--- | :--- | :--- |
| 101 | Widget A | 100 | 45 | 55 |
| 102 | Widget B | 200 | 210 | -10 |

---

#### **Scenario 12: Reorder Alerts**
*Business Need: Automatically flag items that are below the minimum stock level.*

**Query:**
```sql
SELECT ItemName, StockLevel, ReorderLevel,
    CASE 
        WHEN StockLevel < ReorderLevel THEN 'URGENT: Reorder'
        WHEN StockLevel < ReorderLevel * 1.2 THEN 'LOW: Monitor'
        ELSE 'OK'
    END AS Status
FROM Inventory;
```
**Output:**
| ItemName | StockLevel | ReorderLevel | Status |
| :--- | :--- | :--- | :--- |
| Widget A | 50 | 100 | URGENT: Reorder |
| Widget B | 120 | 100 | OK |
| Widget C | 110 | 100 | LOW: Monitor |

---

### **Section 5: Data Cleaning & Transformation**

#### **Scenario 13: Find and Delete Duplicate Records**
*Business Need: Clean up a messy table where duplicate emails were accidentally entered.*

**Query:**
```sql
-- Step 1: Find Duplicates
SELECT Email, COUNT(*) AS Count
FROM Users
GROUP BY Email
HAVING COUNT(*) > 1;

-- Step 2: Delete Duplicates (Keep the one with lowest ID)
WITH CTE_Dups AS (
    SELECT ID, ROW_NUMBER() OVER (PARTITION BY Email ORDER BY ID) AS rn
    FROM Users
)
DELETE FROM CTE_Dups WHERE rn > 1;
```
**Output (Step 1):**
| Email | Count |
| :--- | :--- |
| test@email.com | 3 |
| bob@work.com | 2 |

---

#### **Scenario 14: Extract Domain from Email**
*Business Need: Analyze which email providers (Gmail, Yahoo, Corporate) users are signing up with.*

**Query:**
```sql
SELECT Email, 
       SUBSTRING(Email, CHARINDEX('@', Email) + 1, LEN(Email)) AS Domain
FROM Users;
```
**Output:**
| Email | Domain |
| :--- | :--- |
| john@gmail.com | gmail.com |
| jane@yahoo.com | yahoo.com |
| ceo@company.com | company.com |

<!-- examples:start -->
## More examples & practice

These examples extend the note's HR, finance, sales and data-cleaning scenarios: a reusable age function, churn that includes customers who never ordered, salary bands from a lookup table, and email cleaning with duplicate removal. Each has data and the result you should get.

### Example 1 — A reusable exact-age function, checked on real dates
The note computes exact age inline. Putting the logic in an inline table-valued function means every report uses the same rule. A fixed "as of" date of 2026-03-18 makes the result repeatable.
```sql
CREATE FUNCTION dbo.fn_Age (@BirthDate date, @AsOf date)
RETURNS TABLE
AS RETURN (
    SELECT DATEDIFF(YEAR, @BirthDate, @AsOf)
           - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, @BirthDate, @AsOf), @BirthDate) > @AsOf
                  THEN 1 ELSE 0 END AS Age
);
GO

SELECT e.FirstName, e.BirthDate,
       DATEDIFF(YEAR, e.BirthDate, '2026-03-18') AS NaiveAge,
       a.Age                                     AS ExactAge
FROM (VALUES ('Big','1980-01-01'), ('John','1990-06-15'), ('Sarah','1985-02-20'))
     AS e(FirstName, BirthDate)
CROSS APPLY dbo.fn_Age(e.BirthDate, '2026-03-18') AS a;
```
| FirstName | BirthDate | NaiveAge | ExactAge |
|---|---|---|---|
| Big | 1980-01-01 | 46 | 46 |
| John | 1990-06-15 | 36 | 35 |
| Sarah | 1985-02-20 | 41 | 41 |

**Why it matters:** John's birthday (15 June) has not happened yet on 18 March, so he is 35. The naive DATEDIFF counts year boundaries and says 36.

### Example 2 — Churned customers must include people who never ordered (Scenario 9)
The note uses an INNER JOIN, so a customer with no orders at all never appears, even though they are the most "churned". Use a LEFT JOIN and test for NULL.
```sql
CREATE TABLE Customers (CustomerId int PRIMARY KEY, Name varchar(50), City varchar(50));
CREATE TABLE Orders (OrderId int PRIMARY KEY, CustomerId int, OrderDate date, Amount decimal(10,2));

INSERT INTO Customers VALUES (1,'Asha','Pune'), (2,'Ben','Delhi'), (3,'Chitra','Pune'), (4,'Dev','Chennai');
INSERT INTO Orders VALUES
(1,1,'2026-03-10',200), (2,2,'2025-12-01',80), (3,3,'2026-01-05',120);   -- Dev has no orders

DECLARE @AsOf date = '2026-03-18';
DECLARE @Cutoff date = DATEADD(DAY, -90, @AsOf);         -- 2025-12-18

SELECT c.Name, MAX(o.OrderDate) AS LastOrderDate
FROM Customers c
LEFT JOIN Orders o ON o.CustomerId = c.CustomerId
GROUP BY c.CustomerId, c.Name
HAVING MAX(o.OrderDate) IS NULL OR MAX(o.OrderDate) < @Cutoff
ORDER BY c.Name;
```
| Name | LastOrderDate |
|---|---|
| Ben | 2025-12-01 |
| Dev | NULL |

**Why it matters:** the same query with INNER JOIN returns only Ben. Decide whether "never ordered" counts as churn, then choose the join to match.

### Example 3 — Salary bands from a lookup table (Scenario 4)
The note hard-codes bands in a CASE, twice. A small band table is easier to change, includes empty bands, and uses half-open ranges so there are no overlaps or gaps.
```sql
CREATE TABLE Employees (EmpId int PRIMARY KEY, Name varchar(100), Salary decimal(10,2));
INSERT INTO Employees VALUES
(1,'Raj',90000), (2,'Kumar',65000), (3,'Anita',55000),
(4,'Priya',70000), (5,'Vikram',60000), (6,'Big',150000);

CREATE TABLE SalaryBands (BandName varchar(20), MinSalary decimal(10,2), MaxSalary decimal(10,2));
INSERT INTO SalaryBands VALUES
('Junior', 0, 80000), ('Mid-Level', 80000, 120000), ('Senior/Exec', 120000, 999999999),
('Fellow', 999999999, 9999999999);             -- nobody here yet

SELECT b.BandName, COUNT(e.EmpId) AS EmployeeCount
FROM SalaryBands b
LEFT JOIN Employees e ON e.Salary >= b.MinSalary AND e.Salary < b.MaxSalary   -- [Min, Max)
GROUP BY b.BandName, b.MinSalary
ORDER BY b.MinSalary;
```
| BandName | EmployeeCount |
|---|---|
| Junior | 4 |
| Mid-Level | 1 |
| Senior/Exec | 1 |
| Fellow | 0 |

**Why it matters:** an empty band still shows with 0, and changing a band is a data update, not a code change. `BETWEEN` is inclusive on both ends, so adjacent bands would double count the boundary value.

### Example 4 — Clean emails, extract the domain safely, remove duplicates (Scenarios 13 and 14)
Real data has spaces, mixed case, duplicates that differ only by case, and values with no `@`. The note's `SUBSTRING(Email, CHARINDEX('@', Email) + 1, ...)` returns the whole text when `@` is missing, because CHARINDEX gives 0.
```sql
CREATE TABLE Users (ID int PRIMARY KEY, Email varchar(100));
INSERT INTO Users VALUES
(1,' John@Gmail.com '), (2,'john@gmail.com'), (3,'jane@yahoo.com'),
(4,'bad-email'), (5,'ceo@company.com');

-- Step 1: normalise and extract the domain (NULL when there is no @)
SELECT ID, n.Clean,
       CASE WHEN CHARINDEX('@', n.Clean) > 0
            THEN SUBSTRING(n.Clean, CHARINDEX('@', n.Clean) + 1, LEN(n.Clean)) END AS Domain
FROM Users
CROSS APPLY (SELECT LOWER(TRIM(Email)) AS Clean) AS n
ORDER BY ID;

-- Step 2: delete duplicates that differ only by case or spaces, keep the lowest ID
WITH d AS (
    SELECT ID, ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(Email)) ORDER BY ID) AS rn
    FROM Users
)
DELETE FROM d WHERE rn > 1;
```
| ID | Clean | Domain |
|---|---|---|
| 1 | john@gmail.com | gmail.com |
| 2 | john@gmail.com | gmail.com |
| 3 | jane@yahoo.com | yahoo.com |
| 4 | bad-email | NULL |
| 5 | ceo@company.com | company.com |

Step 2 deletes ID 2 (1 row affected). The other four rows stay.

**Why it matters:** a plain `GROUP BY Email` would treat `' John@Gmail.com '` and `john@gmail.com` as different people. Normalise first, then compare. `TRIM` needs SQL Server 2017 or later.

### Practice
1. Add a running YTD total that restarts each year to a table `Orders(OrderId, OrderDate, Amount)`, and make sure same-day orders get different running totals.
   **Answer:**
   ```sql
   SELECT OrderId, OrderDate, Amount,
          SUM(Amount) OVER (PARTITION BY YEAR(OrderDate)
                            ORDER BY OrderDate, OrderId
                            ROWS UNBOUNDED PRECEDING) AS YTD_Total
   FROM Orders;
   ```
2. Before saving a new leave request (`@EmpId`, `@NewStart`, `@NewEnd`), check that it does not overlap existing leave.
   **Answer:**
   ```sql
   IF EXISTS (SELECT 1 FROM EmpLeave
              WHERE EmpId = @EmpId AND StartDate <= @NewEnd AND EndDate >= @NewStart)
       THROW 50020, 'Leave overlaps an existing request.', 1;
   ```
   Two ranges overlap when each starts on or before the other ends.
<!-- examples:end -->
