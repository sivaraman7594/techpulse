<!-- part: Consistency -->
# Consistency Levels
> Cosmos DB offers five well-defined consistency levels between strong and eventual, letting you trade read guarantees against latency, availability and RU cost.

## Why a spectrum

In a replicated database, a client reading from a replica may see data that does not yet include the latest write. Classic systems offer two choices: strong (linearizable, slow across regions) or eventual (fast, anomalies). Cosmos DB provides **five** levels, each with a precise, testable guarantee, defined at the account level and relaxable per request.

```mermaid
flowchart LR
    S["Strong"] --> B["Bounded staleness"]
    B --> SE["Session"]
    SE --> CP["Consistent prefix"]
    CP --> E["Eventual"]
```

Moving left to right: lower read latency, higher availability, lower RU cost per read, weaker guarantees.

Terms:

- **Write region**: where writes are accepted (in single-write accounts, one region).
- **Replica set**: four replicas per partition per region; a write is committed after a **local majority** (3 of 4 in the write region) acknowledges it.
- **Staleness**: how many versions or how much time a read can lag the latest committed write.

## The five levels

### Strong

Linearizability: a read always returns the **most recent committed write**. Reads are served by a quorum; writes are committed only after replication to a majority of replicas in **every** region (global majority).

- Cost: write latency includes a cross-region round trip, and reads cost about **2x RU**.
- Limitation: strong consistency cannot be used when regions are more than ~5,000 miles (8,000 km) apart by default (can be lifted by request), and the account becomes unavailable for writes if a majority of regions is unreachable.
- Does not support multi-region writes.

### Bounded staleness

Reads lag writes by at most **K versions (updates)** or **T time interval**, whichever is reached first. Within the bound, you get monotonic reads and a consistent prefix. Reads are quorum reads (2x RU). Outside the lag bound, writes are throttled to let replicas catch up.

| Account type | Min K | Min T |
|---|---|---|
| Single write region | 10 | 5 seconds |
| Multiple write regions | 100,000 | 300 seconds |

Within one region the guarantee behaves like strong when the lag is zero; across regions, it gives a predictable "linear" staleness window.

### Session

Scoped to a **client session**: within it, you get read-your-writes, monotonic reads, monotonic writes, write-follows-reads and consistent prefix. Other sessions see eventual-like behaviour. This is the **default** and the most widely used level because it matches what applications expect (a user sees their own updates) at single-replica read cost.

### Consistent prefix

Reads never see out-of-order writes: if writes happened in order A, B, C, a client sees A; A,B; or A,B,C, but never A,C or B,A. No read-your-writes guarantee.

### Eventual

No ordering guarantee. Replicas converge if writes stop. Reads can go backwards in time. Lowest cost and latency.

### Summary table

| Level | Guarantee | Read RU | Read latency | Write latency | Availability | Typical use |
|---|---|---|---|---|---|---|
| Strong | Linearizable | 2x | Higher | Highest (global commit) | Lower | Financial ledgers, inventory with no tolerance for staleness |
| Bounded staleness | Lag at most K or T; ordered | 2x | Higher | Normal | Medium | Leaderboards, stock tickers, "within seconds" |
| Session | Read your writes inside a session | 1x | Low | Low | High | Most apps: profiles, carts, orders |
| Consistent prefix | Ordered, never out-of-order | 1x | Low | Low | High | Social feeds, comments, event timelines |
| Eventual | None (converges) | 1x | Lowest | Low | Highest | Likes, counters, analytics, non-critical reads |

## What the guarantees look like

Imagine writer W performing three writes (`x=1`, `x=2`, `x=3`) in the write region, and readers reading from a remote region.

| Level | Possible values read in the remote region over time |
|---|---|
| Strong | Always 3 right after the write is acknowledged |
| Bounded staleness (K=2) | At worst 1, then 2 or 3, never older than 2 versions behind |
| Session (not the writer's session) | 1, 2, 3 in order, possibly stale; no going back |
| Consistent prefix | 1 then 2 then 3, may lag but never skips or reorders |
| Eventual | Could read 3, then 1, then 2 |

### Strong: sequence

```mermaid
sequenceDiagram
    participant C1 as Client in West US
    participant W as West US write region
    participant E as East US replica
    participant C2 as Client in East US
    C1->>W: write x equals 3
    W->>E: replicate and wait for majority
    E-->>W: ack
    W-->>C1: committed
    C2->>E: read x
    E-->>C2: 3
```

The write is acknowledged only after the remote majority confirms, so any later read, anywhere, returns 3.

### Session: sequence with session token

```mermaid
sequenceDiagram
    participant A as Client A session
    participant W as Write region
    participant R as Read region replica
    participant B as Client B other session
    A->>W: write x equals 3
    W-->>A: ok and session token LSN 42
    A->>R: read x with token LSN 42
    R-->>A: waits until LSN 42 then returns 3
    B->>R: read x without token
    R-->>B: may return 2
```

Client A passes the **session token** (a position in the replication log) so the replica waits until it has caught up to LSN 42 (or redirects to a replica that has). Client B has no token, so it may read older data.

### Eventual: sequence

```mermaid
sequenceDiagram
    participant C1 as Writer
    participant W as Write region
    participant R as Remote replica
    participant C2 as Reader
    C1->>W: write x equals 3
    W-->>C1: ok
    C2->>R: read x
    R-->>C2: 2 (replication in flight)
    W->>R: async replicate x equals 3
    C2->>R: read x again
    R-->>C2: 3
```

## Session tokens in detail

A session token is an opaque string returned in the `x-ms-session-token` response header on every operation. It encodes, per partition key range, the **LSN** (logical sequence number) up to which the client has observed data, e.g.:

```text
x-ms-session-token: 0:-1#52#3=-1
```

The SDK automatically stores the latest token **per client instance** (per `CosmosClient`) and sends it with each subsequent request. This is why a singleton client gives read-your-writes within one process.

**Problem**: with several instances behind a load balancer, or a stateless web tier, instance 2 does not have the token that instance 1 obtained when the user saved their profile. The next read may hit a replica that is behind. Solution: pass the token between tiers.

```csharp
// After the write
ItemResponse<Profile> write = await container.UpsertItemAsync(profile, new PartitionKey(profile.UserId));
string token = write.Headers.Session;
HttpContext.Response.Cookies.Append("cosmos-session", token);   // or return in an API header

// On the next request, possibly on another server
string incoming = HttpContext.Request.Cookies["cosmos-session"];
ItemResponse<Profile> read = await container.ReadItemAsync<Profile>(
    id, new PartitionKey(userId),
    new ItemRequestOptions { SessionToken = incoming });
```

```python
resp = container.upsert_item(profile)
token = container.client_connection.last_response_headers["x-ms-session-token"]

item = container.read_item(item="u1", partition_key="u1", session_token=token)
```

**How it flows — forwarding a session token across instances**

```mermaid
flowchart LR
  A["User saves profile<br/>request hits web instance 1"]:::input --> B["UpsertItem<br/>write region"]:::step
  B --> C["Response header<br/>x-ms-session-token with LSN 52"]:::data
  C --> D["Return token to user<br/>cookie or API header"]:::output
  D --> E["Next request lands on instance 2<br/>sends cookie"]:::input
  E --> F["ReadItem with SessionToken<br/>LSN 52 required"]:::step
  F --> G{"Replica caught up<br/>to LSN 52?"}:::logic
  G -->|yes| H["Returns the fresh profile<br/>read-your-writes holds"]:::output
  G -->|no| I["SDK retries another replica<br/>or the primary"]:::warn
  I --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each client instance keeps its own token, so a second instance knows nothing about the write. Passing the token along tells the replica how far it must have caught up before answering.

Details:

- Tokens are per **partition key range**; the SDK merges tokens for different ranges. When forwarding tokens, forward the whole string.
- Tokens can be large for cross-partition work; do not store long-lived tokens beyond the user session.
- Passing a token from a different account or container is ignored or invalid.
- If a replica cannot satisfy the token (not caught up), the SDK retries on another replica or the primary; at worst latency increases.
- A session token from a read-your-write never *weakens* consistency: it only makes it stronger for that one read.

## Per-request override

The account **default consistency** can be **weakened** per client or per request but never strengthened (you cannot ask for strong when the account default is session).

| Account default | Request can choose |
|---|---|
| Strong | Strong, bounded staleness, session, consistent prefix, eventual |
| Bounded staleness | Bounded staleness, session, consistent prefix, eventual |
| Session | Session, consistent prefix, eventual |
| Consistent prefix | Consistent prefix, eventual |
| Eventual | Eventual |

```csharp
// For the whole client
var client = new CosmosClient(endpoint, key, new CosmosClientOptions { ConsistencyLevel = ConsistencyLevel.Eventual });

// For one request
var resp = await container.ReadItemAsync<Product>("p1", new PartitionKey("books"),
    new ItemRequestOptions { ConsistencyLevel = ConsistencyLevel.Eventual });

// For a query
var it = container.GetItemQueryIterator<Product>("SELECT * FROM c",
    requestOptions: new QueryRequestOptions { ConsistencyLevel = ConsistencyLevel.ConsistentPrefix });
```

Use cases: a default of session for the app, but eventual for the product-catalogue cache warming job and for dashboards where staleness is irrelevant, saving RU.

Setting the account default:

```bash
az cosmosdb update -g rg -n myacct --default-consistency-level Session
az cosmosdb update -g rg -n myacct --default-consistency-level BoundedStaleness \
   --max-staleness-prefix 100000 --max-interval 300
```

Changing the default does not require redeploying data, but clients that pinned their level continue to use it.

## RU cost, latency and availability

| Level | Read RU | Local read latency (P99) | Cross-region write wait | Throughput of reads |
|---|---|---|---|---|
| Strong | ~2x | < 10 ms | Yes, global majority | Lowest |
| Bounded staleness | ~2x | < 10 ms | No (but writes throttle if lag exceeds bound) | Lower |
| Session | 1x | < 10 ms | No | Higher |
| Consistent prefix | 1x | < 10 ms | No | Higher |
| Eventual | 1x | < 10 ms | No | Highest |

Why 2x? Strong and bounded staleness reads are served by reading from **two replicas** (a local quorum) and comparing versions, whereas weaker levels read from a single replica. Writes cost the same RU at all levels, but strong writes take longer.

Availability: with strong consistency, a region outage can block writes (needs a majority). The 99.999% read-and-write availability SLA applies to multi-region accounts with multi-region writes (not strong). Weaker levels let the account keep serving through partitions.

## Consistency and multi-region writes

With multiple write regions, **strong is not available**. Bounded staleness also behaves differently (staleness applies per region pair and has larger minimums). Concurrent writes to the same item in different regions are detected as **conflicts**, handled by the conflict resolution policy:

| Policy | Behaviour |
|---|---|
| Last Writer Wins (default) | Highest value of a numeric path (default `_ts`) wins |
| Custom (merge procedure) | Your stored procedure merges versions; unresolved ones go to the conflicts feed |

```json
{
  "conflictResolutionPolicy": { "mode": "LastWriterWins", "conflictResolutionPath": "/_ts" }
}
```

**How it flows — conflict resolution with multi-region writes**

```mermaid
flowchart LR
  A["Region West US<br/>writes item k1 v=A"]:::input --> C["Async replication<br/>between regions"]:::step
  B["Region East US<br/>writes item k1 v=B"]:::input --> C
  C --> D{"Same item changed<br/>concurrently?"}:::logic
  D -->|no| E["Both writes applied<br/>no conflict"]:::output
  D -->|yes| F{"Conflict policy mode"}:::logic
  F -->|LastWriterWins| G["Higher /_ts wins<br/>loser overwritten"]:::data
  F -->|Custom| H["Merge stored procedure<br/>combines versions"]:::step
  H -->|cannot merge| I["Written to conflicts feed<br/>app resolves manually"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Conflicts only arise when two regions change the same item before replication catches up. Last-writer-wins settles them by timestamp; a custom procedure can merge and sends the leftovers to the conflicts feed.

Consistency level and write conflicts are separate topics: consistency governs **reads**, while conflict resolution governs concurrent writes to different regions.

## Probabilistically Bounded Staleness (PBS)

In practice the observed staleness is far better than the guarantee. Microsoft publishes PBS measurements: for session and eventual, in the same region, reads are consistent within a few milliseconds more than 99.99% of the time. The Azure portal shows a **Probabilistic Bounded Staleness** chart per region pair, giving you the percentage of reads that would have been consistent for the latest-write comparison, so you can decide if eventual is acceptable.

## Choosing a level

```mermaid
flowchart TD
    Q1["Must every read see the latest write globally?"] -->|"yes"| ST["Strong (single write region, nearby regions)"]
    Q1 -->|"no"| Q2["Need a numeric bound on staleness?"]
    Q2 -->|"yes"| BS["Bounded staleness"]
    Q2 -->|"no"| Q3["Users must see their own writes?"]
    Q3 -->|"yes"| SE["Session (default)"]
    Q3 -->|"no"| Q4["Must reads respect write order?"]
    Q4 -->|"yes"| CP["Consistent prefix"]
    Q4 -->|"no"| EV["Eventual"]
```

| Scenario | Level | Reason |
|---|---|---|
| User profile edited then displayed | Session | Read-your-writes |
| Shopping cart | Session | Same |
| Bank balance and transfer | Strong | No staleness allowed |
| Seat reservation | Strong, or Session + ETag conditional writes | Prevent double booking |
| Leaderboard that can be a few seconds old | Bounded staleness | Guaranteed freshness bound |
| Social feed or comments timeline | Consistent prefix | Order matters, delay is fine |
| Like counts, view counters | Eventual | Cheap and tolerant |
| Search index feeder / analytics export | Eventual | Cost |
| Multi-tier app with load-balanced stateless web | Session with token forwarding | Read-your-writes across instances |

A better pattern than "turn up consistency" for critical correctness is **optimistic concurrency with ETags**: even at session or eventual consistency, a conditional write (`If-Match`) is evaluated at the primary replica, so it never succeeds on stale data:

```csharp
try
{
    await container.ReplaceItemAsync(seat, seat.Id, new PartitionKey(seat.FlightId),
        new ItemRequestOptions { IfMatchEtag = seat.ETag });
}
catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.PreconditionFailed)
{
    // someone else booked it, re-read and decide
}
```

Writes always go to the primary of the partition (in the write region), so they are never "stale".

## Observing consistency yourself

Demonstration: write in region A, read immediately in region B at eventual versus strong.

```python
# client_a connected to West US (write region), client_b connected to East US
r = container_a.upsert_item({"id": "k1", "pk": "x", "v": 3})

# Eventual read in East US (may be stale)
item = container_b.read_item("k1", partition_key="x")
print(item.get("v"))   # 2 or 3 depending on replication lag (typically a few ms to 100s of ms)
```

Result log over repeated trials at eventual consistency, cross-ocean:

```text
trial 1: v=2
trial 2: v=3
trial 3: v=3
...
stale reads: 6.2% (lag median 31 ms)
```

With strong, stale reads are 0% but each write takes the extra round trip.

## Monitoring and testing

| Tool | Purpose |
|---|---|
| Azure Monitor metric `Replication latency` (P99 per region pair) | Cross-region lag |
| Portal PBS chart | Probability of consistent reads |
| Diagnostics string in the SDK response | Shows region contacted, session token, consistency applied |
| Cosmos DB emulator + custom test harness | Cannot model real replication lag; test in a real multi-region account |

## Common mistakes

- Setting strong consistency "to be safe": doubles read RU, adds write latency, and blocks multi-region writes.
- Forgetting to forward session tokens in a stateless, multi-instance web tier, then blaming Cosmos DB for stale reads.
- Creating a new `CosmosClient` per request, which discards the session token held in the client.
- Trying to override consistency to a stronger level per request (it is ignored or an error).
- Assuming consistency affects write correctness; use ETags and transactional batch for that.
- Using eventual for data that feeds business decisions, such as stock counts, when reads can regress in time.

## Key points
- Five levels, strongest to weakest: strong, bounded staleness, session, consistent prefix, eventual.
- Strong and bounded staleness reads cost about 2x RU because they read from a quorum; the other three cost 1x.
- Session is the default and guarantees read-your-writes, monotonic reads and writes within a session.
- A session token (the LSN position per partition key range) must be forwarded between instances to keep read-your-writes in a stateless multi-instance app.
- The account default can only be relaxed, never strengthened, per client or per request.
- Strong is unavailable with multi-region writes and may be blocked when regions are very far apart.
- Bounded staleness bounds lag by K versions or T seconds; exceeding the bound throttles writes.
- Consistency governs reads; use ETags with `If-Match` and transactional batch to protect write correctness.
- Observed staleness is typically far lower than the worst-case guarantee; use the PBS chart before paying for stronger levels.

## Quiz
Q: Which consistency level is the default for a new Cosmos DB account?
- [ ] Strong
- [ ] Eventual
- [x] Session
- [ ] Bounded staleness
Why: Session is the default because it gives read-your-writes at single-replica read cost.

Q: Why do strong and bounded staleness reads cost about twice the RU of session reads?
- [ ] They are routed to another region
- [x] They read from a quorum of replicas rather than a single replica
- [ ] They disable the index
- [ ] They always bypass the cache
Why: Quorum reads touch two replicas, doubling the RU compared with single-replica reads.

Q: A stateless web tier has three instances and a user does not see their own update right after saving. What is the likely fix?
- [ ] Switch to eventual consistency
- [ ] Add an index
- [x] Pass the session token from the write response to later requests handled by other instances
- [ ] Increase provisioned throughput
Why: Each client instance has its own session token; forwarding it restores read-your-writes across instances.

Q: With the account default at Session, which request-level consistency is allowed?
- [ ] Strong
- [ ] Bounded staleness
- [x] Consistent prefix
- [ ] None, per-request override is not supported
Why: Consistency can only be relaxed per request, so session, consistent prefix and eventual are allowed.

Q: What does consistent prefix guarantee?
- [ ] Reads always return the latest write
- [x] Reads never observe writes out of order, though they may lag
- [ ] Users always read their own writes
- [ ] Reads cost 2x RU
Why: A client sees a prefix of the write sequence, such as A, then A,B, but never A,C.

Q: Which is the best way to prevent two users booking the same seat?
- [ ] Use eventual consistency with retries
- [ ] Read the seat at strong consistency in the client and then write
- [x] Use a conditional write with the item's `_etag` in `If-Match`
- [ ] Increase the RU/s of the container
Why: A conditional write is checked on the primary replica, so a stale reader gets a 412 instead of overwriting.
