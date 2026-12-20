<!-- part: Scenarios & challenges -->
# SQL Business scenario with output - set 2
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
