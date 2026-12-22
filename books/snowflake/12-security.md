<!-- part: Governance & operations -->
# Security and Access Control
> Snowflake security combines role-based access control, strong authentication, network restrictions, and policy-driven data protection (masking, row access, tags).

## RBAC model

Snowflake uses **discretionary access control** (every object has an owner role that can grant privileges) combined with **role-based access control** (privileges are granted to roles, roles to users or other roles). You never grant privileges to users directly.

```mermaid
flowchart TD
    U["User"] -->|"granted"| R["Role"]
    R -->|"granted"| P["Privileges on objects"]
    R -->|"inherits"| R2["Child role"]
    P --> O["Database / Schema / Table / View"]
```

A session has one **primary role** plus optional **secondary roles** (`USE SECONDARY ROLES ALL`) whose privileges are combined, which is helpful for users who span several functional roles.

### System roles

| Role | Purpose |
|---|---|
| ACCOUNTADMIN | Top role: inherits SYSADMIN and SECURITYADMIN. Billing, resource monitors, account parameters. Use sparingly, with MFA, and never for daily work |
| SECURITYADMIN | Manages grants globally (`MANAGE GRANTS`); inherits USERADMIN |
| USERADMIN | Creates and manages users and roles |
| SYSADMIN | Creates warehouses, databases, and objects; should own the object hierarchy |
| ORGADMIN | Organization level: accounts, regions, organization usage |
| PUBLIC | Granted to everyone automatically; avoid granting anything sensitive to it |

Best practice is that custom roles roll up to SYSADMIN, so SYSADMIN can administer everything the custom roles own.

### Role hierarchy design: functional and access roles

Separate **access roles** (what privileges on which data) from **functional roles** (who does what job).

```mermaid
flowchart TD
    ACC["ACCOUNTADMIN"] --> SYS["SYSADMIN"]
    ACC --> SEC["SECURITYADMIN"]
    SEC --> UA["USERADMIN"]
    SYS --> DE["DATA_ENGINEER (functional)"]
    SYS --> AN["ANALYST (functional)"]
    DE --> SW["AR_SALES_RW (access)"]
    AN --> SR["AR_SALES_RO (access)"]
    SW --> SR
```

```sql
USE ROLE USERADMIN;
CREATE ROLE ar_sales_ro;
CREATE ROLE ar_sales_rw;
CREATE ROLE data_engineer;
CREATE ROLE analyst;

USE ROLE SECURITYADMIN;
GRANT ROLE ar_sales_ro TO ROLE ar_sales_rw;     -- rw inherits ro
GRANT ROLE ar_sales_rw TO ROLE data_engineer;
GRANT ROLE ar_sales_ro TO ROLE analyst;
GRANT ROLE data_engineer TO ROLE sysadmin;      -- roll up to SYSADMIN
GRANT ROLE analyst       TO ROLE sysadmin;
```

### Grants and future grants

```sql
USE ROLE SYSADMIN;
CREATE DATABASE sales;
CREATE SCHEMA sales.gold;

-- Read-only access role
GRANT USAGE ON DATABASE sales TO ROLE ar_sales_ro;
GRANT USAGE ON SCHEMA sales.gold TO ROLE ar_sales_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA sales.gold TO ROLE ar_sales_ro;
GRANT SELECT ON FUTURE TABLES IN SCHEMA sales.gold TO ROLE ar_sales_ro;
GRANT SELECT ON ALL VIEWS IN SCHEMA sales.gold TO ROLE ar_sales_ro;
GRANT SELECT ON FUTURE VIEWS IN SCHEMA sales.gold TO ROLE ar_sales_ro;

-- Read-write
GRANT INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA sales.gold TO ROLE ar_sales_rw;
GRANT INSERT, UPDATE, DELETE, TRUNCATE ON FUTURE TABLES IN SCHEMA sales.gold TO ROLE ar_sales_rw;
GRANT CREATE TABLE, CREATE VIEW ON SCHEMA sales.gold TO ROLE ar_sales_rw;

-- Warehouse usage
GRANT USAGE ON WAREHOUSE analytics_wh TO ROLE analyst;

-- Inspect
SHOW GRANTS TO ROLE ar_sales_ro;
SHOW GRANTS ON TABLE sales.gold.orders;
SHOW FUTURE GRANTS IN SCHEMA sales.gold;
```

```text
privilege  granted_on  name              grantee_name  grant_option
USAGE      DATABASE    SALES             AR_SALES_RO   false
USAGE      SCHEMA      SALES.GOLD        AR_SALES_RO   false
SELECT     TABLE       SALES.GOLD.ORDERS AR_SALES_RO   false
```

**How it flows — authorizing a query**

```mermaid
flowchart TD
  U["User runs SELECT<br/>role ANALYST active"]:::input --> NP{"Network policy<br/>allows source IP?"}:::logic
  NP -->|no| X1["Login rejected"]:::warn
  NP -->|yes| G{"Role has USAGE on db and schema<br/>plus SELECT on table?"}:::logic
  G -->|no| X2["Insufficient privileges"]:::warn
  G -->|yes| RA["Row access policy<br/>filters rows by role"]:::step
  RA --> MK["Masking policy<br/>per column, role aware"]:::step
  MK --> RES["Result<br/>only permitted rows, masked values"]:::output
  RES --> AH["ACCESS_HISTORY<br/>records the read"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Layers apply in order: network, privileges, then row and column policies. Each query is also logged for audit.

Notes:

- A role must have `USAGE` on the database and schema to use any object in them.
- `ALL` grants cover existing objects only; `FUTURE` grants cover objects created later. Use both.
- Future grants defined at the schema level override those at database level for that schema.
- **Managed access schemas** (`CREATE SCHEMA ... WITH MANAGED ACCESS`) centralize granting in the schema owner or holders of `MANAGE GRANTS`, so object owners cannot hand out access on their own.
- `GRANT OWNERSHIP ... COPY CURRENT GRANTS` preserves grants when transferring ownership.

```sql
CREATE SCHEMA sales.pii WITH MANAGED ACCESS;
```

### Database roles

Database roles are roles scoped to one database, and they travel with shares and replication. Grant privileges to them, then grant the database role to account roles.

```sql
USE ROLE SYSADMIN;
CREATE DATABASE ROLE sales.reader;
GRANT USAGE ON SCHEMA sales.gold TO DATABASE ROLE sales.reader;
GRANT SELECT ON ALL TABLES IN SCHEMA sales.gold TO DATABASE ROLE sales.reader;

GRANT DATABASE ROLE sales.reader TO ROLE analyst;
```

Database roles cannot be activated directly in a session (they are not primary roles), and they cannot own objects. They keep access definitions portable.

## Users and authentication

```sql
USE ROLE USERADMIN;
CREATE USER ana
  PASSWORD = 'Temp#Passw0rd!2026' MUST_CHANGE_PASSWORD = TRUE
  DEFAULT_ROLE = analyst DEFAULT_WAREHOUSE = analytics_wh
  EMAIL = 'ana@example.com';
GRANT ROLE analyst TO USER ana;

-- Service identity: no password, key-pair only
CREATE USER svc_etl TYPE = SERVICE
  DEFAULT_ROLE = data_engineer
  RSA_PUBLIC_KEY = 'MIIBIjANBgkqh...';
```

Authentication choices:

| Method | Notes |
|---|---|
| Password + MFA | MFA via Duo-based Snowflake MFA (now with passkeys and authenticator apps); required for human password users under recent Snowflake policy |
| Key-pair (JWT) | Recommended for service accounts and CI/CD |
| SSO (SAML 2.0) / OAuth | Recommended for people; centralizes joiner/leaver |
| Programmatic access tokens | Scoped tokens for scripts, tied to a user and role |
| Workload identity federation | Cloud-native identity for services, avoiding stored secrets |

### Key-pair authentication

```bash
openssl genrsa 2048 | openssl pkcs8 -topk8 -inform PEM -out rsa_key.p8 -nocrypt
openssl rsa -in rsa_key.p8 -pubout -out rsa_key.pub
```

```sql
ALTER USER svc_etl SET RSA_PUBLIC_KEY = 'MIIBIjANBgkqhkiG9w0BAQEF...';
-- Rotation: set the second key, switch clients, then remove the old one
ALTER USER svc_etl SET RSA_PUBLIC_KEY_2 = '...';
ALTER USER svc_etl UNSET RSA_PUBLIC_KEY;
DESC USER svc_etl;   -- shows RSA_PUBLIC_KEY_FP fingerprint
```

```python
import snowflake.connector
from cryptography.hazmat.primitives import serialization

with open("rsa_key.p8", "rb") as f:
    pk = serialization.load_pem_private_key(f.read(), password=None)
pkb = pk.private_bytes(encoding=serialization.Encoding.DER,
                       format=serialization.PrivateFormat.PKCS8,
                       encryption_algorithm=serialization.NoEncryption())
conn = snowflake.connector.connect(account="myorg-myacct", user="svc_etl",
                                   private_key=pkb, role="DATA_ENGINEER")
print(conn.cursor().execute("select current_user()").fetchone())   # ('SVC_ETL',)
```

Use an encrypted private key with a passphrase held in a secret manager (Azure Key Vault) for real deployments.

**How it flows — key-pair authentication**

```mermaid
flowchart LR
  G["Generate key pair<br/>openssl, 2048-bit RSA"]:::input --> PUB["Register public key<br/>ALTER USER SET RSA_PUBLIC_KEY"]:::step
  G --> PRV["Private key stays with client<br/>secret manager"]:::data
  PRV --> J["Client signs a JWT<br/>with private key"]:::step
  J --> V{"Snowflake verifies<br/>signature with public key"}:::logic
  PUB --> V
  V -->|valid| S["Session opened<br/>as svc_etl with DATA_ENGINEER"]:::output
  V -->|invalid| E["Authentication failed"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Only the public key is stored in Snowflake. The client proves identity by signing a token that Snowflake can verify but never forge, so no password is stored anywhere.

### SSO with Microsoft Entra ID and SCIM

SSO uses a SAML2 security integration.

```sql
USE ROLE ACCOUNTADMIN;
CREATE SECURITY INTEGRATION entra_sso
  TYPE = SAML2
  ENABLED = TRUE
  SAML2_ISSUER = 'https://sts.windows.net/<tenant-id>/'
  SAML2_SSO_URL = 'https://login.microsoftonline.com/<tenant-id>/saml2'
  SAML2_PROVIDER = 'CUSTOM'
  SAML2_X509_CERT = 'MIIC8DCCAdig...'
  SAML2_SP_INITIATED_LOGIN_PAGE_LABEL = 'Entra ID'
  SAML2_ENABLE_SP_INITIATED = TRUE;
```

SCIM automates provisioning of users and groups from Entra ID to Snowflake roles.

```sql
CREATE ROLE IF NOT EXISTS aad_provisioner;
GRANT CREATE USER ON ACCOUNT TO ROLE aad_provisioner;
GRANT CREATE ROLE ON ACCOUNT TO ROLE aad_provisioner;
GRANT ROLE aad_provisioner TO ROLE accountadmin;

CREATE SECURITY INTEGRATION entra_scim
  TYPE = SCIM
  SCIM_CLIENT = 'AZURE'
  RUN_AS_ROLE = 'AAD_PROVISIONER';

SELECT SYSTEM$GENERATE_SCIM_ACCESS_TOKEN('ENTRA_SCIM');   -- paste into Entra enterprise app
```

Workflow: Entra security groups (such as `sg-snowflake-analysts`) are pushed as Snowflake roles; membership changes flow as role grants; disabling a user in Entra deactivates the Snowflake user. Keep a break-glass ACCOUNTADMIN user with password and MFA that does not rely on SSO.

## Network policies

```sql
USE ROLE SECURITYADMIN;
CREATE NETWORK RULE corp_ips
  MODE = INGRESS TYPE = IPV4
  VALUE_LIST = ('203.0.113.0/24', '198.51.100.17');

CREATE NETWORK POLICY corp_only
  ALLOWED_NETWORK_RULE_LIST = ('corp_ips');

ALTER ACCOUNT SET NETWORK_POLICY = corp_only;                 -- account-wide
ALTER USER svc_etl SET NETWORK_POLICY = etl_runner_policy;    -- user level overrides
```

Before applying account-wide, confirm your current IP is allowed, or you will lock yourself out. Network rules also support `TYPE = AZURE_LINKID` or `AWSVPCEID` for Private Link, so you can permit only traffic from your private endpoint.

## Dynamic data masking

A masking policy is a schema-level object evaluated at query time with the querying role in context. Data stays unchanged on disk.

```sql
CREATE OR REPLACE MASKING POLICY gov.mask_email AS (val STRING)
RETURNS STRING ->
  CASE
    WHEN IS_ROLE_IN_SESSION('PII_FULL')  THEN val
    WHEN CURRENT_ROLE() IN ('ANALYST')   THEN REGEXP_REPLACE(val, '.+@', '*****@')
    ELSE '*** MASKED ***'
  END;

ALTER TABLE silver.customers MODIFY COLUMN email
  SET MASKING POLICY gov.mask_email;

USE ROLE analyst;
SELECT customer_id, email FROM silver.customers LIMIT 2;
```

```text
CUSTOMER_ID  EMAIL
1            *****@example.com
2            *****@example.com
```

Use `IS_ROLE_IN_SESSION()` rather than `CURRENT_ROLE()` where role hierarchies are involved, as it respects inheritance. A policy can take extra columns (conditional masking):

```sql
CREATE MASKING POLICY gov.mask_salary AS (sal NUMBER, dept STRING) RETURNS NUMBER ->
  CASE WHEN IS_ROLE_IN_SESSION('HR') OR dept = 'PUBLIC_DEPT' THEN sal ELSE NULL END;
ALTER TABLE hr.emp MODIFY COLUMN salary SET MASKING POLICY gov.mask_salary USING (salary, dept);
```

## Row access policies

```sql
CREATE TABLE gov.region_map (role_name STRING, region STRING);
INSERT INTO gov.region_map VALUES ('SALES_EMEA','EMEA'), ('SALES_US','US');

CREATE OR REPLACE ROW ACCESS POLICY gov.rap_region AS (region STRING) RETURNS BOOLEAN ->
  IS_ROLE_IN_SESSION('SALES_ADMIN')
  OR EXISTS (SELECT 1 FROM gov.region_map m
             WHERE m.role_name = CURRENT_ROLE() AND m.region = region);

ALTER TABLE gold.orders ADD ROW ACCESS POLICY gov.rap_region ON (region);

USE ROLE sales_emea;
SELECT region, COUNT(*) FROM gold.orders GROUP BY region;
```

```text
REGION  COUNT(*)
EMEA    48210
```

A table can have one row access policy, and policies and masking policies can coexist. A mapping table makes entitlement changes data, not DDL. Test performance, as the predicate is added to every query, and keep the lookup table small.

## Object tagging and tag-based policies

Tags attach key-value metadata to objects and columns, and tag values propagate to child objects (a tag on a table applies to its columns unless overridden).

```sql
CREATE TAG gov.pii_class ALLOWED_VALUES 'email','phone','name';
ALTER TABLE silver.customers MODIFY COLUMN email SET TAG gov.pii_class = 'email';
ALTER TABLE silver.customers MODIFY COLUMN phone SET TAG gov.pii_class = 'phone';

-- Tag-based masking: one policy per tag, applied automatically to every tagged column
CREATE MASKING POLICY gov.mask_string AS (v STRING) RETURNS STRING ->
  CASE WHEN IS_ROLE_IN_SESSION('PII_FULL') THEN v ELSE '***' END;
ALTER TAG gov.pii_class SET MASKING POLICY gov.mask_string;

-- Discover
SELECT * FROM TABLE(information_schema.tag_references_all_columns('silver.customers','table'));
SELECT tag_name, tag_value, object_name, column_name
FROM snowflake.account_usage.tag_references WHERE tag_name = 'PII_CLASS';
```

```text
TAG_NAME   TAG_VALUE  OBJECT_NAME  COLUMN_NAME
PII_CLASS  email      CUSTOMERS    EMAIL
PII_CLASS  phone      CUSTOMERS    PHONE
```

**How it flows — tag-based masking**

```mermaid
flowchart LR
  C["Classify column<br/>SYSTEM$CLASSIFY or manual"]:::input --> T["SET TAG gov.pii_class<br/>= email"]:::step
  T --> P["Tag has masking policy<br/>gov.mask_string"]:::logic
  P --> Q["User queries column"]:::input
  Q --> R{"IS_ROLE_IN_SESSION<br/>PII_FULL?"}:::logic
  R -->|yes| CL["Clear value shown"]:::output
  R -->|no| MS["*** returned<br/>data on disk unchanged"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Tagging a column is enough to attach the policy. At query time the policy decides per role whether to reveal or mask the value.

Tag-based masking scales: tag a column and it is protected without per-column DDL. Snowflake can also auto-classify columns (`SYSTEM$CLASSIFY`) to suggest semantic tags such as `SEMANTIC_CATEGORY = 'EMAIL'`.

### Auditing access

```sql
SELECT query_start_time, user_name, direct_objects_accessed
FROM snowflake.account_usage.access_history
WHERE ARRAY_CONTAINS('SALES.SILVER.CUSTOMERS'::VARIANT,
        TRANSFORM(direct_objects_accessed, o -> o:objectName::STRING))
ORDER BY query_start_time DESC LIMIT 10;

SELECT * FROM snowflake.account_usage.login_history
WHERE is_success = 'NO' AND event_timestamp > DATEADD('day',-1,CURRENT_TIMESTAMP());
```

## Least-privilege checklist

| Practice | Why |
|---|---|
| Daily work as non-admin roles | Limits blast radius |
| Objects owned by custom roles rolled up to SYSADMIN | Clear ownership and recoverability |
| Future grants plus managed access schemas | Consistent access as objects appear |
| Service users with key-pair or workload identity | No shared passwords |
| MFA on every human admin | Protects ACCOUNTADMIN |
| Network policy on account and service users | Reduces attack surface |
| Masking via tags | Scales to thousands of columns |
| Periodic `SHOW GRANTS` and `ACCESS_HISTORY` review | Detects drift |

## Key points
- Privileges are granted to roles, never to users; roles form a hierarchy.
- Keep ACCOUNTADMIN for account-level tasks only; own objects with custom roles that roll up to SYSADMIN.
- Separate access roles (data privileges) from functional roles (job functions).
- Use `GRANT ... ON FUTURE` together with `ALL`; managed access schemas centralize granting.
- Database roles package access inside a database and survive sharing and replication.
- Prefer SSO plus SCIM for humans and key-pair or federated identities for services; enforce MFA on admins.
- Network policies built from network rules restrict where logins can originate.
- Masking and row access policies evaluate per query; use `IS_ROLE_IN_SESSION` for hierarchy-aware logic.
- Tag-based masking applies protection automatically to every column carrying a tag.
- Review `ACCESS_HISTORY` and `LOGIN_HISTORY` for audit.

## Quiz
Q: Which role is intended to create and manage users and roles but not manage all grants globally?
- [ ] SYSADMIN
- [x] USERADMIN
- [ ] PUBLIC
- [ ] ORGADMIN
Why: USERADMIN holds `CREATE USER` and `CREATE ROLE`; SECURITYADMIN additionally manages grants.

Q: A new table is created in a schema and analysts cannot see it, though they could read the older tables. What was most likely missing?
- [ ] USAGE on the warehouse
- [x] A future grant for SELECT on tables in the schema
- [ ] A network policy
- [ ] A masking policy
Why: `ALL TABLES` grants cover only existing tables; future grants cover new ones.

Q: What is the best authentication for an unattended ETL service?
- [ ] A shared password with MFA
- [ ] SSO browser login
- [x] Key-pair (or workload identity) authentication on a service user
- [ ] Granting ACCOUNTADMIN
Why: Key-pair auth avoids stored passwords and interactive MFA.

Q: Why prefer `IS_ROLE_IN_SESSION()` over `CURRENT_ROLE()` in a masking policy?
- [ ] It is faster
- [x] It honors role inheritance and secondary roles
- [ ] It works without a session
- [ ] It bypasses the policy
Why: `CURRENT_ROLE()` only matches the primary role, ignoring inherited roles.

Q: What does attaching a masking policy to a tag achieve?
- [ ] It encrypts the tag
- [ ] It blocks tag creation
- [x] Every column carrying that tag is masked automatically
- [ ] It applies only to the next column
Why: Tag-based masking applies the policy to all current and future columns with the tag.

Q: What is a risk of applying an account-wide network policy without checking it?
- [ ] Queries run slower
- [ ] Time Travel is disabled
- [x] You can lock yourself out if your own IP is not allowed
- [ ] Roles lose their grants
Why: Policy enforcement is immediate at login for all users the policy covers.
