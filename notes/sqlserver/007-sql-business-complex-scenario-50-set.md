<!-- part: Business Scenarios -->
# SQL Business & Complex Scenarios — 50 Queries with Output Across Industries
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Fifty-plus business scenarios with query and expected output, grouped by industry. Most solve with CTEs, window functions and date math.

```mermaid
flowchart LR
    A["50 business scenarios"] --> B["E-commerce"]
    A --> C["Finance and banking"]
    A --> D["Inventory and supply"]
    A --> E["HR"]
    A --> F["Healthcare"]
    A --> G["IT and operations"]
    A --> H["Education"]
    A --> I["Travel"]
    A --> J["Data quality"]
    A --> K["Advanced analytics"]
```

### Key points
- **RFM analysis** - Recency, Frequency, Monetary scored with NTILE.
- **Funnel conversion** - count distinct users per stage, divide by the previous stage.
- **Running totals** - SUM() OVER (ORDER BY ...) for balances.
- **Gaps and islands** - ROW_NUMBER difference groups consecutive runs.
- **Dead stock / reorder** - LEFT JOIN with IS NULL, or compare stock to threshold.
- **Overlap detection** - ranges overlap when start1 <= end2 AND end1 >= start2.
- **Duplicate finding** - GROUP BY ... HAVING COUNT(*) > 1 or ROW_NUMBER partition.
- **Cohort / retention** - first-order month as the cohort key.

### Quick example
```sql
SELECT CustomerId, SUM(Amount) AS Total,
       NTILE(4) OVER (ORDER BY SUM(Amount)) AS Quartile
FROM Orders
GROUP BY CustomerId;
-- CustomerId  Total  Quartile
-- 102         50     1
-- 101         5000   4
```

> [!TIP]
> State the business need in one sentence before the query. Interviewers reward candidates who map a business ask to the SQL pattern.
<!-- visual:end -->

Here is a comprehensive collection of **50+ Advanced Business Scenarios**, complete with the SQL Query and the expected Output Data.

I have categorized them by industry and function to cover a wide breadth of real-world applications.

---

### **Section 1: E-Commerce & Marketing Analytics**

#### **1. RFM Analysis (Recency, Frequency, Monetary)**
*Business Need: Segment customers into High Value, At Risk, and Lost segments based on buying habits.*

**Query:**
```sql
WITH RFM AS (
    SELECT CustomerID,
           DATEDIFF(DAY, MAX(OrderDate), GETDATE()) AS Recency,
           COUNT(OrderID) AS Frequency,
           SUM(Amount) AS Monetary
    FROM Orders
    GROUP BY CustomerID
)
SELECT CustomerID, Recency, Frequency, Monetary,
       NTILE(4) OVER (ORDER BY Recency DESC) AS R_Score,
       NTILE(4) OVER (ORDER BY Frequency ASC) AS F_Score,
       NTILE(4) OVER (ORDER BY Monetary ASC) AS M_Score
FROM RFM;
```
**Output:**
| CustomerID | Recency | Frequency | Monetary | R_Score | F_Score | M_Score |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 101 | 5 | 20 | 5000 | 1 | 4 | 4 |
| 102 | 300 | 1 | 50 | 4 | 1 | 1 |

#### **2. Sales Funnel Conversion Rate**
*Business Need: Calculate drop-off rates between adding to cart and actual purchase.*

**Query:**
```sql
SELECT 
    COUNT(DISTINCT CASE WHEN Event = 'Visit' THEN UserID END) AS Visits,
    COUNT(DISTINCT CASE WHEN Event = 'AddToCart' THEN UserID END) AS Carts,
    COUNT(DISTINCT CASE WHEN Event = 'Purchase' THEN UserID END) AS Purchases,
    CAST(COUNT(DISTINCT CASE WHEN Event = 'Purchase' THEN UserID END) * 100.0 / 
         NULLIF(COUNT(DISTINCT CASE WHEN Event = 'Visit' THEN UserID END), 0) AS DECIMAL(5,2)) AS ConversionRate
FROM WebEvents;
```
**Output:**
| Visits | Carts | Purchases | ConversionRate |
| :--- | :--- | :--- | :--- |
| 10000 | 2500 | 500 | 5.00 |

#### **3. Shopping Cart Abandonment (Items)**
*Business Need: Find which products are most frequently left in carts without purchase.*

**Query:**
```sql
SELECT P.ProductName, COUNT(DISTINCT C.CartID) AS AbandonCount
FROM CartItems C
JOIN Products P ON C.ProductID = P.ProductID
LEFT JOIN OrderDetails O ON C.CartID = O.CartID
WHERE O.CartID IS NULL
GROUP BY P.ProductName
ORDER BY AbandonCount DESC;
```
**Output:**
| ProductName | AbandonCount |
| :--- | :--- |
| Expensive Watch | 150 |
| Generic T-Shirt | 120 |

#### **4. Customer Lifetime Value (CLV) Prediction**
*Business Need: Estimate future value of a customer based on average purchase value.*

**Query:**
```sql
SELECT CustomerID, 
       AVG(Amount) AS AvgOrderValue,
       COUNT(OrderID) AS PurchaseFrequency,
       AVG(Amount) * COUNT(OrderID) AS EstimatedCLV
FROM Orders
GROUP BY CustomerID;
```
**Output:**
| CustomerID | AvgOrderValue | PurchaseFrequency | EstimatedCLV |
| :--- | :--- | :--- | :--- |
| 101 | 150.00 | 10 | 1500.00 |
| 102 | 50.00 | 2 | 100.00 |

#### **5. Coupon Effectiveness**
*Business Need: Compare average order value with vs. without coupons.*

**Query:**
```sql
SELECT 
    CASE WHEN CouponCode IS NULL THEN 'Full Price' ELSE 'Discounted' END AS OrderType,
    COUNT(OrderID) AS TotalOrders,
    AVG(Amount) AS AvgAmount
FROM Orders
GROUP BY CASE WHEN CouponCode IS NULL THEN 'Full Price' ELSE 'Discounted' END;
```
**Output:**
| OrderType | TotalOrders | AvgAmount |
| :--- | :--- | :--- |
| Full Price | 500 | 85.00 |
| Discounted | 200 | 65.00 |

#### **6. Time Between Purchases**
*Business Need: Calculate the average gap between repeat purchases.*

**Query:**
```sql
WITH PurchaseLag AS (
    SELECT CustomerID, OrderDate,
           LAG(OrderDate) OVER (PARTITION BY CustomerID ORDER BY OrderDate) AS PrevOrder
    FROM Orders
)
SELECT CustomerID, AVG(DATEDIFF(DAY, PrevOrder, OrderDate)) AS AvgDaysBetween
FROM PurchaseLag
WHERE PrevOrder IS NOT NULL
GROUP BY CustomerID;
```
**Output:**
| CustomerID | AvgDaysBetween |
| :--- | :--- |
| 101 | 30 |
| 102 | 45 |

#### **7. Cross-Sell Recommendation**
*Business Need: Find products frequently bought together (Excluding same product).*

**Query:**
```sql
SELECT TOP 5 
    A.ProductID AS Product_A, 
    B.ProductID AS Product_B, 
    COUNT(*) AS Strength
FROM OrderDetails A
JOIN OrderDetails B ON A.OrderID = B.OrderID AND A.ProductID < B.ProductID
GROUP BY A.ProductID, B.ProductID
ORDER BY Strength DESC;
```
**Output:**
| Product_A | Product_B | Strength |
| :--- | :--- | :--- |
| 10 (Laptop) | 15 (Mouse) | 50 |
| 20 (Camera) | 25 (SD Card) | 35 |

#### **8. Daily Active Users (DAU) vs Monthly Active Users (MAU)**
*Business Need: Measure user stickiness/engagement.*

**Query:**
```sql
SELECT 
    CAST(LoginDate AS DATE) AS LoginDay,
    COUNT(DISTINCT UserID) AS DAU,
    (SELECT COUNT(DISTINCT UserID) FROM Logins WHERE LoginDate BETWEEN DATEADD(DAY, -30, GETDATE()) AND GETDATE()) AS MAU
FROM Logins
GROUP BY CAST(LoginDate AS DATE);
```
**Output:**
| LoginDay | DAU | MAU |
| :--- | :--- | :--- |
| 2023-10-25 | 1500 | 25000 |

---

### **Section 2: Finance & Banking**

#### **9. Fraud Detection: High Velocity Transactions**
*Business Need: Flag accounts with more than 5 transactions in 1 minute.*

**Query:**
```sql
SELECT AccountID, COUNT(*) AS TxnCount
FROM Transactions
GROUP BY AccountID, DATEADD(MINUTE, DATEDIFF(MINUTE, 0, TxnTime), 0)
HAVING COUNT(*) > 5;
```
**Output:**
| AccountID | TxnCount |
| :--- | :--- |
| 9999 | 8 |

#### **10. Interest Tier Calculation**
*Business Need: Apply different interest rates based on balance amount.*

**Query:**
```sql
SELECT AccountID, Balance,
    CASE 
        WHEN Balance < 1000 THEN Balance * 0.01
        WHEN Balance BETWEEN 1000 AND 10000 THEN Balance * 0.02
        ELSE Balance * 0.03
    END AS InterestEarned
FROM Accounts;
```
**Output:**
| AccountID | Balance | InterestEarned |
| :--- | :--- | :--- |
| 101 | 500.00 | 5.00 |
| 102 | 5000.00 | 100.00 |

#### **11. Moving Average Stock Price (SMA)**
*Business Need: Calculate 3-day Simple Moving Average for a stock.*

**Query:**
```sql
SELECT Ticker, TradeDate, ClosePrice,
       AVG(ClosePrice) OVER (ORDER BY TradeDate ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS SMA_3Day
FROM StockHistory;
```
**Output:**
| Ticker | TradeDate | ClosePrice | SMA_3Day |
| :--- | :--- | :--- | :--- |
| AAPL | 2023-10-01 | 150 | 150.00 |
| AAPL | 2023-10-02 | 152 | 151.00 |
| AAPL | 2023-10-03 | 151 | 151.00 |

#### **12. Loan Default Probability**
*Business Need: Group loans by credit score and calculate default rate.*

**Query:**
```sql
SELECT 
    CASE WHEN CreditScore < 600 THEN 'Poor'
         WHEN CreditScore < 750 THEN 'Good'
         ELSE 'Excellent' END AS ScoreBand,
    SUM(CASE WHEN Status = 'Default' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS DefaultRate
FROM Loans
GROUP BY 
    CASE WHEN CreditScore < 600 THEN 'Poor'
         WHEN CreditScore < 750 THEN 'Good'
         ELSE 'Excellent' END;
```
**Output:**
| ScoreBand | DefaultRate |
| :--- | :--- |
| Poor | 15.50 |
| Good | 2.10 |
| Excellent | 0.10 |

#### **13. Transaction Reconciliation**
*Business Need: Find transactions recorded in System A but missing in System B.*

**Query:**
```sql
SELECT TxnID, Amount
FROM SystemA
WHERE TxnID NOT IN (SELECT TxnID FROM SystemB);
```
**Output:**
| TxnID | Amount |
| :--- | :--- |
| T1005 | 500.00 |
| T1009 | 120.00 |

#### **14. Daily Cash Flow**
*Business Need: Summarize daily inflows vs outflows.*

**Query:**
```sql
SELECT TxnDate,
       SUM(CASE WHEN Type = 'Credit' THEN Amount ELSE 0 END) AS Inflow,
       SUM(CASE WHEN Type = 'Debit' THEN Amount ELSE 0 END) AS Outflow,
       SUM(CASE WHEN Type = 'Credit' THEN Amount ELSE -Amount END) AS NetFlow
FROM Transactions
GROUP BY TxnDate;
```
**Output:**
| TxnDate | Inflow | Outflow | NetFlow |
| :--- | :--- | :--- | :--- |
| 2023-10-25 | 5000 | 2000 | 3000 |

---

### **Section 3: Inventory & Supply Chain**

#### **15. Inventory Turnover Ratio**
*Business Need: How many times inventory is sold and replaced over a period.*

**Query:**
```sql
SELECT P.ProductName, 
       SUM(S.Qty) AS TotalSold, 
       AVG(I.StockLevel) AS AvgStock,
       SUM(S.Qty) / NULLIF(AVG(I.StockLevel), 0) AS TurnoverRatio
FROM Sales S
JOIN Products P ON S.ProductID = P.ProductID
JOIN Inventory I ON P.ProductID = I.ProductID
GROUP BY P.ProductName;
```
**Output:**
| ProductName | TotalSold | AvgStock | TurnoverRatio |
| :--- | :--- | :--- | :--- |
| Widget A | 1000 | 100 | 10.0 |

#### **16. Stockout Risk**
*Business Need: Items where daily sales rate exceeds current stock.*

**Query:**
```sql
WITH DailySales AS (
    SELECT ProductID, AVG(Qty) AS AvgDailySales
    FROM Sales
    GROUP BY ProductID
)
SELECT P.ProductName, I.StockLevel, D.AvgDailySales,
       I.StockLevel / NULLIF(D.AvgDailySales, 0) AS DaysOfStockLeft
FROM Inventory I
JOIN DailySales D ON I.ProductID = D.ProductID
JOIN Products P ON I.ProductID = P.ProductID
WHERE I.StockLevel / NULLIF(D.AvgDailySales, 0) < 7;
```
**Output:**
| ProductName | StockLevel | AvgDailySales | DaysOfStockLeft |
| :--- | :--- | :--- | :--- |
| Gadget X | 5 | 2 | 2.5 |

#### **17. Slow Moving Inventory**
*Business Need: Items with no sales in last 90 days but still in stock.*

**Query:**
```sql
SELECT P.ProductName, I.StockLevel
FROM Products P
JOIN Inventory I ON P.ProductID = I.ProductID
WHERE I.StockLevel > 0
AND P.ProductID NOT IN (
    SELECT DISTINCT ProductID FROM Sales WHERE SaleDate > DATEADD(DAY, -90, GETDATE())
);
```
**Output:**
| ProductName | StockLevel |
| :--- | :--- |
| Vintage Hat | 50 |
| Model T Part | 5 |

#### **18. Supplier Lead Time Variance**
*Business Need: Track reliability of supplier delivery times.*

**Query:**
```sql
SELECT SupplierID, 
       AVG(DATEDIFF(DAY, OrderDate, ReceiveDate)) AS AvgLeadTime,
       STDEV(DATEDIFF(DAY, OrderDate, ReceiveDate)) AS Variability
FROM PurchaseOrders
WHERE ReceiveDate IS NOT NULL
GROUP BY SupplierID;
```
**Output:**
| SupplierID | AvgLeadTime | Variability |
| :--- | :--- | :--- |
| SUP1 | 5 | 0.5 (Reliable) |
| SUP2 | 10 | 5.0 (Unreliable) |

---

### **Section 4: Human Resources (HR)**

#### **19. Employee Tenure Buckets**
*Business Need: Distribution of employees by tenure.*

**Query:**
```sql
SELECT 
    CASE 
        WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 1 THEN '< 1 Year'
        WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 5 THEN '1-5 Years'
        ELSE '5+ Years'
    END AS TenureBucket,
    COUNT(*) AS EmpCount
FROM Employees
GROUP BY 
    CASE 
        WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 1 THEN '< 1 Year'
        WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 5 THEN '1-5 Years'
        ELSE '5+ Years'
    END;
```
**Output:**
| TenureBucket | EmpCount |
| :--- | :--- |
| < 1 Year | 10 |
| 1-5 Years | 25 |
| 5+ Years | 15 |

#### **20. Overtime Analysis**
*Business Need: Find employees working > 40 hours/week on average.*

**Query:**
```sql
SELECT EmpID, AVG(HoursWorked) AS AvgHours
FROM TimeSheets
GROUP BY EmpID
HAVING AVG(HoursWorked) > 40;
```
**Output:**
| EmpID | AvgHours |
| :--- | :--- |
| 55 | 45.5 |

#### **21. Promotion Rate by Department**
*Business Need: Percentage of employees promoted in the last year.*

**Query:**
```sql
SELECT D.DeptName,
       COUNT(*) AS TotalStaff,
       SUM(CASE WHEN P.PromotionDate > DATEADD(YEAR, -1, GETDATE()) THEN 1 ELSE 0 END) AS Promotions,
       SUM(CASE WHEN P.PromotionDate > DATEADD(YEAR, -1, GETDATE()) THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS PromoRate
FROM Employees E
JOIN Departments D ON E.DeptID = D.DeptID
LEFT JOIN Promotions P ON E.EmpID = P.EmpID
GROUP BY D.DeptName;
```
**Output:**
| DeptName | TotalStaff | Promotions | PromoRate |
| :--- | :--- | :--- | :--- |
| Sales | 50 | 10 | 20.0 |
| IT | 20 | 1 | 5.0 |

#### **22. Sickness Pattern (Day of Week)**
*Business Need: Identify if employees call in sick more on specific days.*

**Query:**
```sql
SELECT DATENAME(WEEKDAY, LeaveDate) AS DayName, COUNT(*) AS SickCount
FROM LeaveRecords
WHERE Type = 'Sick'
GROUP BY DATENAME(WEEKDAY, LeaveDate), DATEPART(WEEKDAY, LeaveDate)
ORDER BY DATEPART(WEEKDAY, LeaveDate);
```
**Output:**
| DayName | SickCount |
| :--- | :--- |
| Monday | 50 |
| Friday | 45 |
| Tuesday | 20 |

---

### **Section 5: Healthcare**

#### **23. Patient Readmission Rate (30-Day)**
*Business Need: Quality metric to check if patients return quickly.*

**Query:**
```sql
WITH Admissions AS (
    SELECT PatientID, AdmitDate, 
           LEAD(AdmitDate) OVER (PARTITION BY PatientID ORDER BY AdmitDate) AS NextAdmit
    FROM HospitalStays
)
SELECT COUNT(*) AS Readmissions
FROM Admissions
WHERE DATEDIFF(DAY, AdmitDate, NextAdmit) <= 30;
```
**Output:**
| Readmissions |
| :--- |
| 12 |

#### **24. Average Wait Time in ER**
*Business Need: Operational efficiency of Emergency Room.*

**Query:**
```sql
SELECT TriageLevel, 
       AVG(DATEDIFF(MINUTE, ArrivalTime, SeenByDoctorTime)) AS AvgWaitMin
FROM ER_Log
GROUP BY TriageLevel;
```
**Output:**
| TriageLevel | AvgWaitMin |
| :--- | :--- |
| Critical | 5 |
| Non-Critical | 45 |

#### **25. Doctor Patient Load**
*Business Need: Ensure doctors are not overloaded.*

**Query:**
```sql
SELECT DoctorName, COUNT(DISTINCT PatientID) AS ActivePatients
FROM Appointments
WHERE AppointmentDate >= DATEADD(MONTH, -1, GETDATE())
GROUP BY DoctorName
ORDER BY ActivePatients DESC;
```
**Output:**
| DoctorName | ActivePatients |
| :--- | :--- |
| Dr. Smith | 120 |
| Dr. Jones | 80 |

---

### **Section 6: IT & Operations**

#### **26. Server Uptime Percentage**
*Business Need: Calculate availability from downtime logs.*

**Query:**
```sql
SELECT ServerName,
       100.0 - (SUM(DowntimeMinutes) * 100.0 / (SELECT COUNT(*) * 1440 FROM Calendar WHERE CalDate BETWEEN '2023-01-01' AND '2023-12-31')) AS UptimePct
FROM ServerOutages
GROUP BY ServerName;
```
**Output:**
| ServerName | UptimePct |
| :--- | :--- |
| Web-01 | 99.95 |
| DB-01 | 99.99 |

#### **27. Error Log Frequency**
*Business Need: Identify the most common system errors.*

**Query:**
```sql
SELECT TOP 5 ErrorID, Message, COUNT(*) AS Occurrences
FROM ErrorLogs
WHERE LogDate > DATEADD(DAY, -1, GETDATE())
GROUP BY ErrorID, Message
ORDER BY Occurrences DESC;
```
**Output:**
| ErrorID | Message | Occurrences |
| :--- | :--- | :--- |
| 404 | Not Found | 500 |
| 500 | Server Error | 20 |

#### **28. Database Growth Rate**
*Business Need: Predict disk space needs.*

**Query:**
```sql
SELECT BackupDate, 
       BackupSizeMB,
       BackupSizeMB - LAG(BackupSizeMB) OVER (ORDER BY BackupDate) AS GrowthMB
FROM BackupHistory;
```
**Output:**
| BackupDate | BackupSizeMB | GrowthMB |
| :--- | :--- | :--- |
| 2023-10-01 | 1000 | NULL |
| 2023-10-02 | 1050 | 50 |

---

### **Section 7: Education**

#### **29. Grade Distribution**
*Business Need: Analyze class performance curve.*

**Query:**
```sql
SELECT CourseID,
       AVG(Score) AS AvgScore,
       MAX(Score) AS High,
       MIN(Score) AS Low,
       STDEV(Score) AS StdDev
FROM Grades
GROUP BY CourseID;
```
**Output:**
| CourseID | AvgScore | High | Low | StdDev |
| :--- | :--- | :--- | :--- | :--- |
| Math101 | 78 | 100 | 40 | 15.5 |

#### **30. Attendance Rate**
*Business Need: Identify students with attendance issues.*

**Query:**
```sql
SELECT StudentID, 
       SUM(CASE WHEN Status = 'Present' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS AttendanceRate
FROM Attendance
GROUP BY StudentID
HAVING SUM(CASE WHEN Status = 'Present' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) < 75;
```
**Output:**
| StudentID | AttendanceRate |
| :--- | :--- |
| S-102 | 60.00 |
| S-205 | 70.50 |

---

### **Section 8: Travel & Hospitality**

#### **31. Hotel Occupancy Rate**
*Business Need: Utilization of rooms.*

**Query:**
```sql
SELECT HotelID, 
       COUNT(*) AS TotalRooms,
       SUM(CASE WHEN Status = 'Occupied' THEN 1 ELSE 0 END) AS Occupied,
       SUM(CASE WHEN Status = 'Occupied' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS OccRate
FROM Rooms
GROUP BY HotelID;
```
**Output:**
| HotelID | TotalRooms | Occupied | OccRate |
| :--- | :--- | :--- | :--- |
| H1 | 100 | 80 | 80.0 |

#### **32. Flight Load Factor**
*Business Need: Percentage of seats sold on a flight.*

**Query:**
```sql
SELECT F.FlightNo,
       F.Capacity,
       COUNT(B.BookingID) AS Booked,
       COUNT(B.BookingID) * 100.0 / F.Capacity AS LoadFactor
FROM Flights F
LEFT JOIN Bookings B ON F.FlightID = B.FlightID
GROUP BY F.FlightNo, F.Capacity;
```
**Output:**
| FlightNo | Capacity | Booked | LoadFactor |
| :--- | :--- | :--- | :--- |
| BA123 | 200 | 180 | 90.0 |

#### **33. Cancellation Rate**
*Business Need: Revenue risk from cancellations.*

**Query:**
```sql
SELECT Provider, 
       COUNT(CASE WHEN Status = 'Cancelled' THEN 1 END) * 100.0 / COUNT(*) AS CancelRate
FROM Reservations
GROUP BY Provider;
```
**Output:**
| Provider | CancelRate |
| :--- | :--- |
| Airline A | 5.0 |
| Hotel B | 10.0 |

---

### **Section 9: Data Quality & Governance**

#### **34. Null Value Audit**
*Business Need: Check data completeness for critical columns.*

**Query:**
```sql
SELECT 
    SUM(CASE WHEN Email IS NULL THEN 1 ELSE 0 END) AS NullEmails,
    SUM(CASE WHEN Phone IS NULL THEN 1 ELSE 0 END) AS NullPhones
FROM Customers;
```
**Output:**
| NullEmails | NullPhones |
| :--- | :--- |
| 5 | 120 |

#### **35. Orphaned Records**
*Business Need: Data Integrity - Orders without valid Customers.*

**Query:**
```sql
SELECT COUNT(*) AS OrphanOrders
FROM Orders O
LEFT JOIN Customers C ON O.CustomerID = C.CustomerID
WHERE C.CustomerID IS NULL;
```
**Output:**
| OrphanOrders |
| :--- |
| 15 |

#### **36. Duplicate Record Count**
*Business Need: Identify exact duplicate rows in staging tables.*

**Query:**
```sql
SELECT Name, Email, COUNT(*) AS DupCount
FROM StagingUsers
GROUP BY Name, Email
HAVING COUNT(*) > 1;
```
**Output:**
| Name | Email | DupCount |
| :--- | :--- | :--- |
| John Doe | j@j.com | 3 |

---

### **Section 10: Advanced Analytics**

#### **37. Year-over-Year (YoY) Growth**
*Business Need: Compare specific month this year vs last year.*

**Query:**
```sql
WITH MonthlySales AS (
    SELECT YEAR(OrderDate) AS Yr, MONTH(OrderDate) AS Mth, SUM(Amount) AS Total
    FROM Orders
    GROUP BY YEAR(OrderDate), MONTH(OrderDate)
)
SELECT m1.Mth, m1.Total AS Y2022, m2.Total AS Y2023,
       ((m2.Total - m1.Total) * 1.0 / m1.Total) * 100 AS YoY_Growth
FROM MonthlySales m1
JOIN MonthlySales m2 ON m1.Mth = m2.Mth AND m2.Yr = m1.Yr + 1
WHERE m1.Yr = 2022;
```
**Output:**
| Mth | Y2022 | Y2023 | YoY_Growth |
| :--- | :--- | :--- | :--- |
| 1 | 1000 | 1200 | 20.0 |

#### **38. Percentile Ranking**
*Business Need: Find the 90th percentile of salaries.*

**Query:**
```sql
SELECT DISTINCT DeptID,
       PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY Salary) OVER (PARTITION BY DeptID) AS P90_Salary
FROM Employees;
```
**Output:**
| DeptID | P90_Salary |
| :--- | :--- |
| 1 | 120000.00 |

#### **39. Gaps in Sequence**
*Business Need: Find missing IDs in a sequence (e.g., missing checks).*

**Query:**
```sql
SELECT CheckID + 1 AS GapStart, 
       NEXT_VALUE - 1 AS GapEnd
FROM (
    SELECT CheckID, 
           LEAD(CheckID) OVER (ORDER BY CheckID) AS NEXT_VALUE
    FROM Checks
) t
WHERE NEXT_VALUE - CheckID > 1;
```
**Output:**
| GapStart | GapEnd |
| :--- | :--- |
| 105 | 110 |

#### **40. Mode (Most Frequent Value)**
*Business Need: Find the most common purchase amount.*

**Query:**
```sql
SELECT TOP 1 Amount, COUNT(*) AS Frequency
FROM Orders
GROUP BY Amount
ORDER BY COUNT(*) DESC;
```
**Output:**
| Amount | Frequency |
| :--- | :--- |
| 19.99 | 500 |

---

### **Section 11: Remaining Scenarios (41-50)**

#### **41. Bin Allocation (Warehouse)**
*Business Need: Assign items to bins, ensuring no bin exceeds capacity.*
*Query Logic:* Complex logic typically involving variables or cursor, simplified here as check.
```sql
SELECT BinID, Capacity - COUNT(ItemID) AS FreeSpace
FROM BinItems GROUP BY BinID, Capacity;
```
**Output:**
| BinID | FreeSpace |
| :--- | :--- |
| B-1 | 5 |

#### **42. Sessionization (Web Logs)**
*Business Need: Group web hits into sessions (gap > 30 mins = new session).*
```sql
WITH Marks AS (
    SELECT UserID, HitTime,
           CASE WHEN DATEDIFF(MINUTE, LAG(HitTime) OVER (PARTITION BY UserID ORDER BY HitTime), HitTime) > 30 THEN 1 ELSE 0 END AS NewSessionFlag
    FROM WebLogs
)
SELECT UserID, SUM(NewSessionFlag) + 1 AS SessionCount
FROM Marks
GROUP BY UserID;
```
**Output:**
| UserID | SessionCount |
| :--- | :--- |
| UserA | 3 |

#### **43. Price Elasticity**
*Business Need: Correlation between price change and volume change.*
*Note: This is a statistical calculation often done in Python/R, but SQL can prep data.*
```sql
SELECT ProductID, Price, SalesVolume FROM PriceHistory;
```
**Output:**
| ProductID | Price | SalesVolume |
| :--- | :--- | :--- |
| 1 | 10 | 100 |
| 1 | 12 | 80 |

#### **44. Resource Utilization**
*Business Need: Time a machine was active vs total time.*
```sql
SELECT MachineID,
       SUM(RunTime) / (24.0 * 60) AS UtilizationFactor
FROM MachineLogs
GROUP BY MachineID;
```
**Output:**
| MachineID | UtilizationFactor |
| :--- | :--- |
| M1 | 0.85 |

#### **45. Composite Score**
*Business Need: Rank products by a mix of Rating and Sales.*
```sql
SELECT ProductID,
       (Rating * 0.3) + (SalesRank * 0.7) AS CompositeScore
FROM Products;
```
**Output:**
| ProductID | CompositeScore |
| :--- | :--- |
| 101 | 8.5 |

#### **46. Event Deduplication**
*Business Need: Keep only the latest status change for an ID.*
```sql
WITH CTE AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY EventID ORDER BY UpdatedTime DESC) as rn
    FROM Events
)
SELECT * FROM CTE WHERE rn = 1;
```
**Output:**
| EventID | Status | UpdatedTime |
| :--- | :--- | :--- |
| 1 | Complete | 12:05 |

#### **47. Sales Tax Calculation**
*Business Need: Apply tax rate based on shipping state.*
```sql
SELECT O.OrderID, O.Amount, S.TaxRate, O.Amount * S.TaxRate AS Tax
FROM Orders O
JOIN States S ON O.ShipState = S.StateCode;
```
**Output:**
| OrderID | Amount | TaxRate | Tax |
| :--- | :--- | :--- | :--- |
| 1 | 100 | 0.05 | 5.00 |

#### **48. Recursive BOM (Bill of Materials)**
*Business Need: Find all components of a parent product.*
```sql
WITH BOM AS (
    SELECT ParentID, ComponentID, 1 AS Level FROM Parts WHERE ParentID = 100
    UNION ALL
    SELECT p.ParentID, p.ComponentID, b.Level + 1
    FROM Parts p JOIN BOM b ON p.ParentID = b.ComponentID
)
SELECT * FROM BOM;
```
**Output:**
| ParentID | ComponentID | Level |
| :--- | :--- | :--- |
| 100 | 201 | 1 |
| 201 | 305 | 2 |

#### **49. Quota Attainment**
*Business Need: Compare sales rep total vs assigned quota.*
```sql
SELECT RepID, SUM(Sales) AS Total, Quota,
       (SUM(Sales) / Quota) * 100 AS Attainment
FROM SalesData
GROUP BY RepID, Quota;
```
**Output:**
| RepID | Total | Quota | Attainment |
| :--- | :--- | :--- | :--- |
| R1 | 11000 | 10000 | 110.0 |

#### **50. Text Search (Contains)**
*Business Need: Search for specific keyword in notes.*
```sql
SELECT TicketID, Notes
FROM SupportTickets
WHERE CONTAINS(Notes, '"refund" AND "damaged"');
```
**Output:**
| TicketID | Notes |
| :--- | :--- |
| 999 | Customer requests refund for damaged item. |

<!-- examples:start -->
## More examples & practice

The note lists fifty scenarios with short queries. These examples go deeper on patterns it only touches: a correct RFM scoring direction, gaps and islands, full sessionization, a quantity-aware bill of materials, and an integer-division bug in the quota query.

### Example 1 — RFM scoring with a fixed date and a readable segment (Scenario 1)
In RFM, a higher score should mean a better customer. So the most recent buyer must get the highest R score. Using a fixed "as of" date makes the result repeatable.
```sql
DECLARE @AsOf date = '2026-03-31';

WITH RFM AS (
    SELECT CustomerId,
           DATEDIFF(DAY, MAX(OrderDate), @AsOf) AS Recency,
           COUNT(*)                              AS Frequency,
           SUM(Amount)                           AS Monetary
    FROM Orders
    GROUP BY CustomerId
),
Scored AS (
    SELECT *,
           NTILE(4) OVER (ORDER BY Recency DESC)   AS R,   -- long ago = 1, very recent = 4
           NTILE(4) OVER (ORDER BY Frequency ASC)  AS F,
           NTILE(4) OVER (ORDER BY Monetary ASC)   AS M
    FROM RFM
)
SELECT CustomerId, Recency, Frequency, Monetary, R, F, M,
       CASE WHEN R >= 3 AND F >= 3 THEN 'Champion'
            WHEN R <= 2 AND M >= 3 THEN 'At risk (big spender)'
            WHEN R = 1             THEN 'Lost'
            ELSE 'Regular' END AS Segment
FROM Scored
ORDER BY CustomerId;
```
Sample orders: customer 1 has 3 orders (last on 2026-03-25, total 600), customer 2 has 2 (last 2026-03-01, total 900), customer 3 has 1 (2025-11-01, total 50), customer 4 has 4 (last 2026-03-30, total 100).

| CustomerId | Recency | Frequency | Monetary | R | F | M | Segment |
|---|---|---|---|---|---|---|---|
| 1 | 6 | 3 | 600 | 3 | 3 | 3 | Champion |
| 2 | 30 | 2 | 900 | 2 | 2 | 4 | At risk (big spender) |
| 3 | 150 | 1 | 50 | 1 | 1 | 1 | Lost |
| 4 | 1 | 4 | 100 | 4 | 4 | 2 | Champion |

**Why it matters:** `ORDER BY Recency DESC` is what makes "smaller number of days" end up with the higher tile. Getting the direction wrong silently ranks your best customers as the worst.

### Example 2 — Gaps and islands: login streaks
The note solves "gaps in a sequence". The mirror problem, "islands" (runs of consecutive values), uses one neat trick: subtract the row number from the value, and consecutive rows get the same result.
```sql
CREATE TABLE Logins (UserId int, LoginDate date);
INSERT INTO Logins VALUES
(1,'2026-03-01'), (1,'2026-03-02'), (1,'2026-03-03'),
(1,'2026-03-05'), (1,'2026-03-06');

WITH Numbered AS (
    SELECT UserId, LoginDate,
           DATEADD(DAY, -ROW_NUMBER() OVER (PARTITION BY UserId ORDER BY LoginDate), LoginDate) AS Grp
    FROM (SELECT DISTINCT UserId, LoginDate FROM Logins) AS d     -- one row per user per day
)
SELECT UserId,
       MIN(LoginDate) AS StreakStart,
       MAX(LoginDate) AS StreakEnd,
       COUNT(*)       AS Days
FROM Numbered
GROUP BY UserId, Grp
ORDER BY UserId, StreakStart;
```
| UserId | StreakStart | StreakEnd | Days |
|---|---|---|---|
| 1 | 2026-03-01 | 2026-03-03 | 3 |
| 1 | 2026-03-05 | 2026-03-06 | 2 |

The helper value `Grp` is the same for 03-01, 03-02, 03-03 (all give 2026-02-28) and jumps when a day is missing.

**Why it matters:** this pattern answers streaks, uptime periods and consecutive-day questions without a loop. Remove duplicate days first, or the row numbers drift.

### Example 3 — Real sessionization: number each session
Scenario 42 only counts sessions. Analysts usually need a session id, a start, an end and the hit count. Rule: a gap of more than 30 minutes starts a new session.
```sql
CREATE TABLE WebLogs (UserId varchar(10), HitTime datetime2(0));
INSERT INTO WebLogs VALUES
('A','2026-03-01 09:00'), ('A','2026-03-01 09:10'),
('A','2026-03-01 09:50'), ('A','2026-03-01 10:05'),
('A','2026-03-01 11:00');

WITH Flagged AS (
    SELECT UserId, HitTime,
           CASE WHEN DATEDIFF(MINUTE,
                      LAG(HitTime) OVER (PARTITION BY UserId ORDER BY HitTime), HitTime) > 30
                THEN 1 ELSE 0 END AS IsNew
    FROM WebLogs
),
Numbered AS (
    SELECT *, SUM(IsNew) OVER (PARTITION BY UserId ORDER BY HitTime
                               ROWS UNBOUNDED PRECEDING) + 1 AS SessionNo   -- running count of breaks
    FROM Flagged
)
SELECT UserId, SessionNo,
       MIN(HitTime) AS SessionStart, MAX(HitTime) AS SessionEnd, COUNT(*) AS Hits
FROM Numbered
GROUP BY UserId, SessionNo
ORDER BY UserId, SessionNo;
```
| UserId | SessionNo | SessionStart | SessionEnd | Hits |
|---|---|---|---|---|
| A | 1 | 2026-03-01 09:00:00 | 2026-03-01 09:10:00 | 2 |
| A | 2 | 2026-03-01 09:50:00 | 2026-03-01 10:05:00 | 2 |
| A | 3 | 2026-03-01 11:00:00 | 2026-03-01 11:00:00 | 1 |

(The first hit has no previous row, so LAG gives NULL, the comparison is not true, and the flag is 0.)

**Why it matters:** "flag the breaks, then running-sum the flags" is the standard way to turn a gap rule into group numbers.

### Example 4 — Bill of materials with quantities that multiply (Scenario 48)
The note's recursive BOM lists components but ignores quantities. A bike needs 2 wheels, and each wheel needs 32 spokes, so the bike needs 64 spokes.
```sql
CREATE TABLE Parts (ParentId int, ComponentId int, Qty int);
INSERT INTO Parts VALUES
(100, 201, 1),    -- Bike -> Frame x1
(100, 202, 2),    -- Bike -> Wheel x2
(202, 301, 32),   -- Wheel -> Spoke x32
(202, 302, 1);    -- Wheel -> Rim x1

WITH BOM AS (
    SELECT ComponentId, Qty AS TotalQty, 1 AS Lvl
    FROM Parts WHERE ParentId = 100
    UNION ALL
    SELECT p.ComponentId, p.Qty * b.TotalQty, b.Lvl + 1
    FROM Parts p
    JOIN BOM b ON p.ParentId = b.ComponentId
)
SELECT ComponentId, Lvl, TotalQty
FROM BOM
ORDER BY Lvl, ComponentId
OPTION (MAXRECURSION 100);          -- safety net if the data accidentally contains a loop
```
| ComponentId | Lvl | TotalQty |
|---|---|---|
| 201 | 1 | 1 |
| 202 | 1 | 2 |
| 301 | 2 | 64 |
| 302 | 2 | 2 |

**Why it matters:** the recursive part multiplies the child quantity by the parent's running quantity, so each row already holds the rolled-up total needed for one bike.

### Example 5 — Quota attainment and the integer division bug (Scenario 49)
The note computes `(SUM(Sales) / Quota) * 100`. When both columns are `int`, SQL Server divides integers, so 11000 / 10000 becomes 1.
```sql
CREATE TABLE SalesData (RepId varchar(5), Sales int, Quota int);
INSERT INTO SalesData VALUES
('R1', 6000, 10000), ('R1', 5000, 10000),
('R2', 4000, 10000), ('R2', 3500, 10000);

-- Buggy: integer division
SELECT RepId, SUM(Sales) AS Total, Quota, (SUM(Sales) / Quota) * 100 AS Attainment
FROM SalesData GROUP BY RepId, Quota;

-- Fixed: multiply by 100.0 first so the math is decimal
SELECT RepId, SUM(Sales) AS Total, Quota,
       CAST(SUM(Sales) * 100.0 / NULLIF(Quota, 0) AS decimal(6,2)) AS Attainment
FROM SalesData GROUP BY RepId, Quota;
```
Buggy result:

| RepId | Total | Quota | Attainment |
|---|---|---|---|
| R1 | 11000 | 10000 | 100 |
| R2 | 7500 | 10000 | 0 |

Fixed result:

| RepId | Total | Quota | Attainment |
|---|---|---|---|
| R1 | 11000 | 10000 | 110.00 |
| R2 | 7500 | 10000 | 75.00 |

> [!WARNING]
> Integer division silently truncates. Any percentage or ratio query should include a decimal literal such as `100.0`, plus `NULLIF` on the denominator.

**Why it matters:** the buggy query ran without an error and reported a rep at 75% of quota as 0%.

### Practice
1. From Example 2, return only the longest streak for each user.
   **Answer:** turn the grouped result into a second CTE and rank it:
   ```sql
   WITH Numbered AS (
       SELECT UserId, LoginDate,
              DATEADD(DAY, -ROW_NUMBER() OVER (PARTITION BY UserId ORDER BY LoginDate), LoginDate) AS Grp
       FROM (SELECT DISTINCT UserId, LoginDate FROM Logins) AS d
   ),
   Streaks AS (
       SELECT UserId, MIN(LoginDate) AS StreakStart, MAX(LoginDate) AS StreakEnd, COUNT(*) AS Days
       FROM Numbered GROUP BY UserId, Grp
   )
   SELECT UserId, StreakStart, StreakEnd, Days
   FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY UserId ORDER BY Days DESC) AS rn FROM Streaks) x
   WHERE rn = 1;   -- user 1: 2026-03-01 to 2026-03-03, 3 days
   ```
2. In Scenario 6 (time between purchases), `AVG(DATEDIFF(DAY, PrevOrder, OrderDate))` returns whole numbers. Why, and how do you fix it?
   **Answer:** DATEDIFF returns int, and AVG of int is int. Use `AVG(1.0 * DATEDIFF(DAY, PrevOrder, OrderDate))` to get a decimal average.
<!-- examples:end -->
