<!-- part: Query & coding banks -->
# SQL query - Business Scenario  with output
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
