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
    A->>C: GET product 7
    C-->>A: miss
    A->>D: SELECT product 7
    D-->>A: row
    A->>C: SET product 7 (TTL)
    A->>A: return row
```

**How it flows — cache read with stampede protection**

```mermaid
flowchart LR
  RQ["Request<br/>GET product 7"]:::input --> HIT{"In Redis?"}:::logic
  HIT -->|yes, fresh| RET["Return cached value<br/>under 1 ms"]:::output
  HIT -->|yes, soft-expired| BG["Return stale value<br/>refresh in background"]:::step
  HIT -->|no| LOCK{"Got lock:key?<br/>SET NX, 10 s"}:::logic
  LOCK -->|yes, winner| DB[("Database<br/>load product 7")]:::data
  LOCK -->|no, wait| WT["Wait 50 ms<br/>re-read cache"]:::warn
  DB --> ST["Store in cache<br/>TTL 300 s plus jitter"]:::step
  ST --> RET
  WT --> RET
  BG --> RET
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Only one caller per key reloads from the database when a hot entry is missing, and the others wait for it. Soft expiry serves slightly stale data while a refresh runs, so expiry never causes a herd.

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

## Going deeper

### Stampede-proof cache-aside
The chapter's cache-aside sample has two flaws it warns about: no stampede protection and a race on invalidation. Here is a version with single-flight loading, jittered TTLs, negative caching and stale-while-revalidate.

```python
import asyncio, json, random, time
import redis.asyncio as redis

r = redis.from_url(REDIS_URL)
_inflight: dict[str, asyncio.Future] = {}       # per-process coalescing

async def get_product(pid: str) -> dict | None:
    key = f"product:{pid}"
    raw = await r.get(key)
    if raw is not None:
        doc = json.loads(raw)
        if doc["soft_expiry"] < time.time():                    # stale: refresh in background
            asyncio.create_task(_refresh(key, pid))
        return doc["value"]
    return await _load_once(key, pid)

async def _load_once(key, pid):
    if key in _inflight:                                         # coalesce local callers
        return await _inflight[key]
    fut = asyncio.get_running_loop().create_future()
    _inflight[key] = fut
    try:
        if await r.set(f"lock:{key}", "1", nx=True, ex=10):     # one loader across instances
            value = await db_load_product(pid)
            await _store(key, value)
        else:
            await asyncio.sleep(0.05)                           # let the winner populate
            raw = await r.get(key)
            value = json.loads(raw)["value"] if raw else await db_load_product(pid)
        fut.set_result(value)
        return value
    except Exception as e:
        fut.set_exception(e); raise
    finally:
        _inflight.pop(key, None)

async def _store(key, value):
    ttl = 300 + random.randint(0, 60)                           # jitter avoids synchronized expiry
    if value is None:
        ttl = 30                                                # negative cache: stops penetration
    doc = {"value": value, "soft_expiry": time.time() + ttl * 0.8}
    await r.set(key, json.dumps(doc), ex=ttl * 2)               # hard TTL longer than soft TTL
```

In .NET 9 and later, `HybridCache` provides the L1 (memory) plus L2 (Redis) layering and stampede protection out of the box:

```csharp
builder.Services.AddStackExchangeRedisCache(o => o.Configuration = cfg["Redis"]);
builder.Services.AddHybridCache(o => o.DefaultEntryOptions = new()
{
    Expiration = TimeSpan.FromMinutes(5), LocalCacheExpiration = TimeSpan.FromMinutes(1)
});

public async Task<Product?> Get(Guid id, CancellationToken ct) =>
    await _cache.GetOrCreateAsync($"product:{id}",
        async t => await _db.Products.FindAsync([id], t), cancellationToken: ct,
        tags: ["products"]);

await _cache.RemoveByTagAsync("products");     // bulk invalidation
```

Concurrent callers for the same key share one factory execution, which removes the herd within an instance; the L2 and tags give cross-instance behaviour.

### Failure scenarios for caches
1. **Redis is down.** Treat the cache as optional: catch the exception, fall through to the database with a short timeout and a circuit breaker (Chapter 19). Otherwise a cache outage becomes a total outage, and a surge of misses can then overload the database.
2. **Write-then-read race.** Thread A reads old row, thread B updates and deletes the key, thread A writes the old value into the cache. Mitigate with short TTLs, versioned keys (`product:7:v12`), or delete-after-write with a delayed second delete.
3. **Hot key.** One key takes 50 percent of traffic and saturates one Redis shard. Add an L1 in-process cache, or replicate the key under several suffixes.
4. **Deployment empties the cache.** Warm the top N keys before shifting traffic, and ramp traffic gradually.

### Cosmos DB: partition key design with real numbers
A logical partition holds up to 20 GB and its throughput is capped at 10,000 RU/s; physical partitions are 50 GB and 10,000 RU/s each. Cost is in request units (RU): a point read of a 1 KB item costs 1 RU, a write about 5 to 6 RU, and cross-partition queries multiply by the number of partitions touched.

| Container | Bad key | Good key | Why |
|---|---|---|---|
| Orders (multi-tenant) | `status` | `/tenantId` or hierarchical `/tenantId`, `/customerId` | High cardinality, queries are per tenant |
| Telemetry | `date` | `deviceId` plus time bucket | Date makes today's partition hot |
| Sessions | `/id` fine for point reads only | `/userId` if listing by user | Match the dominant query |

```bicep
resource container 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: db
  name: 'orders'
  properties: {
    resource: {
      id: 'orders'
      partitionKey: { paths: ['/tenantId', '/customerId'], kind: 'MultiHash', version: 2 }
      indexingPolicy: { indexingMode: 'consistent', excludedPaths: [{ path: '/payload/*' }] }
      defaultTtl: -1
    }
    options: { autoscaleSettings: { maxThroughput: 4000 } }     // scales 400 to 4000 RU/s
  }
}
```

```bash
az cosmosdb sql container throughput migrate --account-name cosmos-techpulse \
  --database-name shop --name orders --resource-group rg-data --throughput-type autoscale
az cosmosdb update -n cosmos-techpulse -g rg-data --default-consistency-level Session
```

Excluding large unqueried paths from the index cuts write RUs materially. Watch the "normalized RU consumption" metric by partition key range; one range at 100 percent while others idle is a hot partition.

### Read-your-writes with replicas
```csharp
public class ReadRouter(IDbContextFactory<AppDb> primary, IDbContextFactory<AppDbReplica> replica)
{
    public AppDb For(HttpContext ctx)
    {
        // a recent write by this user (cookie holds the write time) forces the primary
        var recentWrite = ctx.Request.Cookies.TryGetValue("lw", out var v)
            && DateTime.UtcNow - DateTime.Parse(v) < TimeSpan.FromSeconds(5);
        return recentWrite ? primary.CreateDbContext() : replica.CreateDbContext();
    }
}
```
Pick the window as a few times the observed p99 replica lag (monitor `replica_lag` metrics; Azure SQL and PostgreSQL Flexible Server both expose it).

**How it flows — read-your-writes with a primary and replicas**

```mermaid
flowchart LR
  W["User writes<br/>update profile"]:::input --> P[("Primary<br/>accepts writes")]:::data
  W --> CK["Set cookie lw<br/>last write time"]:::step
  P -->|async replication, lag under 1 s| RP[("Read replica")]:::data
  RD["Later read<br/>GET profile"]:::input --> RT{"Wrote within<br/>last 5 s?"}:::logic
  RT -->|yes| P
  RT -->|no| RP
  P --> FR["Fresh data<br/>user sees own change"]:::output
  RP --> ST["Possibly stale data<br/>acceptable for others"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A recent write sends that user's reads to the primary, so they never see their own change missing. Everyone else reads from replicas, accepting a little lag in exchange for read scale.

### Evolving schemas without downtime: expand and contract
Renaming `full_name` to `first_name` and `last_name` with services deployed independently:
1. **Expand:** add the new nullable columns; deploy code that writes both.
2. **Migrate:** backfill in batches (1,000 rows with a pause) to avoid locks and replica lag.
3. **Switch reads:** deploy code that reads the new columns, verify with metrics.
4. **Contract:** stop writing the old column, then drop it in a later release.

Never combine a destructive migration with the deploy that stops using the column; rollbacks then break.

**How it flows — expand and contract migration**

```mermaid
flowchart LR
  A["Expand<br/>add nullable first_name, last_name"]:::step --> B["Deploy v2<br/>writes old and new columns"]:::step
  B --> C["Backfill<br/>1,000 rows per batch, pause"]:::data
  C --> D["Deploy v3<br/>reads new columns"]:::step
  D --> V{"Metrics clean?<br/>no mismatches"}:::logic
  V -->|no| RB["Roll back to v2<br/>old column still valid"]:::warn
  V -->|yes| E["Stop writing full_name<br/>release N+1"]:::step
  E --> F["Contract<br/>drop full_name"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every intermediate release works with both the old and new schema, so any step can be rolled back. The destructive drop comes last, in a separate release.

### Choosing a data store: decision guide
| Requirement | Prefer | Avoid |
|---|---|---|
| Multi-row invariants, reporting joins | Relational (Azure SQL, PostgreSQL) | Document store with manual joins |
| Single-aggregate reads and writes at global scale, predictable key | Cosmos DB | Relational sharded by hand |
| Sub-millisecond lookups, counters, rate limits | Redis | Primary database for everything |
| Free-text, faceting, vector similarity | Azure AI Search, pgvector | LIKE '%x%' on OLTP tables |
| Append-heavy time series | ADX, TimescaleDB | Row-per-sample in OLTP |
| Heavy analytics | Fabric or Synapse, loaded by CDC | Queries on the operational primary |

### Consistency choices on Azure
| Level (Cosmos DB) | Read latency | Typical use |
|---|---|---|
| Strong | Highest, single write region only | Ledgers with global single-writer |
| Bounded staleness | High | Leaderboards, bounded lag guarantees |
| Session (default) | Low | Most user-facing apps |
| Consistent prefix | Low | Feeds that must stay ordered |
| Eventual | Lowest | Counters, non-critical reads |

Strong consistency in multiple regions costs a cross-region round trip per write, commonly 50 to 150 ms.

### Numbers and rules of thumb
- A healthy cache-aside hit ratio is above 90 percent for read-heavy data; below 70 percent, reconsider what you cache.
- Redis latency is typically under 1 ms in-region; in-process L1 is microseconds. A database call is 2 to 10 ms.
- Replica lag of under a second is normal; alert at 5 to 10 seconds.
- Scale-up first (vertical, indexes, replicas) is usually enough until a few TB or tens of thousands of writes per second.
- Keep Cosmos documents under about 100 KB; 2 MB is the hard cap.

### Senior-interview angles
- "Why not one big shared database to start?" You may, inside a modular monolith with schema-per-module; the sin is shared tables across independently deployed services.
- "Cache invalidation strategy?" TTL as the safety net plus event-driven delete on write; state the staleness SLA.
- "How would you reshard?" Use a logical shard map (many small logical shards over few physical) so moving data is a copy plus a directory flip, not a rehash.
- "Strong consistency versus availability?" Quote CAP and PACELC, then answer per operation, with inventory reservation strong and the catalog eventual.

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

Q: How do you rename a column safely when several independently deployed services use it?
- [ ] Rename it in one migration and deploy everything together
- [x] Expand with the new column, write both, backfill, switch reads, then drop the old column in a later release
- [ ] Block all traffic during a maintenance window every time

Why: Expand and contract keeps every intermediate version of every service working and allows rollback.

Q: The Redis cache goes down. What should a well-designed service do?
- [ ] Return errors until Redis is back
- [x] Fall through to the database with a short timeout and circuit breaker, treating the cache as optional
- [ ] Retry Redis in a tight loop

Why: A cache is an optimisation; making it a hard dependency turns its outage into a full outage.
