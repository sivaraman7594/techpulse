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

**How it flows — calling a stored procedure with parameters**

```mermaid
flowchart LR
  A["App calls<br/>EXEC sales.usp_AddOrder @CustomerId = 7"]:::input --> B{"Plan cached for this procedure?"}:::logic
  B -->|no, first run| C["Compile once<br/>sniff @CustomerId and @Total"]:::step
  B -->|yes| D["Reuse cached plan<br/>no compile cost"]:::data
  C --> D
  D --> E["Run body<br/>SET NOCOUNT ON, INSERT"]:::step
  E --> F["SCOPE_IDENTITY<br/>new OrderId into OUTPUT parameter"]:::data
  F --> G["Caller reads @OrderId<br/>and status code"]:::output
  A -.->|string concatenation instead of parameters| W["SQL injection risk<br/>plan per distinct text"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The procedure is compiled once and its plan reused, results come back through OUTPUT parameters, and parameterized calls avoid injection and plan bloat.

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

**How it flows — how each function type is optimized**

```mermaid
flowchart TD
  A["Query calls a user-defined function"]:::input --> B{"Function type?"}:::logic
  B -->|inline TVF| C["Expanded into the outer query<br/>like a parameterized view"]:::data
  B -->|scalar UDF| D{"Inlineable and compat 150+?"}:::logic
  B -->|multi-statement TVF| E["Opaque black box<br/>fixed or interleaved row estimate"]:::warn
  D -->|yes| C
  D -->|no, loops or unsupported| F["Called once per row<br/>serial plan, hidden cost"]:::warn
  C --> G["Optimizer sees real tables<br/>seeks, parallelism, accurate estimates"]:::output
  E --> H["Often poor plans<br/>prefer rewriting as inline TVF"]:::step
  F --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Inline functions disappear into the calling query and get optimized with it; scalar and multi-statement ones can hide row-by-row work from the optimizer.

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

**How it flows — an AFTER UPDATE trigger inside the statement's transaction**

```mermaid
flowchart LR
  A["UPDATE dbo.Customer<br/>500 rows, new emails"]:::input --> B["Rows changed<br/>in same transaction"]:::step
  B --> C["Pseudo-tables built<br/>deleted = old rows, inserted = new rows"]:::data
  C --> D["Trigger fires once<br/>per statement, not per row"]:::logic
  D --> E["Set-based INSERT into CustomerAudit<br/>join inserted to deleted"]:::step
  E --> F{"Trigger error?"}:::logic
  F -->|no| G["COMMIT<br/>data change and audit rows together"]:::output
  F -->|yes| H["Whole statement rolls back<br/>every writer is affected"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The trigger runs inside the same transaction and sees every affected row at once, so it must be set-based; a failure undoes the original change too.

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

## Going deeper

### Cataloguing your code objects
The catalog views let you audit what exists, how it is defined and whether it is healthy:

```sql
SELECT o.type_desc, s.name AS [schema], o.name, m.is_schema_bound, m.uses_ansi_nulls,
       m.is_inlineable, m.inline_type, o.modify_date
FROM sys.objects AS o
JOIN sys.schemas AS s ON s.schema_id = o.schema_id
JOIN sys.sql_modules AS m ON m.object_id = o.object_id
WHERE o.type IN ('V','P','FN','IF','TF','TR')
ORDER BY o.type_desc, s.name, o.name;
```

```text
type_desc              schema  name              is_schema_bound  is_inlineable  inline_type
SQL_SCALAR_FUNCTION    sales   fnTaxRate         0                1              1
SQL_STORED_PROCEDURE   sales   usp_AddOrder      0                0              0
VIEW                   sales   vOrderSummary     1                0              0
```

Find dependencies before changing a column, and find broken ones afterwards:

```sql
SELECT referencing_schema_name, referencing_entity_name
FROM sys.dm_sql_referencing_entities('dbo.Customer', 'OBJECT');

SELECT OBJECT_NAME(referencing_id) AS obj, referenced_entity_name
FROM sys.sql_expression_dependencies
WHERE referenced_id IS NULL;   -- unresolved references (deferred name resolution)
```

Deferred name resolution lets a procedure compile even if a table does not yet exist; the error appears only at execution. That is why deployments need a smoke test and why `sp_refreshsqlmodule` exists for non-schema-bound objects after a base-table change.

### How procedures are compiled and cached
When a procedure first runs, SQL Server compiles it, caches one plan per set of plan-affecting SET options, and reuses it. Inspect the cache:

```sql
SELECT TOP (10) OBJECT_NAME(ps.object_id) AS proc_name, ps.execution_count,
       ps.total_elapsed_time / ps.execution_count / 1000 AS avg_ms,
       ps.total_logical_reads / ps.execution_count        AS avg_reads,
       ps.cached_time, ps.last_execution_time
FROM sys.dm_exec_procedure_stats AS ps
WHERE ps.database_id = DB_ID()
ORDER BY ps.total_worker_time DESC;
```

```text
proc_name       execution_count  avg_ms  avg_reads  cached_time
usp_AddOrder    1284330          1       14         2026-12-01 03:12
usp_Search      90412            84      61200      2026-12-17 22:40
```

Statement-level recompiles happen when statistics change enough or a temp table's cardinality moves past thresholds; they are normal, but a procedure creating temp tables **then** referencing them recompiles at least once (temp-table caching avoids the creation cost when the table is created and dropped with no DDL after the create). Things that defeat temp-table caching: `ALTER TABLE` on the temp table, named constraints, and `CREATE INDEX` after creation (put indexes in the `CREATE TABLE` statement).

`WITH RECOMPILE` on the procedure compiles per call and does not cache; `EXEC proc WITH RECOMPILE` does the same once. `WITH EXECUTE AS OWNER` combined with ownership chaining lets a procedure read tables the caller cannot.

### Dynamic SQL done right
```sql
CREATE OR ALTER PROCEDURE dbo.usp_SearchOrders
    @CustomerId int = NULL, @From date = NULL, @Sort sysname = N'OrderDate'
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @sql nvarchar(max) = N'SELECT OrderId, CustomerId, OrderDate, Total FROM dbo.[Order] WHERE 1 = 1';
    IF @CustomerId IS NOT NULL SET @sql += N' AND CustomerId = @CustomerId';
    IF @From       IS NOT NULL SET @sql += N' AND OrderDate >= @From';
    -- identifiers cannot be parameters: validate against the catalog, then QUOTENAME
    IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.[Order]') AND name = @Sort)
        THROW 50001, 'Invalid sort column', 1;
    SET @sql += N' ORDER BY ' + QUOTENAME(@Sort);
    EXEC sys.sp_executesql @sql, N'@CustomerId int, @From date', @CustomerId, @From;
END;
```

Each distinct SQL text gets its own plan, so a catch-all query becomes a handful of well-tuned plans instead of one bad compromise. Rules: values travel as parameters, identifiers go through `QUOTENAME` after validation, always declare `nvarchar` for the statement, and remember dynamic SQL runs in its own scope (it cannot see local variables or `#temp` tables created *inside* it after it ends; `#temp` tables created *outside* are visible inside). It also runs under the caller's permissions unless ownership chaining applies, since chaining breaks at dynamic SQL.

### Scalar UDF inlining: numbers and limits
A scalar UDF in a SELECT list over 1 million rows used to be invoked a million times, each call costing a context switch. Typical measurements: a trivial lookup function costing 0.2 seconds inline might take 15 to 40 seconds as a scalar UDF, and force a serial plan. With inlining (compat 150) the same logic is rewritten to a subquery or `OUTER APPLY` and the optimizer can parallelize.

Blockers: `WHILE` loops, references to table variables in some versions, `EXECUTE AS CALLER`-style signatures, time-sensitive intrinsics (`GETDATE`), `ROWCOUNT`-based logic, and nested functions that are themselves not inlineable. Others: the function must not call sequences or be used in a `CHECK` constraint with certain features, and the inlining depth is capped. Verify with `sys.sql_modules.is_inlineable`, and see the `ContainsInlineScalarTsqlUdfs` attribute in the plan XML. An opt-out per function is `WITH INLINE = OFF`; per database `TSQL_SCALAR_UDF_INLINING = OFF`.

Gotcha: inlining can change timing of side effects and error behavior (a division by zero that used to happen in the function may now be reordered). Test calculations that rely on a row being filtered before the function runs. Also, a function that sits in a computed column used in an index must be deterministic and schema-bound.

### Multi-statement TVF versus inline
```sql
-- MSTVF: estimate is fixed at 100 rows (1 before 2014) unless interleaved execution applies
CREATE FUNCTION dbo.fnOrdersMs (@c int) RETURNS @t TABLE (OrderId int, Total money)
AS BEGIN INSERT @t SELECT OrderId, Total FROM dbo.[Order] WHERE CustomerId = @c; RETURN; END;
```
Interleaved execution (140+) pauses optimization, runs the MSTVF, and uses the actual row count for the rest of the plan, but only for `SELECT` (read-only) statements and not when the function is on the inner side of a correlated `APPLY` per row. Rewrite as an inline TVF anyway: it benefits from index seeks, statistics and predicate pushdown, which an MSTVF's materialized table never gets.

### Triggers: details that bite
- `UPDATE(col)` and `COLUMNS_UPDATED()` tell whether a column was *named* in the SET list, not whether it changed; compare `inserted` to `deleted` for real changes.
- Trigger recursion: `RECURSIVE_TRIGGERS` is off by default, but *nested* triggers (one trigger firing another table's) is on, up to 32 levels.
- `AFTER` triggers see the data already modified, so `ROLLBACK` there undoes the statement; INSTEAD OF triggers must do the work themselves.
- `SCOPE_IDENTITY()` in the caller does not see identities inserted inside a trigger, while `@@IDENTITY` does, the classic bug.
- A table with `OUTPUT` (without `INTO`) in DML cannot have enabled triggers; use `OUTPUT ... INTO` instead.
- To see triggers: `SELECT name, is_disabled, is_instead_of_trigger FROM sys.triggers WHERE parent_id = OBJECT_ID('dbo.Customer')`.
- Order: `sp_settriggerorder` fixes only first and last for AFTER triggers on the same event.

### Error handling edge cases with output
```sql
BEGIN TRY
    SELECT 1 / 0;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS num, ERROR_SEVERITY() AS sev, ERROR_STATE() AS st,
           ERROR_PROCEDURE() AS proc_name, ERROR_LINE() AS line, ERROR_MESSAGE() AS msg;
END CATCH;
```

```text
num  sev  st  proc_name  line  msg
8134 16   1   NULL       2     Divide by zero error encountered.
```

Differences from the legacy form: `RAISERROR` with severity below 11 is only a message, `RAISERROR` supports printf-style `%s` and `WITH NOWAIT` (instant progress messages), and `THROW` always has severity 16 and terminates the batch when outside a TRY. `THROW` also adds no `WITH LOG`; use `RAISERROR ... WITH LOG` or `xp_logevent` to write to the error log. In a nested call chain, an inner `THROW;` rethrows to the outer CATCH, which is how you propagate; wrapping with a new `THROW 50000, ...` loses the original number.

```mermaid
sequenceDiagram
    participant A as App
    participant P1 as Outer proc
    participant P2 as Inner proc
    A->>P1: EXEC
    P1->>P2: EXEC inside TRY
    P2-->>P1: Error 547 raised
    P1->>P1: CATCH rolls back
    P1-->>A: THROW rethrows 547 unchanged
```

### Version notes
- **2016 SP1**: `CREATE OR ALTER`, `DROP IF EXISTS`, `STRING_SPLIT`.
- **2017**: `STRING_AGG`, graph tables, `TRIM`, `CONCAT_WS`; interleaved MSTVF.
- **2019**: scalar UDF inlining, `OPTIMIZE_FOR_SEQUENTIAL_KEY`, `UTF-8` collations.
- **2022**: `GREATEST` and `LEAST`, `DATE_BUCKET`, `GENERATE_SERIES`, `IS [NOT] DISTINCT FROM`, `STRING_SPLIT` with an ordinal; ledger tables.
- **2025**: regular expressions (`REGEXP_LIKE` and friends), `JSON` type functions, external REST calls via `sp_invoke_external_rest_endpoint` (also Azure SQL), and vector functions.

### Senior interview angles
1. "Why did my view with `SELECT *` return the old columns?" Metadata is captured at creation; run `sp_refreshview` or use `ALTER VIEW`.
2. "Inline TVF versus view?" Equivalent plans, but the TVF takes parameters; a parameterized view is an iTVF.
3. "When is a trigger acceptable?" Cross-cutting audit when you cannot change writers, DDL auditing, and enforcing rules constraints cannot express.
4. "Why does `SET XACT_ABORT OFF` plus a client timeout leave locks?" The client's attention event stops the batch but not the open transaction, so the locks stay until the connection is closed or reset.
5. "Can a function modify tables?" Not permanent ones; only table variables local to it. Procedures are for side effects.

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

Q: In dynamic SQL, which part of the statement cannot be passed as a parameter to sp_executesql?
- [ ] A filter value such as a customer id
- [x] An object or column name used as an identifier
- [ ] A date literal

Why: Identifiers are part of the statement text, so validate them against the catalog and wrap them with QUOTENAME.

Q: A scalar function used in a SELECT list over a large table makes the plan serial and slow in compatibility level 140. What is the most direct fix on 2019 and later?
- [ ] Add NOLOCK
- [x] Use compatibility level 150 so scalar UDF inlining can apply, or rewrite it as an inline table-valued function
- [ ] Convert it to a multi-statement TVF

Why: Inlining turns an eligible scalar UDF into relational expressions the optimizer can parallelize; an iTVF achieves the same by hand.
