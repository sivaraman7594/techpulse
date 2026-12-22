<!-- part: Operations -->
# Security: Principals, Permissions, RLS, Encryption, Auditing and SQL Injection
> Secure SQL Server by layering authentication, least-privilege authorization, data-level controls, encryption and auditing, and by writing code that cannot be injected.

## Authentication and principals
Security begins with **who you are**.
- **Windows / Active Directory authentication** (Kerberos or NTLM) is preferred on-premises: central policy, no passwords stored in SQL Server.
- **SQL authentication**: usernames and passwords stored in master; needed for some apps, so enforce complexity and rotate.
- **Microsoft Entra ID** (formerly Azure AD) authentication: for Azure SQL and, from SQL Server 2022, on-premises via Azure Arc. Supports MFA, managed identities and service principals, which let apps connect without passwords.

Principal levels:

| Level | Principals |
|---|---|
| Server | Login (Windows/SQL/Entra), server role |
| Database | User, database role, application role |

A **login** gets you into the instance; a **user** maps a login to a database. Prefer **contained database users** (`CREATE USER ... WITH PASSWORD` or `FROM EXTERNAL PROVIDER`) which authenticate at the database level and move with the database, avoiding orphaned users.

```sql
CREATE LOGIN app_login WITH PASSWORD = 'S3cure!Passphrase#2026';
USE Shop;
CREATE USER app_user FOR LOGIN app_login;
```

## Authorization: least privilege
Permissions follow **GRANT**, **DENY** and **REVOKE** on securables (server, database, schema, object, column). DENY overrides GRANT. Ownership chaining lets a procedure access underlying tables without the caller having table rights when owners match, which is the basis of the "grant EXECUTE on procedures only" pattern.

```mermaid
flowchart TD
    U["User app_user"] --> R["Database role app_readwrite"]
    R --> S["Schema sales: SELECT, INSERT, UPDATE"]
    R --> P["Procedure dbo.usp_AddOrder: EXECUTE"]
    U -.-> X["DENY on dbo.Salary column"]
```

**How it flows — how a permission check is decided**

```mermaid
flowchart TD
  A["Request<br/>SELECT on dbo.Employee"]:::input --> B{"Member of sysadmin?"}:::logic
  B -->|yes| C["Allowed<br/>all checks bypassed"]:::output
  B -->|no| D["Collect permissions<br/>user plus all roles"]:::step
  D --> E{"Any DENY<br/>at column, object or schema?"}:::logic
  E -->|yes| F["Denied<br/>DENY overrides GRANT"]:::warn
  E -->|no| G{"Any GRANT in scope?"}:::logic
  G -->|yes| H["Allowed<br/>query runs"]:::output
  G -->|no| I["Denied<br/>no implicit access"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Permissions from every role are merged, then any DENY wins, otherwise a matching GRANT allows access. Sysadmin skips the whole process. The one documented exception is a column GRANT over a table DENY.

```sql
CREATE ROLE app_readonly;
GRANT SELECT ON SCHEMA::sales TO app_readonly;
ALTER ROLE app_readonly ADD MEMBER app_user;
DENY SELECT ON dbo.Employee (Salary) TO app_readonly;
```

Fixed roles to know: `sysadmin` (everything; keep to a minimum), `securityadmin`, `db_owner`, `db_datareader`, `db_datawriter`. SQL Server 2022 introduced granular fixed server roles such as `##MS_ServerStateReader##` and `##MS_DatabaseManager##` for monitoring and tasks without sysadmin. Practices: use groups (AD groups mapped to roles), never use `sa` for applications, disable `sa` or rename and secure it, avoid `db_owner` for apps, and review permissions regularly with `sys.fn_my_permissions` and `sys.database_permissions`. `EXECUTE AS` and signed modules enable controlled elevation.

## Row-level security
**Row-Level Security (RLS)** filters or blocks rows per user using an inline table-valued function and a security policy, enforced inside the engine so every query path respects it.

```sql
CREATE FUNCTION sec.fn_TenantFilter (@TenantId int)
RETURNS TABLE WITH SCHEMABINDING
AS RETURN SELECT 1 AS ok
   WHERE @TenantId = CAST(SESSION_CONTEXT(N'TenantId') AS int);

CREATE SECURITY POLICY sec.TenantPolicy
ADD FILTER PREDICATE sec.fn_TenantFilter(TenantId) ON dbo.Invoice,
ADD BLOCK  PREDICATE sec.fn_TenantFilter(TenantId) ON dbo.Invoice AFTER INSERT
WITH (STATE = ON);

EXEC sp_set_session_context @key = N'TenantId', @value = 42, @read_only = 1;
```

**How it flows — row-level security**

```mermaid
flowchart LR
  A["App connects<br/>pooled connection"]:::input --> B["sp_set_session_context<br/>TenantId = 42, read_only"]:::step
  B --> C["Query<br/>SELECT FROM dbo.Invoice"]:::input
  C --> D["Security policy<br/>inlines predicate function"]:::logic
  D --> E["Filter predicate<br/>TenantId = SESSION_CONTEXT"]:::logic
  E --> F["Index seek on TenantId<br/>only tenant 42 rows"]:::data
  F --> G["Result<br/>other tenants invisible"]:::output
  C -->|INSERT or UPDATE| H{"Block predicate<br/>passes?"}:::logic
  H -->|no| I["Write rejected<br/>error raised"]:::warn
  H -->|yes| F
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The app sets the tenant once per connection, and the engine adds the predicate to every query plan. Reads silently drop other rows, while writes that violate the block predicate fail.

Filter predicates silently remove rows from reads; block predicates stop writes violating the rule. Keep predicate functions simple (they run per row) and index the filtering column. Beware side-channel inference through error messages or crafted queries; RLS is not a defense against users with high privileges. **Dynamic data masking** (DDM) obfuscates values in results (`email()`, `partial()`) but is a presentation aid, not strong security; users with `UNMASK` or inference queries can still see data.

## Encryption
```mermaid
flowchart LR
    A["Client"] -- "TLS in transit" --> B["SQL Server"]
    B --> C["Always Encrypted columns: ciphertext in engine"]
    B --> D["TDE: files and backups encrypted at rest"]
```

| Feature | Protects | Notes |
|---|---|---|
| TLS (Force Encryption, Encrypt=True) | Data in transit | SQL Server 2025 and recent drivers default to strict, mandatory encryption; configure trusted certificates |
| **TDE** | Data and log files, backups at rest | Transparent; protects against stolen media; enabled by default in Azure SQL Database; key hierarchy from certificate to database encryption key |
| Backup encryption | Backups | Certificate or asymmetric key |
| Column-level (cell) encryption | Specific columns | Functions like `ENCRYPTBYKEY`; app-visible keys in database |
| **Always Encrypted** | Sensitive columns from the DBA and server | Client driver encrypts and decrypts; keys never reach the engine |

**TDE** does not protect against an authorized user querying data or against SQL injection: it is encryption at rest only. Back up the TDE certificate and private key; without them restore fails.

**Always Encrypted** uses a **column master key** (in Azure Key Vault, Windows certificate store, or HSM) protecting **column encryption keys**. *Deterministic* encryption allows equality lookups, joins and grouping but leaks patterns; *randomized* is stronger and permits no computation. **Always Encrypted with secure enclaves** (VBS or SGX) enables in-enclave range comparisons, `LIKE` and in-place encryption. Connection strings need `Column Encryption Setting=Enabled`, and the app must pass parameters with exact types.

SQL Server **ledger** tables provide tamper-evident history with cryptographic proofs, helpful for audits.

## Auditing
**SQL Server Audit** records events to a file, the Windows log, or Azure Blob (Azure SQL Auditing writes to storage, Log Analytics or Event Hubs). A server audit holds a target, and audit specifications define what: server-level (logins, role changes) and database-level (`SELECT` on a table by a group, schema changes).

```sql
CREATE SERVER AUDIT SecAudit TO FILE (FILEPATH = N'D:\Audit\');
ALTER SERVER AUDIT SecAudit WITH (STATE = ON);

CREATE DATABASE AUDIT SPECIFICATION AuditEmployee
FOR SERVER AUDIT SecAudit
ADD (SELECT, UPDATE ON OBJECT::dbo.Employee BY public)
WITH (STATE = ON);
```

Additional tools: **Microsoft Defender for SQL** (vulnerability assessment, threat detection), **data discovery and classification** with sensitivity labels, `sys.fn_get_audit_file` for reading logs, and login failures in the error log. Audit only what you need and protect the audit store from the people being audited.

## SQL injection
Injection occurs when untrusted input becomes part of the SQL text. The attacker can read or alter data or run commands.

```sql
-- Vulnerable
SET @sql = N'SELECT * FROM dbo.Customer WHERE Email = ''' + @email + N'''';
EXEC (@sql);

-- Safe: parameters
EXEC sys.sp_executesql
     N'SELECT CustomerId, FullName FROM dbo.Customer WHERE Email = @e',
     N'@e nvarchar(256)', @e = @email;
```

**How it flows — vulnerable versus parameterized query**

```mermaid
flowchart LR
  A["User input<br/>x' OR 1=1 --"]:::input --> B{"How is SQL built?"}:::logic
  B -->|concatenation| C["Input becomes SQL text<br/>WHERE Email = 'x' OR 1=1"]:::warn
  C --> D["All rows returned<br/>or data altered"]:::warn
  B -->|sp_executesql parameter| E["Query text fixed<br/>@e is a typed value"]:::step
  E --> F["Plan compiled once<br/>input stays data"]:::data
  F --> G["Zero matching rows<br/>no injection"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
With concatenation the attacker's text is parsed as code. With a parameter the statement is fixed before the input arrives, so it can only ever be a value.

Defenses:
- **Parameterize everything** in the app (ADO.NET `SqlParameter`, pyodbc `?` placeholders, ORMs) and in dynamic SQL via `sp_executesql`.
- Identifiers and sort columns cannot be parameters: validate against an allow-list or build with `QUOTENAME()`.
- Run apps with a least-privileged account, no `sysadmin`, and disable `xp_cmdshell` and unused features (reduce the surface area).
- Validate input, and hide error details from end users.
- Stored procedures help only if they themselves avoid concatenation.

## Hardening checklist
Patch promptly; limit network exposure (firewall, private endpoints in Azure); change default ports only as obscurity, not as protection; disable `sa` or use a long random password; encrypt connections; separate duties; use managed identities; enable auditing and alerts for failed logins and permission changes; and review `TRUSTWORTHY` databases, `CLR`, linked servers and `xp_cmdshell`.

## Common mistakes
- Applications connecting as `sa` or `db_owner`.
- Treating TDE or masking as access control.
- String-concatenated dynamic SQL.
- Forgetting to back up the TDE certificate.
- Orphaned users after restores.
- Granting permissions to individual users rather than roles.

## Going deeper

### Seeing effective permissions
Permissions combine from many roles, so verify what a principal can actually do rather than reading role membership.

```sql
EXECUTE AS USER = 'app_user';
SELECT permission_name FROM sys.fn_my_permissions('dbo.Employee', 'OBJECT');
SELECT HAS_PERMS_BY_NAME('dbo.Employee', 'OBJECT', 'SELECT') AS can_select;
REVERT;
```

```text
permission_name  
SELECT
REFERENCES
can_select = 1
```

To audit the whole database, list explicit permissions with the grantee and grantor:

```sql
SELECT pr.name AS principal, pr.type_desc, p.state_desc, p.permission_name,
       COALESCE(OBJECT_SCHEMA_NAME(p.major_id) + '.' + OBJECT_NAME(p.major_id), p.class_desc) AS securable
FROM sys.database_permissions AS p
JOIN sys.database_principals  AS pr ON pr.principal_id = p.grantee_principal_id
WHERE pr.name NOT IN ('public', 'dbo')
ORDER BY pr.name, securable;
```

```text
principal       type_desc      state_desc  permission_name  securable
app_readonly    DATABASE_ROLE  GRANT       SELECT           SCHEMA
app_readonly    DATABASE_ROLE  DENY        SELECT           dbo.Employee
app_user        SQL_USER       GRANT       CONNECT          DATABASE
```

Gotchas: `DENY` at table level overrides `GRANT` at schema level, but there is one documented inconsistency: a column-level `GRANT` *overrides* a table-level `DENY` (so `DENY SELECT ON dbo.Emp` plus `GRANT SELECT ON dbo.Emp(Salary)` still lets the user read `Salary`). This is kept for backward compatibility; enabling the `common criteria compliance enabled` server option makes the table-level `DENY` win. Prefer column-level `DENY` for sensitive columns and test with `EXECUTE AS USER`. Membership of `sysadmin` bypasses all checks, including DENY. `CONTROL SERVER` is almost sysadmin. Ownership chaining breaks across databases (unless cross-db chaining is on, which is a risk) and with dynamic SQL, where the caller's permissions are checked inside `EXEC(...)`.

### Module signing as a safer elevation
`EXECUTE AS OWNER` or `TRUSTWORTHY ON` are easy but dangerous. Certificate signing grants a procedure a permission without changing the caller:

```sql
CREATE CERTIFICATE cert_Elevate ENCRYPTION BY PASSWORD = 'Str0ng!Pass' WITH SUBJECT = 'Elevation';
ADD SIGNATURE TO dbo.usp_TruncateStaging BY CERTIFICATE cert_Elevate WITH PASSWORD = 'Str0ng!Pass';

CREATE USER cert_user FROM CERTIFICATE cert_Elevate;
GRANT ALTER ON OBJECT::dbo.Staging TO cert_user;
```

Any `ALTER PROCEDURE` drops the signature, which is a feature: tampering removes the privilege. A common interview point: `TRUSTWORTHY` plus a `db_owner` who is a member of a `sysadmin`-owned database enables privilege escalation to sysadmin, so audit with `SELECT name, is_trustworthy_on FROM sys.databases`.

### RLS performance and bypass checks
RLS predicates are inlined into the query plan, so a sargable filter on an indexed column adds almost no cost. Predicates calling `SESSION_CONTEXT`, joins to a lookup table or scalar UDFs cost more. Observe the plan:

```sql
SET STATISTICS XML ON;
SELECT COUNT(*) FROM dbo.Invoice;   -- plan shows Filter or Seek predicate containing the function logic
```

```text
Seek Predicates: [Invoice].[TenantId] = CONVERT_IMPLICIT(int, session_context(N'TenantId'))
```

Rules of thumb: in a 50 million row multi-tenant table with an index leading on `TenantId`, RLS overhead is usually under 5 percent; without that index it is a full scan per query. A frequent design flaw is a connection pool where `sp_set_session_context` is not reset: with `@read_only = 1` the value cannot be changed on that connection, so the pool's `sp_reset_connection` clears it and the app must set it every time. Test inference: an attacker cannot see filtered rows, but `WHERE 1/(TenantId-43) = 1` can raise a divide-by-zero error revealing existence. That is the side-channel mentioned above; mitigate with `SET` options and low privileges. Use `ALTER SECURITY POLICY ... WITH (STATE = OFF)` only in controlled maintenance.

### Dynamic data masking in practice
```sql
ALTER TABLE dbo.Customer ALTER COLUMN Email ADD MASKED WITH (FUNCTION = 'email()');
ALTER TABLE dbo.Customer ALTER COLUMN Phone ADD MASKED WITH (FUNCTION = 'partial(0,"XXX-XXX-",4)');
GRANT UNMASK ON dbo.Customer(Email) TO support_lead;   -- granular unmask from 2022

EXECUTE AS USER = 'report_user';
SELECT TOP (2) Email, Phone FROM dbo.Customer;
REVERT;
```

```text
Email               Phone
aXXX@XXXX.com       XXX-XXX-4417
bXXX@XXXX.com       XXX-XXX-9021
```

The inference hole: `SELECT * FROM dbo.Customer WHERE Email LIKE 'a%'` still filters on the real value, so a patient user can binary-search the data. Masking is for reducing accidental exposure only.

### Always Encrypted limits and TDE mechanics
A parameterised query against a deterministic encrypted column must pass a parameter with the exact column type, otherwise the driver raises "Operand type clash". Examples:

```csharp
cmd.CommandText = "SELECT Id FROM dbo.Patient WHERE Ssn = @ssn";
cmd.Parameters.Add(new SqlParameter("@ssn", SqlDbType.Char, 11) { Value = ssn });   // must match char(11)
```

Without enclaves: no `LIKE`, no range, no `ORDER BY` on ciphertext (only equality for deterministic), and cannot be used in computed columns. Randomized columns cannot be indexed or joined.

TDE hierarchy: the Windows DPAPI protects the service master key, which protects the database master key in master, which protects a certificate, which protects the database encryption key (DEK) stored in the database boot page. View progress and state:

**How it flows — TDE key hierarchy**

```mermaid
flowchart TD
  A["Windows DPAPI<br/>OS-level protection"]:::input --> B["Service master key<br/>per instance"]:::step
  B --> C["Database master key<br/>in master"]:::step
  C --> D["Certificate<br/>back it up with private key"]:::logic
  D --> E["Database encryption key<br/>AES 256, in boot page"]:::data
  E --> F["Data and log pages<br/>encrypted on disk"]:::output
  E --> G["Backups and tempdb<br/>encrypted too"]:::output
  D -.->|certificate lost| H["Restore on another server fails"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each key protects the next one down. The database encryption key encrypts pages as they are written to disk, and the certificate is the item you must never lose.


```sql
SELECT DB_NAME(database_id) AS db, encryption_state, percent_complete, key_algorithm, key_length
FROM sys.dm_database_encryption_keys;
```

```text
db      encryption_state  percent_complete  key_algorithm  key_length
tempdb  3                 0                 AES            256
Shop    2                 41.2              AES            256
```

State 2 means in progress, 3 encrypted. Enabling TDE also encrypts tempdb for the whole instance (a small performance cost), and backup compression of TDE databases historically needed `MAXTRANSFERSIZE` above 64 KB. TDE cost is typically 3 to 5 percent CPU. SQL Server 2025 adds TDE with customer-managed keys through the Azure Key Vault in Managed Instance, plus support for TDE with `Entra`-based key access.

### Auditing: read it back and size it
```sql
SELECT event_time, action_id, succeeded, server_principal_name, database_name, object_name, statement
FROM sys.fn_get_audit_file(N'D:\Audit\SecAudit*.sqlaudit', DEFAULT, DEFAULT)
WHERE event_time > DATEADD(HOUR, -1, SYSUTCDATETIME())
ORDER BY event_time DESC;
```

```text
event_time           action_id  succeeded  server_principal_name  object_name  statement
2026-12-15 09:21:40  SL         1          CORP\jlee              Employee     SELECT Salary FROM dbo.Employee
```

Use `ON_FAILURE = CONTINUE` for non-critical audits, as `FAIL_OPERATION` or `SHUTDOWN` will stop the server when the audit target is full; `QUEUE_DELAY = 1000` ms is the default compromise between loss and speed. Auditing `SELECT` on a hot table with `BY public` is heavy: filter with `WHERE` predicates (2012+) on the audit.

### Injection edge cases beyond quotes
- Second-order injection: a stored value like `x'; DROP TABLE ...--` is safe on insert via parameters but dangerous when later concatenated into dynamic SQL.
- `QUOTENAME(@name)` limits input to 128 characters and returns NULL beyond that, so test for NULL rather than concatenating it.
- `sp_executesql` with `@tbl` used as a table name remains injectable; validate with `OBJECT_ID(QUOTENAME(@schema) + '.' + QUOTENAME(@tbl))` and an allow-list.
- Detect attempts: log failed logins, enable Defender for SQL alerts, review plans for odd `sys.objects` access.

### Version notes
- 2019: data discovery and classification in SSMS, secure enclaves with VBS preview.
- 2022: ledger, granular server roles, Entra ID auth for on-premises via Arc, `TDS 8.0` strict TLS.
- 2025: TLS 1.3, managed-identity outbound access, `ENCRYPT = Strict` default in drivers, and the `OPTIMIZED_SP_EXECUTESQL` setting.
- Azure SQL: Entra-only authentication can be enforced, firewall rules and private endpoints control the network path.

### Interview angles
- "You need DBAs to run backups but not see salaries." Backup operator role plus Always Encrypted or ledger; DDM alone is insufficient.
- "What is the difference between a login and a user, and what is an orphaned user?" A SID mismatch after restore; fix with `ALTER USER ... WITH LOGIN`, or avoid it with contained users.

## Key points
- Prefer Windows or Entra ID authentication; use managed identities for apps.
- Grant least privilege through roles and schemas; DENY overrides GRANT.
- Contained users reduce login-orphan problems.
- RLS enforces row access inside the engine; DDM is cosmetic.
- TLS protects transit, TDE protects files at rest, Always Encrypted protects columns even from DBAs.
- Always Encrypted deterministic mode enables equality; enclaves enable richer operations.
- SQL Server Audit and Defender provide monitoring and detection.
- Prevent injection with parameters and allow-lists for identifiers.

## Quiz
Q: Which feature protects sensitive column data even from a DBA with sysadmin rights?
- [ ] TDE
- [ ] Dynamic data masking
- [x] Always Encrypted

Why: Keys stay with the client driver, so the server only sees ciphertext.

Q: What is the safest way to run a dynamic query with user input in T-SQL?
- [ ] Concatenate and EXEC
- [x] sp_executesql with parameters
- [ ] Replace quotes manually

Why: Parameters keep data separate from code so input cannot change the query structure.

Q: What does Transparent Data Encryption protect against?
- [ ] SQL injection
- [x] Theft of data files and backups
- [ ] Unauthorized queries by logged-in users

Why: TDE encrypts at rest; the engine decrypts transparently for any authorized session.

Q: If a user has both GRANT and DENY for SELECT through different roles, what happens?
- [ ] GRANT wins
- [x] DENY wins
- [ ] The newest wins

Why: An explicit DENY always overrides GRANT.

Q: Why is dynamic data masking not a strong security control?
- [ ] It encrypts data with a weak algorithm
- [x] Filters in WHERE clauses still use the real values, so users can infer data with crafted queries
- [ ] It only works on integer columns

Why: Masking only changes the result presentation; predicates evaluate unmasked data.

Q: What happens to a certificate-signed stored procedure when it is altered?
- [ ] It keeps its signature and permissions
- [x] The signature is dropped, so the elevated permissions no longer apply until it is re-signed
- [ ] It becomes owned by sa

Why: Dropping the signature on modification prevents tampered code from inheriting elevated rights.
