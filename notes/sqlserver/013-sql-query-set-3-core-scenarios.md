<!-- part: Query Practice with Output -->
# SQL Practice Setup — Three Core Scenario Tables and Sample Queries
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A setup script that creates CompanyDB with HR, Sales and Finance tables plus sample data, so you can run the query banks yourself.

```mermaid
flowchart LR
    A["CompanyDB setup"] --> B["HR schema"]
    A --> C["Sales schema"]
    A --> D["Finance schema"]
    B --> B1["Departments"]
    B --> B2["Employees"]
    C --> C1["Customers and Orders"]
    D --> D1["Accounts and Transactions"]
    A --> E["Run query banks"]
```

### Key points
- **Run first** - execute the script before the other query sets.
- **IF DB_ID(...) IS NULL** - makes database creation re-runnable.
- **GO** - batch separator for SSMS, not a T-SQL statement.
- **Three scenarios** - HR, Sales and Finance cover about 80 percent of the earlier queries.
- **Keys** - primary and foreign keys are set up so joins work as expected.
- **Reset** - drop and recreate the database to restore clean sample data.

### Quick example
```sql
USE CompanyDB;
SELECT d.DeptName, COUNT(*) AS Emp
FROM Employees e JOIN Departments d ON e.DeptID = d.DeptID
GROUP BY d.DeptName;
-- DeptName  Emp
-- IT        3
-- HR        2
```

> [!TIP]
> Practice on the same sample data until you can predict each result before running it.
<!-- visual:end -->

Providing sample data for every single one of the 250+ queries in one go would create a massive, unreadable wall of text. However, I have consolidated the necessary data into **3 Core Scenarios** (HR, Sales, and Finance).

You can run the scripts below to create the tables and populate the data. This data set covers about 80% of the previous queries (Joins, Window Functions, Aggregates, Stored Procs, etc.).

---

### **Setup Script: Create Tables & Data**

Run this first to set up your environment.

```sql
-- 1. DATABASE SETUP
IF DB_ID('CompanyDB') IS NULL CREATE DATABASE CompanyDB;
GO
USE CompanyDB;
GO

-- 2. HR SCHEMA (Employees, Departments)
CREATE TABLE Departments (
    DeptID INT PRIMARY KEY,
    DeptName VARCHAR(50)
);

CREATE TABLE Employees (
    EmpID INT PRIMARY KEY IDENTITY(1,1),
    FirstName VARCHAR(50),
    LastName VARCHAR(50),
    DeptID INT FOREIGN KEY REFERENCES Departments(DeptID),
    ManagerID INT FOREIGN KEY REFERENCES Employees(EmpID),
    Salary DECIMAL(10,2),
    HireDate DATE,
    Gender CHAR(1),
    Active BIT DEFAULT 1,
    PhoneNumber VARCHAR(20),
    Email VARCHAR(100)
);

CREATE TABLE EmpLeave (
    LeaveID INT IDENTITY(1,1),
    EmpID INT,
    StartDate DATE,
    EndDate DATE
);

-- Insert HR Data
INSERT INTO Departments VALUES (1, 'IT'), (2, 'HR'), (3, 'Sales'), (4, 'Finance');

-- CEO (No Manager)
INSERT INTO Employees (FirstName, LastName, DeptID, ManagerID, Salary, HireDate, Gender, Email, PhoneNumber) 
VALUES ('Big', 'Boss', 2, NULL, 200000, '2010-01-01', 'M', 'big@company.com', '555-0001');

-- IT Staff
INSERT INTO Employees (FirstName, LastName, DeptID, ManagerID, Salary, HireDate, Gender, Email, PhoneNumber) 
VALUES 
('John', 'Doe', 1, 1, 90000, '2018-06-15', 'M', 'john@company.com', '555-0002'),
('Sarah', 'Connor', 1, 1, 95000, '2019-02-20', 'F', 'sarah@company.com', '555-0003'),
('Mike', 'Smith', 1, 3, 80000, '2020-11-10', 'M', 'mike@company.com', NULL); -- NULL Phone

-- Sales Staff
INSERT INTO Employees (FirstName, LastName, DeptID, ManagerID, Salary, HireDate, Gender, Email) 
VALUES 
('Jane', 'Doe', 3, 1, 85000, '2018-07-12', 'F', 'jane@company.com'),
('David', 'Lee', 3, 5, 70000, '2021-03-05', 'M', 'david@company.com'),
('Emily', 'Davis', 3, 5, 75000, '2022-01-15', 'F', 'emily@company.com');

-- Insert Leave Data (Overlapping test)
INSERT INTO EmpLeave (EmpID, StartDate, EndDate) VALUES (2, '2023-01-01', '2023-01-05');
INSERT INTO EmpLeave (EmpID, StartDate, EndDate) VALUES (2, '2023-01-04', '2023-01-10'); -- Overlaps with previous

GO

-- 3. SALES SCHEMA (Orders, Customers)
CREATE TABLE Customers (
    CustID INT PRIMARY KEY,
    CustName VARCHAR(50),
    Region VARCHAR(20)
);

CREATE TABLE Orders (
    OrderID INT PRIMARY KEY,
    CustID INT,
    OrderDate DATE,
    Amount DECIMAL(10,2)
);

CREATE TABLE OrderDetails (
    DetailID INT IDENTITY(1,1),
    OrderID INT,
    ProductName VARCHAR(50),
    Qty INT,
    Price DECIMAL(10,2)
);

-- Insert Sales Data
INSERT INTO Customers VALUES (1, 'Acme Corp', 'East'), (2, 'Globex', 'West'), (3, 'Soylent Corp', 'East');

INSERT INTO Orders VALUES 
(100, 1, '2023-01-01', 500.00),
(101, 2, '2023-01-02', 150.00),
(102, 1, '2023-02-15', 300.00),
(103, 3, '2023-03-20', 450.00);

INSERT INTO OrderDetails (OrderID, ProductName, Qty, Price) VALUES
(100, 'Laptop', 1, 500.00),
(101, 'Mouse', 5, 30.00),
(102, 'Monitor', 2, 150.00),
(103, 'Laptop', 1, 450.00);
GO

-- 4. FINANCE SCHEMA (Accounts)
CREATE TABLE Accounts (
    AccID INT PRIMARY KEY,
    AccName VARCHAR(50),
    Balance DECIMAL(10,2)
);

INSERT INTO Accounts VALUES (1, 'Checking', 1000.00), (2, 'Savings', 5000.00);
GO
```

---

### **Examples of Queries Run on This Data**

Here is how you use the data above to test specific scenarios from the list.

#### **Scenario 1: Hierarchical Data (Self Join)**
*Finds the Manager's name for every employee.*
```sql
SELECT 
    E.FirstName AS Employee, 
    ISNULL(M.FirstName, 'Top Level') AS Manager
FROM Employees E
LEFT JOIN Employees M ON E.ManagerID = M.EmpID;
```

#### **Scenario 2: Detecting Overlapping Dates**
*Finds if Employee John Doe (EmpID 2) has conflicting leave requests.*
```sql
SELECT E1.LeaveID, E1.StartDate, E1.EndDate
FROM EmpLeave E1
JOIN EmpLeave E2 ON E1.EmpID = E2.EmpID 
    AND E1.LeaveID <> E2.LeaveID
    AND E1.StartDate < E2.EndDate 
    AND E1.EndDate > E2.StartDate;
-- Result: Shows the overlapping leave entries.
```

#### **Scenario 3: Window Functions (Running Total)**
*Calculates running total of sales.*
```sql
SELECT OrderDate, Amount,
       SUM(Amount) OVER (ORDER BY OrderDate) AS RunningTotal
FROM Orders;
```

#### **Scenario 4: Handling NULLs**
*Lists employees, showing 'N/A' if phone is missing.*
```sql
SELECT FirstName, ISNULL(PhoneNumber, 'N/A') AS Phone
FROM Employees;
-- Result: Mike Smith shows 'N/A'.
```

#### **Scenario 5: Grouping with Rollup**
*Shows salary sums by department and the grand total.*
```sql
SELECT 
    ISNULL(D.DeptName, 'Total Company') AS Department, 
    SUM(E.Salary) AS TotalSalary
FROM Employees E
JOIN Departments D ON E.DeptID = D.DeptID
GROUP BY ROLLUP(D.DeptName);
```

#### **Scenario 6: Recursive CTE (Org Chart)**
*Calculates the level of each employee in the hierarchy.*
```sql
WITH OrgChart AS (
    SELECT EmpID, FirstName, ManagerID, 1 AS Lvl 
    FROM Employees WHERE ManagerID IS NULL
    UNION ALL
    SELECT e.EmpID, e.FirstName, e.ManagerID, oc.Lvl + 1
    FROM Employees e
    JOIN OrgChart oc ON e.ManagerID = oc.EmpID
)
SELECT * FROM OrgChart;
```

#### **Scenario 7: Transaction Example**
*Transfer $100 from Checking to Savings.*
```sql
BEGIN TRANSACTION;
    UPDATE Accounts SET Balance = Balance - 100 WHERE AccID = 1;
    UPDATE Accounts SET Balance = Balance + 100 WHERE AccID = 2;
COMMIT TRANSACTION;

SELECT * FROM Accounts; -- Verify the change
```

#### **Scenario 8: Dynamic SQL & JSON**
*Returns Employee data as JSON.*
```sql
SELECT FirstName, LastName, Salary 
FROM Employees 
FOR JSON PATH;
```

#### **Scenario 9: String Aggregation**
*List all employees per department as a comma-separated string.*
```sql
SELECT DeptName, 
       STRING_AGG(FirstName, ', ') AS TeamMembers
FROM Employees E
JOIN Departments D ON E.DeptID = D.DeptID
GROUP BY DeptName;
```

#### **Scenario 10: Find Duplicates**
*Insert a duplicate email first, then find it.*
```sql
-- Create a duplicate scenario
INSERT INTO Employees (FirstName, LastName, DeptID, Email) 
VALUES ('John', 'Clone', 1, 'john@company.com');

-- Find duplicates
SELECT Email, COUNT(*) 
FROM Employees 
GROUP BY Email 
HAVING COUNT(*) > 1;
```

This setup provides a robust sandbox to test the vast majority of the 250 queries listed previously. For specialized queries (like `GEOGRAPHY` or `HIERARCHYID`), you would need specific column types, but this covers standard business logic.

<!-- examples:start -->
## More examples & practice

The note gives you the CompanyDB sandbox and ten starter scenarios. These examples run on that same data (the HR, Sales and Finance tables from the setup script) and add queries the note does not show: top row per group, a three-table sales report, counting direct reports, and a safe money transfer.

> [!IMPORTANT]
> These examples use the note's own CompanyDB column names (`EmpID`, `FirstName`, `DeptID`, `CustID`) so you can paste them straight into the sandbox. Results assume you only ran the setup script, not Scenario 10 (the duplicate "John Clone" row) or Scenario 7 (the transfer).

### Example 1 — Highest paid employee in each department
The note shows a self join and a rollup, but not "top one per group". `ROW_NUMBER()` with `PARTITION BY` is the standard answer.
```sql
USE CompanyDB;

SELECT DeptName, FirstName, Salary
FROM (
    SELECT d.DeptName, e.FirstName, e.Salary,
           ROW_NUMBER() OVER (PARTITION BY d.DeptID ORDER BY e.Salary DESC) AS rn
    FROM Employees e
    JOIN Departments d ON d.DeptID = e.DeptID
) ranked
WHERE rn = 1
ORDER BY DeptName;
```
| DeptName | FirstName | Salary |
|---|---|---|
| HR | Big | 200000.00 |
| IT | Sarah | 95000.00 |
| Sales | Jane | 85000.00 |

**Why it matters:** `PARTITION BY` restarts the numbering for every department, so `rn = 1` is the top earner of each one. Use `RANK()` instead if you want ties to all appear.

### Example 2 — Revenue per region across three tables
The sample data has `Customers`, `Orders` and `OrderDetails`. This query joins all three and uses `COUNT(DISTINCT ...)` so an order with many lines is not counted many times.
```sql
SELECT c.Region,
       COUNT(DISTINCT o.OrderID)  AS Orders,
       SUM(od.Qty * od.Price)     AS Revenue
FROM Customers c
JOIN Orders o         ON o.CustID  = c.CustID
JOIN OrderDetails od  ON od.OrderID = o.OrderID
GROUP BY c.Region
ORDER BY c.Region;
```
| Region | Orders | Revenue |
|---|---|---|
| East | 3 | 1250.00 |
| West | 1 | 150.00 |

East is 500 (Laptop) + 300 (2 x 150 Monitor) + 450 (Laptop). West is 5 x 30 for the Mouse.

**Why it matters:** When you join a parent to its child rows, parent-level counts get multiplied. `COUNT(DISTINCT ...)` is the quick guard.

### Example 3 — How many direct reports does each person have?
Scenario 1 lists each employee's manager. Turn it around to count the people under each manager, and keep people who manage nobody by starting from the manager side with a `LEFT JOIN`.
```sql
SELECT m.FirstName,
       COUNT(e.EmpID) AS DirectReports      -- COUNT(column) ignores the NULLs from the outer join
FROM Employees m
LEFT JOIN Employees e ON e.ManagerID = m.EmpID
GROUP BY m.EmpID, m.FirstName
ORDER BY DirectReports DESC, m.FirstName;
```
| FirstName | DirectReports |
|---|---|
| Big | 3 |
| Jane | 2 |
| Sarah | 1 |
| David | 0 |
| Emily | 0 |
| John | 0 |
| Mike | 0 |

> [!WARNING]
> `COUNT(*)` here would give 1 for people with no reports, because the outer join still returns one row for them. `COUNT(e.EmpID)` counts real matches only.

**Why it matters:** Choosing between `COUNT(*)` and `COUNT(column)` is the most common bug after a `LEFT JOIN`.

### Example 4 — A transfer that refuses to overdraw
Scenario 7 moves 100 between accounts, but it would happily make a balance negative and it has no error handling. Here it is as a stored procedure with a balance check, `TRY...CATCH` and `XACT_ABORT`.
```sql
CREATE OR ALTER PROCEDURE dbo.usp_Transfer
    @FromAcc INT, @ToAcc INT, @Amount DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;      -- any run-time error rolls back the whole transaction
    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE Accounts SET Balance = Balance - @Amount
        WHERE AccID = @FromAcc AND Balance >= @Amount;
        IF @@ROWCOUNT = 0 THROW 50001, 'Insufficient funds or unknown source account.', 1;

        UPDATE Accounts SET Balance = Balance + @Amount WHERE AccID = @ToAcc;
        IF @@ROWCOUNT = 0 THROW 50002, 'Unknown target account.', 1;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;              -- re-raise the original error to the caller
    END CATCH
END
GO

EXEC dbo.usp_Transfer @FromAcc = 1, @ToAcc = 2, @Amount = 100;   -- works
SELECT * FROM Accounts;
EXEC dbo.usp_Transfer @FromAcc = 1, @ToAcc = 2, @Amount = 5000;  -- fails
SELECT * FROM Accounts;                                           -- unchanged
```
After the first call:

| AccID | AccName | Balance |
|---|---|---|
| 1 | Checking | 900.00 |
| 2 | Savings | 5100.00 |

The second call stops with an error and the second `SELECT` shows the same balances.
```text
Msg 50001, Level 16, State 1, Procedure usp_Transfer
Insufficient funds or unknown source account.
```
**Why it matters:** Putting the check inside the `UPDATE ... WHERE Balance >= @Amount` makes it atomic. A separate `SELECT` first would let two sessions both pass the check.

### Practice
1. Count how many employees were hired in 2020 or later, per department name.
   **Answer:**
   ```sql
   SELECT d.DeptName, COUNT(*) AS Hired
   FROM Employees e JOIN Departments d ON d.DeptID = e.DeptID
   WHERE e.HireDate >= '2020-01-01'
   GROUP BY d.DeptName;
   -- IT 1 (Mike), Sales 2 (David, Emily)
   ```
2. List employees who earn more than the average salary of their own department.
   **Answer:**
   ```sql
   SELECT FirstName, DeptID, Salary
   FROM (SELECT FirstName, DeptID, Salary,
                AVG(Salary) OVER (PARTITION BY DeptID) AS DeptAvg
         FROM Employees) x
   WHERE Salary > DeptAvg;
   -- John (IT avg 88333.33), Sarah (IT), Jane (Sales avg 76666.67)
   ```
3. Show each customer's total order amount, including customers with no orders as 0.
   **Answer:** `SELECT c.CustName, ISNULL(SUM(o.Amount), 0) AS Total FROM Customers c LEFT JOIN Orders o ON o.CustID = c.CustID GROUP BY c.CustName;` gives Acme Corp 800.00, Globex 150.00, Soylent Corp 450.00 on the sample data (every customer has an order, so the `ISNULL` only matters once you add one without).
<!-- examples:end -->
