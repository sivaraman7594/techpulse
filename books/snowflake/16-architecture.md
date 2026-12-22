<!-- part: Architecture -->
# Architecture, AI and Interview Preparation
> This chapter ties everything together: data modeling patterns, environment strategy, Cortex AI and Streamlit, an Azure reference architecture, platform comparisons, and a cheat sheet for interviews.

## Data modeling on Snowflake

Snowflake does not need indexes or manual partitioning, so modeling choices are driven by clarity, change management, and query patterns, not physical tuning. Constraints (`PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`) are informational except `NOT NULL`, so enforce integrity in pipelines and tests.

### Star schema

One fact table of measurable events surrounded by denormalized dimensions. It is the best fit for BI.

```sql
CREATE TABLE gold.dim_customer (
  customer_key NUMBER AUTOINCREMENT PRIMARY KEY,
  customer_id  NUMBER, name STRING, country STRING, tier STRING,
  valid_from TIMESTAMP_NTZ, valid_to TIMESTAMP_NTZ, is_current BOOLEAN   -- SCD type 2
);
CREATE TABLE gold.dim_date (date_key NUMBER PRIMARY KEY, full_date DATE, year NUMBER, month NUMBER, weekday STRING);
CREATE TABLE gold.fact_orders (
  order_id NUMBER, customer_key NUMBER REFERENCES gold.dim_customer(customer_key),
  date_key NUMBER REFERENCES gold.dim_date(date_key),
  quantity NUMBER, amount NUMBER(12,2)
) CLUSTER BY (date_key);

SELECT d.year, d.month, c.country, SUM(f.amount) AS revenue
FROM gold.fact_orders f
JOIN gold.dim_date d USING (date_key)
JOIN gold.dim_customer c ON c.customer_key = f.customer_key
GROUP BY ALL ORDER BY 1, 2, 4 DESC;
```

```text
YEAR  MONTH  COUNTRY  REVENUE
2026  11     GB       182450.25
2026  11     DE       120310.00
```

Snowflake handles wide denormalized tables well due to columnar storage and pruning, so snowflake-style normalized dimensions are rarely worth it.

### Data Vault 2.0

A raw-integration methodology that separates business keys, relationships, and descriptive history, ideal for many sources, auditability and parallel loading.

| Component | Contains |
|---|---|
| Hub | Business key, hash key, load date, record source |
| Link | Relationship between hubs (hash of the keys) |
| Satellite | Descriptive attributes with history (hash diff, load date) |
| PIT / Bridge | Query-assist tables for performance |

```mermaid
erDiagram
    HUB_CUSTOMER ||--o{ LINK_ORDER : places
    HUB_PRODUCT ||--o{ LINK_ORDER : contains
    HUB_CUSTOMER ||--o{ SAT_CUSTOMER : describes
    LINK_ORDER ||--o{ SAT_ORDER : describes
    HUB_CUSTOMER {
        string customer_hk PK
        string customer_id
        timestamp load_dts
        string record_source
    }
    LINK_ORDER {
        string order_hk PK
        string customer_hk FK
        string product_hk FK
    }
    SAT_CUSTOMER {
        string customer_hk FK
        timestamp load_dts
        string hash_diff
        string name
    }
    SAT_ORDER {
        string order_hk FK
        timestamp load_dts
        number amount
    }
    HUB_PRODUCT {
        string product_hk PK
        string sku
    }
```

```sql
-- Insert-only hub load (idempotent)
INSERT INTO vault.hub_customer (customer_hk, customer_id, load_dts, record_source)
SELECT DISTINCT MD5(UPPER(TRIM(s.customer_id))), s.customer_id, CURRENT_TIMESTAMP(), 'CRM'
FROM staging.crm_customers s
WHERE NOT EXISTS (SELECT 1 FROM vault.hub_customer h
                  WHERE h.customer_hk = MD5(UPPER(TRIM(s.customer_id))));

-- Satellite: insert only when hash_diff changed
INSERT INTO vault.sat_customer
SELECT MD5(UPPER(TRIM(s.customer_id))), CURRENT_TIMESTAMP(),
       MD5(CONCAT_WS('|', s.name, s.country, s.tier)), s.name, s.country, s.tier
FROM staging.crm_customers s
LEFT JOIN (SELECT customer_hk, hash_diff FROM vault.sat_customer
           QUALIFY ROW_NUMBER() OVER (PARTITION BY customer_hk ORDER BY load_dts DESC) = 1) cur
  ON cur.customer_hk = MD5(UPPER(TRIM(s.customer_id)))
WHERE cur.hash_diff IS NULL
   OR cur.hash_diff <> MD5(CONCAT_WS('|', s.name, s.country, s.tier));
```

**How it flows — Data Vault hub and satellite load**

```mermaid
flowchart LR
  ST["Staging rows<br/>crm_customers"]:::input --> HK["Compute hash key<br/>MD5 of UPPER TRIM customer_id"]:::logic
  HK --> HB{"Hash key already<br/>in hub?"}:::logic
  HB -->|no| IH["Insert hub row<br/>key, load_dts, record_source"]:::data
  HB -->|yes| SK["Skip<br/>hub load is idempotent"]:::step
  HK --> HD["Compute hash_diff<br/>MD5 of name, country, tier"]:::logic
  HD --> CP{"Differs from latest<br/>satellite row?"}:::logic
  CP -->|yes or none| IS["Insert satellite row<br/>new history version"]:::data
  CP -->|no| NC["No change<br/>nothing written"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
```
Every load is insert-only. Hubs get a row only for new business keys, and satellites get a row only when the attribute hash changes, preserving history.

Use Data Vault in the integration layer when auditability and source volatility matter, then publish star-schema marts on top. For smaller teams it is often unnecessary overhead.

### Medallion architecture

| Layer | Content | Typical objects |
|---|---|---|
| Bronze | Raw, as-landed, append-only, with load metadata | Landing tables, VARIANT, external tables |
| Silver | Cleansed, typed, deduplicated, conformed | Dynamic tables, merge targets |
| Gold | Business-ready marts, aggregates, metrics | Star schemas, secure views, shared data |

```mermaid
flowchart LR
    A["Sources"] --> B["Bronze (raw)"]
    B -->|"clean, dedupe, type"| C["Silver (conformed)"]
    C -->|"model, aggregate"| D["Gold (marts)"]
    D --> E["BI, ML, sharing"]
```

Implement with one database per layer (or per schema) and tight grants: loaders write bronze, engineers write silver and gold, analysts read gold only.

## Environment strategy: dev, test, prod

```mermaid
flowchart TD
    P["PROD database"] -->|"nightly zero-copy clone"| T["TEST database"]
    T -->|"per branch clone"| D1["DEV_feature_x"]
    T -->|"per branch clone"| D2["DEV_feature_y"]
    CI["CI/CD pipeline"] -->|"deploys code"| T
    CI -->|"promotes after tests"| P
```

Options and tradeoffs:

| Pattern | Pros | Cons |
|---|---|---|
| Separate accounts per environment | Strongest isolation, separate network policies and billing | Data movement needed (share or replicate), more admin |
| Databases in one account (`DEV`, `TEST`, `PROD`) | Cheap, clones instant, simple | Shared limits, careful RBAC required |
| Hybrid: prod account plus nonprod account | Common compromise | Cross-account data refresh |

A one-account approach:

```sql
-- Refresh TEST from PROD each night (task)
CREATE OR REPLACE TASK ops.refresh_test
  WAREHOUSE = admin_wh SCHEDULE = 'USING CRON 0 1 * * * UTC'
AS
  CREATE OR REPLACE DATABASE analytics_test CLONE analytics
    DATA_RETENTION_TIME_IN_DAYS = 1;

-- Dev environment per developer
CREATE DATABASE analytics_dev_ana CLONE analytics_test;
GRANT ALL ON DATABASE analytics_dev_ana TO ROLE dev_ana_role;
```

Guidance: deploy code through Git and a tool (schemachange, dbt, Terraform for infrastructure objects, Snowflake CLI and Git integration with `EXECUTE IMMEDIATE FROM`). Mask production PII in clones (apply masking policies or run a scrub script after cloning). Use small warehouses and `DATA_RETENTION_TIME_IN_DAYS = 0 or 1` in nonprod, and drop dev clones after merge (automated by a nightly cleanup).

```sql
-- Deploy a SQL script straight from a Git repository stage
EXECUTE IMMEDIATE FROM @repos.analytics_repo/branches/main/sql/deploy.sql
  USING (env => 'PROD');
```

## Cortex AI and ML overview

**Snowflake Cortex** exposes LLM and ML features as SQL functions that run inside Snowflake's governance boundary.

| Capability | Example |
|---|---|
| `AI_COMPLETE` / `SNOWFLAKE.CORTEX.COMPLETE` | Text generation with models hosted in Snowflake |
| `AI_CLASSIFY`, `SENTIMENT`, `SUMMARIZE`, `TRANSLATE`, `EXTRACT_ANSWER` | Task-specific functions |
| `AI_EXTRACT`, Document AI | Structured fields from PDFs and images |
| Cortex Search | Hybrid vector and keyword search service for RAG |
| Cortex Analyst | Natural-language to SQL over semantic models |
| Cortex Agents | Orchestrate tools over search and analyst |
| Cortex ML functions | Forecasting, anomaly detection, classification, top insights |
| Snowflake ML / Model Registry | Train in notebooks or Snowpark, register and serve models |

```sql
-- Sentiment and summarization on support tickets
SELECT ticket_id,
       SNOWFLAKE.CORTEX.SENTIMENT(body)                 AS sentiment,
       SNOWFLAKE.CORTEX.SUMMARIZE(body)                 AS summary
FROM support.tickets
WHERE created_at >= DATEADD('day', -1, CURRENT_TIMESTAMP())
LIMIT 3;

-- LLM prompt with structured output
SELECT SNOWFLAKE.CORTEX.COMPLETE(
  'mistral-large2',
  'Classify this ticket as BILLING, BUG or OTHER. Answer with one word. Ticket: ' || body) AS category
FROM support.tickets LIMIT 3;
```

```text
TICKET_ID  SENTIMENT  SUMMARY
8841       -0.72      Customer was charged twice for the December plan and requests a refund.
8842        0.55      User thanks support for fast resolution of login issue.
```

Time-series forecasting with the ML function:

```sql
CREATE OR REPLACE SNOWFLAKE.ML.FORECAST sales_forecast(
  INPUT_DATA => SYSTEM$REFERENCE('TABLE', 'gold.daily_sales'),
  TIMESTAMP_COLNAME => 'DAY', TARGET_COLNAME => 'REVENUE');

CALL sales_forecast!FORECAST(FORECASTING_PERIODS => 14);
```

**How it flows — a Cortex AI function call**

```mermaid
flowchart LR
  Q["SQL query<br/>SELECT CORTEX.COMPLETE(model, prompt)"]:::input --> RB{"Role has<br/>CORTEX_USER?"}:::logic
  RB -->|no| DN["Access denied"]:::warn
  RB -->|yes| LM["LLM hosted in Snowflake<br/>data stays in boundary"]:::logic
  LM --> OUT["Generated text per row<br/>billed in tokens"]:::step
  OUT --> CA["Write results to a table<br/>cache, do not regenerate"]:::data
  CA --> USE["Dashboards and apps<br/>read stored results"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The call runs inside Snowflake under normal role checks and is billed per token. Persisting the output avoids paying for the same generation twice.

Considerations: token-based credit costs (check the consumption table for each model), data stays in the Snowflake region boundary (cross-region inference is a setting), and RBAC governs access through the `SNOWFLAKE.CORTEX_USER` database role. Test prompts on small samples before running across millions of rows, and cache results in a table rather than regenerating.

## Streamlit in Snowflake

Streamlit apps run inside Snowflake, with the viewer's role and your warehouse, so no hosting or credential handling is needed.

```python
import streamlit as st
import pandas as pd
from snowflake.snowpark.context import get_active_session

session = get_active_session()
st.title("Revenue explorer")

country = st.selectbox("Country", [r[0] for r in
          session.sql("select distinct country from gold.dim_customer order by 1").collect()])

df = session.sql("""
    select d.full_date as day, sum(f.amount) as revenue
    from gold.fact_orders f
    join gold.dim_date d using (date_key)
    join gold.dim_customer c on c.customer_key = f.customer_key
    where c.country = ? group by 1 order by 1""", params=[country]).to_pandas()

st.line_chart(df, x="DAY", y="REVENUE")
st.metric("Total revenue", f"{df['REVENUE'].sum():,.0f}")
```

```sql
CREATE STREAMLIT analytics.revenue_app
  ROOT_LOCATION = '@analytics.apps/revenue_app'
  MAIN_FILE = 'app.py'
  QUERY_WAREHOUSE = bi_wh;
GRANT USAGE ON STREAMLIT analytics.revenue_app TO ROLE analyst;
```

**How it flows — Streamlit in Snowflake**

```mermaid
flowchart LR
  V["Viewer opens app<br/>role ANALYST"]:::input --> A["app.py runs inside Snowflake<br/>get_active_session()"]:::step
  A --> C{"Cached within<br/>ttl 600 s?"}:::logic
  C -->|yes| CR["Reuse cached DataFrame<br/>no warehouse use"]:::output
  C -->|no| SQ["session.sql query<br/>on QUERY_WAREHOUSE bi_wh"]:::step
  SQ --> PL["RBAC and masking<br/>apply to viewer role"]:::logic
  PL --> UI["Chart and metrics<br/>rendered in browser"]:::output
  SQ --> CS["Store in cache"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The app code executes in the platform under the viewer's role, so policies apply automatically. Caching spares the warehouse repeated identical queries.

Use caching (`@st.cache_data(ttl=600)`) to cut warehouse use, and share the app by granting access to roles, not by publishing URLs.

## End-to-end reference architecture on Azure

```mermaid
flowchart LR
    subgraph SRC["Sources"]
        S1["SQL Server / ERP"]
        S2["SaaS apps"]
        S3["Event Hubs / Kafka"]
        S4["Files on ADLS Gen2"]
    end
    subgraph ING["Ingestion"]
        ADF["Azure Data Factory"]
        ELT["ELT connectors"]
        SS["Snowpipe Streaming"]
        SP["Snowpipe auto-ingest"]
    end
    subgraph SNOW["Snowflake on Azure"]
        BR["Bronze"]
        SI["Silver (dynamic tables, dbt)"]
        GO["Gold (marts)"]
        AI["Cortex and Snowpark ML"]
    end
    subgraph CON["Consumption"]
        PBI["Power BI"]
        APP["Streamlit apps"]
        SH["Shares and listings"]
    end
    S1 --> ADF
    S2 --> ELT
    S3 --> SS
    S4 --> SP
    ADF --> BR
    ELT --> BR
    SS --> BR
    SP --> BR
    BR --> SI --> GO
    GO --> PBI
    GO --> APP
    GO --> SH
    GO --> AI
```

Supporting design decisions:

| Concern | Design |
|---|---|
| Identity | Entra ID SSO plus SCIM; service principals via key-pair or workload identity |
| Network | Azure Private Link to Snowflake, network policy on private endpoint ids, ADLS firewall allowing Snowflake VNet |
| Storage access | Storage integration (service principal), least privilege on containers |
| Secrets | Azure Key Vault for private keys and passphrases |
| Transformation | dbt in Azure DevOps or GitHub Actions, run with `TRANSFORMER` role, tagged queries |
| Warehouses | `LOAD_WH` (XS), `TRANSFORM_WH` (M, scale by DAG), `BI_WH` (multi-cluster, S/M), `ADHOC_WH` (S, 60s suspend) |
| Governance | Tag-based masking, row access, access history audit, object tagging for PII |
| DR | Failover group to a paired region, Client Redirect connection URL |
| Cost control | Resource monitors per warehouse, budgets for serverless, query tags, monthly review |
| CI/CD | Git repos, clone-per-PR environments, slim CI with `dbt --defer` |

Warehouse separation by workload prevents ETL from slowing BI and makes cost attributable.

## Snowflake vs Synapse / Fabric vs Databricks

| Dimension | Snowflake | Azure Synapse / Microsoft Fabric | Databricks |
|---|---|---|---|
| Core model | Managed cloud data warehouse and platform; storage and compute separated | Synapse: dedicated SQL pools plus Spark; Fabric: unified SaaS on OneLake (Delta/Parquet) | Lakehouse on Delta Lake and Spark, notebooks first |
| Strengths | Simplicity, SQL, concurrency, sharing, minimal tuning | Tight Power BI and Microsoft integration, single SaaS bill in Fabric | Large-scale data engineering, ML and streaming, open formats |
| Compute | Virtual warehouses (T-shirt sizes) | Capacity units (Fabric), DWUs (Synapse dedicated) | Clusters, SQL warehouses, serverless |
| Storage | Proprietary managed format; Iceberg tables supported | OneLake open Delta | Delta Lake in your cloud storage (Unity Catalog) |
| Governance | RBAC, masking, tags, access history | Purview, Fabric workspace roles and OneLake security | Unity Catalog |
| Data sharing | Native secure sharing, Marketplace, clean rooms | Fabric shortcuts, Delta sharing via other tools | Delta Sharing (open protocol) |
| ML and AI | Snowpark ML, Cortex | Fabric Data Science, Azure ML, Azure OpenAI | MLflow, Mosaic AI, strongest ML tooling |
| Multi-cloud | AWS, Azure, GCP | Azure only | AWS, Azure, GCP |
| Typical fit | SQL-centric analytics, data products, mixed workloads | Microsoft-centric shops consolidating on Fabric | Engineering and ML heavy teams, streaming |
| Cost model | Credits per warehouse-second | Capacity reservation (Fabric) | DBUs plus cloud VMs |

These are generalizations that shift with each release, so verify specifics before an architecture decision. In practice, Snowflake and Databricks increasingly overlap (Iceberg support, Snowpark vs Spark, SQL warehouses), and Fabric attracts Microsoft-first organizations. Many enterprises run Snowflake with Power BI and ADF on Azure, or combine Databricks engineering with Snowflake serving.

## Interview cheat sheet

**Architecture.** Three layers: cloud services (metadata, optimizer, security), compute (virtual warehouses, independent and elastic), storage (immutable compressed columnar micro-partitions of 50 to 500 MB uncompressed). Compute is isolated per warehouse, so workloads do not contend.

**Performance.** Pruning through micro-partition metadata, clustering keys for large tables with filter patterns, search optimization for point lookups, result cache (24 hours, free), local disk cache per warehouse, query profile to diagnose spills, scan ratios, and exploding joins. Scale up for single slow queries, scale out (multi-cluster) for concurrency.

**Loading.** `COPY INTO` for batch with stage and file format, Snowpipe for continuous file loads, Snowpipe Streaming for rows, 100 to 250 MB compressed files, `ON_ERROR` options, `VALIDATE`.

**Semi-structured.** VARIANT, `:` path notation, `FLATTEN` with `LATERAL`, `PARSE_JSON`, schema detection with `INFER_SCHEMA`.

**Data protection.** Time Travel (0 to 90 days), Fail-safe (7 days), cloning (metadata only), `UNDROP`, replication and failover groups.

**Pipelines.** Streams (offset-based CDC), tasks (cron or after), task graphs, dynamic tables (declarative with target lag), serverless tasks.

**Security.** RBAC with role hierarchy, system roles, future grants, masking and row access policies, tag-based masking, network policies, MFA and key-pair, SSO and SCIM, Private Link.

**Cost.** Credits per second, doubling by size, 60-second minimum, cloud services 10 percent rule, resource monitors for warehouses, budgets for serverless, storage includes Time Travel and Fail-safe.

Frequently asked questions with crisp answers:

| Question | Short answer |
|---|---|
| Difference between Time Travel and Fail-safe? | Time Travel is user-accessible and configurable; Fail-safe is 7 days, Snowflake-only recovery |
| Why is cloning free at creation? | Only metadata is copied; micro-partitions are shared until changed |
| Scale up vs scale out? | Up (bigger size) for complex single queries; out (multi-cluster) for concurrency |
| What is a micro-partition? | Immutable columnar storage unit with metadata (min, max, counts) enabling pruning |
| Stream vs dynamic table? | Stream exposes raw deltas for custom logic; dynamic table declares the result and refreshes automatically |
| Secure view vs view? | Secure hides definition and prevents optimizer-based leakage; required for sharing |
| How do you load only new files? | COPY load metadata (64 days) or Snowpipe file tracking; `FORCE = TRUE` overrides |
| How to reduce cost quickly? | Check top warehouses and queries, lower auto-suspend, right-size, reduce retention, add monitors |
| Transient vs permanent table? | Transient has no Fail-safe and max 1 day Time Travel |
| How to secure PII? | Tag columns, tag-based masking, row access policies, access history audit |

A model answer to "Design a pipeline from ADLS to dashboards": land files via ADF into ADLS; Snowpipe auto-ingest into bronze tables with VARIANT; a stream plus task or dynamic tables to produce silver; dbt gold marts with tests; Power BI Import on gold views with SSO; masking by tag; resource monitors, query tags, failover group for DR.

## Key points
- Star schemas suit BI on Snowflake; Data Vault suits auditable multi-source integration; medallion layers organize raw to curated data.
- Constraints are informational, so enforce quality with tests and pipeline logic.
- Zero-copy clones support dev, test and per-PR environments; scrub or mask sensitive data in them.
- Choose between account-per-environment isolation and database-per-environment convenience based on risk and cost.
- Cortex brings LLM, search, analyst, and ML functions into SQL under existing governance.
- Streamlit in Snowflake delivers apps with no hosting and viewer-based access control.
- On Azure, combine ADF or Snowpipe ingestion, Private Link, Key Vault, dbt, Power BI, and failover groups.
- Compare platforms by workload: SQL-centric analytics (Snowflake), Microsoft-centric consolidation (Fabric), engineering and ML depth (Databricks).
- For interviews, know the three-layer architecture, micro-partitions, cost model, pipelines primitives and security model cold.

## Quiz
Q: What is the role of constraints such as `PRIMARY KEY` in Snowflake?
- [ ] They are enforced on insert
- [x] They are informational (except `NOT NULL`), so pipelines must enforce uniqueness
- [ ] They create indexes
- [ ] They partition the table
Why: Snowflake does not enforce primary, foreign, or unique constraints.

Q: In Data Vault 2.0, which structure stores descriptive attributes with history?
- [ ] Hub
- [ ] Link
- [x] Satellite
- [ ] Bridge
Why: Satellites hold attributes over time, keyed by the hub or link hash key.

Q: What is the main benefit of cloning production into a test database nightly?
- [ ] It reduces production load permanently
- [x] Realistic data for testing at near-zero storage and instant creation
- [ ] It replaces backups completely
- [ ] It enables cross-region failover
Why: Zero-copy clones share micro-partitions, so they are fast and cheap until data diverges.

Q: Which Snowflake feature turns natural-language questions into SQL over a semantic model?
- [ ] Cortex Search
- [x] Cortex Analyst
- [ ] Snowpipe
- [ ] Dynamic tables
Why: Cortex Analyst converts business questions to SQL guided by semantic definitions.

Q: A single complex query is slow while concurrency is low. What is the first scaling action?
- [x] Scale up to a larger warehouse size
- [ ] Add more clusters to a multi-cluster warehouse
- [ ] Increase retention
- [ ] Add a resource monitor
Why: Multi-cluster helps concurrency; a bigger size gives one query more compute.

Q: Why does Streamlit in Snowflake simplify security?
- [ ] It bypasses RBAC
- [ ] It requires a public URL
- [x] It runs inside Snowflake under role-based access, so no external hosting or credentials are needed
- [ ] It stores data outside Snowflake
Why: The app executes in the platform and respects the viewer's roles and policies.
