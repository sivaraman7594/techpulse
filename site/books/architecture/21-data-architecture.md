<!-- part: APIs and Data -->
# Data Architecture
> Database per service, caching, sharding, polyglot persistence and consistency models decide how a system stores, scales and agrees on its data.

## Data is the hardest part to change
Code is easy to rewrite; data is not. Schemas, volumes, consistency expectations and ownership boundaries shape the whole architecture, and mistakes become expensive when production data exists. This chapter covers five decisions: who owns data, how to cache it, how to partition it, which stores to use and what consistency you promise.

```mermaid
flowchart TD
    D["Data architecture"] --> O["Ownership: database per service"]
    D --> C["Performance: caching"]
    D --> S["Scale: sharding and replication"]
    D --> P["Fit: polyglot persistence"]
    D --> K["Correctness: consistency models"]
```

## Database per service
**Intent:** each service owns its data store privately; other services access the data only through the owner's API or events.

**Problem solved:** a shared database couples services through the schema. A column rename breaks several teams, one team's heavy query slows another, and services cannot be deployed independently. A shared database is the most common cause of the distributed monolith (Chapter 13).

**Levels of isolation:** private tables within a shared server (enforced by schema permissions), a separate schema per service, or fully separate database instances. Start with the cheapest that is enforced; the key rule is no cross-service table access or joins.

```mermaid
flowchart LR
    O["Orders service"] --> OD[("Orders DB")]
    C["Catalog service"] --> CD[("Catalog DB")]
    B["Billing service"] --> BD[("Billing DB")]
    O -- "API / events" --> C
    O -- "API / events" --> B
```

**Consequences:**
- **No cross-service joins.** Compose by API calls (API composition), or maintain local read copies fed by events (event-carried state transfer).
- **No cross-service ACID transactions.** Use sagas and outbox (Chapter 18).
- **Reporting needs a plan:** stream data to a warehouse or lakehouse (via change data capture) rather than letting analytics query operational databases.
- **Duplication is normal.** The Orders service may store a product name snapshot at order time, which is often the correct business behaviour anyway (the price paid must not change if the catalog changes).

## Caching patterns
A cache trades freshness for speed and load reduction. Phil Karlton's joke applies: there are two hard things, cache invalidation and naming things.

**Cache-aside (lazy loading):** the application checks the cache; on a miss it loads from the database and populates the cache. The most common pattern.

```python
def get_product(pid):
    key = f"product:{pid}"
    cached = redis.get(key)
    if cached:
        return json.loads(cached)
    product = db.load_product(pid)
    redis.setex(key, 300, json.dumps(product))     # TTL 5 minutes
    return product

def update_product(pid, data):
    db.save_product(pid, data)
    redis.delete(f"product:{pid}")                  # invalidate
```

**Read-through:** the cache itself loads from the source on a miss. **Write-through:** writes go to the cache and database together; reads are always fresh but writes are slower. **Write-behind (write-back):** writes hit the cache and are flushed to the database asynchronously; fast but risks data loss. **Refresh-ahead:** proactively reload hot entries before expiry.

```mermaid
sequenceDiagram
    participant A as App
    participant C as Cache
    participant D as Database
    A->>C: "GET product 7"
    C-->>A: "miss"
    A->>D: "SELECT product 7"
    D-->>A: "row"
    A->>C: "SET product 7 (TTL)"
    A->>A: "return row"
```

**Layers of caching:** browser, CDN (static and cacheable API responses), gateway, application in-memory (fastest, per instance), distributed cache (Redis, Azure Cache for Redis, shared), and database buffers.

**Invalidation strategies:** TTL expiry (simple, tolerates staleness), explicit invalidation on write, event-driven invalidation from change events, and versioned keys.

**Problems to anticipate:**
- **Cache stampede (thundering herd):** a hot key expires and thousands of requests hit the database simultaneously. Mitigate with request coalescing (single flight or locks), jittered TTLs, stale-while-revalidate and early refresh.
- **Stale data:** decide what staleness is acceptable per data type.
- **Cache penetration:** requests for nonexistent keys bypass the cache; cache negative results or use Bloom filters.
- **Inconsistency:** race between a write and a repopulating read can cache old data; short TTLs bound the damage.
- **Cold start:** an empty cache after deployment can overwhelm the database; warm it up.
- **Memory pressure and eviction policy:** LRU or LFU; monitor hit ratio.

Cache only data that is read often, changes rarely and tolerates staleness. Do not cache what you cannot afford to be wrong, and always keep the source of truth elsewhere.

## Replication and sharding
**Replication** copies data across nodes for availability and read scale: a primary accepts writes while read replicas serve reads. Replica lag creates stale reads ("read your own writes" problems); route a user's reads to the primary shortly after their write, or use session consistency.

**Sharding (horizontal partitioning)** splits data across multiple databases, each holding a subset, to scale writes and storage beyond one node.

Strategies:
- **Range sharding:** by key ranges (date, alphabetical). Supports range queries but risks hot spots (all new data hits the latest shard).
- **Hash sharding:** hash of the key distributes evenly, but range queries scatter. Use **consistent hashing** so adding a node moves only a fraction of keys.
- **Directory (lookup) sharding:** a mapping service records where each key lives; flexible, with the directory as a dependency.
- **Geographic sharding:** by region, supporting data residency.

```mermaid
flowchart TD
    R["Router"] -- "hash(tenant id)" --> S1[("Shard 1")]
    R --> S2[("Shard 2")]
    R --> S3[("Shard 3")]
```

**Choosing a shard key** is the critical decision: high cardinality, even distribution, aligned with the dominant query pattern (tenant ID for multi-tenant SaaS). A bad key creates **hot partitions**. Challenges: cross-shard queries and transactions are expensive or unavailable; resharding is operationally heavy; schema migrations run per shard. Many managed services shard for you: Azure Cosmos DB uses a **partition key** and charges and scales by partition, so key choice drives both cost and performance; Azure SQL Hyperscale, PostgreSQL extensions such as Citus, and NoSQL stores like DynamoDB all offer variations. Delay manual sharding as long as vertical scaling, indexing, caching and read replicas suffice.

## Polyglot persistence
**Intent:** use different data stores for different needs rather than forcing everything into one.

| Need | Store type | Examples |
|---|---|---|
| Transactions, relations | Relational | PostgreSQL, SQL Server, Azure SQL |
| Flexible documents, global scale | Document | Cosmos DB, MongoDB |
| Caching, counters, sessions | Key-value | Redis |
| Full-text search | Search engine | Elasticsearch, Azure AI Search |
| Relationship traversal | Graph | Neo4j, Cosmos DB Gremlin |
| Metrics and sensor data | Time series | InfluxDB, Azure Data Explorer, TimescaleDB |
| Files and media | Object storage | Blob Storage, S3 |
| Analytics | Columnar warehouse or lakehouse | Synapse, Fabric, Snowflake, BigQuery |
| Semantic and vector search | Vector index | pgvector, Azure AI Search |

The benefit is fit-for-purpose performance. The cost is operational burden, more skills, and keeping stores in sync. Do not add a new database for marginal gains; modern relational systems handle JSON, full-text and vectors well enough for many cases. When you do use several stores, name one the **system of record** per piece of data and treat the others as derived (indexes, caches, projections fed by events or CDC).

## Consistency models
**ACID** (atomicity, consistency, isolation, durability) is the relational transaction model. **BASE** (basically available, soft state, eventually consistent) describes many distributed stores.

The **CAP theorem** says that during a network partition a system must choose between consistency and availability. **PACELC** extends it: even without partitions there is a trade-off between latency and consistency.

Models from strongest to weakest:
- **Strong (linearizable):** reads always see the latest write. Highest latency and lowest availability across regions.
- **Bounded staleness:** reads lag by at most K versions or T time.
- **Session:** within a session, you read your own writes and see monotonic reads. The default in Cosmos DB and a pragmatic choice.
- **Consistent prefix:** reads never see out-of-order writes.
- **Eventual:** replicas converge given time; fastest.

Cosmos DB exposes five levels of this spectrum as a tunable setting; DynamoDB and Cassandra offer per-request consistency.

**Practical guidance:** use strong consistency for money and inventory invariants inside one aggregate or service; accept eventual consistency between services and for read models; surface it honestly in UX ("processing"); use optimistic concurrency (ETag or version column) to detect conflicting writes; use conflict resolution (last-writer-wins, CRDTs, or merge logic) in multi-write-region setups. Define consistency per business operation rather than globally.

```csharp
// Optimistic concurrency with EF Core
public class Product
{
    public Guid Id { get; set; }
    public int Stock { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = null!;
}
// SaveChanges throws DbUpdateConcurrencyException if someone else changed the row
```

**Real-world example.** An e-commerce platform gives each service its own database. Orders use Azure SQL for transactions, catalog documents live in Cosmos DB partitioned by category, product pages are cached in Redis with cache-aside and five-minute TTLs plus event-driven invalidation, search runs on a search index fed by change events, and analytics reads from a warehouse loaded by CDC. Inventory reservations use strong consistency inside the Inventory service, while the storefront shows eventually consistent stock counts.

## Key points
- Each service should own its data; sharing a database couples services through the schema.
- Without joins or distributed transactions, compose by API, local read copies and sagas.
- Cache-aside is the default caching pattern; plan for invalidation, stampedes and staleness.
- Replication scales reads and availability; sharding scales writes and storage, with the shard key as the critical choice.
- Delay sharding until simpler scaling options are exhausted.
- Polyglot persistence uses the right store per need but adds operational cost; designate one system of record.
- Choose consistency per operation: strong for invariants, eventual between services, session as a pragmatic default.

## Quiz
Q: Why avoid sharing one database among microservices?
- [ ] Databases cannot handle multiple clients
- [x] Services become coupled through the schema and cannot evolve or deploy independently
- [ ] It makes queries impossible

Why: Schema changes and workloads of one team affect all others.

Q: What is a cache stampede?
- [ ] A cache running out of disk
- [x] Many simultaneous requests hit the database when a hot key expires
- [ ] A cache storing duplicate keys

Why: All requests miss at once and reload the same data, overloading the source.

Q: What makes a good shard key?
- [ ] A low-cardinality column such as status
- [x] A high-cardinality value that spreads load evenly and matches common queries
- [ ] An auto-incrementing timestamp only

Why: Poor keys create hot partitions and expensive cross-shard queries.

Q: Which consistency level guarantees a user reads their own writes within a session?
- [ ] Eventual
- [x] Session
- [ ] None of the standard levels

Why: Session consistency provides read-your-writes and monotonic reads within a session.
