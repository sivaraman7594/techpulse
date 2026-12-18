<!-- part: Programming -->
# Views, Stored Procedures, Functions, Triggers and Error Handling
> Server-side code objects encapsulate logic and security, and each type has performance and correctness traits you must know before using it.

## Views
A **view** is a stored SELECT. It stores no data (unless indexed) and is expanded into the calling query during optimization, so the optimizer can push predicates through it.

```sql
CREATE VIEW sales.vOrderSummary
WITH SCHEMABINDING
AS
SELECT o.OrderId, c.FullName, o.OrderDate, o.Total
FROM dbo.[Order] AS o
JOIN dbo.Customer AS c ON c.CustomerId = o.CustomerId;
```

Uses: simplify complex joins, hide columns for security, provide a stable interface over changing tables. Notes:
- `ORDER BY` in a view is not allowed without TOP and does not guarantee output order.
- `SELECT *` in a view captures columns at creation; refresh with `sp_refreshview` or avoid.
- Nesting many views makes plans huge; flatten when performance suffers.
- An **indexed view** (`SCHEMABINDING` plus a unique clustered index) materializes the result and the engine maintains it on each write. Great for stable aggregates; costly for write-heavy tables, and has many restrictions (no outer joins, `COUNT_BIG(*)` required with GROUP BY).
- Updatable views allow DML if each change maps to one base table; `WITH CHECK OPTION` prevents rows leaving the view's filter.

## Stored procedures
A **stored procedure** is a named batch with parameters. Benefits: plan reuse, reduced network chatter, a permission boundary (grant EXECUTE without table access), and one place for logic. The cost is business logic living in the database.

```sql
CREATE OR ALTER PROCEDURE sales.usp_AddOrder
    @CustomerId int,
    @Total      decimal(12,2),
    @OrderId    int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    INSERT INTO dbo.[Order] (CustomerId, OrderDate, Total)
    VALUES (@CustomerId, SYSUTCDATETIME(), @Total);

    SET @OrderId = SCOPE_IDENTITY();
END;
```

Best practices:
- Begin with `SET NOCOUNT ON` to suppress "rows affected" messages.
- Use `SCOPE_IDENTITY()` or `OUTPUT`, not `@@IDENTITY` (which can return a trigger's identity).
- Schema-qualify objects (`dbo.[Order]`) for compile speed and plan reuse.
- Do not prefix with `sp_`: SQL Server checks master first for such names.
- Return data via result sets or OUTPUT parameters; the `RETURN` value is for status codes.
- Use `CREATE OR ALTER` for repeatable deployments.
- Avoid dynamic SQL with string concatenation; use `sp_executesql` with parameters.

```sql
DECLARE @sql nvarchar(max) = N'SELECT * FROM dbo.[Order] WHERE CustomerId = @c';
EXEC sys.sp_executesql @sql, N'@c int', @c = @CustomerId;
```

## User-defined functions
| Type | Returns | Performance note |
|---|---|---|
| Scalar | One value | Historically executed row by row; inlined from compat 150 when eligible |
| Inline table-valued (iTVF) | Table from a single SELECT | Expanded like a view with parameters; fastest |
| Multi-statement TVF (MSTVF) | Table built in a body | Opaque to the optimizer; fixed or interleaved estimates |

```sql
CREATE OR ALTER FUNCTION sales.fnCustomerOrders (@CustomerId int)
RETURNS TABLE
AS RETURN
(
    SELECT OrderId, OrderDate, Total FROM dbo.[Order] WHERE CustomerId = @CustomerId
);
```

Prefer inline TVFs, used with `CROSS APPLY`. Scalar UDFs used to block parallelism and run per row; inlining fixes many but not those with loops or certain constructs. Functions cannot modify data (apart from table variables) or use try/catch.

## Triggers
A **trigger** runs automatically on events.

| Type | Fires |
|---|---|
| AFTER (FOR) DML | After INSERT/UPDATE/DELETE succeeds, in the same transaction |
| INSTEAD OF | Replaces the DML (often on views) |
| DDL | On CREATE/ALTER/DROP, instance or database scope |
| LOGON | On login, can reject connections |

Triggers use the pseudo-tables **inserted** and **deleted**, which contain all affected rows. A trigger fires once per statement, not per row, so it must be set-based:

```sql
CREATE OR ALTER TRIGGER dbo.trg_Customer_Audit ON dbo.Customer
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.CustomerAudit (CustomerId, OldEmail, NewEmail, ChangedAt)
    SELECT d.CustomerId, d.Email, i.Email, SYSUTCDATETIME()
    FROM deleted AS d JOIN inserted AS i ON i.CustomerId = d.CustomerId
    WHERE d.Email <> i.Email;
END;
```

Cautions: triggers are hidden logic, extend the transaction (and its locks), can cascade, and a bug can break every writer. Prefer constraints, temporal tables or the `OUTPUT` clause when they suffice. Keep triggers short, and never assume one row.

## Error handling
Use `TRY...CATCH`. A runtime error of severity 11 and above inside TRY transfers control to CATCH.

```mermaid
flowchart TD
    A["BEGIN TRY"] --> B["Statements run"]
    B --> C{"Error?"}
    C -- "no" --> D["Continue after END CATCH"]
    C -- "yes" --> E["BEGIN CATCH"]
    E --> F{"XACT_STATE"}
    F -- "-1 uncommittable or 1 active" --> G["ROLLBACK"]
    F -- "0 no transaction" --> H["Skip rollback"]
    G --> I["THROW to caller or log"]
    H --> I
```

```sql
CREATE OR ALTER PROCEDURE dbo.usp_Transfer @From int, @To int, @Amt decimal(12,2)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRAN;
            UPDATE dbo.Account SET Balance -= @Amt WHERE AccountId = @From;
            UPDATE dbo.Account SET Balance += @Amt WHERE AccountId = @To;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;   -- rethrow original error
    END CATCH;
END;
```

Key facts:
- **`SET XACT_ABORT ON`** makes most runtime errors abort and roll back the whole transaction, and avoids leaving a transaction open when a client times out. Make it standard.
- **`THROW`** rethrows with original number, message and state; it needs a preceding semicolon. `THROW 50001, 'message', 1;` raises custom errors. Prefer it over `RAISERROR`.
- Error functions in CATCH: `ERROR_NUMBER()`, `ERROR_MESSAGE()`, `ERROR_SEVERITY()`, `ERROR_STATE()`, `ERROR_LINE()`, `ERROR_PROCEDURE()`.
- **`XACT_STATE()`**: 1 active and committable, 0 none, -1 doomed (only rollback allowed). With XACT_ABORT ON, transactions are often doomed.
- TRY/CATCH does not catch compile errors in the same scope, severity 20+ that kill the connection, or attention events (client cancel).
- Log errors to a table after rollback, otherwise the insert rolls back too (table variables survive rollback).

## Temporary objects in code
`#temp` tables have statistics and are good for intermediate results of any size; table variables lack column statistics (deferred compilation helps estimate counts) and suit small sets. Both live in tempdb.

## Common mistakes
- Multi-row DML with a trigger written for one row.
- `SELECT *` in views and procedures.
- Calling scalar functions in WHERE clauses on big tables.
- Concatenating user input into dynamic SQL (injection).
- TRY/CATCH that swallows errors without rethrow or logging.
- Forgetting to roll back in CATCH, leaving open transactions.
- `@@IDENTITY` where `SCOPE_IDENTITY()` is needed.

## Key points
- Views are expanded into queries; indexed views materialize results at write cost.
- Procedures give plan reuse, security boundaries and tidy logic; start with SET NOCOUNT ON and XACT_ABORT ON.
- Prefer inline table-valued functions; scalar and multi-statement functions can hurt estimates.
- Triggers are set-based, hidden and run inside the transaction; use sparingly.
- Use TRY/CATCH with XACT_STATE or @@TRANCOUNT checks, then ROLLBACK and THROW.
- THROW preserves the original error; RAISERROR is the legacy form.
- Parameterize dynamic SQL via sp_executesql.
- Use SCOPE_IDENTITY or OUTPUT for new keys.

## Quiz
Q: How many times does an AFTER UPDATE trigger fire for a statement updating 500 rows?
- [ ] 500 times
- [x] Once, with all 500 rows in inserted and deleted
- [ ] Never

Why: Triggers are per statement, so the code must handle multiple rows.

Q: What does SET XACT_ABORT ON do?
- [ ] Prevents all errors
- [x] Causes a runtime error to terminate and roll back the current transaction
- [ ] Disables transactions

Why: It makes error behaviour predictable and avoids stranded open transactions.

Q: Which function type is generally the best performing?
- [ ] Multi-statement table-valued function
- [x] Inline table-valued function
- [ ] Scalar function with loops

Why: Inline TVFs are expanded into the calling query, so the optimizer sees through them.

Q: In a CATCH block, what should you usually do first when a transaction is open?
- [ ] Ignore the error
- [x] Roll back (checking @@TRANCOUNT or XACT_STATE) and then rethrow or log
- [ ] Start another transaction

Why: Rolling back releases locks and avoids partial commits; THROW then surfaces the original error.
