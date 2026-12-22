<!-- part: Operations -->
# Global Distribution and High Availability
> Cosmos DB replicates data to any number of Azure regions with turnkey failover, tunable consistency and a financially backed SLA of up to 99.999 percent.

## The model

A Cosmos DB account is created in one region and can be replicated to any other Azure region with one click or one CLI command. Each region holds a full copy of every container, split into physical partitions, and each physical partition is a replica set of four replicas (a quorum protocol) spread over fault domains, and over availability zones when enabled.

Two orthogonal choices define the topology:

- **Write topology**: single write region (all other regions are read replicas) or **multi-region writes** (every region accepts writes).
- **Availability zones**: per-region zone redundancy for in-region high availability.

Your application connects to one global endpoint (`myacct.documents.azure.com`). The SDK reads the account's region list and routes to the closest available region in your preferred list. You never change connection strings during a failover.

```mermaid
flowchart LR
    APP1["App in West Europe"] --> R1["Region West Europe write"]
    APP2["App in East US"] --> R2["Region East US read"]
    APP3["App in Japan East"] --> R3["Region Japan East read"]
    R1 -->|"async replication"| R2
    R1 -->|"async replication"| R3
```

## Multi-region reads (single write region)

The default for most workloads: one write region, N read regions. Writes always travel to the write region (a cross-region round trip if your app lives elsewhere), reads are served locally.

```bash
az cosmosdb create -n myacct -g rg-data --locations regionName=westeurope failoverPriority=0 isZoneRedundant=true \
   --locations regionName=eastus failoverPriority=1 isZoneRedundant=true \
   --default-consistency-level Session

az cosmosdb show -n myacct -g rg-data --query "readLocations[].{region:locationName,prio:failoverPriority}" -o table
```

Add a region later:

```bash
az cosmosdb update -n myacct -g rg-data --locations regionName=westeurope failoverPriority=0 isZoneRedundant=true \
   --locations regionName=eastus failoverPriority=1 isZoneRedundant=true \
   --locations regionName=japaneast failoverPriority=2 isZoneRedundant=false
```

Adding a region is online. The data is seeded in the background, and the new region begins serving reads once it is caught up. Each added region multiplies your throughput cost: RU/s is billed **per region**, so 10,000 RU/s in 3 regions is billed as 30,000 RU/s.

Replication lag between regions is typically well under a second inside a continent, and is exposed as the `ReplicationLatency` metric (chapter 15). With Strong consistency, a write is not acknowledged until a global majority commits it (so Strong is limited by distance and not allowed with some region combinations over 5,000 miles by default).

**How it flows — choosing a write topology**

```mermaid
flowchart TD
  A["Availability and latency needs"]:::input --> B{"Need 99.999% write SLA or<br/>local write latency on every continent?"}:::logic
  B -->|yes| C{"Need Strong consistency?"}:::logic
  C -->|yes| D["Single write region<br/>Strong is not available with multi-write"]:::data
  C -->|no| E["Multi-region writes<br/>plan conflict policy"]:::data
  B -->|no| D
  D --> F["Enable automatic failover<br/>and zone redundancy"]:::step
  E --> G["Avoid conflicts<br/>home-region routing, version counters"]:::step
  F --> H["Set preferred regions in SDK"]:::output
  G --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Multi-region writes buy local write latency and the top SLA but rule out Strong and add conflict handling. Otherwise a single write region with failover is simpler.

## Multi-region writes

Every region accepts writes, with local latency (single-digit milliseconds at P99 for point writes) and a 99.999 percent write availability SLA. Use it for active-active apps, such as global user profile updates, collaborative apps or IoT ingestion from many continents.

```bash
az cosmosdb update -n myacct -g rg-data --enable-multiple-write-locations true
```

Consequences:

- **Conflicts** can happen, when the same item is updated concurrently in two regions before replication. You pick a conflict resolution policy (next section).
- **Strong consistency is not available** (replication is asynchronous). Session, Bounded Staleness, Consistent Prefix and Eventual are supported.
- Transactional batch and stored procedures still execute in a single region's partition, but concurrent cross-region changes can conflict at the item level.
- RU cost is multiplied by the number of write regions in the pricing model, and conflict handling costs extra RUs.
- Design to **avoid conflicts**: route a user's writes to their home region, use region-aware ids, or model data as append-only events.

## Conflict resolution

A conflict occurs on insert, replace or delete when two regions modify the same item (same partition key and id) concurrently. Policies are set **at container creation** and cannot be changed later.

| Policy | How it resolves | Typical use |
|--------|-----------------|-------------|
| Last Write Wins (LWW), default | Highest value of a numeric path wins, default path is `_ts` (system timestamp). Deletes always win over updates in a tie of paths. | Most apps |
| Custom, merge stored procedure | A JavaScript stored procedure you register runs automatically and merges | Business-specific merge, counters |
| Custom, no procedure (feed) | Conflicts are written to the conflicts feed for you to read and resolve | Manual or app-driven resolution |

**How it flows — resolving a write conflict**

```mermaid
flowchart TD
  A["West Europe writes item u1<br/>version 7"]:::input --> C["Replication reaches<br/>the other region"]:::step
  B["East US writes item u1<br/>version 8"]:::input --> C
  C --> D{"Same pk and id changed<br/>in both regions?"}:::logic
  D -->|no| E["Applied normally"]:::output
  D -->|yes| F{"Policy set at<br/>container creation"}:::logic
  F -->|LWW| G["Compare conflict path<br/>/version 8 beats 7, delete wins ties"]:::data
  F -->|Custom with procedure| H["Run merge stored procedure<br/>incoming, existing, isTombstone"]:::step
  F -->|Custom without procedure| I["Conflict written to conflicts feed<br/>app reads and resolves"]:::warn
  H -->|fails or writes nothing| I
  G --> J["All regions converge<br/>on the same version"]:::output
  H --> J
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every region applies the same deterministic rule, so they converge on one winner. If the rule cannot decide, the conflict is parked in the conflicts feed for you.

### Last Write Wins with a custom path

```python
from azure.cosmos import PartitionKey

container = db.create_container_if_not_exists(
    id="profiles",
    partition_key=PartitionKey(path="/userId"),
    conflict_resolution_policy={
        "mode": "LastWriterWins",
        "conflictResolutionPath": "/version",     # higher number wins
    },
)
```

If you use a custom path such as `/version`, every write must set it (a monotonic counter, or a hybrid logical clock). Missing paths lose to existing values. Using wall-clock `_ts` is simple, but is subject to clock skew between regions and ties are rare yet possible.

### Custom merge stored procedure

```python
container = db.create_container_if_not_exists(
    id="counters",
    partition_key=PartitionKey(path="/id"),
    conflict_resolution_policy={
        "mode": "Custom",
        "conflictResolutionProcedure": "dbs/shop/colls/counters/sprocs/mergeCounter",
    },
)
```

```javascript
// Cosmos calls: (incomingItem, existingItem, isTombstone, conflictingItems)
function mergeCounter(incomingItem, existingItem, isTombstone, conflictingItems) {
    var coll = getContext().getCollection();
    if (isTombstone) {
        // delete conflict: keep the delete
        return;
    }
    if (!existingItem) {
        // insert conflict with no local copy: accept the incoming one
        coll.createDocument(coll.getSelfLink(), incomingItem, function (err) { if (err) throw err; });
        return;
    }
    // merge: sum the increments tracked per region
    var merged = existingItem;
    merged.byRegion = merged.byRegion || {};
    Object.keys(incomingItem.byRegion || {}).forEach(function (r) {
        merged.byRegion[r] = Math.max(merged.byRegion[r] || 0, incomingItem.byRegion[r]);
    });
    merged.total = Object.keys(merged.byRegion).reduce(function (s, r) { return s + merged.byRegion[r]; }, 0);
    coll.replaceDocument(existingItem._self, merged, function (err) { if (err) throw err; });
}
```

This is a CRDT-style grow-only counter: each region increments only its own slot and the merge takes the max per slot, so merges commute. If the procedure fails or does not write, the conflict lands in the conflicts feed.

### Reading the conflicts feed

```python
for c in container.list_conflicts():
    print(c["id"], c["operationType"], c["resourceType"])
    # inspect, decide, then delete it
    container.delete_conflict(c["id"], partition_key=c.get("partitionKey", c["id"]))
```

## Automatic and manual failover

### Automatic (service-managed) failover

For an account with **a single write region**, enable service-managed failover. If the write region becomes unavailable, Cosmos DB promotes the next region in the **failover priority** list. Failover priorities are a list: priority 0 is the write region, and the others are tried in order.

```bash
az cosmosdb update -n myacct -g rg-data --enable-automatic-failover true

# change failover order
az cosmosdb failover-priority-change -n myacct -g rg-data \
   --failover-policies westeurope=0 northeurope=1 eastus=2
```

**How it flows — automatic failover of the write region**

```mermaid
flowchart LR
  A["Write region West Europe<br/>priority 0"]:::data --> B{"Region healthy?"}:::logic
  B -->|yes| A
  B -->|outage| C["Service detects failure<br/>takes a few minutes"]:::warn
  C --> D["Promote next priority<br/>North Europe becomes writer"]:::step
  D --> E["SDK gets 403 sub status 3<br/>refreshes account topology"]:::step
  E --> F["Writes retried in<br/>North Europe"]:::output
  D --> G["Old region recovers<br/>rejoins as read region"]:::data
  G -.-> H["Unreplicated writes surfaced<br/>to merge via conflicts feed"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The failover priority list decides who is promoted. Applications keep one endpoint and the SDK re-discovers the new write region on its own.

When the write region is declared down, the account detects the outage (typically in a few minutes), and the new write region begins accepting writes. When the old region recovers, it rejoins as a read region, and in single write setups the service may ask you to resolve unreplicated writes (see RPO below).

For **multi-region write** accounts there is no write failover: the other regions already accept writes, and the SDK just routes around the failed region.

### Manual failover

You trigger it yourself to test disaster recovery, or to move the write region closer to users (follow the sun). A manual failover is **graceful with zero data loss**, because the service waits for the regions to be in sync before switching.

```bash
az cosmosdb failover-priority-change -n myacct -g rg-data \
   --failover-policies eastus=0 westeurope=1
```

Run a DR drill at least quarterly. It tests the SDK's region switching, your connection pool behavior, and your alerting.

### Read-region outages and SDK behavior

If a read region fails, the SDK retries the call in the next preferred region. If the **write region** fails and automatic failover is on, writes get 403 with sub status 3 (`WriteForbidden`), and the SDK refreshes the account topology and retries when the new write region is available.

```mermaid
sequenceDiagram
    participant A as App SDK
    participant W as West Europe write region
    participant N as North Europe
    A->>W: write
    W--xA: timeout or 403 sub status 3
    A->>A: refresh account metadata
    Note over N: service promotes North Europe
    A->>N: retry write
    N-->>A: 200 OK
```

## Availability zones

Within a region, availability zones are physically separate datacenters (separate power, cooling, network). With **zone redundancy** enabled, the replicas of every partition are spread across zones, and a zone loss is survived with no data loss (RPO 0) and no failover to another region (RTO 0 in practice: the quorum continues).

```bash
az cosmosdb create -n myacct -g rg-data \
   --locations regionName=westeurope failoverPriority=0 isZoneRedundant=true
```

Notes:

- Zone redundancy is chosen **per region when you add it** (new accounts in supported regions default to enabling it). Changing it for an existing region is done by removing and re-adding the region, or via a supported in-place update, so plan it from day one.
- It raises the SLA: single-region accounts with zones move from 99.99 percent to 99.995 percent availability.
- There is a modest price uplift (about 25 percent on RU/s for provisioned accounts) at the time of writing, check the pricing page.
- Each availability zone region must have at least 3 zones.

## Preferred regions in the SDK

The SDK needs to know which region is closest to the app. Without that hint it uses the account's default order (the failover priority list), which could send European traffic to a US write region.

```python
from azure.cosmos import CosmosClient

client = CosmosClient(
    ENDPOINT, credential=KEY,
    preferred_locations=["West Europe", "North Europe", "East US"],
    multiple_write_locations=True,          # only for multi-write accounts
)
```

```csharp
var client = new CosmosClient(endpoint, key, new CosmosClientOptions
{
    ApplicationPreferredRegions = new List<string> { Regions.WestEurope, Regions.NorthEurope, Regions.EastUS },
    // or the simpler: ApplicationRegion = Regions.WestEurope  (SDK orders the rest by proximity)
});
```

Order is the retry order. The first healthy region in the list is used for reads, and for writes on multi-write accounts. On single-write accounts writes go to the current write region regardless of the list. Newer SDK versions also support **per-partition automatic failover** and circuit breaker features that route around a partition that is unhealthy without declaring the whole region down. Keep SDKs current.

To read from a specific region for a single request (for example to compare staleness), use the `x-ms-documentdb-...` region override in your SDK's request options, or create a separate client pinned to a region. You can verify which region served the call in .NET with `response.Diagnostics` (the contacted regions list).

## SLAs

| Configuration | Availability SLA (reads) | Availability SLA (writes) |
|---------------|-------------------------|---------------------------|
| Single region, no zones | 99.99% | 99.99% |
| Single region, availability zones | 99.995% | 99.995% |
| Multi-region, single write region | 99.999% | 99.995% (zones) or 99.99% |
| Multi-region, multi-region writes | 99.999% | 99.999% |

Also published: latency SLA (point read and write under 10 ms at the 99th percentile in the same region for items up to 1 KB), throughput SLA, and consistency SLA. Confirm current numbers in the Azure SLA document, because they change by service tier.

## RPO and RTO per configuration

RPO is how much data you may lose, RTO is how long the outage lasts.

| Configuration | RPO | RTO |
|---------------|-----|-----|
| Single region, zone failure with zone redundancy | 0 | 0 (minutes or less, automatic) |
| Single region, no zones, region outage | Not recoverable until region returns (use backups) | Hours, restore from backup |
| Multi-region read, Strong consistency | 0 | Minutes (failover detection and promotion) |
| Multi-region read, Bounded Staleness | K versions or T interval (at most 5 minutes for multi-region) | Minutes |
| Multi-region read, Session, Consistent Prefix or Eventual | Typically under 15 minutes in theory, in practice seconds | Minutes |
| Multi-region writes | Typically seconds, from the conflict-free window | About 0 for writes (apps already use other regions), SDK reroute |
| Manual (planned) failover | 0 | Under a minute to a few minutes |
| Regional outage with continuous backup restore | About 100 seconds worth of data in the worst case | Hours, restore duration |

With unplanned single-write failover and non-Strong consistency, writes that were acknowledged in the old region but not yet replicated may be lost to the new write region's view. They remain available in the old region when it returns, and the service can surface them so you can merge them manually (via the conflicts feed).

## Designing for resilience: a checklist

1. Choose the topology from the SLA you must meet, not from habit. Most apps need 2 regions plus zones, with single writes.
2. Set `preferred_locations` in every client.
3. Enable automatic failover for single-write accounts.
4. Use Session consistency (the default) for user-facing apps. Strong across regions is costly and limited by distance.
5. Make writes idempotent so SDK retries across regions are safe.
6. Design to avoid multi-region write conflicts (home-region routing, version counters).
7. Run failover drills and verify alerts.
8. Keep a backup strategy even with replication: replication copies deletes and corruption, too (chapter 15).

## Key points
- RU/s are billed per region, so a 3-region account costs three times the single-region throughput.
- Single write region plus N read regions is the common default, and multi-region writes give active-active with 99.999 percent write availability.
- Multi-region writes rule out Strong consistency and need a conflict resolution policy that is fixed at container creation.
- LWW uses `_ts` or a custom numeric path; custom resolution uses a merge stored procedure or the conflicts feed.
- Automatic failover promotes the next region by failover priority; manual failover is zero data loss and ideal for DR drills.
- Availability zones give in-region resilience with RPO 0 and raise the SLA to 99.995 percent for single region.
- Always set preferred regions in the SDK so reads (and multi-region writes) go to the nearest region.
- Replication does not replace backups: deletes and corruption replicate to every region.

## Quiz
Q: A 4-region account has a container at 10,000 RU/s. What are you billed for?
- [ ] 10,000 RU/s total
- [ ] 2,500 RU/s per region
- [x] 10,000 RU/s in each region, 40,000 RU/s total
- [ ] Only the write region's throughput

Why: Provisioned throughput is replicated and billed in every region.

Q: Which consistency level is unavailable on a multi-region write account?
- [ ] Session
- [ ] Eventual
- [x] Strong
- [ ] Bounded Staleness

Why: Strong requires synchronous global commit, which is incompatible with active-active asynchronous writes.

Q: When can you change a container's conflict resolution policy?
- [ ] Any time with a CLI update
- [x] It is set at container creation and cannot be changed afterwards
- [ ] Only while the container is empty
- [ ] Only with a support ticket

Why: The policy is immutable after the container is created, so choose it up front.

Q: What best describes a manual failover?
- [ ] It loses unreplicated writes
- [ ] It requires deleting a region
- [x] A planned, graceful switch of the write region with zero data loss
- [ ] It changes the account connection string

Why: The service syncs regions before promoting the new write region.

Q: Why set `preferred_locations` in the SDK?
- [ ] It changes the consistency level
- [ ] It enables zone redundancy
- [x] It makes the client use the nearest region and defines the retry order
- [ ] It is required to enable multi-region writes

Why: Without it the SDK follows the account's default order, which may be far away.

Q: What does enabling availability zones provide?
- [ ] Protection against loss of an entire region with zero data loss
- [x] Replica spread across datacenters in a region, surviving a zone failure and raising the SLA to 99.995 percent for a single region
- [ ] Multi-region writes
- [ ] Lower RU cost

Why: Zone redundancy is in-region high availability, not cross-region disaster recovery.
