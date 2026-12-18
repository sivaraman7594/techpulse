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
