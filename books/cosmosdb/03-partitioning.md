<!-- part: Foundations -->
# Partitioning
> Choosing the partition key is the single most important design decision in Cosmos DB: it determines scalability, cost, transaction scope and which queries are cheap.

## Logical and physical partitions

Cosmos DB scales by horizontal partitioning. There are two kinds of partition and they are easy to confuse.

| | Logical partition | Physical partition |
|---|---|---|
| Defined by | All items sharing the same partition key **value** | Internal storage and compute unit managed by the service |
| Who controls it | You (via the key you pick) | The service (you cannot choose or see the mapping) |
| Size limit | **20 GB** of data and index | **50 GB** storage and **10,000 RU/s** |
| Transactions | ACID inside it | n/a |
| Number | Unlimited (one per distinct key value) | Grows automatically with data and throughput |
| Contains | Items with one key value | Many logical partitions (hashed ranges) |

```mermaid
flowchart TD
    C["Container orders, key /customerId"] --> P1["Physical partition 1 (hash range A)"]
    C --> P2["Physical partition 2 (hash range B)"]
    C --> P3["Physical partition 3 (hash range C)"]
    P1 --> L1["Logical: cust-1"]
    P1 --> L2["Logical: cust-7"]
    P2 --> L3["Logical: cust-42"]
    P2 --> L4["Logical: cust-99"]
    P3 --> L5["Logical: cust-123"]
```

The partition key value is **hashed**; the hash space is cut into ranges and each range lives on a physical partition. When a physical partition fills (50 GB) or needs more than 10,000 RU/s, it **splits** into two, moving about half of its logical partitions. Splits are online and invisible to clients, but a logical partition is never split, which is why it has a hard 20 GB limit. (Hierarchical partition keys relax this, see below.)

### How a request is routed

```mermaid
sequenceDiagram
    participant App as Application
    participant SDK as SDK
    participant GW as Partition map cache
    participant P as Physical partition
    App->>SDK: ReadItem id=order-1001 pk=cust-42
    SDK->>GW: hash cust-42 to find range
    GW-->>SDK: range maps to partition 2
    SDK->>P: Direct TCP request
    P-->>SDK: item and request charge 1
    SDK-->>App: item
```

**How it flows — split of a physical partition**

```mermaid
flowchart LR
  A["Writes and reads<br/>keep arriving"]:::input --> B["Physical partition 1<br/>hash range 0 to F"]:::data
  B --> C{"Over 50 GB or<br/>over 10,000 RU/s?"}:::logic
  C -->|no| B
  C -->|yes| D["Service starts split<br/>online, no downtime"]:::step
  D --> E["Partition 1a<br/>hash range 0 to 7"]:::data
  D --> F["Partition 1b<br/>hash range 8 to F"]:::data
  E --> G["Whole logical partitions move<br/>a logical partition is never cut"]:::output
  F --> G
  G --> H["SDK refreshes partition map<br/>on 410 Gone, retries"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
When a physical partition reaches its storage or throughput limit it splits into two hash ranges. Logical partitions are redistributed whole, which is why one key value can never exceed 20 GB.

Because the partition key is hashed, even sequential values such as `cust-1`, `cust-2` spread across partitions. You do not need to worry about monotonically increasing keys creating a hot *range* the way you might in a range-partitioned store; what matters is the **distribution of request load and size across distinct values**.

### The limits cheat sheet

| Limit | Value |
|---|---|
| Logical partition storage | 20 GB |
| Physical partition storage | 50 GB |
| Physical partition throughput | 10,000 RU/s |
| Item size | 2 MB |
| Partition key value size | 2 KB (101 bytes in older containers without large key support) |
| Hierarchical key levels | Up to 3 |
| Transaction scope | One logical partition |

Throughput is divided evenly between physical partitions: with 30,000 RU/s and 3 partitions each gets 10,000 RU/s.

## Choosing a partition key

Ask three questions, in this order.

1. **Will it distribute storage and requests evenly?** High cardinality, no dominant value.
2. **Do my most frequent and most expensive queries include it as an equality filter?** Then they are single-partition.
3. **Do I need transactions or stored procedures over a set of items?** They must share the key value.

### High cardinality

The key should have many distinct values, ideally at least as many as you will ever have physical partitions, and far more.

| Candidate key | Cardinality | Verdict |
|---|---|---|
| `/status` (new, shipped, ...) | 5 | Bad: 5 logical partitions, huge skew |
| `/country` | ~200, skewed to a few | Risky: a few countries dominate |
| `/orderDate` (day) | 365 per year | Bad for writes: all of today's writes hit one partition |
| `/customerId` | millions | Good for customer-centric access |
| `/id` | one per item | Perfect distribution, but queries other than point reads fan out |
| `/deviceId` | thousands | Good for IoT (if devices produce similar volume) |

### Even distribution of load, not just count

A key with a million values can still be skewed. Example: a `/tenantId` container where one tenant generates 80% of the traffic, or a `/userId` where an anonymous user id `"guest"` collects all unauthenticated traffic. Check both **storage skew** and **RU skew** over time (the portal's partition key metrics blade and the `CDBPartitionKeyStatistics` diagnostic log).

### Alignment with query patterns

A query that includes the partition key in the `WHERE` clause is routed to exactly one partition. Compare costs for a container with 10 physical partitions:

| Query | Partitions hit | Approx. RU |
|---|---|---|
| `WHERE c.customerId = "cust-42" AND c.status = "shipped"` | 1 | ~3 |
| `WHERE c.status = "shipped"` (cross-partition) | 10 | ~3 x 10 = 30 plus latency of the slowest partition |

Cross-partition cost grows with physical partitions, so a query that is fine at 1 partition may become painful at 100.

**How it flows — single-partition versus cross-partition query**

```mermaid
flowchart TD
  A["Query arrives<br/>SELECT ... WHERE ..."]:::input --> B{"Partition key equality<br/>in WHERE or options?"}:::logic
  B -->|yes| C["Hash key value<br/>cust-42 maps to partition 2"]:::step
  C --> D["One partition executes<br/>about 3 RU"]:::data
  B -->|no| E["SDK fans out in parallel<br/>to all 10 partitions"]:::warn
  E --> F["Each partition runs query<br/>at least 2.5 RU each"]:::data
  F --> G["SDK merges results<br/>ORDER BY, TOP, aggregates"]:::step
  D --> H["Result<br/>low latency, low RU"]:::output
  G --> I["Result<br/>RU x 10, slowest partition wins"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A query with the key is routed to exactly one partition. Without it, every physical partition is queried and the SDK merges the answers, so cost and latency grow with partition count.

### Immutable and stable

The partition key value of an item cannot be changed. If a value changes (for example a user moves country), you must delete and recreate the item. Pick properties that are fixed for the lifetime of the item.

## Cross-partition queries

When the query does not carry the partition key, the SDK fans it out to every physical partition (in parallel), then merges the results.

```csharp
// single partition
var q1 = container.GetItemQueryIterator<Order>(
    "SELECT * FROM c WHERE c.status = 'shipped'",
    requestOptions: new QueryRequestOptions { PartitionKey = new PartitionKey("cust-42") });

// cross partition (default if no key is given)
var q2 = container.GetItemQueryIterator<Order>(
    "SELECT * FROM c WHERE c.status = 'shipped'",
    requestOptions: new QueryRequestOptions { MaxConcurrency = -1 });
```

Characteristics:

- Latency is bounded by the slowest partition plus merge time.
- RU charge is the sum over partitions; each partition costs at least ~2.5 RU even when it returns nothing.
- `ORDER BY`, `TOP`, `DISTINCT`, `GROUP BY` and aggregates are completed by the SDK/gateway merging per-partition results.
- Cross-partition queries are not "bad", they are *the default for reporting-style queries*. Avoid them for hot, latency-sensitive paths.

If you need fast lookups by a second attribute (for example find a user by email when the key is `/userId`), maintain a **lookup container** keyed by email via change feed:

```json
{ "id": "ana@example.com", "email": "ana@example.com", "userId": "u-8841" }
```

A point read of that item gives the `userId`, then a point read on the main container.

## Hierarchical partition keys

Hierarchical partition keys (HPK, "subpartitioning") let you define up to three levels, for example `/tenantId`, `/userId`, `/sessionId`. Items are still hashed, but the **prefix** of the key can be used to target a subset of partitions, and a single top-level value can exceed 20 GB because data is spread across the lower levels.

```csharp
ContainerProperties props = new ContainerProperties(
    id: "events",
    partitionKeyPaths: new List<string> { "/tenantId", "/userId", "/sessionId" });

await db.CreateContainerIfNotExistsAsync(props, throughput: 10000);

var pk = new PartitionKeyBuilder()
    .Add("contoso")
    .Add("user-77")
    .Add("sess-9")
    .Build();
await container.CreateItemAsync(evt, pk);
```

Item:

```json
{
  "id": "evt-1",
  "tenantId": "contoso",
  "userId": "user-77",
  "sessionId": "sess-9",
  "type": "click",
  "ts": "2026-03-14T09:21:07Z"
}
```

Query behaviour with the three-level key:

| Filter supplied | Routing |
|---|---|
| `tenantId`, `userId`, `sessionId` all equal | Single logical partition (point-read capable) |
| `tenantId` and `userId` | Targeted: only partitions holding that prefix |
| `tenantId` only | Targeted to the physical partitions holding this tenant (not all) |
| None, or only `userId` | Full cross-partition fan-out |

```sql
SELECT COUNT(1) AS n FROM c
WHERE c.tenantId = "contoso" AND c.userId = "user-77"
```

Result:

```json
[ { "n": 4312 } ]
```

Rules: filters must be on a **prefix** from the top of the hierarchy. HPK is the recommended solution for the large-tenant problem in multi-tenant SaaS and for workloads where a single key value can grow beyond 20 GB.

## Synthetic partition keys

When no single property is a good key, build one.

| Technique | Example | Use |
|---|---|---|
| **Concatenation** | `"pk": "TENANT42_2026-03"` from tenant and month | Combine two properties; bounds partition size |
| **Random suffix** | `"pk": "device-17-" + rand(0,9)` | Spread a very hot key over N partitions (queries must fan out over the N suffixes) |
| **Calculated suffix** | `"pk": "device-17-" + hash(messageId) % 10` | Same spread but the suffix is recomputable for point reads |
| **Bucket by time** | `"pk": "sensor-9-2026-03-14"` | Write-heavy time series; old buckets become cold |

```json
{
  "id": "m-5531",
  "deviceId": "sensor-9",
  "pk": "sensor-9_2026-03-14",
  "temperature": 21.4,
  "ts": 1710408000
}
```

The synthetic `pk` property is set by your code; the container's partition key path is `/pk`.

**How it flows — spreading a hot key with a calculated suffix**

```mermaid
flowchart LR
  A["Incoming message<br/>device-17, id m-5531"]:::input --> B["Compute suffix<br/>hash(messageId) % 10 = 3"]:::logic
  B --> C["pk = device-17-3<br/>stored in /pk"]:::step
  C --> D["Write goes to one of<br/>10 logical partitions"]:::data
  D --> E["Write load spread<br/>no 20 GB or RU hot spot"]:::output
  A --> F["Point read later<br/>recompute same suffix"]:::step
  F --> D
  D --> G["Query all readings of device<br/>fan out over 10 suffixes"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A deterministic suffix spreads one hot device across ten logical partitions while still allowing point reads, at the price of a ten-way fan-out when you need all of the device's items.

```python
import hashlib

def make_pk(device_id: str, message_id: str, buckets: int = 10) -> str:
    h = int(hashlib.md5(message_id.encode()).hexdigest(), 16) % buckets
    return f"{device_id}-{h}"
```

## Hot partitions

A **hot partition** is a physical partition that receives a disproportionate share of requests (RU) or storage. Symptoms:

- 429 errors while `NormalizedRUConsumption` for the container *average* is low, but the **max** across partition key ranges is 100%.
- A logical partition approaching 20 GB ("Partition key reached maximum size").

Diagnosing in Log Analytics:

```kusto
CDBPartitionKeyRUConsumption
| where TimeGenerated >= ago(1h) and OperationName in ("Create","Upsert","Read","Query")
| summarize TotalRU = sum(todouble(RequestCharge)) by PartitionKey
| top 10 by TotalRU desc
```

Typical anti-patterns and fixes:

| Anti-pattern | Why it is hot | Fix |
|---|---|---|
| `/date` for event logging | All writes today go to one value | Add device/user to the key or use HPK |
| `/tenantId` with one giant tenant | One logical partition grows past 20 GB and takes most traffic | HPK `/tenantId` + `/userId`, or dedicated container for the large tenant |
| `/country` | A few values dominate | Higher cardinality key |
| `/status` | Few values | Never use enumerations as keys |
| Timestamps rounded to the minute | A single minute is a single value | Add a high-cardinality part |
| Celebrity user in social feed | One user gets lots of reads | Cache, replicate with synthetic suffix |

You can mitigate temporary imbalance with **per-partition throughput redistribution** (move RU/s to the hot physical partition) and **Burst capacity**, but the real fix is a better key.

## Worked example 1: e-commerce

Entities: customers, orders, products, carts. Access patterns:

| Pattern | Frequency | Needs |
|---|---|---|
| Get a customer's cart | Very high | By `customerId` |
| Place order, then read it | High | By `orderId` and `customerId` |
| List a customer's recent orders | High | By `customerId`, order by date |
| Product detail | Very high, read-mostly | By `productId` |
| Find orders by status (back office) | Low | Cross-partition |

Design:

| Container | Partition key | Reason |
|---|---|---|
| `carts` | `/customerId` | One cart per customer, perfectly even |
| `orders` | `/customerId` | "My orders" is a single-partition query; the customer's orders stay together (well below 20 GB) |
| `products` | `/categoryId` or `/id` | Product reads are point reads by `id`; with `/id`, catalog browse queries fan out. A `/categoryId` key keeps category pages single-partition but risks skew; choose by the dominant pattern |
| `orderLookup` | `/orderId` | Support-desk lookup by order number only |

Items:

```json
{
  "id": "order-1001",
  "customerId": "cust-42",
  "type": "order",
  "placedAt": "2026-03-14T09:21:07Z",
  "status": "shipped",
  "total": 129.9
}
```

Customer's recent orders (single-partition, ~3 RU):

```sql
SELECT c.id, c.status, c.total
FROM c
WHERE c.customerId = "cust-42"
ORDER BY c.placedAt DESC
OFFSET 0 LIMIT 10
```

```json
[
  { "id": "order-1001", "status": "shipped", "total": 129.9 },
  { "id": "order-0977", "status": "delivered", "total": 54.0 }
]
```

## Worked example 2: IoT

10 million devices send a 500-byte reading every 30 seconds (about 333,000 writes/s peak) and dashboards query one device's last hour.

A naive key `/deviceId` has excellent cardinality and even writes. Per device storage: 2,880 readings per day x 500 B = 1.4 MB per day; with 90 days TTL that is about 130 MB per device, far below 20 GB. So `/deviceId` works well:

```json
{
  "id": "2026-03-14T09:21:07Z",
  "deviceId": "dev-0042117",
  "temperature": 21.4,
  "humidity": 41,
  "ttl": 7776000
}
```

```sql
SELECT c.id, c.temperature
FROM c
WHERE c.deviceId = "dev-0042117" AND c.id >= "2026-03-14T08:21:07Z"
ORDER BY c.id DESC
```

When some devices are chatty (a gateway aggregating thousands of sensors), one device's partition can reach the 20 GB limit. Switch to a hierarchical key `/gatewayId` then `/deviceId`, or a synthetic key `deviceId_yyyyMM` (bucketing by month) so that no logical partition grows without bound. Choosing a time bucket also makes old buckets cold and cheap to expire with TTL.

Write cost check: 333,000 writes/s x ~5 RU = ~1.7 million RU/s. At 10,000 RU/s per physical partition that is over 170 physical partitions: the key must therefore truly be well distributed. Bulk mode and excluded indexes matter more than anything here.

## Worked example 3: multi-tenant SaaS

Thousands of tenants, with a highly skewed size distribution: 95% small, a few huge.

| Strategy | Isolation | Cost | Limits |
|---|---|---|---|
| Partition key `/tenantId` in a shared container | Logical | Lowest | A huge tenant hits 20 GB and hot partition; noisy neighbour |
| **HPK `/tenantId` + `/userId`** | Logical, with big tenants spread | Low | Recommended default |
| Container per tenant | Throughput and indexing policy isolated | Higher (min 400 RU/s each unless shared throughput) | Max containers per account about 500 for dedicated throughput; shared database allows 25 containers |
| Database or account per tenant | Strong isolation, encryption keys per tenant | Highest | Management overhead |

A tiered approach works well: small tenants share a container with HPK, enterprise tenants get their own container or account.

```json
{
  "id": "inv-3001",
  "tenantId": "contoso",
  "userId": "user-77",
  "type": "invoice",
  "amount": 1200.0,
  "dueDate": "2026-04-01"
}
```

Tenant-scoped query (targeted, not a full fan-out, ~4 RU):

```sql
SELECT c.id, c.amount
FROM c
WHERE c.tenantId = "contoso" AND c.type = "invoice" AND c.dueDate < "2026-04-15"
```

Also use **RBAC and tenant-id filters in the data access layer**: Cosmos DB does not enforce row-level security; the partition key does not prevent a query from reading another tenant when it fans out.

## Partition-key checklist

| Question | Good answer |
|---|---|
| Number of distinct values | Many thousands or more |
| Largest single value (storage) | Well below 20 GB over the lifetime |
| Largest single value (RU/s) | Well below 10,000 RU/s, ideally below ~1,000 |
| Is it in my top queries' `WHERE`? | Yes, as equality |
| Is it immutable? | Yes |
| Need cross-item transactions? | Items share the key value |

## Key points
- A logical partition holds all items with the same key value (max 20 GB); a physical partition is service-managed (50 GB, 10,000 RU/s) and hosts many logical partitions.
- Throughput is divided evenly between physical partitions, so skew causes 429s even with spare capacity elsewhere.
- Choose a key with high cardinality, even request and storage distribution, and that appears as an equality filter in your hottest queries.
- The key value is immutable, and transactions and stored procedures operate within one logical partition only.
- Cross-partition queries fan out to all physical partitions; they are valid but cost more RU and latency as the container grows.
- Hierarchical partition keys (up to three levels) give prefix-targeted queries and let a top-level value exceed 20 GB.
- Synthetic keys (concatenation, random or calculated suffix, time buckets) fix poor natural keys.
- Diagnose hot partitions with `NormalizedRUConsumption` max values and `CDBPartitionKeyRUConsumption` logs.
- Multi-tenant SaaS usually uses `/tenantId` plus a second level, with large tenants isolated in their own containers.

## Quiz
Q: What is the maximum size of a single logical partition (non-hierarchical key)?
- [ ] 2 MB
- [ ] 10 GB
- [x] 20 GB
- [ ] 50 GB
Why: A logical partition (all items with one key value) is capped at 20 GB; 50 GB is the physical partition size.

Q: Which property is the worst choice as a partition key for an orders container?
- [ ] customerId
- [x] status
- [ ] orderId
- [ ] a synthetic customerId plus month value
Why: `status` has only a handful of values, creating a few very large, hot logical partitions.

Q: A container has 12,000 RU/s spread over 4 physical partitions. One partition needs 5,000 RU/s. What is the result?
- [ ] The partition gets 5,000 RU/s from the shared pool
- [x] It is throttled, because each partition is limited to about 3,000 RU/s
- [ ] Cosmos DB immediately splits the logical partition
- [ ] Only reads are throttled
Why: Provisioned throughput is evenly divided, so each physical partition gets 3,000 RU/s.

Q: With a hierarchical key of `/tenantId`, `/userId`, `/sessionId`, which filter still routes to a targeted subset of partitions?
- [ ] `userId` only
- [x] `tenantId` and `userId`
- [ ] `sessionId` only
- [ ] `userId` and `sessionId`
Why: Targeting requires equality on a prefix from the top of the hierarchy.

Q: What is a synthetic partition key?
- [ ] A key automatically generated by the service
- [x] A property your application computes, for example by concatenating fields or adding a suffix, to serve as the partition key
- [ ] A key stored only in the index
- [ ] A partition key that can change over time
Why: Synthetic keys are application-built values used to get better cardinality or distribution.

Q: Why can a transactional batch not span two customers in a container keyed by `/customerId`?
- [ ] Batches are limited to 10 items
- [ ] Batches require strong consistency
- [x] Transactions are scoped to a single logical partition
- [ ] Batches only work in serverless accounts
Why: ACID transactions in Cosmos DB apply to items sharing the same partition key value.
