<!-- part: Foundations -->
# What Is Azure Cosmos DB?
> Cosmos DB is Microsoft's fully managed, globally distributed, multi-model database that gives you single-digit-millisecond reads and writes, elastic throughput and storage, and tunable consistency behind several wire-compatible APIs.

## What Cosmos DB is

Azure Cosmos DB is a **PaaS database engine** built from the ground up for three things: horizontal scale, global distribution and predictable latency. You do not provision servers, patch operating systems or manage replicas. You create an account, pick regions, create containers, and pay for two resources: **throughput** (measured in Request Units per second) and **storage** (GB consumed by data and indexes).

The core service promises, backed by financial SLAs:

| SLA | Guarantee |
|---|---|
| Availability | 99.99% for single-region accounts, 99.999% for multi-region accounts with multi-region writes (and read availability for multi-region accounts) |
| Latency | Under 10 ms at the 99th percentile for point reads and under 15 ms for writes, measured inside the region |
| Throughput | Provisioned RU/s are guaranteed; you will not be throttled below what you bought |
| Consistency | The consistency level you choose is guaranteed |

Under the hood, Cosmos DB is a **log-structured, partitioned, replicated state machine**. Every container is split into physical partitions; each physical partition is a replica set (typically four replicas per region) running a consensus-style replication protocol. Data and index live in a Bw-tree based storage engine, and the index is *schema-agnostic*, meaning every property of every JSON document is indexed by default without you declaring a schema.

### The API for NoSQL

This book focuses on the **API for NoSQL** (formerly "Core (SQL) API"). It is the native API: new features such as hierarchical partition keys, vector search, full-text search and the change feed "all versions and deletes" mode land here first. Items are JSON documents and you query them with a SQL-like language.

A first item looks like this:

```json
{
  "id": "order-1001",
  "customerId": "cust-42",
  "status": "shipped",
  "total": 129.90,
  "currency": "EUR",
  "lines": [
    { "sku": "KB-100", "qty": 1, "price": 79.90 },
    { "sku": "MS-200", "qty": 2, "price": 25.00 }
  ],
  "placedAt": "2026-03-14T09:21:07Z"
}
```

And the simplest query:

```sql
SELECT c.id, c.status, c.total
FROM c
WHERE c.customerId = "cust-42"
```

Result:

```json
[
  { "id": "order-1001", "status": "shipped", "total": 129.9 }
]
```

## The APIs compared

Cosmos DB exposes several APIs. The API is chosen **per account** at creation time and cannot be changed afterwards. All APIs but vCore and PostgreSQL share the same underlying engine (RU-based, partitioned, multi-region).

| API | Data model | Query language / protocol | Pricing model | Pick it when |
|---|---|---|---|---|
| **NoSQL** | JSON documents | SQL-like query language, REST/SDKs | RU/s or serverless | New applications; you want all newest features |
| **MongoDB (RU)** | BSON documents | MongoDB wire protocol (server 4.2 to 7.x) | RU/s or serverless | Existing Mongo apps that need RU elasticity, 99.999% SLA and multi-region writes |
| **MongoDB (vCore)** | BSON documents | MongoDB wire protocol | Dedicated cluster (vCPU, RAM, disk) | Mongo workloads that want familiar cluster sizing, rich Mongo feature coverage and native vector search |
| **Cassandra** | Wide-column | CQL v4 | RU/s or serverless | Lifting Cassandra apps without running nodes |
| **Gremlin** | Property graph | Apache TinkerPop Gremlin | RU/s | Graph traversals over moderate-sized graphs |
| **Table** | Key/value entities | Azure Table Storage SDK/OData | RU/s | Upgrading Table Storage to global, low-latency tables |
| **PostgreSQL** | Relational (Citus distributed) | PostgreSQL wire protocol | Dedicated cluster | Distributed relational, multi-tenant SaaS with SQL and joins |

A few notes that interviewers like:

- The NoSQL, MongoDB RU, Cassandra, Gremlin and Table APIs all store data in the same internal **ARS (atom-record-sequence)** format. The API is a projection over that format.
- The vCore and PostgreSQL offerings are *not* RU-based. They are clusters you size. Treat them as "Cosmos DB branded" rather than the same engine.
- Data written through one API is not visible through another. The API is a property of the account.
- Microsoft's guidance for greenfield projects is the API for NoSQL unless you have a strong reason (existing app, protocol compatibility).

## The resource model

Everything in Cosmos DB sits in a strict hierarchy.

```mermaid
flowchart TD
    A["Account (globally unique DNS name)"] --> D1["Database: shop"]
    A --> D2["Database: telemetry"]
    D1 --> C1["Container: orders"]
    D1 --> C2["Container: products"]
    C1 --> I1["Item: order-1001"]
    C1 --> I2["Item: order-1002"]
    C1 --> SP["Stored procedures, triggers, UDFs"]
    C2 --> I3["Item: sku KB-100"]
    D2 --> C3["Container: readings"]
```

| Level | What it is | Key properties |
|---|---|---|
| **Account** | Unit of global distribution, security and billing. DNS name `myacct.documents.azure.com` | Regions, default consistency, networking, keys, backup policy |
| **Database** | Namespace for containers; optional shared-throughput boundary | Can hold throughput shared by up to 25 containers (shared database throughput) |
| **Container** | Unit of scalability: partition key, throughput, indexing policy, TTL, unique keys, conflict policy | A container is what you scale and partition |
| **Item** | A JSON document (the NoSQL API's unit of data) | Up to 2 MB; carries system properties |

In the NoSQL API the container is the "table" or "collection", and an item is the "row" or "document". Resource names are limited, and the **partition key path** (for example `/customerId`) is fixed at container creation. Changing it later means creating a new container and copying data (a feature exists to do container copy jobs, but it is still a migration).

Creating the pieces with the .NET SDK:

```csharp
using Microsoft.Azure.Cosmos;

CosmosClient client = new CosmosClient(
    "https://myacct.documents.azure.com:443/",
    new DefaultAzureCredential(),
    new CosmosClientOptions { ApplicationRegion = Regions.WestEurope });

Database db = await client.CreateDatabaseIfNotExistsAsync("shop");

Container orders = await db.CreateContainerIfNotExistsAsync(
    new ContainerProperties(id: "orders", partitionKeyPath: "/customerId"),
    throughput: 400);

await orders.CreateItemAsync(
    new { id = "order-1001", customerId = "cust-42", status = "new", total = 129.90 },
    new PartitionKey("cust-42"));
```

The same in Python:

```python
from azure.cosmos import CosmosClient, PartitionKey
from azure.identity import DefaultAzureCredential

client = CosmosClient("https://myacct.documents.azure.com:443/",
                      credential=DefaultAzureCredential())
db = client.create_database_if_not_exists("shop")
orders = db.create_container_if_not_exists(
    id="orders",
    partition_key=PartitionKey(path="/customerId"),
    offer_throughput=400)

orders.create_item({"id": "order-1001", "customerId": "cust-42",
                    "status": "new", "total": 129.90})
```

Tip: create one `CosmosClient` per application (singleton). It owns connection pools, caches the partition map and the account metadata. Creating a client per request is a classic performance bug.

## System properties

Every item carries properties managed by the service. Reading a stored item returns them:

```json
{
  "id": "order-1001",
  "customerId": "cust-42",
  "status": "shipped",
  "total": 129.9,
  "_rid": "k8dPAJ1xz2kBAAAAAAAAAA==",
  "_self": "dbs/k8dPAA==/colls/k8dPAJ1xz2k=/docs/k8dPAJ1xz2kBAAAAAAAAAA==/",
  "_etag": "\"0b00e1a3-0000-0d00-0000-65f2a3f50000\"",
  "_attachments": "attachments/",
  "_ts": 1710400501
}
```

| Property | Set by | Meaning |
|---|---|---|
| `id` | You | Required, string, up to 1023 bytes. Unique **within a logical partition**, not across the container. The pair (partition key value, `id`) is the item's identity |
| `_rid` | Service | Internal resource id, a base64 hierarchical address |
| `_self` | Service | Addressable URI of the resource (legacy, rarely used) |
| `_etag` | Service | Opaque version token that changes on every write. Used for optimistic concurrency |
| `_ts` | Service | Last-modified time as Unix epoch seconds (UTC) |
| `_attachments` | Service | Legacy attachments link; ignore it |

The `_ts` property is handy in queries (`ORDER BY c._ts DESC`) and the `_etag` is the foundation for lost-update protection:

```csharp
ItemResponse<Order> read = await orders.ReadItemAsync<Order>("order-1001", new PartitionKey("cust-42"));
Order o = read.Resource;
o.Status = "delivered";

try
{
    await orders.ReplaceItemAsync(o, o.Id, new PartitionKey(o.CustomerId),
        new ItemRequestOptions { IfMatchEtag = read.ETag });
}
catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.PreconditionFailed)
{
    // somebody else updated the item: re-read and retry (HTTP 412)
}
```

**How it flows — optimistic concurrency with `_etag`**

```mermaid
flowchart LR
  A["Read item<br/>returns _etag 0b00e1"]:::input --> B["Modify locally<br/>status = delivered"]:::step
  B --> C["ReplaceItem<br/>If-Match: 0b00e1"]:::step
  C --> D{"Server compares<br/>etag with stored"}:::logic
  D -->|match| E["Write applied<br/>new _etag generated"]:::data
  E --> F["200 OK<br/>updated item returned"]:::output
  D -->|changed by someone else| G["412 Precondition Failed<br/>write rejected"]:::warn
  G -->|re-read and retry| A
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The client sends the etag it read; the service only applies the write if the stored etag is unchanged. A mismatch returns 412, so the client re-reads and retries instead of silently overwriting another writer's change.

Important facts about `id`:

- Because uniqueness is per logical partition, two items with the same `id` can coexist in different partitions. Never assume `id` alone is unique across the container.
- You cannot change `id` or the partition key value of an existing item; that is a delete plus a create.
- `id` cannot contain `/`, `\`, `?` or `#`.
- If you omit `id`, the .NET SDK can generate a GUID for you only if you set one before the call; the service itself rejects items without `id`.

## Global distribution overview

Adding a region is a click or a CLI call. Cosmos DB replicates the data, keeps the replicas in sync using the consistency level you selected, and gives you a **multi-homing API**: the SDK transparently talks to the closest healthy region.

```mermaid
flowchart LR
    U1["App in East US"] --> R1["Region: East US (write)"]
    U2["App in West Europe"] --> R2["Region: West Europe (read)"]
    U3["App in Japan East"] --> R3["Region: Japan East (read)"]
    R1 -->|"replication"| R2
    R1 -->|"replication"| R3
    R2 -->|"replication"| R3
```

| Feature | Description |
|---|---|
| Single-region write | One write region, any number of read regions. Cheapest; failover promotes a read region |
| Multi-region writes | Every region accepts writes. Requires a conflict resolution policy (last-writer-wins on `_ts` or a custom path, or custom merge procedure) |
| Automatic failover | Priority list of regions; service-managed failover when a region is lost |
| Availability zones | Spread replicas across zones in a region for zone-level resilience |
| Per-partition automatic failover | Failover can happen for individual partitions, not only the whole region |

You pay for throughput in **every region**. A container with 10,000 RU/s in three regions bills for 30,000 RU/s (multi-region writes costs 1.25x per region in some pricing models, check the pricing page). Data storage is billed per region too.

Configuring preferred regions in the SDK:

```csharp
var options = new CosmosClientOptions
{
    ApplicationPreferredRegions = new List<string> { Regions.WestEurope, Regions.NorthEurope },
    ConsistencyLevel = ConsistencyLevel.Session
};
```

If the first region is down, the SDK retries against the next preferred region without application code changes. Chapter 8 goes deep on what consistency you get across regions.

**How it flows — SDK multi-homing and regional failover**

```mermaid
flowchart LR
  A["App request<br/>ReadItemAsync"]:::input --> B["CosmosClient<br/>singleton, cached account metadata"]:::step
  B --> C{"First preferred region<br/>West Europe healthy?"}:::logic
  C -->|yes| D["Region: West Europe<br/>serves the request"]:::data
  C -->|no, timeout or 503| E["Mark region unavailable<br/>retry in next region"]:::warn
  E --> F["Region: North Europe<br/>serves the request"]:::data
  D --> G["Response<br/>item + request charge"]:::output
  F --> G
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The SDK always tries the preferred regions in order. If the closest one is down it moves to the next one, so the application code does not change during a regional outage.

## Feature map of the NoSQL API

| Area | Capability |
|---|---|
| Querying | SQL-like language, joins within an item, aggregates, subqueries, vector, full-text, spatial |
| Indexing | Automatic, schema-agnostic, customizable policy, composite, spatial and vector indexes |
| Server-side code | JavaScript stored procedures (transactional per partition), triggers, UDFs |
| Change feed | Ordered log of changes per container, the basis for event-driven design and materialized views |
| TTL | Per item or container automatic expiration |
| Transactions | ACID within a **logical partition** (transactional batch, stored procedures) |
| Backup | Continuous (point-in-time) or periodic |
| Security | Microsoft Entra ID RBAC, keys, private endpoints, customer-managed keys, Always Encrypted client-side |
| Analytics | Analytical store plus Synapse Link / Fabric mirroring with no impact on RU |

## When to use Cosmos DB, and when not

### Good fits

- **Global applications** that need data close to users in several continents, with automatic failover.
- **Predictable low latency at any scale**: shopping carts, user profiles, session state, gaming leaderboards, personalization.
- **IoT and telemetry** with very high write rates, partitioned by device.
- **Multi-tenant SaaS** where tenants are isolated by partition key or by container.
- **Event-driven systems** that need a built-in change feed.
- **Flexible schema** domains such as catalogs where products have different attributes.
- **Generative AI backends**: store conversation history, documents and embeddings, and run vector search next to the operational data.

### Poor fits

| Scenario | Why Cosmos DB struggles | Better option |
|---|---|---|
| Heavy relational reporting with many joins across entities | Joins only operate within a single item; cross-container joins do not exist | Azure SQL, PostgreSQL, Fabric |
| Ad hoc analytics scanning the whole data set | Scans cost many RUs | Analytical store, Fabric, Synapse |
| Strongly relational data with strict foreign keys | No referential integrity | Relational database |
| Very small, rarely used apps where you need the cheapest option | Minimum cost (400 RU/s provisioned) can be more than a small SQL DB; serverless helps | Serverless Cosmos DB, SQL Database |
| Large blobs and files | 2 MB item limit | Blob Storage plus a pointer item |
| Multi-item transactions across partitions | Transactions are single-partition | Relational, or a saga pattern |
| Unbounded query flexibility on a modest budget | Every query costs RUs | Relational with proper indexes |

### A quick decision flow

```mermaid
flowchart TD
    S["New workload"] --> Q1["Need heavy multi-table joins and ad hoc SQL?"]
    Q1 -->|"yes"| REL["Use a relational database"]
    Q1 -->|"no"| Q2["Need global low latency or elastic scale?"]
    Q2 -->|"no"| SMALL["Consider a simpler store, or Cosmos serverless"]
    Q2 -->|"yes"| Q3["Existing Mongo or Cassandra app?"]
    Q3 -->|"yes"| COMP["Use the compatible API"]
    Q3 -->|"no"| NOSQL["Use Cosmos DB API for NoSQL"]
```

## Billing at a glance

You are billed on three axes:

1. **Throughput**: provisioned RU/s per hour (standard or autoscale), or consumed RUs (serverless).
2. **Storage**: GB per month of data plus index, per region.
3. **Extras**: multi-region writes, analytical store, continuous backup, dedicated gateway.

A quick cost sanity check for a single-region container at 1,000 RU/s with 50 GB of data: you pay for 1,000 RU/s of reserved capacity every hour whether or not you use it, plus 50 GB of storage. The next chapter covers how an RU is computed so you can size this properly.

## Common mistakes

- Treating Cosmos DB as a relational database: normalizing everything and then issuing many queries. Model for your access patterns (chapter 4).
- Creating a client per request instead of a singleton.
- Choosing a partition key with low cardinality, such as `/status` (chapter 3).
- Using cross-partition queries as the default access path.
- Ignoring the `_etag` and getting lost updates.
- Picking the wrong API at account creation. It cannot be changed later.

## Key points
- Cosmos DB is a fully managed, globally distributed database with SLAs on availability, latency, throughput and consistency.
- The API (NoSQL, MongoDB RU/vCore, Cassandra, Gremlin, Table, PostgreSQL) is chosen per account and cannot be changed.
- The resource hierarchy is account, database, container, item; the container is the unit of scale and holds the partition key.
- `id` is unique only within a logical partition; the item identity is (partition key, `id`).
- System properties `_rid`, `_self`, `_etag`, `_ts` are service managed; use `_etag` for optimistic concurrency and `_ts` for last-modified time.
- Global distribution is configured per account; throughput and storage are billed in every region.
- Transactions are ACID only within one logical partition; joins only work inside a single item.
- Use a singleton `CosmosClient` and list preferred regions for multi-region accounts.
- Cosmos DB is a poor fit for heavy relational reporting, large blobs and cross-entity foreign keys.

## Quiz
Q: Which statement about the Cosmos DB API choice is correct?
- [ ] You can switch an account from the NoSQL API to the MongoDB API after creation
- [x] The API is selected when the account is created and cannot be changed afterwards
- [ ] Each container in an account can use a different API
- [ ] The API only affects pricing, not the data model
Why: The API is a property of the account, fixed at creation time.

Q: What uniquely identifies an item in a NoSQL API container?
- [ ] The `id` alone
- [ ] The `_rid` alone
- [x] The combination of partition key value and `id`
- [ ] The `_etag`
Why: `id` is only unique within a logical partition, so the pair identifies an item.

Q: What is the `_etag` property mainly used for?
- [ ] Sorting items by modification time
- [ ] Defining the partition key
- [x] Optimistic concurrency control using If-Match conditions
- [ ] Encrypting the item
Why: The `_etag` changes on every write and is sent in `If-Match` to detect conflicting updates (HTTP 412).

Q: Which resource is the unit of scalability and holds the partition key definition?
- [ ] Account
- [ ] Database
- [x] Container
- [ ] Item
Why: Throughput, partitioning, indexing policy and TTL are configured on the container.

Q: Which workload is the poorest fit for Cosmos DB?
- [ ] Shopping cart with global users
- [ ] IoT telemetry ingestion partitioned by device
- [x] Reporting that joins ten normalized tables with ad hoc SQL
- [ ] User profile store with flexible attributes
Why: Joins are limited to one item and ad hoc scans are expensive, so heavy relational reporting suits a relational engine.

Q: If you add two more regions to an account with 10,000 RU/s on a container, what do you pay for throughput?
- [ ] 10,000 RU/s total
- [ ] 20,000 RU/s total
- [x] 10,000 RU/s in each of the three regions
- [ ] Only the write region is billed
Why: Provisioned throughput is billed in every region the account replicates to.
