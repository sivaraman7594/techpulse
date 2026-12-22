<!-- part: Architecture -->
# Architecture Patterns, Cost and Interview Prep
> Combine capacity modes, TTL, analytics, vector search and clear selection criteria into an architecture that is cheap to run and easy to defend in a design review.

## Cost optimization

Cosmos DB cost is dominated by **provisioned or consumed RUs** (times regions), then storage, then extras (backup, dedicated gateway, analytical store). Almost every saving comes from needing fewer RUs.

### Capacity modes

| Mode | Billing | Best for | Limits |
|------|---------|----------|--------|
| Provisioned manual | Fixed RU/s per hour | Steady, predictable load | You pay for idle capacity |
| Provisioned autoscale | Billed on the highest RU/s used each hour, scaling between 10 and 100 percent of max (rate is about 1.5x the manual per RU/s) | Spiky or unpredictable load | Min max-RU is 1,000 |
| Serverless | Pay per RU consumed plus storage | Dev/test, low or sporadic traffic | Single region, 1 TB storage, up to about 5,000 RU/s burst per container, no shared throughput |
| Shared database throughput | RU/s shared among up to 25 containers | Many small containers | Noisy neighbors |
| Free tier | First 1,000 RU/s and 25 GB free per subscription account | Learning, tiny prod | One per subscription |

Rule of thumb: autoscale beats manual when your average utilization is below roughly 66 percent of peak, because the autoscale premium is about 50 percent. If you are above that most of the time, use manual and scale with a schedule.

```bash
# switch a container to autoscale with max 4000 (scales 400-4000)
az cosmosdb sql container throughput migrate -a myacct -g rg-data -d shop -n orders -t autoscale
az cosmosdb sql container throughput update -a myacct -g rg-data -d shop -n orders --max-throughput 4000

# serverless account
az cosmosdb create -n devacct -g rg-dev --capabilities EnableServerless --locations regionName=westeurope
```

```python
# scheduled scale-down (run from a timer-triggered function)
from azure.cosmos import CosmosClient
container = CosmosClient(ENDPOINT, credential=cred).get_database_client("shop").get_container_client("orders")
container.replace_throughput(400)        # night
# container.replace_throughput(5000)     # business hours
print(container.get_throughput().offer_throughput)
```

### Other levers

- **Reserved capacity**: commit to 1 or 3 years of RU/s per region for up to about 20 percent (1 year) and 30 percent (3 years) off. Reservations apply to provisioned throughput including autoscale (at the multiplied rate), not serverless. Reserve the steady baseline only, and use autoscale for the peaks above it.
- **TTL** (chapter 11) cuts storage and index cost for logs, sessions and events. Deleting through TTL costs nothing in RUs.
- **Index policy**: exclude unused paths (chapter 13); can cut write RUs 30 to 60 percent on wide documents.
- **Item size**: keep large blobs out, compress or split rarely read data into a separate container or into Blob Storage.
- **Point reads** instead of queries, and fewer, cheaper queries via denormalization.
- **Cross-partition queries**: remove them. Each can cost dozens of times more.
- **Regions**: each region multiplies RU cost; do not add a region for DR if backups plus a restore runbook satisfy the RTO. Use zones for in-region HA instead.
- **Analytical store** instead of heavy analytic queries on the transactional store.
- **Integrated cache** for read-heavy hot items (0 RU hits), if reads dominate.
- **Dev/test** on serverless or the emulator (Linux emulator in Docker, vNext).

```mermaid
flowchart TD
    S["Cost review"] --> U{"Traffic pattern"}
    U -->|"Tiny or sporadic"| SV["Serverless"]
    U -->|"Spiky"| AU["Autoscale"]
    U -->|"Steady baseline"| MN["Manual plus reservation"]
    AU --> T["Add TTL and index trim"]
    MN --> T
    SV --> T
    T --> Q["Fix cross-partition queries"]
```

## Analytics: Synapse Link and Fabric mirroring

Running heavy aggregate queries on the transactional store burns RUs and risks latency. Two zero-ETL options export data into a column store automatically, without consuming provisioned RUs:

| | Azure Synapse Link (analytical store) | Fabric mirroring |
|--|----------------------------------------|------------------|
| Mechanism | Enable analytical store on the container, a column-oriented copy maintained by the service | Continuous replication into OneLake as Delta tables |
| Query engines | Synapse Spark and Synapse serverless SQL | Fabric SQL endpoint, Spark, Power BI Direct Lake |
| Sync latency | Typically under 2 minutes | Near real time (seconds to minutes) |
| Cost model | Analytical storage plus analytical operations, no RU impact | Mirroring compute is free in Fabric for the replication; storage tiers per capacity |
| Prerequisite | Per container `analytical_storage_ttl` | Continuous backup on the account |
| Direction | Cosmos to analytics only | Cosmos to OneLake only |

Enabling analytical store:

```bash
az cosmosdb update -n myacct -g rg-data --enable-analytical-storage true
az cosmosdb sql container create -a myacct -g rg-data -d shop -n orders \
  --partition-key-path "/customerId" --throughput 1000 --analytical-storage-ttl -1
```

`analytical_storage_ttl = -1` keeps analytical data forever, independent from the transactional TTL, so you can expire hot data with TTL (cheap transactional store) while keeping history for BI.

Synapse serverless SQL against the analytical store:

```sql
SELECT customerId, COUNT(*) AS orders, SUM(total) AS revenue
FROM OPENROWSET(
    PROVIDER = 'CosmosDB',
    CONNECTION = 'Account=myacct;Database=shop;Key=<key>',
    OBJECT = 'orders'
) WITH (customerId varchar(50), total float) AS o
GROUP BY customerId
ORDER BY revenue DESC;
```

```mermaid
flowchart LR
    APP["Transactional app"] --> TS["Cosmos transactional store"]
    TS -->|"auto sync no RU"| AS["Analytical store"]
    TS -->|"mirroring"| OL["Fabric OneLake"]
    AS --> SY["Synapse Spark or SQL"]
    OL --> PBI["Power BI"]
    SY --> PBI
```

**How it flows — hot data versus history with TTL and analytical store**

```mermaid
flowchart LR
  A["Order written<br/>transactional store"]:::input --> B["Operational queries<br/>point reads, low RU"]:::step
  A --> C["Auto sync, no RU<br/>column-oriented copy"]:::data
  A --> D{"Transactional TTL<br/>expired?"}:::logic
  D -->|yes| E["Deleted from OLTP<br/>no RU charge"]:::warn
  C --> F{"analytical_storage_ttl = -1?"}:::logic
  F -->|yes| G["History kept forever<br/>even after TTL delete"]:::data
  G --> H["Synapse or Fabric<br/>BI and aggregates"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The transactional store stays small and cheap because TTL removes old items, while the analytical copy keeps history for reporting without spending any provisioned RU.

Schema notes: the analytical store applies a schema representation (well-defined by default for the NoSQL API: the first type seen for a property wins and type conflicts become nulls; the full-fidelity representation keeps type-suffixed columns). Choose it when enabling, because it cannot be changed later.

## Vector search and RAG

Cosmos DB for NoSQL has a native vector index, so embeddings live next to the operational data, with one partition key, one security model and one bill, instead of a separate vector database to keep in sync.

Container definition with a vector policy and index (embedding dimension 1536 for common models):

```python
from azure.cosmos import CosmosClient, PartitionKey

vector_embedding_policy = {
    "vectorEmbeddings": [{
        "path": "/embedding",
        "dataType": "float32",
        "distanceFunction": "cosine",
        "dimensions": 1536,
    }]
}
indexing_policy = {
    "indexingMode": "consistent",
    "automatic": True,
    "includedPaths": [{"path": "/*"}],
    "excludedPaths": [{"path": "/\"_etag\"/?"}, {"path": "/embedding/*"}],   # exclude from normal index
    "vectorIndexes": [{"path": "/embedding", "type": "diskANN"}],             # quantizedFlat or flat for small data
}

container = db.create_container_if_not_exists(
    id="docs",
    partition_key=PartitionKey(path="/tenantId"),
    indexing_policy=indexing_policy,
    vector_embedding_policy=vector_embedding_policy,
)
```

| Index type | Notes |
|------------|-------|
| flat | Exact brute force, up to 505 dimensions |
| quantizedFlat | Compressed vectors, up to 4,096 dimensions, good to about 50,000 vectors per partition |
| diskANN | Approximate nearest neighbor, low latency at large scale, up to 4,096 dimensions |

The vector policy cannot be modified after creation (index type can be added to the indexing policy for new vector paths with some constraints), so design carefully.

Ingest chunks with embeddings and query with `VectorDistance`:

```python
from openai import AzureOpenAI
oai = AzureOpenAI(azure_endpoint=OAI_ENDPOINT, api_key=OAI_KEY, api_version="2024-10-21")

def embed(text: str) -> list[float]:
    return oai.embeddings.create(model="text-embedding-3-small", input=text).data[0].embedding

def ingest(tenant: str, doc_id: str, chunks: list[str]):
    for i, ch in enumerate(chunks):
        container.upsert_item({
            "id": f"{doc_id}-{i}", "tenantId": tenant, "docId": doc_id,
            "chunk": i, "text": ch, "embedding": embed(ch),
        })

def search(tenant: str, question: str, k: int = 5):
    return list(container.query_items(
        query="""SELECT TOP @k c.id, c.docId, c.text,
                        VectorDistance(c.embedding, @vec) AS score
                 FROM c
                 ORDER BY VectorDistance(c.embedding, @vec)""",
        parameters=[{"name": "@k", "value": k}, {"name": "@vec", "value": embed(question)}],
        partition_key=tenant,
    ))

def answer(tenant: str, question: str) -> str:
    hits = search(tenant, question)
    context = "\n\n".join(h["text"] for h in hits)
    chat = oai.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "system", "content": "Answer only from the context. Say 'unknown' otherwise."},
                  {"role": "user", "content": f"Context:\n{context}\n\nQuestion: {question}"}],
    )
    return chat.choices[0].message.content
```

Good practices:

- **Always filter** by the partition key (tenant) in the query. It gives multi-tenant isolation and fewer RUs.
- Combine vector distance with scalar filters (`WHERE c.docId = @d AND c.lang = 'en'`) for hybrid retrieval. Full-text search and `RRF` (Reciprocal Rank Fusion) allow hybrid ranking in recent versions.
- Exclude the vector path from the standard index (shown above) to keep write RUs low.
- Store the **embedding model name and version** in each item so you can re-embed when you change models.
- Chunk by meaning (200 to 500 tokens, with overlap), and keep chunk text, source and offsets for citations.
- Cosmos DB is also useful for the **chat history and agent memory** store: partition by `sessionId`, TTL old sessions.

```mermaid
sequenceDiagram
    participant U as User
    participant A as API
    participant E as Embedding model
    participant C as Cosmos DB vector index
    participant L as LLM
    U->>A: question
    A->>E: embed question
    E-->>A: vector
    A->>C: VectorDistance top K in tenant partition
    C-->>A: chunks
    A->>L: prompt with chunks
    L-->>A: grounded answer
    A-->>U: answer with citations
```

## Migrating from SQL Server

Do not translate tables one-to-one. Model for **access patterns**, embed what is read together, reference what changes independently.

| SQL Server | Cosmos DB for NoSQL |
|------------|---------------------|
| Database | Database |
| Table | Container (many entity types often share one container, with a `type` field) |
| Row | Item (JSON document) |
| Primary key | `id` plus partition key (the logical key is the pair) |
| Clustered index | The container's automatic index and the partition key |
| Foreign key and JOIN | Embedding, or reference ids with an application-side join; `JOIN` inside the document for arrays only |
| One-to-many child table | Embedded array (if bounded), or separate items in the same partition |
| Many-to-many | Reference arrays, or a mapping item, denormalized copies |
| Identity column | GUID, ULID or application-generated id |
| Transactions across tables | Transactional batch or stored procedure within one partition key |
| Triggers | Change feed (async) or server-side triggers (opt in) |
| Views | Materialized views via change feed |
| Stored procedures | JavaScript stored procedures (limited to partition) or app code |
| Schema (DDL migrations) | Schema-on-read with a `schemaVersion` field |
| CHECK/UNIQUE | Unique key policy (per partition) and app validation |
| Locks, isolation levels | Optimistic concurrency with ETag; consistency levels for replicas |
| Full-text and ad-hoc reporting | Full-text index, analytical store or Fabric mirroring |
| Row-level security | Partition per tenant plus RBAC scoping |
| `OFFSET FETCH` | Continuation tokens |

Order and order lines, relational form versus document form:

```sql
-- SQL Server: three tables
-- Orders(OrderId, CustomerId, OrderDate, Status)
-- OrderLines(OrderId, LineNo, Sku, Qty, Price)
-- Customers(CustomerId, Name, Email)
SELECT o.OrderId, c.Name, l.Sku, l.Qty
FROM Orders o JOIN Customers c ON c.CustomerId = o.CustomerId
JOIN OrderLines l ON l.OrderId = o.OrderId WHERE o.CustomerId = 42;
```

```json
{
  "id": "o-1001",
  "customerId": "c-42",
  "type": "order",
  "orderDate": "2026-11-05T09:12:00Z",
  "status": "paid",
  "customerName": "Ada Lovelace",
  "lines": [
    { "lineNo": 1, "sku": "A-1", "qty": 2, "price": 19.95 },
    { "lineNo": 2, "sku": "B-7", "qty": 1, "price": 20.00 }
  ]
}
```

**How it flows — migrating from SQL Server**

```mermaid
flowchart LR
  A["Inventory queries and transactions<br/>with rate and latency"]:::input --> B["Choose containers and partition keys<br/>from access patterns"]:::logic
  B --> C["Transform<br/>join order + lines into one item"]:::step
  C --> D["Bulk upsert load<br/>throughput raised temporarily"]:::data
  D --> E["CDC keeps Cosmos in sync<br/>SQL still source of truth"]:::step
  E --> F{"Dual-read results<br/>and RU match?"}:::logic
  F -->|no| B
  F -->|yes| G["Cut over<br/>Cosmos becomes source of truth"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Design from the access patterns first, load and sync in phases, and only cut over once reads from both systems agree and the RU cost is as expected.

Migration steps:

1. Inventory the **queries and transactions**, not the tables. List each with frequency and latency need.
2. Choose container(s) and partition keys from those patterns (chapters 3 and 4).
3. Build a transformation (Azure Data Factory copy activity with the Cosmos DB sink, Spark, or a script).
4. Bulk load in **upsert** mode with bulk or an ADF pipeline, at temporarily raised throughput.
5. Keep SQL as source of truth during a phase, sync with CDC (Debezium or Data Factory CDC), then dual-read, then cut over.
6. Replace joins with embedding and denormalized copies, kept in sync via the change feed.
7. Load test with production-shaped data and verify RU per operation before sizing.

```python
# minimal transform-and-load sample using pyodbc and bulk upsert
import pyodbc, asyncio
from azure.cosmos.aio import CosmosClient

conn = pyodbc.connect(SQL_CONN)
cur = conn.cursor()
cur.execute("SELECT o.OrderId, o.CustomerId, o.OrderDate, o.Status FROM Orders o")
orders = {r.OrderId: {"id": f"o-{r.OrderId}", "customerId": f"c-{r.CustomerId}", "type": "order",
                      "orderDate": r.OrderDate.isoformat(), "status": r.Status, "lines": []}
          for r in cur.fetchall()}
cur.execute("SELECT OrderId, LineNo, Sku, Qty, Price FROM OrderLines")
for r in cur.fetchall():
    orders[r.OrderId]["lines"].append({"lineNo": r.LineNo, "sku": r.Sku, "qty": r.Qty, "price": float(r.Price)})

async def load():
    async with CosmosClient(ENDPOINT, credential=KEY) as c:
        cont = c.get_database_client("shop").get_container_client("orders")
        sem = asyncio.Semaphore(64)
        async def put(d):
            async with sem:
                await cont.upsert_item(d)
        await asyncio.gather(*(put(d) for d in orders.values()))
asyncio.run(load())
```

## Cosmos DB versus SQL versus MongoDB

| Criterion | Cosmos DB for NoSQL | Azure SQL / SQL Server | MongoDB (Atlas or self-hosted) |
|-----------|---------------------|------------------------|--------------------------------|
| Model | JSON documents, SQL-like query | Relational tables, T-SQL | BSON documents, MQL |
| Scale | Horizontal by design, partitioned, elastic RU | Vertical first, read replicas, Hyperscale up to 100 TB | Horizontal via sharding |
| Latency | Single-digit ms point ops, SLA backed | Low ms, depends on indexes | Low ms |
| Global distribution | Turnkey multi-region, multi-write, 99.999 percent | Geo-replication, failover groups, single writer | Global clusters (Atlas) |
| Transactions | Single partition (batch, sprocs) | Full ACID across tables | Multi-document ACID (with cost) |
| Joins and ad hoc queries | Limited (self-join only), model for access patterns | Excellent | `$lookup`, aggregation framework |
| Consistency | Five tunable levels | Strong (primary) | Tunable read and write concerns |
| Pricing | RU based, predictable per operation | vCore/DTU, storage | Cluster size based |
| Operations | Fully managed, no patching | Managed (Azure SQL) or self-managed | Atlas managed or self-managed |
| Best for | Global, high-throughput apps with known access patterns, IoT, catalogs, profiles, gaming, AI memory | Complex relational reporting, strict integrity, mixed workloads | Teams with Mongo skills, portable multi-cloud documents |
| Avoid for | Heavy ad hoc analytics and many-to-many joins | Massive write scale across continents | Single-digit ms global SLAs with strict RU predictability |

Cosmos DB also offers a MongoDB API (RU or vCore based) when you need Mongo wire compatibility on Azure. Choose the NoSQL API for new builds that want the full feature set (change feed, hierarchical keys, vector search, all SDKs).

## End-to-end reference architecture

An order platform for a global retailer combines every chapter of this book.

```mermaid
flowchart TD
    U["Users"] --> FD["Front Door"]
    FD --> API1["API West Europe"]
    FD --> API2["API East US"]
    API1 -->|"Entra ID plus private link"| CDB["Cosmos DB two regions zones"]
    API2 -->|"Entra ID plus private link"| CDB
    CDB -->|"change feed"| FN["Functions"]
    FN --> SB["Service Bus"]
    FN --> MV["Materialized view container"]
    CDB -->|"analytical store or mirroring"| AN["Synapse or Fabric"]
    CDB -->|"vector index"| AI["RAG assistant"]
    CDB --> MON["Log Analytics and alerts"]
```

Design decisions and where they come from:

| Concern | Decision |
|---------|----------|
| Partition key | `/customerId` for orders; hierarchical `/tenantId`, `/userId` for multi-tenant containers |
| Point reads | `id` is the order number, API receives both ids |
| Access patterns beyond the key | Materialized views by status and by day through the change feed |
| Integrity | Batch for order plus outbox item, ETag concurrency for updates |
| Global | Two regions with zones, single write region, automatic failover, preferred locations set |
| Consistency | Session for APIs, Eventual for the dashboard reads |
| Security | Managed identities with Data Contributor, local auth disabled, private endpoints, CMK, encrypted SSN field |
| Cost | Autoscale with a reservation for the baseline, TTL on sessions and outbox, trimmed index |
| Analytics | Analytical store plus Synapse or Fabric mirroring, not queries against the OLTP container |
| Ops | Diagnostics to Log Analytics, alerts on normalized RU, 429, replication latency; continuous backup 30 days; DR drill each quarter |

## Interview cheat sheet

**Fast answers**

| Question | Answer |
|----------|--------|
| What is an RU? | Normalized cost unit of CPU, IO and memory; a 1 KB point read is 1 RU |
| Cheapest operation? | Point read (id plus partition key) |
| What limits a logical partition? | 20 GB of data and the physical partition's throughput share (10,000 RU/s per physical partition) |
| How is throughput split? | Evenly across physical partitions; hot key means 429 despite spare total RU |
| Transaction scope? | One logical partition (batch up to 100 operations or stored procedure) |
| Default consistency? | Session |
| Strong with multi-region writes? | Not allowed |
| Five consistency levels? | Strong, Bounded Staleness, Session, Consistent Prefix, Eventual |
| Change feed guarantees? | Per partition key order, at least once, latest version (or all versions and deletes with continuous backup) |
| Optimistic concurrency? | `_etag` with If-Match, 412 on conflict |
| Unique key scope? | Per logical partition |
| TTL values? | Container: null, -1, N; item: ttl seconds, -1 never |
| 429 means? | Throttled; SDK retries; fix skew or add RU/autoscale |
| How to cut cost? | Fewer cross-partition queries, index trimming, autoscale or serverless, reservations, TTL |
| Auth best practice? | Entra ID RBAC with managed identity, local auth disabled, private endpoints |
| Backup modes? | Periodic (support ticket) and continuous PITR (7 or 30 days, new account) |
| Analytics? | Analytical store with Synapse Link or Fabric mirroring |
| Vector search? | `VectorDistance` with flat, quantizedFlat or diskANN index |

**How it flows — sharded counter for a hot item (question 2)**

```mermaid
flowchart LR
  A["Like event<br/>post p-9"]:::input --> B["Pick shard<br/>random 0 to 9"]:::logic
  B --> C["Patch increment<br/>counter-p9-4, /count +1"]:::step
  C --> D["10 shard items<br/>writes spread over partitions"]:::data
  D --> E["Read total<br/>query SUM over 10 shards"]:::step
  E --> F["Display count<br/>or cache the sum"]:::output
  A -.->|single counter item| G["One item takes every write<br/>hot partition, 429s"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Splitting one hot counter into N items spreads the write load, and the total is the sum of the shards.

**Classic design questions**

1. *Design a multi-tenant SaaS.* Tenants of very different sizes: hierarchical partition key `/tenantId`, `/userId` or a synthetic key for whales. Per-tenant RU can be tracked with `CDBPartitionKeyRUConsumption`. Give large tenants dedicated containers or accounts.
2. *Design a global leaderboard or counter.* Avoid a single hot item. Shard the counter across N items (`counter-0..N`) and sum, or aggregate via change feed into a view.
3. *How do you guarantee an event is published when data is written?* Transactional batch plus outbox item plus change feed, with idempotent consumers.
4. *You have 429s with 30 percent total RU use.* Hot partition. Check normalized RU by partition range, find the hot key, change keys or use hierarchical keys, redistribute throughput as a stopgap.
5. *Why not join across containers?* The engine does not support cross-container joins, so denormalize or join in the app. Choose embedding versus referencing by read/write ratio and growth of the child set.
6. *What is the difference between replication and backup?* Replication copies every change (including bad ones) for availability. Backup gives point-in-time recovery from corruption or deletion.
7. *How do you do zero-downtime schema change?* Schema-on-read, add `schemaVersion`, handle old shapes in code, backfill using the change feed or a migration job.

## Key points
- Cost is RUs times regions: cut RU demand first (point reads, no fan-out, lean index), then choose capacity mode, then reservations.
- Autoscale suits spiky loads, serverless suits low or dev traffic, manual plus reservation suits steady baselines.
- TTL and analytical store split hot operational data from historical analytic data cheaply.
- Synapse Link uses a per-container analytical store; Fabric mirroring replicates into OneLake; neither consumes provisioned RUs.
- Native vector indexing (flat, quantizedFlat, diskANN) plus `VectorDistance` lets you build RAG on the operational store, filtered by partition key.
- When migrating from SQL Server, model by access patterns: embed bounded children, denormalize, and use change feed in place of triggers and views.
- Choose Cosmos DB for global scale, low latency and known access patterns; choose SQL for complex relational and ad hoc workloads.
- A good reference architecture layers Entra ID, private endpoints, change-feed integration, analytics offload, monitoring and rehearsed DR.

## Quiz
Q: When is autoscale usually cheaper than manual provisioned throughput?
- [ ] When the workload is flat at peak all day
- [x] When average utilization is well below peak, roughly under two thirds
- [ ] When using serverless
- [ ] When there is only one container

Why: Autoscale costs about 1.5x per RU/s, so it pays off only when it lets you run well below the peak most of the time.

Q: How does the analytical store avoid impacting transactional performance?
- [ ] It runs queries on the same replicas using spare RUs
- [x] It is a separate column-oriented copy synced automatically, and analytic queries do not consume provisioned RUs
- [ ] It disables indexing
- [ ] It requires multi-region writes

Why: Analytical queries run on the separate store in Synapse or Fabric, isolated from the OLTP engine.

Q: What should you almost always include in a vector search query on a multi-tenant container?
- [ ] A full container scan
- [ ] `SELECT *` without TOP
- [x] The tenant partition key, plus `TOP k` with `ORDER BY VectorDistance`
- [ ] A UDF to compute similarity

Why: Scoping by partition key isolates tenants and lowers RU cost, and TOP with ORDER BY drives the vector index.

Q: How should a one-to-many order line table typically be modeled when lines are few and read with the order?
- [ ] A separate container with a join at query time
- [x] An embedded array inside the order item
- [ ] A unique key on the line number
- [ ] A stored procedure per line

Why: Embedding bounded children gives a single point read and atomic updates.

Q: An orders service shows 429s while total consumed RU is 30 percent of provisioned. What is the best first diagnosis?
- [ ] Add more regions
- [ ] Switch to Strong consistency
- [x] Check normalized RU by partition range for a hot partition key
- [ ] Disable TTL

Why: Throughput divides across physical partitions, so one hot range can throttle while totals look low.

Q: Which statement about replication and backup is correct?
- [ ] Replication replaces backups
- [ ] Backups provide low-latency reads
- [x] Replication provides availability but also copies deletions and corruption, so backups are still needed
- [ ] Continuous backup removes the need for multiple regions

Why: Only point-in-time backup lets you recover from logical errors; replication protects against infrastructure failure.
