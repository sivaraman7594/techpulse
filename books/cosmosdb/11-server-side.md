<!-- part: Building apps -->
# Server-Side Programming, TTL and Unique Keys
> Stored procedures, triggers and UDFs run JavaScript inside the database engine with single-partition transactions, while TTL and unique keys enforce data lifecycle and integrity declaratively.

## Why server-side code exists

Cosmos DB can execute JavaScript inside the database process, in a sandbox, next to the data:

| Artifact | Runs | Scope | Purpose |
|----------|------|-------|---------|
| Stored procedure | Explicitly invoked | One logical partition key | Multi-item transactions, bulk logic, reduced round trips |
| Pre-trigger | Before a write, when requested | The item being written | Validate or enrich an item |
| Post-trigger | After a write, in the same transaction | The same partition | Create audit rows, update aggregates |
| UDF | Inside a query | Per row | Custom scalar function in SQL |

Triggers are **not automatic**. You must name them in the request options (`pre_trigger_include`, `post_trigger_include`). All server-side code is JavaScript only, and is registered per container.

Today most transactional needs are covered by **transactional batch** (chapter 9), which is faster to write, testable in your own language, and has no JavaScript deployment. Stored procedures remain useful for logic that needs reads between writes (read, decide, write) inside one transaction, and for bulk operations with fewer round trips.

## Transactional scope and limits

- A stored procedure executes with a single partition key value, passed in the request. It can only see and write items of that logical partition.
- It is **ACID**: if it throws, every write it made rolls back. If it returns normally, all writes commit together.
- Execution time limit is about **5 seconds**. Long loops must check whether the operation was accepted and stop.
- Each `container.createDocument` and similar call returns a boolean `accepted`. When `false`, the script is near its time or size budget and should return progress so the caller can invoke it again.
- Request payload limit is 2 MB. Stored procedures do **not** execute in the `request unit` free sense: their RUs are charged to the caller and count the work they do.
- No async I/O outside the Cosmos collection API (no HTTP calls, no timers).
- Stored procedures run on the **primary replica** of the partition in a write region, so they add load to the write path. They are only executed in the region that serves the call, and with multi-region writes the same conflict rules apply as for any write (chapter 12).
- Queries issued inside a procedure must be scoped to the partition and are not resumed automatically.

```mermaid
flowchart TD
    REQ["Client call sp with partition key c-42"] --> RT["Route to partition holding c-42"]
    RT --> SP["JavaScript sandbox"]
    SP --> R1["Read items"]
    SP --> W1["Write items"]
    R1 --> D{"Throws?"}
    W1 --> D
    D -->|"No"| CM["Commit all writes"]
    D -->|"Yes"| RB["Roll back all writes"]
```

## Stored procedures

### Example: place an order and decrement stock atomically

Data model: container `store`, partition key `/storeId`. Items of `type` `product` hold stock; items of `type` `order` hold orders. Both live in the same partition because the store id is the key.

```javascript
// sprocs/placeOrder.js
function placeOrder(order) {
    var ctx = getContext();
    var coll = ctx.getCollection();
    var response = ctx.getResponse();

    if (!order || !order.items || order.items.length === 0) {
        throw new Error("400: order must contain items");
    }
    var remaining = order.items.slice();

    processNext();

    function processNext() {
        if (remaining.length === 0) {
            return saveOrder();
        }
        var line = remaining.shift();
        var q = {
            query: "SELECT * FROM c WHERE c.type = 'product' AND c.sku = @sku",
            parameters: [{ name: "@sku", value: line.sku }]
        };
        var accepted = coll.queryDocuments(coll.getSelfLink(), q, function (err, docs) {
            if (err) throw err;
            if (docs.length === 0) throw new Error("404: unknown sku " + line.sku);
            var product = docs[0];
            if (product.stock < line.qty) {
                throw new Error("409: insufficient stock for " + line.sku);
            }
            product.stock -= line.qty;
            var ok = coll.replaceDocument(product._self, product, { etag: product._etag }, function (e) {
                if (e) throw e;
                processNext();
            });
            if (!ok) throw new Error("503: sproc budget exhausted");
        });
        if (!accepted) throw new Error("503: query not accepted");
    }

    function saveOrder() {
        order.type = "order";
        order.createdAt = new Date().toISOString();
        var ok = coll.createDocument(coll.getSelfLink(), order, function (err, created) {
            if (err) throw err;
            response.setBody({ orderId: created.id, status: "placed" });
        });
        if (!ok) throw new Error("503: could not create order");
    }
}
```

Registering and executing it from Python:

```python
from azure.cosmos import CosmosClient, PartitionKey

client = CosmosClient(ENDPOINT, KEY)
container = client.get_database_client("shop").create_container_if_not_exists(
    id="store", partition_key=PartitionKey(path="/storeId"))

with open("sprocs/placeOrder.js") as f:
    body = f.read()

try:
    container.scripts.create_stored_procedure({"id": "placeOrder", "body": body})
except Exception:
    container.scripts.replace_stored_procedure("placeOrder", {"id": "placeOrder", "body": body})

container.upsert_item({"id": "p-1", "storeId": "s-1", "type": "product", "sku": "A-1", "stock": 5})

result = container.scripts.execute_stored_procedure(
    sproc="placeOrder",
    partition_key="s-1",
    params=[{
        "id": "ord-1", "storeId": "s-1",
        "items": [{"sku": "A-1", "qty": 2}],
    }],
)
print(result)      # {'orderId': 'ord-1', 'status': 'placed'}
```

Calling it again with `qty: 10` throws `409: insufficient stock`, the client gets HTTP 400 with that message, and the product stock is unchanged because the transaction rolled back.

### Example: bulk delete with continuation

Because of the time budget, long loops report progress.

```javascript
function bulkDelete(query) {
    var coll = getContext().getCollection();
    var response = getContext().getResponse();
    var deleted = 0;

    tryQuery();

    function tryQuery() {
        var accepted = coll.queryDocuments(coll.getSelfLink(), query, { pageSize: 50 },
            function (err, docs, options) {
                if (err) throw err;
                if (docs.length === 0) { return response.setBody({ deleted: deleted, continuation: false }); }
                deleteAll(docs, 0);
            });
        if (!accepted) response.setBody({ deleted: deleted, continuation: true });
    }

    function deleteAll(docs, i) {
        if (i >= docs.length) return tryQuery();
        var ok = coll.deleteDocument(docs[i]._self, {}, function (err) {
            if (err) throw err;
            deleted++;
            deleteAll(docs, i + 1);
        });
        if (!ok) response.setBody({ deleted: deleted, continuation: true });
    }
}
```

The caller loops while `continuation` is true:

```python
while True:
    r = container.scripts.execute_stored_procedure(
        "bulkDelete", partition_key="s-1",
        params=["SELECT * FROM c WHERE c.type = 'tmp'"])
    print(r)
    if not r["continuation"]:
        break
```

## Triggers

### Pre-trigger: validate and stamp

```javascript
function validateAndStamp() {
    var req = getContext().getRequest();
    var item = req.getBody();
    if (!("createdAt" in item)) {
        item.createdAt = new Date().toISOString();
    }
    if (item.total !== undefined && item.total < 0) {
        throw new Error("total must be non-negative");
    }
    req.setBody(item);
}
```

Registration, with the operation it applies to:

```python
container.scripts.create_trigger({
    "id": "validateAndStamp",
    "triggerType": "Pre",            # or "Post"
    "triggerOperation": "Create",    # Create, Replace, Delete, Update, All
    "body": open("triggers/validateAndStamp.js").read(),
})

container.create_item(
    {"id": "o-9", "storeId": "s-1", "type": "order", "total": 12},
    pre_trigger_include="validateAndStamp",
)
```

**How it flows — pre-trigger and post-trigger around a write**

```mermaid
flowchart LR
  A["create_item<br/>pre_trigger_include and post_trigger_include"]:::input --> B["Pre-trigger<br/>stamp createdAt, check total >= 0"]:::logic
  B -->|throws| X["Request fails<br/>nothing written"]:::warn
  B -->|ok, body changed| C["Write item<br/>to the partition"]:::data
  C --> D["Post-trigger<br/>update storeStats aggregate"]:::logic
  D -->|throws| Y["Whole transaction rolls back<br/>item write undone"]:::warn
  D -->|ok| E["Commit item and aggregate together"]:::data
  E --> F["201 Created"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Triggers only run when the request names them. The pre-trigger can edit the incoming item, and the post-trigger commits in the same transaction as the write.

Pre-triggers cannot see or modify other items in the same call. They may only change the incoming body. A pre-trigger cannot run on a delete (no body to modify), and a trigger can only be invoked once per request.

### Post-trigger: maintain an aggregate

```javascript
function updateStoreTotal() {
    var ctx = getContext();
    var coll = ctx.getCollection();
    var created = ctx.getRequest().getBody();   // the item just written
    if (created.type !== "order") return;

    coll.queryDocuments(coll.getSelfLink(),
        "SELECT * FROM c WHERE c.type = 'storeStats'",
        function (err, docs) {
            if (err) throw err;
            var stats = docs[0] || { id: "stats", storeId: created.storeId, type: "storeStats", revenue: 0, orders: 0 };
            stats.revenue += created.total;
            stats.orders += 1;
            var cb = function (e) { if (e) throw e; };
            var ok = docs.length
                ? coll.replaceDocument(stats._self, stats, cb)
                : coll.createDocument(coll.getSelfLink(), stats, cb);
            if (!ok) throw new Error("not accepted");
        });
}
```

```python
container.create_item(order, post_trigger_include="updateStoreTotal")
```

The post-trigger commits atomically with the triggering write; if it throws, the original write rolls back too. Keep aggregates in a single hot item with caution because it serializes all writes in that partition. A change-feed-driven aggregate (chapter 10) scales better.

## User-defined functions (UDFs)

A UDF is a scalar function callable from SQL as `udf.name(...)`. It is pure computation: it cannot read the container.

```javascript
function taxAmount(total, rate) {
    if (total == null) return null;
    return Math.round(total * rate * 100) / 100;
}
```

```python
container.scripts.create_user_defined_function({
    "id": "taxAmount",
    "body": "function taxAmount(total, rate){ return Math.round(total*rate*100)/100; }",
})

rows = container.query_items(
    "SELECT c.id, udf.taxAmount(c.total, 0.2) AS tax FROM c WHERE c.type = 'order'",
    partition_key="s-1",
)
print(list(rows))     # [{'id': 'o-9', 'tax': 2.4}]
```

Cautions: UDFs are evaluated per row, cannot use the index (a filter such as `WHERE udf.f(c.x) = 5` always scans), and run slower than built-in functions. Prefer built-ins (`ROUND`, `UPPER`, `ARRAY_CONTAINS`, regular expression functions) when possible, and compute derived values at write time if you filter on them.

## When to prefer transactional batch

| Need | Use |
|------|-----|
| Several writes (create, replace, delete, patch) on one partition, atomic | Transactional batch |
| Read, branch on the value, then write, atomically | Stored procedure (or batch with ETag preconditions and retry) |
| Conditional update on one item | Patch with filter predicate or ETag |
| Validation on every write | Application code, or a pre-trigger if multiple clients write |
| Cross-partition atomicity | Neither (design the model so the invariant fits one partition, or use sagas and the change feed) |
| Team writes only Python/Java/Go | Batch (no JavaScript to deploy and test) |

Batch advantages: written in your SDK language, versioned with the app, easier to debug, and available in all the main SDKs. Stored procedures keep an edge when you need many reads between writes or when you need to cut network chatter (hundreds of operations server side). Remember batch is capped at 100 operations and 2 MB.

An equivalent of `placeOrder` using batch and ETags:

```python
def place_order(store_id, sku, qty, order):
    for _ in range(3):
        p = container.read_item("p-" + sku, store_id)
        if p["stock"] < qty:
            raise ValueError("insufficient stock")
        ops = [
            ("replace", (p["id"], {**p, "stock": p["stock"] - qty}),
             {"if_match_etag": p["_etag"]}),
            ("create", (order,)),
        ]
        try:
            return container.execute_item_batch(ops, partition_key=store_id)
        except exceptions.CosmosBatchOperationError:
            continue        # ETag changed or other failure, retry
    raise RuntimeError("contention")
```

## Time to live (TTL)

TTL deletes items automatically in the background using leftover RUs, so it does not consume your provisioned throughput budget for normal requests (it does run at lower priority, and expiry may lag when the container is saturated). Expired items stop appearing in queries immediately even if physical removal is later. Deleting through TTL is free of write RU charges to you.

Two levels:

- **Container level** `defaultTtl`: `null`/absent = TTL off; `-1` = on, items never expire unless they set their own `ttl`; a positive number = default seconds.
- **Item level** `ttl` property (seconds since the item's last modification, `_ts`). Only honored when the container has TTL enabled. `-1` means never expire, overriding a positive default.

| Container defaultTtl | Item ttl | Result |
|----------------------|----------|--------|
| off | any | Never expires |
| -1 | missing | Never expires |
| -1 | 3600 | Expires 1 hour after last write |
| 86400 | missing | Expires after 1 day |
| 86400 | 60 | Expires after 60 s |
| 86400 | -1 | Never expires |

```python
container = db.create_container_if_not_exists(
    id="sessions",
    partition_key=PartitionKey(path="/userId"),
    default_ttl=-1,                       # enable TTL, no default expiry
)
container.upsert_item({"id": "s-1", "userId": "u-1", "token": "abc", "ttl": 1800})   # 30 min
container.upsert_item({"id": "s-2", "userId": "u-1", "token": "def"})                # forever
```

**How it flows — does an item expire (TTL)**

```mermaid
flowchart TD
  A["Item stored<br/>_ts = last modified"]:::data --> B{"Container defaultTtl set?"}:::logic
  B -->|no, off| N["Never expires<br/>item ttl ignored"]:::output
  B -->|yes| C{"Item has its own ttl?"}:::logic
  C -->|ttl = -1| N
  C -->|ttl = 60| D["Expires 60 s after _ts"]:::step
  C -->|missing| E{"defaultTtl value"}:::logic
  E -->|-1| N
  E -->|86400| F["Expires 1 day after _ts"]:::step
  D --> G["Hidden from queries at once<br/>background purge later"]:::warn
  F --> G
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The container switch enables TTL, an item `ttl` overrides the default, and `-1` always means keep. Any update resets the timer because `_ts` changes.

Every update to an item resets its timer, since `_ts` changes. A sliding session therefore just rewrites the item (or patches a field). A change in `defaultTtl` takes effect for all items. TTL expiry appears as a delete only in all-versions-and-deletes change feed mode.

Typical uses: sessions, caches, outbox rows (chapter 10), telemetry hot windows, and cost control (chapter 16).

## Unique keys

A unique key constraint enforces uniqueness of one or more paths **within a logical partition**. It is defined at container creation and cannot be changed afterwards (you can only add paths on an empty container in some cases; plan ahead).

```python
container = db.create_container_if_not_exists(
    id="users",
    partition_key=PartitionKey(path="/tenantId"),
    unique_key_policy={"uniqueKeys": [{"paths": ["/email"]}]},
)

container.create_item({"id": "u1", "tenantId": "t1", "email": "a@x.com"})
container.create_item({"id": "u2", "tenantId": "t2", "email": "a@x.com"})   # OK, different partition
container.create_item({"id": "u3", "tenantId": "t1", "email": "a@x.com"})   # 409 Conflict
```

**How it flows — unique key check on a write**

```mermaid
flowchart LR
  A["create_item<br/>t1, a@x.com"]:::input --> B["Route by partition key<br/>tenantId = t1"]:::step
  B --> C{"Unique index lookup<br/>email exists in t1?"}:::logic
  C -->|no| D["Insert item<br/>and unique index entry"]:::data
  D --> E["201 Created"]:::output
  C -->|yes| F["409 Conflict<br/>write rejected"]:::warn
  B -.-> G["Same email in t2<br/>separate partition, allowed"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The uniqueness check happens inside the target logical partition only, so the same value can exist in another partition.

Rules:
- Uniqueness is scoped to the partition key value. For global uniqueness of an email across tenants you need a different design (partition key `/email`, a lookup container keyed by email, or a stored claim item).
- The constraint is per combination: `["/firstName", "/lastName"]` means the pair is unique.
- A missing property counts as `null` and is treated as a value, so only one item per partition can omit it.
- Violation returns **409 Conflict**.
- Unique keys cost extra RUs on writes (an index lookup) and storage for the unique index.
- The `id` is already unique per partition without any policy.

Event sourcing example: unique key on `["/aggregateId", "/version"]` with partition key `/aggregateId` gives you optimistic append semantics, because two writers cannot both create version 7.

## Key points
- Server-side JavaScript runs inside the engine: stored procedures (explicit), triggers (opt-in per request) and UDFs (inside SQL).
- Transactions are scoped to one logical partition key and roll back automatically on any thrown exception.
- Stored procedures have a roughly 5 second budget and must check `accepted` flags and return continuation state for long work.
- Triggers are not automatic. You must pass `pre_trigger_include` or `post_trigger_include`, and a pre-trigger can only change the incoming item.
- UDFs are per-row, do not use indexes and cannot read data. Prefer built-in functions.
- Prefer transactional batch for atomic multi-item writes on one partition; use stored procedures when you need reads between writes or heavy round-trip reduction.
- TTL is container-level `defaultTtl` plus item-level `ttl` (seconds since last `_ts`); `-1` means never expire, and updates reset the timer.
- Unique keys are per logical partition, fixed at container creation, and violations return 409.

## Quiz
Q: What happens if a stored procedure throws after it has already written two items?
- [ ] The two writes stay committed
- [x] All writes made by the procedure roll back
- [ ] Only the last write rolls back
- [ ] The writes are queued for retry

Why: A stored procedure is one ACID transaction, so any thrown error aborts all its writes.

Q: What scope does a stored procedure transaction have?
- [ ] The whole container
- [ ] The whole database
- [x] A single logical partition key value
- [ ] Every partition in the same region

Why: The procedure runs against the partition specified in the request and sees only its items.

Q: How do you make a pre-trigger run on a create?
- [ ] It runs automatically for every create
- [ ] Register it with `triggerType: "Always"`
- [x] Pass it by name in the request options, for example `pre_trigger_include`
- [ ] Add it to the indexing policy

Why: Triggers are opt-in per request in Cosmos DB.

Q: A container has `defaultTtl = 86400`. An item has `ttl = -1`. When does it expire?
- [ ] After 1 day
- [ ] Immediately
- [x] Never
- [ ] After 1 second

Why: An item-level `-1` overrides the container default and disables expiry for that item.

Q: A unique key on `/email` with partition key `/tenantId`. Can two tenants have the same email?
- [x] Yes, uniqueness is enforced within each logical partition only
- [ ] No, uniqueness is global
- [ ] Only if the id differs
- [ ] Only with multi-region writes

Why: Unique key constraints are scoped to the logical partition.

Q: When is a stored procedure preferable to transactional batch?
- [ ] When the logic needs to write fewer than 10 items
- [ ] When you need cross-partition atomicity
- [x] When you must read values and branch on them between writes, all in one transaction
- [ ] When you use multi-region writes

Why: Batch only carries predetermined operations, while a procedure can read, decide and write server side.
