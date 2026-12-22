<!-- part: Building apps -->
# SDKs: Python, .NET and FastAPI Integration
> The Cosmos DB SDKs wrap a REST protocol with retries, routing and diagnostics, so the job is to use one long-lived client, prefer point operations, and handle 404, 409, 412 and 429 deliberately.

## SDK overview and the golden rules

Every Cosmos DB SDK talks to the same service protocol. The SDK handles endpoint discovery, partition routing, retry on transient failures, and (in .NET and Java) the direct TCP mode. Three rules apply in every language:

1. **One client per process.** A `CosmosClient` holds connection pools, the account metadata cache and the partition key range cache. Creating one per request is the single most common cause of slow, throttled and socket-exhausted apps.
2. **Always supply the partition key** on item operations. A read with `id` plus partition key is a point read costing about 1 RU per KB. A query without a key fans out.
3. **Treat errors as part of the API.** 404 (not found), 409 (conflict), 412 (precondition failed) and 429 (throttled) are normal control flow.

```bash
pip install azure-cosmos azure-identity fastapi uvicorn
dotnet add package Microsoft.Azure.Cosmos
```

The examples below use a `shop` database with an `orders` container partitioned by `/customerId`.

## Python: client, database and container

```python
import os
from azure.cosmos import CosmosClient, PartitionKey, exceptions

ENDPOINT = os.environ["COSMOS_ENDPOINT"]   # https://myacct.documents.azure.com:443/
KEY = os.environ["COSMOS_KEY"]             # use Entra ID in production (chapter 14)

client = CosmosClient(ENDPOINT, credential=KEY)   # create once, reuse everywhere

db = client.create_database_if_not_exists(id="shop")
container = db.create_container_if_not_exists(
    id="orders",
    partition_key=PartitionKey(path="/customerId"),
    offer_throughput=400,          # omit for serverless or to inherit database throughput
)
print(container.id)
```

`create_*_if_not_exists` costs a metadata call each time. In a real service run it at startup or in infrastructure code (Bicep, Terraform), then use `db.get_container_client("orders")`, which makes no network call at all.

```python
container = client.get_database_client("shop").get_container_client("orders")
```

## CRUD operations

### Create, upsert, read, replace, delete

```python
order = {
    "id": "o-1001",
    "customerId": "c-42",
    "status": "new",
    "total": 59.90,
    "lines": [{"sku": "A-1", "qty": 2, "price": 19.95},
              {"sku": "B-7", "qty": 1, "price": 20.00}],
}

created = container.create_item(body=order)          # 409 if id exists in this partition
print(created["_etag"], created["_ts"])

# Upsert: insert or fully replace
container.upsert_item(body={**order, "status": "paid"})

# Point read: the cheapest operation in Cosmos DB
item = container.read_item(item="o-1001", partition_key="c-42")
print(item["status"])                                 # paid

# Replace requires the full document
item["status"] = "shipped"
container.replace_item(item=item["id"], body=item)

# Delete
container.delete_item(item="o-1001", partition_key="c-42")
```

Typical RU charges for a ~1 KB item: point read 1 RU, create or upsert about 5-6 RU (depends on indexing), replace about 6-10 RU, delete about 5-6 RU. To see the charge in Python, read the last response headers:

```python
container.read_item("o-1001", "c-42")
charge = container.client_connection.last_response_headers["x-ms-request-charge"]
print("RU:", charge)
```

### Parameterized queries

Never concatenate user input into SQL. Use parameters.

```python
query = """
SELECT c.id, c.status, c.total
FROM c
WHERE c.customerId = @cid AND c.total > @min
ORDER BY c.total DESC
"""
params = [{"name": "@cid", "value": "c-42"}, {"name": "@min", "value": 10}]

rows = list(container.query_items(
    query=query,
    parameters=params,
    partition_key="c-42",       # single-partition query, no fan-out
))
```

If you omit `partition_key`, add `enable_cross_partition_query=True`; the SDK then fans out to every physical partition. That works, but it costs more RUs and latency (chapter 13).

### Pagination with continuation tokens

`query_items` returns an iterator. To page across HTTP requests you need the continuation token, which is an opaque string you give back to the client.

```python
def get_page(customer_id: str, token: str | None = None, size: int = 20):
    pager = container.query_items(
        query="SELECT * FROM c WHERE c.customerId = @cid",
        parameters=[{"name": "@cid", "value": customer_id}],
        partition_key=customer_id,
        max_item_count=size,
    ).by_page(token)                       # token=None starts from the beginning

    page = next(pager)                     # one server page
    items = list(page)
    return items, pager.continuation_token   # None when exhausted

items, tok = get_page("c-42")
while tok:
    more, tok = get_page("c-42", tok)
    items += more
```

Why not `OFFSET/LIMIT`? It re-reads and discards the skipped rows, so the RU cost grows with the offset. A continuation token resumes exactly where the last page ended. Treat the token as opaque, and do not store it for days.

## Patch, ETag concurrency, batch and bulk

### Partial update with patch

Patch updates parts of a document without a read-modify-write round trip. Supported operations are `add`, `set`, `replace`, `remove`, `incr` and `move`, up to 10 operations per request.

```python
ops = [
    {"op": "set",  "path": "/status", "value": "paid"},
    {"op": "incr", "path": "/total",  "value": 5.0},
    {"op": "add",  "path": "/lines/-", "value": {"sku": "C-3", "qty": 1, "price": 5.0}},
    {"op": "remove", "path": "/coupon"},
]
updated = container.patch_item(item="o-1001", partition_key="c-42", patch_operations=ops)
```

Patch can carry a SQL filter predicate so the whole operation applies only if the condition holds (it returns 412 otherwise):

```python
container.patch_item(
    item="o-1001", partition_key="c-42",
    patch_operations=[{"op": "set", "path": "/status", "value": "shipped"}],
    filter_predicate="from c where c.status = 'paid'",
)
```

### Optimistic concurrency with ETag

Every item has a system `_etag` that changes on each write. Send it back with `if-match` and the write only succeeds if nobody changed the item in between.

```python
from azure.core import MatchConditions

def mark_shipped(order_id: str, cid: str, retries: int = 3):
    for _ in range(retries):
        doc = container.read_item(order_id, cid)
        doc["status"] = "shipped"
        try:
            return container.replace_item(
                item=order_id, body=doc,
                etag=doc["_etag"],
                match_condition=MatchConditions.IfNotModified,
            )
        except exceptions.CosmosAccessConditionFailedError:   # HTTP 412
            continue                                          # re-read and retry
    raise RuntimeError("too much contention")
```

### Transactional batch

Up to 100 operations on items that share the same partition key execute atomically: all succeed or all roll back.

```python
batch_ops = [
    ("create", ({"id": "o-2001", "customerId": "c-7", "status": "new", "total": 10},)),
    ("create", ({"id": "o-2002", "customerId": "c-7", "status": "new", "total": 20},)),
    ("patch",  ("o-1500", [{"op": "set", "path": "/status", "value": "archived"}])),
]
try:
    results = container.execute_item_batch(batch_operations=batch_ops, partition_key="c-7")
    print([r["statusCode"] for r in results])         # [201, 201, 200]
except exceptions.CosmosBatchOperationError as e:
    print("rolled back, failed op index:", e.error_index)
```

The batch has a 2 MB payload limit. Chapter 11 compares it with stored procedures.

**How it flows — transactional batch**

```mermaid
flowchart LR
  A["Batch request<br/>partition key c-7, 3 operations"]:::input --> B{"All items share<br/>the key? up to 100 ops, 2 MB"}:::logic
  B -->|no| X["Rejected<br/>400 bad request"]:::warn
  B -->|yes| C["Route to one partition<br/>single request"]:::step
  C --> D["Execute ops in order<br/>create, create, patch"]:::step
  D --> E{"Every op succeeded?"}:::logic
  E -->|yes| F["Commit atomically<br/>statusCodes 201, 201, 200"]:::data
  E -->|no| G["Roll back everything<br/>failed op index reported"]:::warn
  F --> H["Response to caller"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The whole batch travels as one request to one logical partition. If any operation fails, none of them persist.

### Bulk loading

The Python SDK has no built-in bulk mode (the .NET and Java SDKs do). The practical approach in Python is bounded concurrency with the async client:

```python
import asyncio
from azure.cosmos.aio import CosmosClient as AioClient

async def bulk_load(docs, concurrency=50):
    async with AioClient(ENDPOINT, credential=KEY) as c:
        cont = c.get_database_client("shop").get_container_client("orders")
        sem = asyncio.Semaphore(concurrency)

        async def one(d):
            async with sem:
                for attempt in range(5):
                    try:
                        return await cont.upsert_item(d)
                    except exceptions.CosmosHttpResponseError as e:
                        if e.status_code != 429:
                            raise
                        await asyncio.sleep(0.2 * 2 ** attempt)
        await asyncio.gather(*(one(d) for d in docs))

asyncio.run(bulk_load([{"id": str(i), "customerId": f"c-{i % 100}", "n": i} for i in range(5000)]))
```

## Python async (aio)

The `azure.cosmos.aio` namespace mirrors the sync API but every I/O method is a coroutine, and queries return async iterators. Use it with FastAPI or any asyncio app. The client must be closed (`await client.close()` or `async with`).

```python
from azure.cosmos.aio import CosmosClient

async def demo():
    async with CosmosClient(ENDPOINT, credential=KEY) as client:
        cont = client.get_database_client("shop").get_container_client("orders")

        await cont.upsert_item({"id": "o-1", "customerId": "c-1", "total": 5})
        doc = await cont.read_item("o-1", partition_key="c-1")

        async for row in cont.query_items(
            "SELECT VALUE COUNT(1) FROM c WHERE c.customerId = @c",
            parameters=[{"name": "@c", "value": "c-1"}],
            partition_key="c-1",
        ):
            print(row)                      # 1

        pager = cont.query_items("SELECT * FROM c", max_item_count=10).by_page()
        async for page in pager:
            async for item in page:
                pass
            print("token:", pager.continuation_token)
            break
```

## Error handling: 404, 409, 412, 429

| Status | Python exception | Meaning | Typical handling |
|--------|------------------|---------|------------------|
| 400 | `CosmosHttpResponseError` | Bad query, bad payload, bad partition key | Fix the code, do not retry |
| 401/403 | `CosmosHttpResponseError` | Bad key, missing RBAC, firewall, or a write to a read-only key | Fix configuration |
| 404 | `CosmosResourceNotFoundError` | Item or container missing (or wrong partition key value) | Return "not found" or create |
| 409 | `CosmosResourceExistsError` | `create_item` with duplicate id or unique key violation | Treat as idempotent success or reject |
| 412 | `CosmosAccessConditionFailedError` | ETag mismatch or patch filter false | Re-read and retry |
| 429 | `CosmosHttpResponseError` | Throttled, RU budget exceeded | Back off, honor `x-ms-retry-after-ms` |
| 408/503 | `CosmosHttpResponseError` | Timeout or transient service issue | Retry with backoff |

```python
def get_order(order_id: str, cid: str):
    try:
        return container.read_item(order_id, cid)
    except exceptions.CosmosResourceNotFoundError:
        return None

def create_once(doc):
    try:
        container.create_item(doc)
        return True
    except exceptions.CosmosResourceExistsError:
        return False                      # idempotent producer
```

**How it flows — reacting to SDK error codes**

```mermaid
flowchart TD
  A["SDK call<br/>read, create, replace"]:::input --> B{"HTTP status"}:::logic
  B -->|2xx| C["Success<br/>use result and RequestCharge"]:::output
  B -->|404| D["Not found<br/>or wrong partition key value"]:::warn
  B -->|409| E["Duplicate id or unique key<br/>treat as idempotent success"]:::warn
  B -->|412| F["ETag mismatch or patch filter false<br/>re-read and retry"]:::warn
  B -->|429| G["Throttled<br/>SDK waits retry-after, up to 9 times"]:::warn
  B -->|408 or 503| H["Transient failure<br/>retry with backoff"]:::step
  G -->|retries exhausted| I["Shed load<br/>return 503 with Retry-After"]:::data
  F --> A
  H --> A
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each status code has a deliberate reaction: some mean fix the code, some mean retry, and some are normal control flow such as 404 for a missing item or 409 for a duplicate create.

A 404 on a point read when you are sure the item exists usually means the partition key value is wrong; the id alone is not unique across partitions.

The SDK already retries 429 automatically (the sync Python client defaults to 9 retries and 30 s total wait). Catch 429 yourself only after those retries are exhausted. At that point you should shed load or return 503 with `Retry-After`, not loop forever. Tune with `retry_total` and `retry_backoff_max` kwargs on the client when needed.

## .NET equivalents

The .NET SDK v3 (`Microsoft.Azure.Cosmos`) is the most feature-rich: it has direct mode, built-in bulk, change feed processor and a typed LINQ provider.

```csharp
using Microsoft.Azure.Cosmos;

public record Order(string id, string customerId, string status, double total);

var client = new CosmosClient(endpoint, key, new CosmosClientOptions
{
    ApplicationRegion = Regions.WestEurope,   // preferred region (chapter 12)
    ConnectionMode = ConnectionMode.Direct,
    AllowBulkExecution = false,
    SerializerOptions = new() { PropertyNamingPolicy = CosmosPropertyNamingPolicy.CamelCase }
});

Database db = (await client.CreateDatabaseIfNotExistsAsync("shop")).Database;
Container orders = (await db.CreateContainerIfNotExistsAsync(
    new ContainerProperties("orders", "/customerId"), throughput: 400)).Container;

// Create, read, upsert, replace, delete
var o = new Order("o-1001", "c-42", "new", 59.9);
ItemResponse<Order> created = await orders.CreateItemAsync(o, new PartitionKey(o.customerId));
Console.WriteLine($"{created.StatusCode} RU={created.RequestCharge}");

var read = await orders.ReadItemAsync<Order>("o-1001", new PartitionKey("c-42"));
await orders.UpsertItemAsync(read.Resource with { status = "paid" }, new PartitionKey("c-42"));

// Query with parameters and continuation
var q = new QueryDefinition("SELECT * FROM c WHERE c.customerId = @cid").WithParameter("@cid", "c-42");
using FeedIterator<Order> it = orders.GetItemQueryIterator<Order>(q,
    requestOptions: new QueryRequestOptions { PartitionKey = new PartitionKey("c-42"), MaxItemCount = 20 });
while (it.HasMoreResults)
{
    FeedResponse<Order> page = await it.ReadNextAsync();
    Console.WriteLine($"{page.Count} items, RU={page.RequestCharge}, token={page.ContinuationToken}");
}
```

ETag, patch and batch in .NET:

```csharp
// Optimistic concurrency
try
{
    await orders.ReplaceItemAsync(read.Resource with { status = "shipped" }, "o-1001",
        new PartitionKey("c-42"), new ItemRequestOptions { IfMatchEtag = read.ETag });
}
catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.PreconditionFailed) { /* retry */ }

// Patch
await orders.PatchItemAsync<Order>("o-1001", new PartitionKey("c-42"),
    new[] { PatchOperation.Set("/status", "paid"), PatchOperation.Increment("/total", 5.0) });

// Transactional batch
TransactionalBatch batch = orders.CreateTransactionalBatch(new PartitionKey("c-7"))
    .CreateItem(new Order("o-2001", "c-7", "new", 10))
    .CreateItem(new Order("o-2002", "c-7", "new", 20));
using TransactionalBatchResponse resp = await batch.ExecuteAsync();
if (!resp.IsSuccessStatusCode) Console.WriteLine($"rolled back: {resp.StatusCode}");
```

Bulk in .NET is a client option: set `AllowBulkExecution = true` and issue many tasks. The SDK groups them per physical partition.

```csharp
var bulkClient = new CosmosClient(endpoint, key, new CosmosClientOptions { AllowBulkExecution = true });
var c = bulkClient.GetContainer("shop", "orders");
var tasks = Enumerable.Range(0, 10_000)
    .Select(i => c.UpsertItemAsync(new Order($"o{i}", $"c-{i % 100}", "new", i), new PartitionKey($"c-{i % 100}")));
await Task.WhenAll(tasks);
```

For 429 in .NET, `CosmosClientOptions.MaxRetryAttemptsOnRateLimitedRequests` (default 9) and `MaxRetryWaitTimeOnRateLimitedRequests` (default 30 s) control the built-in retries. Catch `CosmosException` and inspect `StatusCode`, `RetryAfter` and `Diagnostics`.

## Integrating with FastAPI

The pattern: create the async client once in the application lifespan, store it on `app.state`, and expose the container through a dependency.

```python
# app.py
import os
from contextlib import asynccontextmanager
from typing import Annotated
from fastapi import Depends, FastAPI, HTTPException, Request, Header
from pydantic import BaseModel
from azure.core import MatchConditions
from azure.cosmos import exceptions
from azure.cosmos.aio import CosmosClient, ContainerProxy
from azure.identity.aio import DefaultAzureCredential

@asynccontextmanager
async def lifespan(app: FastAPI):
    cred = DefaultAzureCredential()                    # Entra ID, no keys
    client = CosmosClient(os.environ["COSMOS_ENDPOINT"], credential=cred)
    app.state.container = client.get_database_client("shop").get_container_client("orders")
    yield
    await client.close()
    await cred.close()

app = FastAPI(lifespan=lifespan)

def get_container(request: Request) -> ContainerProxy:
    return request.app.state.container

Orders = Annotated[ContainerProxy, Depends(get_container)]

class OrderIn(BaseModel):
    id: str
    customerId: str
    total: float
    status: str = "new"

@app.post("/orders", status_code=201)
async def create_order(o: OrderIn, orders: Orders):
    try:
        return await orders.create_item(o.model_dump())
    except exceptions.CosmosResourceExistsError:
        raise HTTPException(409, "order already exists")

@app.get("/customers/{cid}/orders/{oid}")
async def get_order(cid: str, oid: str, orders: Orders):
    try:
        return await orders.read_item(oid, partition_key=cid)
    except exceptions.CosmosResourceNotFoundError:
        raise HTTPException(404, "order not found")

@app.get("/customers/{cid}/orders")
async def list_orders(cid: str, orders: Orders, token: str | None = None, size: int = 20):
    pager = orders.query_items(
        "SELECT * FROM c WHERE c.customerId = @c",
        parameters=[{"name": "@c", "value": cid}],
        partition_key=cid, max_item_count=size,
    ).by_page(token)
    page = await pager.__anext__()
    return {"items": [i async for i in page], "next": pager.continuation_token}

@app.put("/customers/{cid}/orders/{oid}")
async def update_order(cid: str, oid: str, o: OrderIn, orders: Orders,
                       if_match: Annotated[str | None, Header()] = None):
    try:
        return await orders.replace_item(
            oid, o.model_dump(), etag=if_match,
            match_condition=MatchConditions.IfNotModified if if_match else None)
    except exceptions.CosmosAccessConditionFailedError:
        raise HTTPException(412, "item was modified, reload and retry")
    except exceptions.CosmosResourceNotFoundError:
        raise HTTPException(404, "order not found")
```

Run with `uvicorn app:app --workers 4`. Each worker process builds its own client, which is correct because a client is per process. The `If-Match` header maps naturally onto Cosmos ETags, giving your REST API optimistic concurrency for free.

```mermaid
sequenceDiagram
    participant U as Browser
    participant F as FastAPI worker
    participant S as Shared CosmosClient
    participant C as Cosmos DB
    U->>F: GET /customers/c-42/orders/o-1001
    F->>S: Depends get_container
    S->>C: read_item with partition key
    C-->>S: 200 plus ETag
    S-->>F: document
    F-->>U: 200 JSON
```

## Diagnostics worth logging

```python
try:
    await orders.read_item(oid, cid)
except exceptions.CosmosHttpResponseError as e:
    print(e.status_code, e.sub_status, e.message)
    print(e.headers.get("x-ms-activity-id"))   # give this to Azure support
```

In .NET, `response.Diagnostics.ToString()` includes regions contacted, retries and latency per hop. Log it only for slow or failed calls (chapter 13).

## Key points
- Create one `CosmosClient` per process at startup; never per request. Reuse containers via `get_container_client`, which is network-free.
- Always pass the partition key; `read_item(id, pk)` is a 1 RU point read, the cheapest and fastest call.
- Use parameterized queries and continuation tokens (`by_page(token)`) instead of OFFSET/LIMIT for paging.
- Patch avoids read-modify-write for partial updates, and filter predicates make it conditional.
- Use `_etag` with `IfNotModified` / `IfMatchEtag` for optimistic concurrency; handle 412 by re-reading and retrying.
- Transactional batch is atomic only within one partition key and limited to 100 operations or 2 MB.
- Python has no built-in bulk mode; use the aio client with a semaphore and 429 backoff. .NET has `AllowBulkExecution`.
- The SDK retries 429 by default; surface a 503 or shed load once retries are exhausted.
- In FastAPI, build the aio client in `lifespan`, expose the container via `Depends`, and map 404, 409, 412 to HTTP responses.

## Quiz
Q: What is the correct lifetime for a CosmosClient in a web service?
- [ ] One per request, disposed at the end
- [ ] One per container
- [x] One per process, created at startup and reused
- [ ] One per user session

Why: The client owns connection pools and metadata caches, so recreating it per request wastes sockets and adds latency.

Q: Which Python call is a point read costing about 1 RU per KB?
- [ ] `query_items("SELECT * FROM c WHERE c.id = @id")`
- [x] `read_item(item=id, partition_key=pk)`
- [ ] `upsert_item(body)`
- [ ] `query_items(..., enable_cross_partition_query=True)`

Why: read_item addresses the item directly by id and partition key, bypassing the query engine.

Q: A `replace_item` with `etag=...` and `MatchConditions.IfNotModified` fails with HTTP 412. What happened?
- [ ] The container is out of RUs
- [ ] The item does not exist
- [x] Another writer changed the item after you read it
- [ ] The partition key was missing

Why: 412 Precondition Failed means the supplied ETag no longer matches the stored `_etag`.

Q: What constraint applies to transactional batch?
- [ ] All items must be in different partitions
- [ ] It works only with stored procedures
- [x] All operations must share the same partition key value
- [ ] It supports an unlimited number of operations

Why: Atomicity is scoped to a single logical partition, with a limit of 100 operations.

Q: Why is a continuation token preferred over OFFSET/LIMIT for deep pagination?
- [ ] Tokens are human readable
- [x] OFFSET re-reads and discards skipped rows, so cost grows with depth, while a token resumes where it stopped
- [ ] OFFSET is not supported in Cosmos DB
- [ ] Tokens never expire

Why: Resuming from a token keeps each page's RU cost roughly constant.

Q: Which HTTP status from `create_item` indicates a duplicate id (or unique key violation)?
- [ ] 404
- [ ] 412
- [x] 409
- [ ] 429

Why: 409 Conflict is returned when an item with the same id exists in that logical partition or a unique key is violated.
