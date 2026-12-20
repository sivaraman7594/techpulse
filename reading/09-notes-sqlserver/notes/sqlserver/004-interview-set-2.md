<!-- part: Interview Q&A -->
# Interview set 2
> From your notes · Sql server · updated 11 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Eleven high-frequency SQL Server topics, each with explanation, real-time scenario and sample query. Joins, indexes and transactions come up most.

```mermaid
flowchart LR
    A["Interview set 2"] --> B["Joins"]
    A --> C["Indexes"]
    A --> D["Procedures vs functions"]
    A --> E["Triggers"]
    A --> F["Transactions and ACID"]
    A --> G["Ranking and CTE"]
    A --> H["DBA concepts"]
    A --> I["NULL handling"]
    A --> J["Views"]
    A --> K["Error handling"]
    A --> L["Normalization"]
```

### Key points
- **LEFT JOIN** - list all rows from the left, NULL where nothing matches (e.g. absent employees).
- **Clustered index** - defines physical order; one per table.
- **Non-clustered index** - separate structure with row pointers; many allowed.
- **Procedure vs function** - procedures can modify data; functions must be side-effect free.
- **Triggers** - AFTER or INSTEAD OF, reading inserted/deleted pseudo-tables.
- **ACID** - the four guarantees of a reliable transaction.
- **ROW_NUMBER / RANK / DENSE_RANK** - ranking variants; CTEs make them readable.
- **NULL** - comparisons need IS NULL; use ISNULL or COALESCE.
- **TRY...CATCH** - structured error handling in T-SQL.
- **Normal forms** - 1NF atomic values, 2NF no partial dependency, 3NF no transitive dependency.

### Quick example
```sql
SELECT Name, Salary,
       ROW_NUMBER() OVER (ORDER BY Salary DESC) AS rn,
       RANK()       OVER (ORDER BY Salary DESC) AS rk,
       DENSE_RANK() OVER (ORDER BY Salary DESC) AS drk
FROM Employees;
-- Name  Salary  rn  rk  drk
-- A     90000   1   1   1
-- B     90000   2   1   1
-- C     80000   3   3   2
```

> [!TIP]
> Never compare with `= NULL`; it returns no rows. Use `IS NULL`, and mention three-valued logic to stand out.
<!-- visual:end -->

Because SQL Server is a vast ecosystem, providing "all possible questions" in a single response is impossible. However, I have compiled the **most essential, high-frequency questions** that cover the entire spectrum: from Basic T-SQL to Advanced Administration and Performance Tuning.

Here is a comprehensive guide structured by topic.

---

### Topic 1: Joins (The Foundation)

#### 1. What is the difference between INNER JOIN, LEFT JOIN, RIGHT JOIN, and FULL JOIN?

**Explanation:**
*   **INNER JOIN:** Returns rows when there is a match in **both** tables.
*   **LEFT JOIN:** Returns all rows from the left table, and matched rows from the right table (NULL if no match).
*   **RIGHT JOIN:** Returns all rows from the right table, and matched rows from the left table.
*   **FULL JOIN:** Returns rows when there is a match in **either** table (returns NULLs for non-matching sides).

**Real-Time Scenario:**
You have an `Employees` table and an `Attendance` table. You want a report of all employees and their login times.
*   Use **INNER JOIN** to see only employees who logged in today.
*   Use **LEFT JOIN** to see **all** employees, showing NULL for those who haven't logged in (absent).

**Sample Query:**
```sql
-- Scenario: List all Employees and their Department names.
-- If an employee has no department, show 'No Dept'.

SELECT 
    E.EmployeeName, 
    ISNULL(D.DepartmentName, 'No Dept') AS Department
FROM Employees E
LEFT JOIN Departments D ON E.DeptID = D.DeptID;
```

---

### Topic 2: Indexes (Performance Tuning)

#### 2. What is the difference between a Clustered and a Non-Clustered Index?

**Explanation:**
*   **Clustered Index:** Defines the physical order of the data on the disk. A table can have **only one** clustered index (usually the Primary Key). It is like a dictionary (sorted by words).
*   **Non-Clustered Index:** A separate structure from the data table. It stores pointers (keys) to the actual data rows. A table can have **multiple** non-clustered indexes. It is like the index at the back of a book (you look up a topic, it gives you the page number).

**Real-Time Scenario:**
*   **Clustered:** An `Orders` table where you frequently query ranges of dates (e.g., "Show orders from Jan to March"). Since the data is physically sorted by date, retrieval is fast.
*   **Non-Clustered:** An `Employees` table where you frequently search by `LastName`, but the table is physically sorted by `EmployeeID`. You create a non-clustered index on `LastName` for fast lookups.

**Sample Query:**
```sql
-- Create a Clustered Index on OrderDate
CREATE CLUSTERED INDEX IX_Orders_OrderDate 
ON Orders(OrderDate);

-- Create a Non-Clustered Index on Employee LastName
CREATE NONCLUSTERED INDEX IX_Employees_LastName 
ON Employees(LastName);
```

---

### Topic 3: Stored Procedures vs. Functions

#### 3. What are the key differences between a Stored Procedure and a User-Defined Function (UDF)?

**Explanation:**
| Feature | Stored Procedure | User-Defined Function |
| :--- | :--- | :--- |
| **Return** | Can return `int` status, data sets, or nothing. | Must return a value (Scalar or Table). |
| **DML Operations** | Can perform INSERT, UPDATE, DELETE. | **Cannot** modify database data. |
| **Usage** | Executed using `EXEC`. | Can be used inside `SELECT` or `WHERE` clauses. |
| **Parameters** | Supports Input and **Output** parameters. | Only supports Input parameters. |

**Real-Time Scenario:**
*   **Stored Procedure:** Use for an "Add to Cart" action. It involves inserting data, checking stock, and returning a success/failure message.
*   **Function:** Use to calculate the "Age" of a user based on their BirthDate. You can use this inside a `SELECT UserName, dbo.CalculateAge(BirthDate) FROM Users`.

**Sample Query (Stored Procedure):**
```sql
CREATE PROCEDURE usp_GetEmployeeByDepartment
    @DeptID INT
AS
BEGIN
    SELECT * FROM Employees WHERE DeptID = @DeptID;
END;

-- Execution
EXEC usp_GetEmployeeByDepartment @DeptID = 10;
```

---

### Topic 4: Triggers

#### 4. What is a Trigger? Explain the `INSERTED` and `DELETED` magic tables.

**Explanation:**
A Trigger is a special stored procedure that runs automatically in response to events (INSERT, UPDATE, DELETE). SQL Server creates two temporary tables during execution:
*   **INSERTED:** Contains the new rows (after INSERT or UPDATE).
*   **DELETED:** Contains the old rows (after DELETE or UPDATE).

**Real-Time Scenario:**
**Audit Logging.** You need to track every time an Employee's Salary is changed. You create a trigger on the `Employees` table. Whenever an UPDATE happens, you compare the old salary (`DELETED`) with the new salary (`INSERTED`) and log the difference into an `AuditLog` table.

**Sample Query:**
```sql
CREATE TRIGGER trg_AuditSalaryChange
ON Employees
AFTER UPDATE
AS
BEGIN
    -- Check if Salary was actually changed
    IF UPDATE(Salary)
    BEGIN
        INSERT INTO AuditLog(EmployeeID, OldSalary, NewSalary, ChangeDate)
        SELECT 
            d.EmployeeID, 
            d.Salary, 
            i.Salary, 
            GETDATE()
        FROM INSERTED i
        INNER JOIN DELETED d ON i.EmployeeID = d.EmployeeID;
    END
END;
```

---

### Topic 5: Transactions & ACID Properties

#### 5. Explain ACID properties and how to handle errors in a Transaction.

**Explanation:**
*   **Atomicity:** All or nothing (either all queries run, or none do).
*   **Consistency:** Data must remain valid state-to-state.
*   **Isolation:** Transactions don't interfere with each other.
*   **Durability:** Once committed, data is saved even if power fails.

**Real-Time Scenario:**
**Bank Money Transfer.** Transferring $100 from Account A to Account B involves two steps:
1. Debit $100 from A.
2. Credit $100 to B.
If step 2 fails, step 1 must be undone (Rollback), or money is lost.

**Sample Query:**
```sql
BEGIN TRY
    BEGIN TRANSACTION;
    
    UPDATE Accounts SET Balance = Balance - 100 WHERE AccID = 1;
    UPDATE Accounts SET Balance = Balance + 100 WHERE AccID = 2;
    
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    -- If any error occurs, undo everything
    ROLLBACK TRANSACTION;
    PRINT 'Transfer Failed';
END CATCH
```

---

### Topic 6: Advanced Query Techniques (Ranking & CTE)

#### 6. What is the difference between ROW_NUMBER(), RANK(), and DENSE_RANK()?

**Explanation:**
*   **ROW_NUMBER():** Assigns a unique sequential number (1, 2, 3, 4). Ties are broken arbitrarily.
*   **RANK():** Assigns the same rank to ties, but skips the next rank (1, 2, 2, 4).
*   **DENSE_RANK():** Assigns the same rank to ties, but does **not** skip the next rank (1, 2, 2, 3).

**Real-Time Scenario:**
You are generating a leaderboard for a competitive exam.
*   If two students score the same top mark, they both get Rank 1.
*   The next student gets Rank 2 (Dense Rank) or Rank 3 (Rank).

**Sample Query:**
```sql
SELECT 
    StudentName, 
    Marks,
    ROW_NUMBER() OVER (ORDER BY Marks DESC) as RowNum,
    RANK() OVER (ORDER BY Marks DESC) as Rank_Val,
    DENSE_RANK() OVER (ORDER BY Marks DESC) as DenseRank_Val
FROM Students;
```

#### 7. What is a CTE (Common Table Expression)?

**Explanation:**
A CTE is a temporary result set that you can reference within a SELECT, INSERT, UPDATE, or DELETE statement. It makes complex queries more readable than using subqueries.

**Real-Time Scenario:**
**Recursive Hierarchy.** You need to display an organizational chart showing a Manager and all their subordinates (nested levels). A Recursive CTE is the standard solution for this.

**Sample Query:**
```sql
WITH EmployeeCTE AS (
    -- Anchor Member: Top level boss
    SELECT EmployeeID, ManagerID, EmployeeName, 1 AS Level
    FROM Employees 
    WHERE ManagerID IS NULL
    
    UNION ALL
    
    -- Recursive Member: Find employees of the previous level
    SELECT e.EmployeeID, e.ManagerID, e.EmployeeName, c.Level + 1
    FROM Employees e
    INNER JOIN EmployeeCTE c ON e.ManagerID = c.EmployeeID
)
SELECT * FROM EmployeeCTE;
```

---

### Topic 7: SQL Administration (DBA Concepts)

#### 8. What are the different Recovery Models in SQL Server?

**Explanation:**
*   **Simple:** Transaction logs are truncated automatically. No point-in-time recovery. Good for Dev/Test environments.
*   **Full:** All transactions are logged. Allows point-in-time recovery. Requires regular Log Backups. Standard for Production.
*   **Bulk-Logged:** Minimal logging for bulk operations (like `SELECT INTO`). Saves space but limits point-in-time recovery.

**Real-Time Scenario:**
A production database crashed at 2:00 PM. The last full backup was at midnight.
*   If using **Simple** mode: You can only restore up to midnight. You lose 14 hours of data.
*   If using **Full** mode: You restore the midnight backup, then apply Transaction Log backups up to 1:59 PM. You lose zero data.

**Sample Query:**
```sql
-- Check current recovery model
SELECT name, recovery_model_desc 
FROM sys.databases;

-- Set to Full Recovery
ALTER DATABASE MyDatabase SET RECOVERY FULL;
```

#### 9. What is the difference between DELETE and TRUNCATE?

**Explanation:**
| Feature | DELETE | TRUNCATE |
| :--- | :--- | :--- |
| **Logging** | Logs every row deletion. | Logs only page deallocations. |
| **Speed** | Slower (especially for large tables). | Very fast. |
| **WHERE** | Can use a WHERE clause. | Cannot use WHERE (removes all rows). |
| **Identity** | Does not reset Identity seed. | Resets Identity seed to seed value. |
| **Trigger** | Fires triggers. | Does **not** fire triggers. |
| **Rollback** | Can be rolled back. | Can be rolled back (if inside transaction). |

**Sample Query:**
```sql
-- Delete specific records (Slower, logged fully)
DELETE FROM Orders WHERE OrderDate < '2020-01-01';

-- Remove all records (Fast, resets Identity)
TRUNCATE TABLE Orders;
```

---

### Topic 8: Handling NULLs

#### 10. What is the difference between `ISNULL` and `COALESCE`?

**Explanation:**
*   **ISNULL:** Replaces NULL with a specified value. It is SQL Server specific. It takes exactly 2 parameters.
*   **COALESCE:** Returns the first non-null value in a list. It is ANSI SQL standard. It can take multiple parameters.

**Real-Time Scenario:**
You are generating a contact list. You have `HomePhone`, `MobilePhone`, and `WorkPhone`. You want to display the first available number.

**Sample Query:**
```sql
SELECT 
    Name,
    -- ISNULL: If Mobile is null, show 'N/A'
    ISNULL(MobilePhone, 'N/A') AS ContactNumber,
    
    -- COALESCE: Return first non-null phone
    COALESCE(HomePhone, MobilePhone, WorkPhone, 'No Phone') AS PrimaryContact
FROM Contacts;
```

---

### Topic 9: Views

#### 11. What is the difference between a Standard View and an Indexed View (Materialized View)?

**Explanation:**
*   **Standard View:** A virtual table. The query runs at runtime. It does not store data.
*   **Indexed View:** A view with a unique clustered index created on it. The data is physically stored (materialized) on disk. It improves performance for heavy aggregations.

**Real-Time Scenario:**
You have a complex report that sums up sales from 5 joined tables.
*   **Standard View:** Every time you run the report, it joins 5 tables (can be slow).
*   **Indexed View:** SQL Server pre-calculates and stores the result. When the underlying tables change, the view updates automatically. The report becomes instant.

**Sample Query:**
```sql
-- Standard View
CREATE VIEW vw_SalesSummary AS
SELECT CustomerID, SUM(Amount) as TotalSpent
FROM Sales GROUP BY CustomerID;

-- Indexed View (Requires SCHEMABINDING)
CREATE VIEW vw_SalesSummary_Indexed WITH SCHEMABINDING AS
SELECT CustomerID, SUM(Amount) as TotalSpent
FROM dbo.Sales GROUP BY CustomerID;

CREATE UNIQUE CLUSTERED INDEX IX_SalesView 
ON vw_SalesSummary_Indexed(CustomerID);
```

---

### Topic 10: Error Handling

#### 12. How do you handle errors in SQL Server?

**Explanation:**
Modern SQL Server uses `TRY...CATCH` blocks. The `THROW` command is preferred over `RAISERROR` in newer versions because it preserves the exact error line number and does not require pre-defined error IDs.

**Real-Time Scenario:**
You have a script that divides two numbers. If the divisor is zero, you want to catch the error and log it instead of crashing the batch.

**Sample Query:**
```sql
BEGIN TRY
    DECLARE @Result INT;
    SET @Result = 10 / 0; -- Division by zero error
END TRY
BEGIN CATCH
    PRINT 'An error occurred: ' + ERROR_MESSAGE();
    PRINT 'Error Severity: ' + CAST(ERROR_SEVERITY() AS VARCHAR);
    
    -- Re-throw the error to the application
    THROW; 
END CATCH
```

---

### Topic 11: Normalization

#### 13. Explain 1NF, 2NF, and 3NF.

**Explanation:**
*   **1NF (First Normal Form):** Data is atomic (no repeating groups or arrays). Each cell contains a single value.
*   **2NF (Second Normal Form):** Meets 1NF. All non-key attributes are fully dependent on the **entire** primary key (no partial dependency).
*   **3NF (Third Normal Form):** Meets 2NF. No transitive dependencies (non-key attributes depend only on the Primary Key, not on other non-key attributes).

**Real-Time Scenario:**
**Raw Data (Not Normalized):**
`StudentID, StudentName, Course1, Course2, InstructorName`
*(Violates 1NF: multiple courses in one row. Violates 3NF: InstructorName depends on Course, not StudentID).*

**Normalized Solution:**
1.  `Students` (StudentID, Name) - 3NF
2.  `Courses` (CourseID, CourseName, InstructorID) - 3NF
3.  `Enrollments` (StudentID, CourseID) - Junction table.

---

### Summary Checklist for Interviews
To ensure you have covered the "Complete" syllabus, ensure you are comfortable with:
1.  **DDL/DML:** Create, Alter, Drop, Insert, Update, Delete.
2.  **Joins:** Inner, Left, Right, Full, Cross.
3.  **Clauses:** Where, Group By, Having, Order By.
4.  **Functions:** String, Date, Aggregate (SUM, COUNT), Window (ROW_NUMBER).
5.  **Objects:** Tables, Views, Stored Procedures, Functions, Triggers, Indexes.
6.  **Administration:** Backups, Recovery Models, User Permissions, Logins vs Users.
7.  **Optimization:** Execution Plans, Seek vs Scan.
