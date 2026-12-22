<!-- part: Governance & operations -->
# Data Sharing, Replication and Business Continuity
> Secure data sharing exposes live data to other accounts without copying it, while replication and failover groups copy data across regions and clouds for distribution and disaster recovery.

## Secure data sharing

A share is a named object that holds grants on database objects. A consumer account creates a database from the share and queries it. No data is copied or moved: the consumer's queries read the provider's micro-partitions using the consumer's compute. The provider pays storage; the consumer pays compute.

```mermaid
flowchart LR
    subgraph PROV["Provider account"]
        T["Tables / secure views"] --> SH["Share"]
    end
    subgraph CONS["Consumer account"]
        DB["Imported database (read-only)"] --> Q["Consumer warehouse"]
    end
    SH -->|"metadata only"| DB
```

Properties:

- Always live: new data committed by the provider is visible immediately.
- Read-only for consumers (they can clone it into their own database only through a materialization such as `CREATE TABLE AS`).
- Within the same cloud region. Cross-region and cross-cloud sharing needs replication or auto-fulfillment (see listings).
- A share can include tables, secure views, secure materialized views, secure UDFs, dynamic tables, and more, never regular views.

### Creating a share

```sql
USE ROLE ACCOUNTADMIN;

CREATE SHARE sales_share COMMENT = 'Curated sales data for partners';

GRANT USAGE ON DATABASE sales TO SHARE sales_share;
GRANT USAGE ON SCHEMA sales.partner TO SHARE sales_share;
GRANT SELECT ON TABLE sales.partner.product_catalog TO SHARE sales_share;
GRANT SELECT ON VIEW  sales.partner.v_partner_orders TO SHARE sales_share;

-- Add the consumer accounts (organization-account locator)
ALTER SHARE sales_share ADD ACCOUNTS = myorg.partner_account;

SHOW SHARES;
DESC SHARE sales_share;
```

```text
name         kind      owner          database  to                       created_on
SALES_SHARE  OUTBOUND  ACCOUNTADMIN   SALES     MYORG.PARTNER_ACCOUNT    2026-12-18 ...
```

Consumer side:

```sql
USE ROLE ACCOUNTADMIN;
SHOW SHARES;       -- inbound shares appear with kind = INBOUND
CREATE DATABASE partner_sales FROM SHARE myorg.provider_account.sales_share;
GRANT IMPORTED PRIVILEGES ON DATABASE partner_sales TO ROLE analyst;

SELECT * FROM partner_sales.partner.product_catalog LIMIT 3;
```

Shared databases cannot have objects added, and Time Travel on shared data is not available to consumers.

**How it flows — provider to consumer sharing**

```mermaid
flowchart LR
  subgraph PV["Provider account"]
    A["CREATE SHARE<br/>GRANT USAGE and SELECT"]:::input --> B["ALTER SHARE ADD ACCOUNTS<br/>myorg.partner_account"]:::step
    P["Micro-partitions<br/>stay in provider storage"]:::data
  end
  subgraph CN["Consumer account"]
    C["CREATE DATABASE FROM SHARE<br/>read-only, metadata only"]:::step
    D["GRANT IMPORTED PRIVILEGES<br/>to ANALYST"]:::logic
    E["Consumer warehouse<br/>runs the query, consumer pays"]:::logic
  end
  B --> C
  C --> D
  D --> E
  E -->|reads live data| P
  P --> R["Always current result<br/>no copy, no ETL"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Only metadata crosses accounts. The consumer's warehouse reads the provider's partitions directly, so results are always live and storage is paid once.

### Secure views and secure UDFs

A regular view's definition and optimizer behavior can leak data (an optimizer pushdown could expose rows via error messages). A **secure view** hides its definition from consumers and disables optimizations that could leak rows. Shares require secure views.

```sql
CREATE OR REPLACE SECURE VIEW sales.partner.v_partner_orders AS
SELECT o.order_id, o.order_date, o.sku, o.quantity, o.amount
FROM sales.silver.orders o
JOIN sales.partner.entitlements e
  ON e.partner_account = CURRENT_ACCOUNT()
 AND e.sku = o.sku;
```

**How it flows — one share, many partners**

```mermaid
flowchart TD
  Q1["Partner A queries<br/>v_partner_orders"]:::input --> V["Secure view<br/>definition hidden"]:::logic
  Q2["Partner B queries<br/>v_partner_orders"]:::input --> V
  V --> CA["CURRENT_ACCOUNT()<br/>identifies the caller"]:::step
  CA --> EN["Join entitlements table<br/>partner_account and sku"]:::data
  EN --> RA["Rows for A's SKUs only"]:::output
  EN --> RB["Rows for B's SKUs only"]:::output
  V -.->|regular view used in share| ER["Share rejected<br/>secure views required"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The same view returns different rows depending on which account asks, using the entitlement table as the filter.

The view filters by `CURRENT_ACCOUNT()`, so one share serves many partners, each seeing only their SKUs. The provider maintains the `entitlements` mapping table. Secure objects trade some performance for safety, so keep the filtering predicate simple and join keys clustered or low-cardinality.

```sql
-- A secure UDF for shared logic without exposing code
CREATE OR REPLACE SECURE FUNCTION sales.partner.f_margin(cost NUMBER, price NUMBER)
RETURNS NUMBER AS '(price - cost) / NULLIF(price, 0)';
GRANT USAGE ON FUNCTION sales.partner.f_margin(NUMBER, NUMBER) TO SHARE sales_share;
```

Dynamic masking and row access policies can also protect shared data, using `CURRENT_ACCOUNT()` or `IS_DATABASE_ROLE_IN_SESSION()` to vary results per consumer.

## Reader accounts

A **reader account** is a Snowflake account created and paid for by the provider for a consumer that is not a Snowflake customer.

```sql
CREATE MANAGED ACCOUNT partner_reader
  ADMIN_NAME = 'reader_admin', ADMIN_PASSWORD = 'Str0ng#Passw0rd!',
  TYPE = READER, COMMENT = 'Reader for Contoso';

SHOW MANAGED ACCOUNTS;

ALTER SHARE sales_share ADD ACCOUNTS = <reader_locator>;
```

The provider is billed for the reader account's compute, so attach a resource monitor immediately.

```sql
-- Inside the reader account (as admin)
CREATE RESOURCE MONITOR reader_cap WITH CREDIT_QUOTA = 20
  TRIGGERS ON 100 PERCENT DO SUSPEND;
```

Prefer asking consumers to create their own Snowflake account if they will query heavily, since reader accounts shift the cost and administration to you.

## Listings and the Marketplace

A **listing** packages data (and optionally apps) with metadata, terms, and an access mode.

| Listing type | Use |
|---|---|
| Free / Standard Marketplace | Public on Snowflake Marketplace; consumers click Get |
| Paid | Usage-based or fixed pricing, billed through Snowflake |
| Private listing | Directly offered to specific accounts, often within an org or to partners |
| Native App | Code plus data packaged and run in the consumer's account |

Listings support **cross-cloud auto-fulfillment**: Snowflake replicates the underlying data to regions where consumers are, and refreshes it on a schedule you set. In an organization, an **internal marketplace** (organizational listings) lets teams publish and discover data products across their own accounts.

```sql
-- Create an organizational listing from SQL
CREATE ORGANIZATION LISTING sales_catalog
  SHARE sales_share
  AS $$
title: "Sales product catalog"
description: "Daily product catalog"
organization_profile: INTERNAL
organization_targets:
  access:
    - all_internal_accounts: true
$$;
```

(Listing manifest fields vary by listing type; the Provider Studio UI generates them for you.)

## Data clean rooms (overview)

A clean room lets two or more parties analyze overlapping data (for example, advertiser and publisher audience overlap) without either seeing the other's raw rows. Snowflake Data Clean Rooms are built from Native Apps and secure sharing: each party's data stays in its account, approved templates run joins, and results return aggregated, with controls such as minimum thresholds, differential privacy, and join-key restrictions.

```mermaid
flowchart LR
    A["Party A data"] --> CR["Clean room (approved templates only)"]
    B["Party B data"] --> CR
    CR --> R["Aggregated results (no row-level exposure)"]
```

Typical use cases: audience overlap, attribution, measurement, and privacy-safe ML feature enrichment. Design questions: who owns the templates, what minimum aggregation threshold applies, and which columns may be joined (hashed email, for example).

## Replication

Replication copies objects from a source account to one or more target accounts, in the same or a different region or cloud. A replicated object is a read-only secondary until promoted.

### Database replication

```sql
-- Source account
ALTER DATABASE sales ENABLE REPLICATION TO ACCOUNTS myorg.dr_account;

-- Target account
CREATE DATABASE sales AS REPLICA OF myorg.prod_account.sales;
ALTER DATABASE sales REFRESH;

SELECT * FROM TABLE(information_schema.database_refresh_history('SALES'));
```

```text
PHASE_NAME       START_TIME   END_TIME     TOTAL_BYTES  OBJECT_COUNT
COMPLETED        ...          ...          4821039104   212
```

Refreshes are incremental, sending only changed micro-partitions. Schedule them with `ALTER DATABASE sales SET REPLICATION_SCHEDULE = '10 MINUTE';`. Cross-region replication has data transfer (egress) costs plus serverless compute credits for the replication, and storage in the target.

### Account replication with replication and failover groups

Databases alone do not replicate users, roles, warehouses, integrations, or policies. **Replication groups** and **failover groups** bundle account-level objects.

| Group | Replicates | Failover to target? |
|---|---|---|
| Replication group | Chosen databases and account objects | No (read-only copy) |
| Failover group | Same, for BCDR | Yes, promoted to primary |

```sql
-- Source (primary) account
CREATE FAILOVER GROUP prod_fg
  OBJECT_TYPES = USERS, ROLES, WAREHOUSES, RESOURCE MONITORS, DATABASES, INTEGRATIONS, NETWORK POLICIES
  ALLOWED_DATABASES = sales, finance
  ALLOWED_INTEGRATION_TYPES = SECURITY INTEGRATIONS, STORAGE INTEGRATIONS
  ALLOWED_ACCOUNTS = myorg.dr_account
  REPLICATION_SCHEDULE = '15 MINUTE';

-- Target (secondary) account
CREATE FAILOVER GROUP prod_fg AS REPLICA OF myorg.prod_account.prod_fg;
ALTER FAILOVER GROUP prod_fg REFRESH;
```

Failover:

```sql
-- On the target, during an outage (or a planned drill)
ALTER FAILOVER GROUP prod_fg PRIMARY;

SHOW FAILOVER GROUPS;   -- is_primary = true on the former target
```

**How it flows — failover and client redirect**

```mermaid
flowchart LR
  PR["Primary account<br/>prod_account"]:::data -->|refresh every 15 min, changed partitions| SE["Secondary account<br/>dr_account, read-only"]:::data
  CL["Clients<br/>Power BI, dbt, Python"]:::input --> CN["Connection URL<br/>myorg-prod_conn"]:::logic
  CN --> PR
  PR -.->|outage| X["Primary unavailable"]:::warn
  X --> PM["ALTER FAILOVER GROUP PRIMARY<br/>run on the secondary"]:::step
  PM --> NP["dr_account is now primary<br/>ALTER CONNECTION PRIMARY"]:::step
  NP --> RS["Resume tasks<br/>clients reconnect via same URL"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Data and account objects are copied on a schedule, which sets the RPO. On failover the secondary is promoted and the connection URL moves with it, so clients need no changes.

After promotion, the former primary becomes the secondary when it recovers (it is refreshed from the new primary). Not everything replicates: for example, pipes, streams, and tasks need special handling (tasks are replicated in suspended state and need resuming; pipes and streams behavior depends on the object and version). Always validate with a failover drill and document the runbook.

Recovery metrics:

- **RPO** is bounded by the replication schedule plus refresh duration.
- **RTO** is the time to promote plus time to repoint clients and resume tasks, typically minutes when automated.

### Client Redirect

A **connection** object gives clients a stable URL that can be redirected to whichever account is primary.

```sql
-- Primary
CREATE CONNECTION prod_conn;
ALTER CONNECTION prod_conn ENABLE FAILOVER TO ACCOUNTS myorg.dr_account;

-- Secondary
CREATE CONNECTION prod_conn AS REPLICA OF myorg.prod_account.prod_conn;

-- DNS: CNAME  snowflake.contoso.com  ->  myorg-prod_conn.snowflakecomputing.com

-- Failover
ALTER CONNECTION prod_conn PRIMARY;
```

Clients (Power BI, dbt, Python) use `myorg-prod_conn.snowflakecomputing.com` instead of an account-specific hostname, so after promotion they reconnect to the new primary without configuration changes. Combine this with SCIM and SSO integrations replicated through the failover group so authentication still works in the DR account.

```python
import snowflake.connector
conn = snowflake.connector.connect(
    host="myorg-prod_conn.snowflakecomputing.com",
    account="myorg-prod_account",   # Python connector derives account; host overrides URL
    user="svc_bi", authenticator="SNOWFLAKE_JWT", private_key_file="key.p8")
```

## Choosing between sharing and replication

| Need | Use |
|---|---|
| Give another account live read access in the same region | Secure share |
| Serve consumers in other regions or clouds | Listing with auto-fulfillment, or replicate then share |
| Non-Snowflake consumer | Reader account |
| Multi-party analysis without exposing rows | Clean room |
| DR within or across regions | Failover group plus Client Redirect |
| Distribute a read copy of a database to a region | Database replication |

## Operational tips

- Monitor with `SNOWFLAKE.ACCOUNT_USAGE.REPLICATION_GROUP_REFRESH_HISTORY` and `DATABASE_REPLICATION_USAGE_HISTORY`.
- Track consumer usage through `DATA_SHARING_USAGE.LISTING_ACCESS_HISTORY` and `ACCESS_HISTORY` for shares.
- Review share contents regularly: `SHOW GRANTS TO SHARE sales_share;`.
- Remove access immediately with `ALTER SHARE sales_share REMOVE ACCOUNTS = ...;` which takes effect at once.
- Account-level objects such as network policies referencing the primary's IP ranges must also work in the DR account.

## Key points
- A share exposes live data with metadata only; the provider pays storage and the consumer pays compute.
- Consumers create a read-only database from the share and need `IMPORTED PRIVILEGES` to grant it onward.
- Shares need secure views and secure UDFs; filter with `CURRENT_ACCOUNT()` for per-partner entitlements.
- Reader accounts serve non-Snowflake customers at the provider's expense; guard with resource monitors.
- Listings publish data publicly, privately, or inside an organization, with cross-cloud auto-fulfillment.
- Clean rooms enable joint analysis through approved templates with aggregated outputs.
- Database replication copies data; failover groups also copy account objects and allow promotion.
- Client Redirect uses a connection URL so clients follow the primary after failover.
- RPO depends on replication schedule; test failovers regularly and plan for resuming tasks.

## Quiz
Q: Who pays for the compute when a consumer queries shared data in their own account?
- [ ] The provider
- [x] The consumer
- [ ] Snowflake
- [ ] Nobody, it is free
Why: The consumer's warehouse runs the query; the provider pays only storage.

Q: Why must shared views be secure views?
- [ ] They are faster
- [ ] They are cheaper
- [x] They hide the definition and disable optimizations that could leak data
- [ ] Only secure views can be cloned
Why: Secure views protect underlying data and logic from inference by consumers.

Q: A customer without a Snowflake account needs access to your data. What do you create?
- [ ] A failover group
- [x] A reader account
- [ ] A network policy
- [ ] A database role
Why: Reader accounts are provider-managed accounts for non-Snowflake consumers.

Q: What does a failover group add beyond database replication?
- [ ] Faster queries
- [x] Replication of account objects such as users, roles and warehouses, and the ability to promote the target to primary
- [ ] Cross-account Time Travel
- [ ] Reader accounts
Why: Failover groups bundle account-level objects and support promotion for DR.

Q: What is the role of Client Redirect?
- [ ] To encrypt traffic
- [x] To give clients a connection URL that follows the current primary account after failover
- [ ] To rotate keys
- [ ] To load balance warehouses
Why: Clients connect to the connection hostname, which points at whichever account is primary.

Q: How can one share serve multiple partners, each seeing different rows?
- [ ] Create one share per row
- [ ] Use a regular view
- [x] Use a secure view filtered on `CURRENT_ACCOUNT()` with an entitlement table
- [ ] Use Time Travel
Why: `CURRENT_ACCOUNT()` identifies the querying account so the view can restrict rows per consumer.
