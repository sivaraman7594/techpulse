<!-- part: Data engineering -->
# Snowpark Python
> Snowpark lets you write DataFrame-style Python that is translated to SQL and executed inside Snowflake, so the data never leaves the platform.

## What Snowpark is

Snowpark is a client library (`snowflake-snowpark-python`) plus a server-side runtime. You write transformations with a DataFrame API. The library builds a logical plan and, when you trigger an action, generates one SQL statement that runs on a virtual warehouse. Python code you register as a UDF or stored procedure runs in a sandbox on warehouse nodes.

```mermaid
flowchart LR
    A["Python client (DataFrame code)"] -->|"generates SQL"| B["Cloud services"]
    B --> C["Virtual warehouse"]
    C --> D["Micro-partitions"]
    C -->|"UDF / procedure code runs here"| E["Python sandbox"]
    C -->|"results"| A
```

Install and connect:

```bash
pip install "snowflake-snowpark-python[pandas]"
```

## Creating a session

```python
import os
from snowflake.snowpark import Session

connection_parameters = {
    "account":   os.environ["SF_ACCOUNT"],      # e.g. myorg-myaccount
    "user":      os.environ["SF_USER"],
    "authenticator": "SNOWFLAKE_JWT",
    "private_key_file": os.environ["SF_KEY_FILE"],
    "role":      "ANALYST_ROLE",
    "warehouse": "ANALYTICS_WH",
    "database":  "SALES",
    "schema":    "SILVER",
}
session = Session.builder.configs(connection_parameters).create()

print(session.sql("select current_user(), current_role(), current_warehouse()").collect())
```

```text
[Row(CURRENT_USER()='SVC_ETL', CURRENT_ROLE()='ANALYST_ROLE', CURRENT_WAREHOUSE()='ANALYTICS_WH')]
```

Inside a stored procedure or Snowflake Notebook, a session already exists; use `snowflake.snowpark.context.get_active_session()`.

## The DataFrame API

Sample data used below:

```sql
-- silver.orders(order_id, customer_id, order_date, amount, status)
-- silver.customers(customer_id, name, country, tier)
```

### select, filter, with_column

```python
from snowflake.snowpark.functions import col, lit, when, upper, to_date, sum as sum_, count, avg

orders = session.table("SILVER.ORDERS")
customers = session.table("SILVER.CUSTOMERS")

recent = (orders
    .filter((col("STATUS") == "SHIPPED") & (col("ORDER_DATE") >= "2026-01-01"))
    .select("ORDER_ID", "CUSTOMER_ID", "AMOUNT",
            (col("AMOUNT") * 1.2).alias("GROSS"))
    .with_column("SIZE_BAND",
        when(col("AMOUNT") > 500, lit("LARGE"))
        .when(col("AMOUNT") > 100, lit("MEDIUM"))
        .otherwise(lit("SMALL"))))

recent.show(3)
```

```text
-----------------------------------------------------------
|"ORDER_ID"  |"CUSTOMER_ID"  |"AMOUNT"  |"GROSS"  |"SIZE_BAND"  |
-----------------------------------------------------------
|1001        |17             |640.00    |768.000  |LARGE        |
|1002        |22             |85.50     |102.600  |SMALL        |
|1005        |17             |210.00    |252.000  |MEDIUM       |
-----------------------------------------------------------
```

### join

```python
joined = (recent.join(customers,
                      recent["CUSTOMER_ID"] == customers["CUSTOMER_ID"],
                      how="inner",
                      lsuffix="_O", rsuffix="_C")
          .select("ORDER_ID", "NAME", "COUNTRY", "AMOUNT", "SIZE_BAND"))
```

When both frames have a column of the same name, either pass `lsuffix`/`rsuffix` or join on a list of names (`on="CUSTOMER_ID"`), which deduplicates the key column.

```python
joined = recent.join(customers, on="CUSTOMER_ID", how="left")
```

### group_by and aggregation

```python
revenue_by_country = (joined
    .group_by("COUNTRY")
    .agg(sum_("AMOUNT").alias("REVENUE"),
         count("*").alias("ORDERS"),
         avg("AMOUNT").alias("AVG_ORDER"))
    .sort(col("REVENUE").desc()))

revenue_by_country.show(3)
```

```text
-----------------------------------------------
|"COUNTRY"  |"REVENUE"  |"ORDERS"  |"AVG_ORDER"  |
-----------------------------------------------
|GB         |182450.25  |402       |453.855      |
|DE         |120310.00  |288       |417.743      |
|FR         |88100.10   |190       |463.685      |
-----------------------------------------------
```

### Window functions

```python
from snowflake.snowpark import Window
from snowflake.snowpark.functions import row_number, rank, lag, sum as sum_

w_rank = Window.partition_by("CUSTOMER_ID").order_by(col("ORDER_DATE").desc())
w_running = (Window.partition_by("CUSTOMER_ID").order_by("ORDER_DATE")
             .rows_between(Window.UNBOUNDED_PRECEDING, Window.CURRENT_ROW))

ranked = (orders
    .with_column("RN", row_number().over(w_rank))
    .with_column("RUNNING_TOTAL", sum_("AMOUNT").over(w_running))
    .with_column("PREV_AMOUNT", lag("AMOUNT", 1).over(
        Window.partition_by("CUSTOMER_ID").order_by("ORDER_DATE"))))

latest_order_per_customer = ranked.filter(col("RN") == 1)
```

### Other frequent operations

| Task | Code |
|---|---|
| Distinct | `df.distinct()`, `df.drop_duplicates("A","B")` |
| Union | `df1.union_all(df2)`, `df1.union_by_name(df2)` |
| Rename / drop | `df.rename("A","B")`, `df.drop("C")` |
| Nulls | `df.fillna({"AMOUNT": 0})`, `df.dropna()` |
| Semi-structured | `col("PAYLOAD")["customer"]["id"].cast("int")`, `df.flatten(...)` |
| SQL fallback | `session.sql("select ...")` |
| Sampling | `df.sample(frac=0.01)` |
| Describe | `df.describe().show()` |
| Explain plan | `df.explain()` |

## Lazy execution

Transformations (`select`, `filter`, `join`, `group_by`) are lazy: they build a plan and run nothing. **Actions** trigger execution:

| Action | Effect |
|---|---|
| `collect()` | Run and return a list of `Row` objects |
| `show(n)` | Run with `LIMIT n` and print |
| `count()` | Run `SELECT COUNT(*)` |
| `to_pandas()` | Run and download as a pandas DataFrame |
| `to_local_iterator()` | Stream rows without loading all in memory |
| `write.save_as_table(...)`, `write.copy_into_location(...)` | Run and persist |

```python
df = session.table("SILVER.ORDERS").filter(col("AMOUNT") > 100)   # nothing executed
print(df.queries["queries"][-1])       # inspect the generated SQL
```

```text
SELECT  *  FROM ( SELECT * FROM (SILVER.ORDERS) WHERE ("AMOUNT" > 100) )
```

**How it flows — lazy execution**

```mermaid
flowchart LR
  T["Transformations<br/>filter, select, join, group_by"]:::step --> PL["Logical plan grows<br/>nothing runs yet"]:::data
  PL --> AC{"Action called?<br/>collect, show, count, save_as_table"}:::logic
  AC -->|no| PL
  AC -->|yes| SQ["Compile to one SQL<br/>nested query"]:::step
  SQ --> WH["Warehouse executes<br/>pruning and pushdown apply"]:::logic
  WH --> RS["Result<br/>rows, pandas, or new table"]:::output
  SQ -.->|invalid column or syntax| ER["Error surfaces here<br/>not at the faulty line"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each transformation only extends a plan. An action compiles the entire chain into a single SQL statement that Snowflake optimizes and runs.

Because the whole chain compiles into one nested query, Snowflake's optimizer pushes filters and prunes columns and partitions. Consequences:

- Do not call `collect()` or `to_pandas()` in the middle of a pipeline unless you need the data on the client; it moves data and breaks the single-plan optimization.
- Very long chains of `with_column` can generate deeply nested SQL. Break them with `df.cache_result()`, which materializes into a temporary table, when a plan gets huge or when you reuse one intermediate result several times.
- Errors from invalid SQL surface at the action, not where the faulty line was written.

```python
expensive = joined.group_by("COUNTRY").agg(sum_("AMOUNT").alias("R")).cache_result()
expensive.filter(col("R") > 1000).count()
expensive.sort("R").show()          # both reuse the temp table, no recomputation
```

## Writing tables

```python
# Overwrite or append
revenue_by_country.write.mode("overwrite").save_as_table("GOLD.REVENUE_BY_COUNTRY")
revenue_by_country.write.mode("append").save_as_table("GOLD.REVENUE_HISTORY")

# Other modes: "errorifexists" (default), "ignore", "truncate"
# Transient or temporary
revenue_by_country.write.mode("overwrite").save_as_table(
    "TMP_REVENUE", table_type="temporary")

# Create a view
revenue_by_country.create_or_replace_view("GOLD.V_REVENUE")

# Upload a pandas DataFrame
import pandas as pd
pdf = pd.DataFrame({"CODE": ["GB","DE"], "NAME": ["United Kingdom","Germany"]})
session.write_pandas(pdf, "REF_COUNTRY", auto_create_table=True, overwrite=True)
```

`write_pandas` stages Parquet files and runs `COPY INTO`, which is far faster than row inserts. Row-level modifications use the table API:

```python
from snowflake.snowpark.functions import col
t = session.table("SILVER.ORDERS")
t.update({"STATUS": "CLOSED"}, col("ORDER_DATE") < "2025-01-01")
t.delete(col("STATUS") == "CANCELLED")

# MERGE
src = session.table("RAW.ORDER_UPDATES")
t.merge(src, t["ORDER_ID"] == src["ORDER_ID"], [
    snowpark.WhenMatchedClause().update({"AMOUNT": src["AMOUNT"], "STATUS": src["STATUS"]}),
    snowpark.WhenNotMatchedClause().insert({"ORDER_ID": src["ORDER_ID"],
                                            "AMOUNT": src["AMOUNT"],
                                            "STATUS": src["STATUS"]}),
])
```

(Import with `from snowflake import snowpark` for the clause classes.) The result of `merge` is a `MergeResult(rows_inserted, rows_updated, rows_deleted)`.

## UDFs

Register a Python function so SQL and DataFrames can call it, executed on the warehouse.

```python
from snowflake.snowpark.functions import udf, col
from snowflake.snowpark.types import StringType, IntegerType

@udf(name="util.mask_email", is_permanent=True, stage_location="@my_stage",
     replace=True, packages=["snowflake-snowpark-python"],
     return_type=StringType(), input_types=[StringType()])
def mask_email(e: str) -> str:
    if not e or "@" not in e:
        return e
    user, dom = e.split("@", 1)
    return user[0] + "***@" + dom

session.table("SILVER.CUSTOMERS").select(mask_email(col("EMAIL"))).show(2)
```

```text
-------------------------
|"UTIL.MASK_EMAIL(EMAIL)"|
-------------------------
|a***@example.com        |
|b***@example.com        |
-------------------------
```

Temporary UDFs (the default, `is_permanent=False`) exist only for the session. Third-party libraries come from the Anaconda channel via `packages=["scikit-learn==1.3.*"]`; local modules go via `imports=[...]`.

### Vectorized UDFs and UDTFs

A vectorized (batch) UDF receives a pandas Series or DataFrame for many rows at once, which avoids per-row Python call overhead and lets you use NumPy/pandas speed.

```python
import pandas as pd
from snowflake.snowpark.functions import pandas_udf
from snowflake.snowpark.types import PandasSeriesType, PandasDataFrameType, FloatType

@pandas_udf(name="util.zscore", is_permanent=False, replace=True,
            return_type=PandasSeriesType(FloatType()),
            input_types=[PandasSeriesType(FloatType())],
            max_batch_size=10000, packages=["pandas"])
def zscore(s: pd.Series) -> pd.Series:
    return (s - s.mean()) / (s.std() + 1e-9)
```

Note that the mean is computed over each batch, not the full column, so use batch UDFs for row-wise math (vector ops, model inference, parsing) and not for global statistics. In SQL, the alternative is the `vectorized` handler decorator with `@vectorized(input=pd.DataFrame)` on a class-based UDF.

**How it flows — scalar versus vectorized UDF**

```mermaid
flowchart TD
  Q["SQL or DataFrame<br/>calls util.score(col)"]:::input --> K{"UDF type"}:::logic
  K -->|scalar| R1["Python called per row<br/>50 million calls"]:::warn
  K -->|vectorized| R2["Rows grouped in batches<br/>pandas Series, max_batch_size 10000"]:::step
  R1 --> M1["Overhead per call<br/>slow"]:::warn
  R2 --> M2["Vector math on batch<br/>model.predict_proba once per batch"]:::logic
  L["Model loaded once<br/>module level from stage import"]:::data --> M2
  M2 --> O["Result Series<br/>10 to 100 times faster"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Batching spreads the Python call cost over thousands of rows, and loading the model once avoids repeated setup. Per-batch statistics are the catch, so avoid global calculations.

Typical speedups: scoring a scikit-learn model across 50 million rows is commonly 10 to 100 times faster batched than row-by-row, since model load and Python call costs are amortized. Load heavy resources once, outside the handler:

```python
import pickle, sys
IMPORT_DIR = sys._xoptions["snowflake_import_directory"]
with open(IMPORT_DIR + "churn_model.pkl", "rb") as f:
    MODEL = pickle.load(f)          # loaded once per Python interpreter

def predict(batch: pd.DataFrame) -> pd.Series:
    return pd.Series(MODEL.predict_proba(batch)[:, 1])
```

## Stored procedures

```python
from snowflake.snowpark.functions import sproc
from snowflake.snowpark import Session

@sproc(name="etl.sp_rebuild_gold", is_permanent=True, stage_location="@my_stage",
       replace=True, packages=["snowflake-snowpark-python"])
def rebuild_gold(session: Session, min_amount: int) -> str:
    df = (session.table("SILVER.ORDERS")
          .filter(col("AMOUNT") >= min_amount)
          .group_by("CUSTOMER_ID").agg(sum_("AMOUNT").alias("TOTAL")))
    df.write.mode("overwrite").save_as_table("GOLD.BIG_SPENDERS")
    return f"rows={df.count()}"

print(session.call("etl.sp_rebuild_gold", 100))
```

```text
rows=1840
```

Stored procedures are the right place for orchestration logic that issues many statements; schedule them with tasks. UDFs are for per-row computation inside a query.

## Local testing

The Snowpark local testing framework runs a large subset of the DataFrame API in memory with no connection, which is useful in CI.

```python
from snowflake.snowpark import Session
from snowflake.snowpark.functions import col
import pandas as pd

def test_big_orders():
    session = Session.builder.config("local_testing", True).create()
    df = session.create_dataframe(
        [[1, 50.0], [2, 700.0], [3, 120.0]], schema=["ORDER_ID", "AMOUNT"])
    result = df.filter(col("AMOUNT") > 100).sort("ORDER_ID").to_pandas()
    assert result["ORDER_ID"].tolist() == [2, 3]
```

You can patch tables from fixtures with `session.create_dataframe(...).write.save_as_table("SILVER.ORDERS")` and run your transformation functions unchanged. Not every function or SQL feature is supported locally (for example, some semi-structured and window frame cases); keep a few integration tests against a real dev clone as the final check, and structure code as pure functions `def transform(df: DataFrame) -> DataFrame` so both test levels reuse them.

## Snowpark vs pandas vs Spark

| Aspect | pandas | Spark (PySpark) | Snowpark |
|---|---|---|---|
| Execution | Single machine memory | Cluster you manage (or Databricks) | Snowflake warehouse |
| Data movement | Pull everything locally | Read from storage/JDBC | None; compute goes to data |
| Scale | Limited by RAM | Very large | Limited by warehouse size |
| API | Eager | Lazy | Lazy, Spark-like |
| Governance | Data copied out | Separate | Inherits RBAC, masking, row policies |
| Operational overhead | None | Cluster tuning | Resize warehouse |
| Ecosystem | Largest | Large (ML, streaming) | Growing; Anaconda channel packages |
| Cost model | Your machine | Cluster hours | Warehouse credits |

Practical advice: if your data is already in Snowflake, a Snowpark DataFrame replaces many `pandas.read_sql` plus transform patterns, with a gain in speed and security. The Snowpark pandas API (`import modin.pandas as pd` with the Snowpark plugin) goes further, translating familiar pandas code into SQL.

```python
import modin.pandas as pd
import snowflake.snowpark.modin.plugin
pd.session = session
df = pd.read_snowflake("SILVER.ORDERS")
print(df.groupby("STATUS")["AMOUNT"].sum())
```

Convert deliberately between worlds: `df.to_pandas()` for small results (plots, scikit-learn training samples), `session.create_dataframe(pandas_df)` to go back.

## Performance and cost notes

- Push filters early; they compile into `WHERE` and enable partition pruning.
- Avoid `collect()` on large frames; use `to_local_iterator()` or write to a table.
- Size the warehouse for the data volume, not for Python; the DataFrame work is SQL. UDF-heavy jobs may benefit from a Snowpark-optimized warehouse (more memory per node) for large model loads.
- Check generated SQL and the query profile of the underlying `QUERY_ID` (`df.queries`).
- Set a query tag for traceability: `session.query_tag = "etl:gold_build"`.

## Key points
- Snowpark DataFrames compile into SQL and run in Snowflake; the data stays in place.
- Transformations are lazy; actions such as `collect`, `show`, `count`, `to_pandas` and `save_as_table` execute them.
- Use `cache_result()` when a heavy intermediate is reused or the plan nests too deep.
- `save_as_table` supports `overwrite`, `append`, `truncate`, `errorifexists`; `write_pandas` uploads via staged Parquet.
- Python UDFs run per row; vectorized (pandas) UDFs process batches and are much faster for numeric and model-scoring work.
- Load models once at module level, using stage imports, not inside the handler.
- Stored procedures hold orchestration logic; tasks schedule them.
- Local testing mode lets CI run DataFrame code without a Snowflake connection, with some feature gaps.
- Compared with pandas and Spark, Snowpark trades ecosystem breadth for no data movement and inherited governance.

## Quiz
Q: What triggers execution of a Snowpark DataFrame chain?
- [ ] Calling `select()`
- [ ] Calling `filter()`
- [x] Calling an action such as `collect()`, `show()` or `save_as_table()`
- [ ] Creating the session
Why: Transformations only build a plan; actions send the generated SQL to Snowflake.

Q: Why is a vectorized UDF usually faster than a scalar Python UDF?
- [ ] It runs outside the warehouse
- [x] It processes batches as pandas objects, amortizing per-row call overhead
- [ ] It skips authentication
- [ ] It is compiled to SQL
Why: Batching reduces Python invocation overhead and enables vectorized libraries.

Q: What does `df.cache_result()` do?
- [ ] Caches the result on the client machine
- [ ] Disables the result cache
- [x] Materializes the DataFrame into a temporary table so later actions reuse it
- [ ] Converts it to pandas
Why: It writes the intermediate result to a temp table, limiting recomputation and query nesting.

Q: Which `save_as_table` mode replaces the table's contents and definition?
- [ ] `append`
- [ ] `ignore`
- [x] `overwrite`
- [ ] `errorifexists`
Why: `overwrite` drops and recreates the table with the DataFrame's data.

Q: What is the main benefit of Snowpark over pulling data into pandas?
- [ ] Python code runs faster than SQL
- [ ] No warehouse is needed
- [x] Computation moves to the data, avoiding transfer and keeping governance policies in force
- [ ] It supports every Python package
Why: Pushing computation into Snowflake avoids copying data out and respects RBAC and masking.

Q: How do you enable the local testing framework?
- [ ] `pip install snowpark-local`
- [x] Create the session with the `local_testing` config set to True
- [ ] Set `USE_LOCAL = TRUE` in SQL
- [ ] Run inside a stored procedure
Why: `Session.builder.config("local_testing", True).create()` creates an in-memory session without connecting.
