<!-- part: Business Scenarios -->
# SQL Business Scenarios with Output Set 2 — Retail, Support, Finance & Projects
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> More business scenarios (sections 6-11) with query and output: retail, support, finance, web analytics, HR and projects.

```mermaid
flowchart LR
    A["Scenarios set 2"] --> B["Retail and inventory"]
    A --> C["Customer support"]
    A --> D["Advanced finance"]
    A --> E["Web and app analytics"]
    A --> F["HR advanced"]
    A --> G["Project management"]
```

### Key points
- **Dead stock** - LEFT JOIN recent orders and keep rows where the order is NULL.
- **Reorder alert** - WHERE StockQty < ReorderLevel with a computed shortfall.
- **Filter in ON** - date filters on the right table belong in ON to keep LEFT JOIN semantics.
- **SLA breach** - DATEDIFF between created and resolved times against a limit.
- **Sessionization** - LAG on event time to start a new session after a gap.
- **Budget vs actual** - aggregate both sides, then join and subtract.
- **Overdue tasks** - compare due date to GETDATE() where status is not done.

### Quick example
```sql
SELECT ProductName, StockQty, ReorderLevel,
       ReorderLevel - StockQty AS Shortfall
FROM Products
WHERE StockQty < ReorderLevel;
-- ProductName  StockQty  ReorderLevel  Shortfall
-- USB Cable    10        50            40
```

> [!TIP]
> A date condition in WHERE on the outer-joined table silently turns a LEFT JOIN into an INNER JOIN. Put it in ON.
<!-- visual:end -->

Here are additional business scenario queries with their corresponding SQL code and expected output data.

---

### **Section 6: Retail & Inventory Management**

#### **Scenario 15: Dead Stock Identification**
*Business Need: Identify products that haven't sold in the last 6 months to clear warehouse space.*

**Query:**
```sql
SELECT P.ProductID, P.ProductName, P.StockQty
FROM Products P
LEFT JOIN OrderDetails OD ON P.ProductID = OD.ProductID
LEFT JOIN Orders O ON OD.OrderID = O.OrderID AND O.OrderDate >= DATEADD(MONTH, -6, GETDATE())
WHERE O.OrderID IS NULL AND P.StockQty > 0;
```
**Output:**
| ProductID | ProductName | StockQty |
| :--- | :--- | :--- |
| 501 | Winter Jacket (Old Style) | 150 |
| 605 | VHS Player | 20 |

---

#### **Scenario 16: Reorder Point Alert**
*Business Need: Alert procurement team when stock falls below the minimum threshold.*

**Query:**
```sql
SELECT ProductName, StockQty, ReorderLevel,
       (ReorderLevel - StockQty) AS Shortfall
FROM Products
WHERE StockQty < ReorderLevel;
```
**Output:**
| ProductName | StockQty | ReorderLevel | Shortfall |
| :--- | :--- | :--- | :--- |
| Laptop Model X | 5 | 20 | 15 |
| Office Paper | 10 | 50 | 40 |

---

#### **Scenario 17: Supplier Performance (On-Time Delivery)**
*Business Need: Evaluate suppliers based on the percentage of orders delivered on or before the promised date.*

**Query:**
```sql
SELECT SupplierName, 
       COUNT(*) AS TotalOrders,
       SUM(CASE WHEN ActualDeliveryDate <= PromisedDate THEN 1 ELSE 0 END) AS OnTimeCount,
       CAST(SUM(CASE WHEN ActualDeliveryDate <= PromisedDate THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS DECIMAL(5,2)) AS OnTimePercentage
FROM PurchaseOrders
GROUP BY SupplierName;
```
**Output:**
| SupplierName | TotalOrders | OnTimeCount | OnTimePercentage |
| :--- | :--- | :--- | :--- |
| TechSupply Inc | 50 | 45 | 90.00 |
| SlowLogistics Ltd | 20 | 10 | 50.00 |

---

### **Section 7: Customer Support & Service**

#### **Scenario 18: Average Ticket Resolution Time**
*Business Need: Measure support team efficiency by calculating average time to close a ticket.*

**Query:**
```sql
SELECT AgentName, 
       COUNT(TicketID) AS ClosedTickets,
       AVG(DATEDIFF(HOUR, CreatedDate, ClosedDate)) AS AvgHoursToClose
FROM SupportTickets
WHERE Status = 'Closed'
GROUP BY AgentName;
```
**Output:**
| AgentName | ClosedTickets | AvgHoursToClose |
| :--- | :--- | :--- |
| Alice | 45 | 4 |
| Bob | 30 | 12 |

---

#### **Scenario 19: Customer Satisfaction Score (CSAT) Distribution**
*Business Need: View the spread of customer ratings (1-5 stars).*

**Query:**
```sql
SELECT Rating, 
       COUNT(*) AS VoteCount,
       CAST(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM Feedback) AS DECIMAL(5,2)) AS Percentage
FROM Feedback
GROUP BY Rating
ORDER BY Rating DESC;
```
**Output:**
| Rating | VoteCount | Percentage |
| :--- | :--- | :--- |
| 5 | 100 | 50.00 |
| 4 | 40 | 20.00 |
| 3 | 30 | 15.00 |
| 2 | 20 | 10.00 |
| 1 | 10 | 5.00 |

---

#### **Scenario 20: First Response Time (SLA Violation)**
*Business Need: Find tickets where the first response took longer than 1 hour (SLA breach).*

**Query:**
```sql
SELECT TicketID, CustomerName, CreatedDate, FirstResponseDate,
       DATEDIFF(MINUTE, CreatedDate, FirstResponseDate) AS MinutesToRespond
FROM SupportTickets
WHERE DATEDIFF(MINUTE, CreatedDate, FirstResponseDate) > 60;
```
**Output:**
| TicketID | CustomerName | CreatedDate | FirstResponseDate | MinutesToRespond |
| :--- | :--- | :--- | :--- | :--- |
| 1025 | Acme Corp | 2023-10-01 09:00 | 2023-10-01 10:30 | 90 |
| 1028 | Beta LLC | 2023-10-02 14:00 | 2023-10-02 16:15 | 135 |

---

### **Section 8: Advanced Finance & Accounting**

#### **Scenario 21: Accounts Receivable Aging**
*Business Need: Categorize unpaid invoices by how long they have been outstanding.*

**Query:**
```sql
SELECT 
    CASE 
        WHEN DATEDIFF(DAY, DueDate, GETDATE()) <= 30 THEN '0-30 Days'
        WHEN DATEDIFF(DAY, DueDate, GETDATE()) <= 60 THEN '31-60 Days'
        WHEN DATEDIFF(DAY, DueDate, GETDATE()) <= 90 THEN '61-90 Days'
        ELSE '90+ Days'
    END AS AgingBucket,
    COUNT(InvoiceID) AS InvoiceCount,
    SUM(BalanceDue) AS TotalAmount
FROM Invoices
WHERE Status = 'Unpaid'
GROUP BY 
    CASE 
        WHEN DATEDIFF(DAY, DueDate, GETDATE()) <= 30 THEN '0-30 Days'
        WHEN DATEDIFF(DAY, DueDate, GETDATE()) <= 60 THEN '31-60 Days'
        WHEN DATEDIFF(DAY, DueDate, GETDATE()) <= 90 THEN '61-90 Days'
        ELSE '90+ Days'
    END;
```
**Output:**
| AgingBucket | InvoiceCount | TotalAmount |
| :--- | :--- | :--- |
| 0-30 Days | 15 | 5000.00 |
| 31-60 Days | 5 | 2500.00 |
| 90+ Days | 2 | 10000.00 |

---

#### **Scenario 22: Budget Variance Analysis**
*Business Need: Compare actual spend vs budgeted amount for departments.*

**Query:**
```sql
SELECT DeptName, 
       BudgetAmount, 
       ActualSpend, 
       (ActualSpend - BudgetAmount) AS Variance,
       CASE WHEN ActualSpend > BudgetAmount THEN 'Over Budget' ELSE 'Under Budget' END AS Status
FROM DepartmentBudgets;
```
**Output:**
| DeptName | BudgetAmount | ActualSpend | Variance | Status |
| :--- | :--- | :--- | :--- | :--- |
| IT | 100,000 | 120,000 | 20,000 | Over Budget |
| HR | 50,000 | 45,000 | -5,000 | Under Budget |

---

### **Section 9: Web & App Analytics**

#### **Scenario 23: User Retention Cohort**
*Business Need: Track how many users who signed up in a specific month are still active in subsequent months.*

**Query:**
```sql
WITH UserCohort AS (
    SELECT UserID, DATEFROMPARTS(YEAR(SignUpDate), MONTH(SignUpDate), 1) AS SignUpMonth
    FROM Users
)
SELECT 
    FORMAT(SignUpMonth, 'yyyy-MM') AS Cohort,
    COUNT(DISTINCT UserID) AS TotalSignUps,
    COUNT(DISTINCT CASE WHEN LastLoginDate >= DATEADD(MONTH, 1, SignUpMonth) THEN UserID END) AS Retained_Month1,
    COUNT(DISTINCT CASE WHEN LastLoginDate >= DATEADD(MONTH, 3, SignUpMonth) THEN UserID END) AS Retained_Month3
FROM UserCohort
GROUP BY SignUpMonth;
```
**Output:**
| Cohort | TotalSignUps | Retained_Month1 | Retained_Month3 |
| :--- | :--- | :--- | :--- |
| 2023-01 | 100 | 40 | 20 |
| 2023-02 | 120 | 50 | 25 |

---

#### **Scenario 24: Most Viewed Pages**
*Business Need: Identify the top 5 most visited pages on the website.*

**Query:**
```sql
SELECT TOP 5 PageURL, COUNT(*) AS ViewCount
FROM WebLogs
GROUP BY PageURL
ORDER BY ViewCount DESC;
```
**Output:**
| PageURL | ViewCount |
| :--- | :--- |
| /home | 15000 |
| /products | 8500 |
| /contact | 4000 |
| /about | 2000 |
| /blog | 1500 |

---

### **Section 10: Human Resources (Advanced)**

#### **Scenario 25: Employee Turnover Rate by Department**
*Business Need: Calculate the percentage of employees who left per department.*

**Query:**
```sql
SELECT D.DeptName,
       COUNT(E.EmpID) AS CurrentHeadCount,
       COUNT(T.EmpID) AS TerminatedCount,
       CAST(COUNT(T.EmpID) * 100.0 / NULLIF(COUNT(E.EmpID) + COUNT(T.EmpID), 0) AS DECIMAL(5,2)) AS TurnoverRate
FROM Departments D
LEFT JOIN Employees E ON D.DeptID = E.DeptID AND E.Active = 1
LEFT JOIN Employees T ON D.DeptID = T.DeptID AND T.Active = 0
GROUP BY D.DeptName;
```
**Output:**
| DeptName | CurrentHeadCount | TerminatedCount | TurnoverRate |
| :--- | :--- | :--- | :--- |
| Sales | 10 | 5 | 33.33 |
| IT | 8 | 1 | 11.11 |
| HR | 3 | 0 | 0.00 |

---

#### **Scenario 26: Gender Pay Gap Analysis**
*Business Need: Compare average salaries between genders within each department.*

**Query:**
```sql
SELECT DeptName, Gender, AVG(Salary) AS AvgSalary
FROM Employees E
JOIN Departments D ON E.DeptID = D.DeptID
GROUP BY DeptName, Gender
ORDER BY DeptName, Gender;
```
**Output:**
| DeptName | Gender | AvgSalary |
| :--- | :--- | :--- |
| HR | F | 75,000 |
| HR | M | 70,000 |
| IT | F | 95,000 |
| IT | M | 85,000 |

---

### **Section 11: Project Management**

#### **Scenario 27: Project Completion Status**
*Business Need: Track the percentage of tasks completed per project.*

**Query:**
```sql
SELECT P.ProjectName,
       COUNT(T.TaskID) AS TotalTasks,
       SUM(CASE WHEN T.Status = 'Done' THEN 1 ELSE 0 END) AS CompletedTasks,
       CAST(SUM(CASE WHEN T.Status = 'Done' THEN 1 ELSE 0 END) * 100.0 / COUNT(T.TaskID) AS DECIMAL(5,2)) AS ProgressPct
FROM Projects P
JOIN Tasks T ON P.ProjectID = T.ProjectID
GROUP BY P.ProjectName;
```
**Output:**
| ProjectName | TotalTasks | CompletedTasks | ProgressPct |
| :--- | :--- | :--- | :--- |
| Website Redesign | 10 | 5 | 50.00 |
| App Launch | 20 | 18 | 90.00 |

---

#### **Scenario 28: Overdue Tasks**
*Business Need: List tasks that are past their deadline and not yet completed.*

**Query:**
```sql
SELECT TaskName, AssignedTo, DueDate, Status
FROM Tasks
WHERE DueDate < GETDATE() AND Status <> 'Done'
ORDER BY DueDate;
```
**Output:**
| TaskName | AssignedTo | DueDate | Status |
| :--- | :--- | :--- | :--- |
| Design Mockups | Sarah | 2023-09-01 | In Progress |
| Code Review | Mike | 2023-09-15 | Not Started |

<!-- examples:start -->
## More examples & practice

Some queries in this note look right and give the right output on the sample data, but fail on realistic data. These examples show the hidden edge cases (dead stock, unanswered tickets, invoice aging, turnover, retention) with data that exposes them and the corrected query.

### Example 1 — Dead stock: why a product sold long ago AND recently is wrongly flagged (Scenario 15)
The note LEFT JOINs recent orders and keeps `O.OrderID IS NULL`. If a product has one old sale and one recent sale, the old sale row still has no recent order, so the product slips through. Use a fixed date so the result is repeatable.
```sql
CREATE TABLE Products (ProductId int PRIMARY KEY, ProductName varchar(50), StockQty int);
CREATE TABLE Orders (OrderId int PRIMARY KEY, CustomerId int, OrderDate date, Amount decimal(10,2));
CREATE TABLE OrderDetails (OrderId int, ProductId int);

INSERT INTO Products VALUES (1,'Winter Jacket',150), (2,'VHS Player',20), (3,'USB Cable',10);
INSERT INTO Orders VALUES (1,1,'2025-01-10',90), (2,1,'2025-02-01',5), (3,2,'2026-06-10',5);
INSERT INTO OrderDetails VALUES (1,1), (2,3), (3,3);   -- cable sold in Feb 2025 AND Jun 2026

DECLARE @Cutoff date = DATEADD(MONTH, -6, '2026-06-30');   -- 2025-12-30

-- The note's pattern: the USB Cable is wrongly reported
SELECT P.ProductId, P.ProductName
FROM Products P
LEFT JOIN OrderDetails OD ON P.ProductId = OD.ProductId
LEFT JOIN Orders O ON OD.OrderId = O.OrderId AND O.OrderDate >= @Cutoff
WHERE O.OrderId IS NULL AND P.StockQty > 0;

-- Safe pattern: NOT EXISTS asks "was there ANY recent sale?"
SELECT P.ProductId, P.ProductName, P.StockQty
FROM Products P
WHERE P.StockQty > 0
  AND NOT EXISTS (SELECT 1
                  FROM OrderDetails OD
                  JOIN Orders O ON O.OrderId = OD.OrderId
                  WHERE OD.ProductId = P.ProductId AND O.OrderDate >= @Cutoff);
```
First query returns products 1, 2 **and 3** (wrong). The NOT EXISTS version returns:

| ProductId | ProductName | StockQty |
|---|---|---|
| 1 | Winter Jacket | 150 |
| 2 | VHS Player | 20 |

**Why it matters:** "has no X" is a question about the whole set of rows for a product, not about individual joined rows. NOT EXISTS expresses that directly.

### Example 2 — SLA breaches must include tickets nobody has answered yet (Scenario 20)
The note's `WHERE DATEDIFF(MINUTE, CreatedDate, FirstResponseDate) > 60` produces NULL when there is no response, so the worst tickets disappear. Treat "no response yet" as "still waiting until now".
```sql
CREATE TABLE SupportTickets (
    TicketId int PRIMARY KEY, CustomerName varchar(50),
    CreatedDate datetime2(0), FirstResponseDate datetime2(0) NULL);

INSERT INTO SupportTickets VALUES
(1025,'Acme Corp','2026-03-01 09:00','2026-03-01 10:30'),
(1026,'Beta LLC', '2026-03-01 09:00','2026-03-01 09:20'),
(1027,'Cyan Ltd', '2026-03-01 08:00', NULL),                 -- never answered
(1028,'Delta Inc','2026-03-01 14:00','2026-03-01 16:15');

DECLARE @Now datetime2(0) = '2026-03-01 18:00';

SELECT TicketId, CustomerName,
       DATEDIFF(MINUTE, CreatedDate, COALESCE(FirstResponseDate, @Now)) AS MinutesWaited,
       CASE WHEN FirstResponseDate IS NULL THEN 'Still waiting' ELSE 'Answered late' END AS State
FROM SupportTickets
WHERE DATEDIFF(MINUTE, CreatedDate, COALESCE(FirstResponseDate, @Now)) > 60
ORDER BY MinutesWaited DESC;
```
| TicketId | CustomerName | MinutesWaited | State |
|---|---|---|---|
| 1027 | Cyan Ltd | 600 | Still waiting |
| 1028 | Delta Inc | 135 | Answered late |
| 1025 | Acme Corp | 90 | Answered late |

**Why it matters:** a comparison with NULL is never true, so a plain filter silently hides the unanswered tickets, which are the most important ones.

### Example 3 — Receivables aging with a current bucket, written once
The note repeats the long CASE twice and counts invoices that are not due yet as "0-30 days". Compute the days overdue once with `CROSS APPLY`, add a "Current" bucket, and sort the buckets in order.
```sql
CREATE TABLE Invoices (InvoiceId int PRIMARY KEY, DueDate date, BalanceDue decimal(10,2), Status varchar(10));
INSERT INTO Invoices VALUES
(1,'2026-07-15',100,'Unpaid'), (2,'2026-06-20',200,'Unpaid'), (3,'2026-05-15',300,'Unpaid'),
(4,'2026-04-10',400,'Unpaid'), (5,'2026-01-01',500,'Unpaid'), (6,'2026-06-01',150,'Unpaid'),
(7,'2026-02-01',999,'Paid');

DECLARE @Today date = '2026-06-30';

SELECT b.Bucket,
       COUNT(*)           AS InvoiceCount,
       SUM(i.BalanceDue)  AS TotalAmount
FROM Invoices AS i
CROSS APPLY (SELECT DATEDIFF(DAY, i.DueDate, @Today) AS DaysOverdue) AS d
CROSS APPLY (SELECT CASE WHEN d.DaysOverdue <= 0  THEN '1 Current (not due)'
                         WHEN d.DaysOverdue <= 30 THEN '2 1-30 days'
                         WHEN d.DaysOverdue <= 60 THEN '3 31-60 days'
                         WHEN d.DaysOverdue <= 90 THEN '4 61-90 days'
                         ELSE '5 Over 90 days' END AS Bucket) AS b
WHERE i.Status = 'Unpaid'
GROUP BY b.Bucket
ORDER BY b.Bucket;
```
| Bucket | InvoiceCount | TotalAmount |
|---|---|---|
| 1 Current (not due) | 1 | 100.00 |
| 2 1-30 days | 2 | 350.00 |
| 3 31-60 days | 1 | 300.00 |
| 4 61-90 days | 1 | 400.00 |
| 5 Over 90 days | 1 | 500.00 |

**Why it matters:** one CASE means one place to change the bucket limits. The numeric prefix keeps the buckets sorted in a sensible order.

### Example 4 — Turnover rate: double LEFT JOIN multiplies rows (Scenario 25)
The note joins Employees twice (active and terminated). A department with 3 active and 1 terminated employees produces 3 x 1 = 3 joined rows, which inflates both counts. Use conditional aggregation over one pass instead. (Simplified table: `Employees(EmpId, Name, DeptId, Active)`.)
```sql
CREATE TABLE Departments (DeptId int PRIMARY KEY, DeptName varchar(50));
CREATE TABLE Employees (EmpId int PRIMARY KEY, Name varchar(50), DeptId int, Active bit);

INSERT INTO Departments VALUES (1,'IT'), (2,'HR'), (3,'Sales');
INSERT INTO Employees VALUES
(1,'Raj',1,1), (2,'Kumar',1,1), (3,'Vikram',1,1), (4,'Leela',1,0),
(5,'Anita',2,1), (6,'Divya',2,1),
(7,'Sam',3,1), (8,'Tara',3,1), (9,'Uma',3,0);

-- Double join (from the note): wrong
SELECT D.DeptName, COUNT(E.EmpId) AS Current_, COUNT(T.EmpId) AS Terminated_
FROM Departments D
LEFT JOIN Employees E ON D.DeptId = E.DeptId AND E.Active = 1
LEFT JOIN Employees T ON D.DeptId = T.DeptId AND T.Active = 0
GROUP BY D.DeptName;

-- One pass: correct
SELECT D.DeptName,
       SUM(CASE WHEN E.Active = 1 THEN 1 ELSE 0 END) AS CurrentHeadCount,
       SUM(CASE WHEN E.Active = 0 THEN 1 ELSE 0 END) AS TerminatedCount,
       CAST(SUM(CASE WHEN E.Active = 0 THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(E.EmpId), 0) AS decimal(5,2)) AS TurnoverRate
FROM Departments D
LEFT JOIN Employees E ON E.DeptId = D.DeptId
GROUP BY D.DeptName
ORDER BY D.DeptName;
```
Wrong output: IT shows 3 and 3, Sales shows 2 and 2 (inflated). Correct output:

| DeptName | CurrentHeadCount | TerminatedCount | TurnoverRate |
|---|---|---|---|
| HR | 2 | 0 | 0.00 |
| IT | 3 | 1 | 25.00 |
| Sales | 2 | 1 | 33.33 |

**Why it matters:** joining the same one-to-many table twice creates a mini cross product per group. If counts look suspiciously equal, check for this.

### Example 5 — Real cohort retention: active in month N after signing up (Scenario 23)
The note compares `LastLoginDate` to the cohort month, which only says "logged in at some later time". True retention counts users who were active **in** each month. Use an activity table.
```sql
CREATE TABLE Users (UserId int PRIMARY KEY, SignUpDate date);
CREATE TABLE UserActivity (UserId int, ActivityDate date);

INSERT INTO Users VALUES (1,'2026-01-10'), (2,'2026-01-20'), (3,'2026-02-05');
INSERT INTO UserActivity VALUES
(1,'2026-01-10'), (1,'2026-02-14'), (1,'2026-03-02'),
(2,'2026-01-20'), (2,'2026-02-02'),
(3,'2026-02-05'), (3,'2026-03-20');

WITH Cohort AS (
    SELECT UserId, DATEFROMPARTS(YEAR(SignUpDate), MONTH(SignUpDate), 1) AS CohortMonth
    FROM Users
),
Active AS (
    SELECT DISTINCT c.CohortMonth, c.UserId,
           DATEDIFF(MONTH, c.CohortMonth, a.ActivityDate) AS MonthOffset
    FROM Cohort c
    JOIN UserActivity a ON a.UserId = c.UserId
)
SELECT CohortMonth, MonthOffset, COUNT(*) AS ActiveUsers
FROM Active
GROUP BY CohortMonth, MonthOffset
ORDER BY CohortMonth, MonthOffset;
```
| CohortMonth | MonthOffset | ActiveUsers |
|---|---|---|
| 2026-01-01 | 0 | 2 |
| 2026-01-01 | 1 | 2 |
| 2026-01-01 | 2 | 1 |
| 2026-02-01 | 0 | 1 |
| 2026-02-01 | 1 | 1 |

**Why it matters:** the January cohort of 2 users shows 100% in month 1 and 50% in month 2. Dividing by the offset-0 count gives the retention curve. A "last login" column cannot show a user who left and came back.

### Practice
1. In Scenario 28, `WHERE DueDate < GETDATE() AND Status <> 'Done'` misses tasks whose Status is NULL. Fix it.
   **Answer:** `WHERE DueDate < GETDATE() AND (Status IS NULL OR Status <> 'Done')`, or `ISNULL(Status, '') <> 'Done'`.
2. In Scenario 24, how do you keep the 5th and 6th pages if they have the same view count?
   **Answer:** `SELECT TOP (5) WITH TIES PageURL, COUNT(*) AS ViewCount FROM WebLogs GROUP BY PageURL ORDER BY ViewCount DESC;` WITH TIES needs an ORDER BY and returns extra rows that tie with the last one.
3. In Scenario 19, why can the percentages add up to 99.99 or 100.01?
   **Answer:** Each value is rounded to 2 decimals separately. Round only at the end for display, or give the last row the remainder.
<!-- examples:end -->
