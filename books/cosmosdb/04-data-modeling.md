<!-- part: Foundations -->
# Data Modeling
> Model for your access patterns: embed what is read together, reference what grows without bound, denormalize deliberately and keep copies in sync with the change feed.

## Relational versus document thinking

In a relational database you start with the **entities** and normalize: one fact in one place, joined at query time. In Cosmos DB you start with the **access patterns** and shape the items so the common reads are served by one point read or one single-partition query.

| Relational thinking | Document thinking |
|---|---|
| Normalize to 3NF | Denormalize where reads dominate |
| Joins at read time | Pre-joined data in one item (joins happen at write time) |
| Schema first, queries later | Access patterns first, shape follows |
| Foreign keys enforced | References are just values; you enforce integrity |
| Multi-table transactions | Transactions within one logical partition |
| One table per entity | Often several entity types in one container |

Start by listing access patterns with frequency and latency needs:

| # | Access pattern | Frequency | Target |
|---|---|---|---|
| 1 | Show order with its lines | 500/s | Point read |
| 2 | List a customer's last 10 orders | 200/s | Single-partition query |
| 3 | Product detail | 2,000/s | Point read |
| 4 | Orders awaiting shipment (ops) | 1/min | Cross-partition acceptable |
| 5 | Revenue per day | nightly | Analytical store |

## Embedding versus referencing

**Embed** child data inside the parent item when it is read together, changes together and is bounded. **Reference** (store an id and look it up) when the child is large, unbounded, shared or changes independently.

An embedded model:

```json
{
  "id": "order-1001",
  "customerId": "cust-42",
  "placedAt": "2026-03-14T09:21:07Z",
  "shipTo": {
    "name": "Ana Silva",
    "street": "Rua do Ouro 12",
    "city": "Lisbon",
    "country": "PT"
  },
  "lines": [
    { "sku": "KB-100", "name": "Keyboard", "qty": 1, "price": 79.90 },
    { "sku": "MS-200", "name": "Mouse", "qty": 2, "price": 25.00 }
  ],
  "total": 129.90
}
```

One point read returns everything (~3 RU). The relational equivalent needs a join across `Orders`, `OrderLines`, `Addresses`.

The referenced model:

```json
{ "id": "order-1001", "customerId": "cust-42", "lineIds": ["l-1", "l-2"] }
```

Reading it needs additional lookups for every line: more round trips and more RU.

**How it flows — embed or reference**

```mermaid
flowchart TD
  A["Child data<br/>order lines, readings, reviews"]:::input --> B{"Read together<br/>with parent?"}:::logic
  B -->|no| R["Reference<br/>separate item, store the id"]:::data
  B -->|yes| C{"Bounded and small?<br/>parent under ~100 KB"}:::logic
  C -->|no| S["Separate items<br/>same partition key as parent"]:::data
  C -->|yes| D{"Changes much faster<br/>than the parent?"}:::logic
  D -->|yes| R
  D -->|no| E["Embed<br/>array inside parent item"]:::data
  E --> F["One point read<br/>about 3 RU"]:::output
  R --> G["Extra lookups<br/>more round trips and RU"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Embed only when the child is read with the parent, stays small and changes at a similar pace. Anything else becomes a reference or a separate item.

### Rules of thumb

| Question | If yes | If no |
|---|---|---|
| Are the children read together with the parent in most requests? | Embed | Reference |
| Do the children change at a much higher rate than the parent? | Reference | Embed |
| Is the number of children bounded and small? | Embed | Reference |
| Can the parent item stay under ~100 KB comfortably? | Embed | Reference |
| Is the child shared by many parents and updated often? | Reference (or copy stable fields only) | Embed |
| Does the child have its own life and queries? | Reference | Embed |

## One-to-few, one-to-many, one-to-squillions

| Relationship | Example | Pattern |
|---|---|---|
| **One-to-few** (up to dozens) | Order and order lines, user and addresses | Embed in an array |
| **One-to-many** (hundreds to thousands) | Blog post and comments, customer and orders | Separate items in the same partition (same key), or references |
| **One-to-squillions** (unbounded) | Device and readings, user and log events | Child items with the parent's id as the partition key; never embed |

### One-to-few: embed

```json
{
  "id": "cust-42",
  "name": "Ana Silva",
  "addresses": [
    { "kind": "home", "city": "Lisbon" },
    { "kind": "work", "city": "Porto" }
  ]
}
```

### One-to-many: separate items, same partition

Books and reviews: store each review as its own item, partitioned by `bookId`, so they co-locate with the book and can be fetched with one single-partition query:

```json
{ "id": "book-77", "type": "book", "bookId": "book-77", "title": "Cosmos in Practice", "avgRating": 4.6, "reviewCount": 1283 }
```

```json
{ "id": "rev-9001", "type": "review", "bookId": "book-77", "user": "u-12", "stars": 5, "text": "Great", "createdAt": "2026-03-01T10:00:00Z" }
```

```sql
SELECT TOP 20 c.user, c.stars, c.text
FROM c
WHERE c.bookId = "book-77" AND c.type = "review"
ORDER BY c.createdAt DESC
```

Result:

```json
[
  { "user": "u-12", "stars": 5, "text": "Great" }
]
```

If reviews could reach millions for a blockbuster book, a logical partition (20 GB) could fill: add a bucket suffix or a hierarchical key.

### One-to-squillions: reference upward

Store the parent id on every child and never keep a list of children on the parent:

```json
{ "id": "r-20260314-0921", "deviceId": "dev-1", "temp": 21.4 }
```

The anti-pattern (an ever-growing `readings` array in the device item) hits the 2 MB item limit, makes every write rewrite the whole item and drives up RU.

## Many-to-many

Students and courses. Options:

**1. Reference arrays on both sides** (bounded sets):

```json
{ "id": "stu-1", "type": "student", "name": "Ana", "courseIds": ["c-10", "c-11"] }
```

```json
{ "id": "c-10", "type": "course", "title": "Databases", "studentIds": ["stu-1", "stu-2"] }
```

You must update both sides on enrolment. Use a transactional batch if both items share a partition key, otherwise use the change feed or a saga for the second write.

**2. Join (relationship) items**, best when the relationship has attributes or is unbounded:

```json
{ "id": "enr-1", "type": "enrollment", "studentId": "stu-1", "courseId": "c-10", "grade": "A", "enrolledAt": "2026-02-01" }
```

A container keyed by `/studentId` answers "courses of a student". To answer "students of a course" cheaply, keep a **second copy** of the relationship partitioned by `courseId` (a second container fed by the change feed).

**3. Embed stable summaries**: put `{ "id": "c-10", "title": "Databases" }` inside the student so the list page needs no second read.

## Denormalization and keeping copies in sync

Denormalization means copying data that is read frequently and changes rarely, such as a product name inside order lines. Two categories:

| Copy kind | Example | Update strategy |
|---|---|---|
| **Snapshot** (should *not* change) | Price and product name at purchase time in the order line | Never update; the order is a historical record |
| **Mirror** (should follow the source) | Customer display name inside each review | Update copies when the source changes |

For mirrors, there are three approaches:

1. **Accept eventual drift** for non-critical fields.
2. **Update synchronously** in the same transaction when both items share a partition (transactional batch).
3. **Update asynchronously with the change feed** when copies live in other partitions or containers.

```mermaid
flowchart LR
    APP["App updates customer"] --> CUST["customers container"]
    CUST -->|"change feed"| CF["Change feed processor / Azure Function"]
    CF --> REV["reviews container: update customerName"]
    CF --> ORD["orders container: update shipTo name for open orders"]
    CF --> LOOK["lookup container: email to customerId"]
```

A change feed processor in .NET:

```csharp
ChangeFeedProcessor processor = sourceContainer
    .GetChangeFeedProcessorBuilder<Customer>("customerNameSync", async (changes, ct) =>
    {
        foreach (Customer c in changes)
        {
            var q = reviews.GetItemQueryIterator<Review>(
                new QueryDefinition("SELECT * FROM c WHERE c.customerId = @id AND c.customerName != @n")
                    .WithParameter("@id", c.Id).WithParameter("@n", c.Name));
            while (q.HasMoreResults)
                foreach (Review r in await q.ReadNextAsync(ct))
                {
                    r.CustomerName = c.Name;
                    await reviews.ReplaceItemAsync(r, r.Id, new PartitionKey(r.BookId), cancellationToken: ct);
                }
        }
    })
    .WithInstanceName(Environment.MachineName)
    .WithLeaseContainer(leases)
    .Build();
await processor.StartAsync();
```

The handler must be **idempotent**: delivery is at-least-once. The `c.customerName != @n` filter in the example makes reruns harmless.

## Type discriminator and multiple entity types in a container

Containers are the unit of throughput and cost, so avoid one container per tiny entity. Related entity types that are accessed together can live in one container, distinguished by a `type` property and sharing a partition key.

```json
{ "id": "cust-42", "customerId": "cust-42", "type": "customer", "name": "Ana Silva", "email": "ana@example.com" }
```

```json
{ "id": "order-1001", "customerId": "cust-42", "type": "order", "placedAt": "2026-03-14T09:21:07Z", "total": 129.9 }
```

```json
{ "id": "addr-1", "customerId": "cust-42", "type": "address", "street": "Rua do Ouro 12", "city": "Lisbon" }
```

One single-partition query returns the customer and everything about them:

```sql
SELECT c.id, c.type, c.name, c.total, c.city
FROM c
WHERE c.customerId = "cust-42"
```

Result (mixed shapes):

```json
[
  { "id": "cust-42", "type": "customer", "name": "Ana Silva" },
  { "id": "order-1001", "type": "order", "total": 129.9 },
  { "id": "addr-1", "type": "address", "city": "Lisbon" }
]
```

Benefits: one query for a whole aggregate, cross-entity transactions (all in the same logical partition), shared throughput. Costs: heterogeneous documents need a discriminator in every query, the indexing policy covers all types, and a single hot entity type can affect others.

Rules:

- Every item has a `type` (or `entityType`, `kind`) property; always filter by it when you only want one type.
- Ids only need to be unique inside the partition, but prefix them (`order-`, `cust-`) for clarity.
- Map types in code with polymorphic deserialization:

```csharp
[JsonPolymorphic(TypeDiscriminatorPropertyName = "type")]
[JsonDerivedType(typeof(Customer), "customer")]
[JsonDerivedType(typeof(Order), "order")]
public abstract class Entity { public string Id { get; set; } = ""; public string CustomerId { get; set; } = ""; }
```

When *not* to mix: entities with very different volume, lifecycle (TTL), throughput or partition-key needs belong in separate containers.

## The 2 MB item limit

An item, as serialized JSON, cannot exceed **2 MB**. Practical guidance:

| Observation | Action |
|---|---|
| Arrays that grow forever | Move children into separate items |
| Large text or binary blobs | Store in Blob Storage, keep the URL in the item |
| Items consistently above 100 KB | Split rarely used parts (details) from hot parts (summary) |
| Large items are expensive to rewrite | Updates replace the *whole* item; consider patch operations |

Partial update with **patch** avoids sending the full item (RU is still based on item size, but you save bandwidth and avoid read-modify-write races):

```csharp
await container.PatchItemAsync<Order>("order-1001", new PartitionKey("cust-42"),
    new List<PatchOperation>
    {
        PatchOperation.Set("/status", "shipped"),
        PatchOperation.Add("/history/-", new { at = DateTime.UtcNow, status = "shipped" }),
        PatchOperation.Increment("/revision", 1)
    });
```

## Full worked model: an order system

Requirements:

- Customers place orders with several lines. Orders show product name and price as at purchase.
- Customers see their order history (latest first) and a single order in detail.
- Support looks up an order by order number only.
- Product catalogue is browsed by category and viewed by id.
- Stock is decremented when an order is placed.
- Ops need "orders to ship".

### Containers

| Container | Partition key | Contents | Access patterns served |
|---|---|---|---|
| `sales` | `/customerId` | `customer`, `order`, `address`, `cart` items | Profile, order history, order detail, place order (transactional batch) |
| `products` | `/categoryId` | `product` items | Browse category, product detail (point read with category) |
| `orderIndex` | `/orderId` | `orderRef` items (id to customer) | Support lookup by order number |
| `stock` | `/sku` | `stock` counters | Atomic stock decrement via patch with ETag |
| `leases` | `/id` | Change feed leases | Processor state |

```mermaid
erDiagram
    CUSTOMER ||--o{ ORDER : "same partition"
    CUSTOMER ||--o{ ADDRESS : "same partition"
    ORDER ||--|{ ORDERLINE : "embedded"
    ORDER ||--o| ORDERREF : "copy via change feed"
    PRODUCT ||--o{ ORDERLINE : "snapshot of name and price"
    PRODUCT ||--|| STOCK : "reference by sku"
```

### Items

Customer:

```json
{
  "id": "cust-42",
  "customerId": "cust-42",
  "type": "customer",
  "name": "Ana Silva",
  "email": "ana@example.com",
  "loyaltyTier": "gold",
  "orderCount": 17
}
```

Product (in `products`, key `/categoryId`):

```json
{
  "id": "KB-100",
  "categoryId": "peripherals",
  "type": "product",
  "name": "Mechanical Keyboard",
  "price": 79.90,
  "currency": "EUR",
  "attributes": { "layout": "ISO", "switch": "brown", "wireless": false },
  "tags": ["keyboard", "mechanical", "usb"]
}
```

Order (in `sales`, key `/customerId`). Lines are embedded; name and price are snapshots:

```json
{
  "id": "order-1001",
  "customerId": "cust-42",
  "type": "order",
  "number": "SO-2026-001001",
  "status": "placed",
  "placedAt": "2026-03-14T09:21:07Z",
  "shipTo": { "name": "Ana Silva", "street": "Rua do Ouro 12", "city": "Lisbon", "country": "PT" },
  "lines": [
    { "sku": "KB-100", "name": "Mechanical Keyboard", "qty": 1, "unitPrice": 79.90 },
    { "sku": "MS-200", "name": "Mouse", "qty": 2, "unitPrice": 25.00 }
  ],
  "subtotal": 129.90,
  "tax": 29.88,
  "total": 159.78,
  "history": [ { "at": "2026-03-14T09:21:07Z", "status": "placed" } ]
}
```

Order reference (in `orderIndex`, key `/orderId`), written by the change feed processor when an order is created:

```json
{ "id": "SO-2026-001001", "orderId": "SO-2026-001001", "customerId": "cust-42", "docId": "order-1001" }
```

Stock counter:

```json
{ "id": "KB-100", "sku": "KB-100", "type": "stock", "onHand": 412, "reserved": 12 }
```

### Operations

**Place an order**: the order and the customer's counters share the key `cust-42`, so one transactional batch is atomic:

```csharp
var pk = new PartitionKey("cust-42");
TransactionalBatch batch = sales.CreateTransactionalBatch(pk)
    .CreateItem(order)
    .PatchItem("cust-42", new[] { PatchOperation.Increment("/orderCount", 1) });
TransactionalBatchResponse resp = await batch.ExecuteAsync();
if (!resp.IsSuccessStatusCode) throw new InvalidOperationException(resp.ErrorMessage);
```

Stock lives in a different container and partition, so it cannot be in the same transaction. Use a patch with a filter predicate to reserve stock safely:

```csharp
var res = await stock.PatchItemAsync<dynamic>("KB-100", new PartitionKey("KB-100"),
    new[] { PatchOperation.Increment("/onHand", -1) },
    new PatchItemRequestOptions { FilterPredicate = "FROM c WHERE c.onHand >= 1" });
// HTTP 412 if the predicate fails: out of stock
```

If the order write fails after stock was reserved, a compensating patch releases it (saga pattern).

**How it flows — placing an order across partitions (saga)**

```mermaid
flowchart LR
  A["Place order request<br/>cust-42, KB-100 x1"]:::input --> B["Patch stock container<br/>onHand -1, predicate onHand >= 1"]:::step
  B --> C{"Predicate holds?"}:::logic
  C -->|no, 412| D["Out of stock<br/>reject order"]:::warn
  C -->|yes| E["Transactional batch in sales<br/>create order + orderCount +1"]:::step
  E --> F{"Batch succeeded?"}:::logic
  F -->|yes| G["Order stored<br/>change feed writes orderIndex"]:::data
  F -->|no| H["Compensating patch<br/>onHand +1 releases stock"]:::warn
  G --> I["Confirmation to customer"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Stock and orders live in different partitions, so no single transaction covers both. Stock is reserved conditionally first, then the order is written atomically, and a compensating patch undoes the reservation if the order fails.

**Order history** (single partition, ~3 RU for 10 orders, index on `placedAt` is automatic):

```sql
SELECT c.id, c.number, c.status, c.total, c.placedAt
FROM c
WHERE c.customerId = "cust-42" AND c.type = "order"
ORDER BY c.placedAt DESC
OFFSET 0 LIMIT 10
```

```json
[
  { "id": "order-1001", "number": "SO-2026-001001", "status": "placed", "total": 159.78, "placedAt": "2026-03-14T09:21:07Z" }
]
```

**Order detail**: point read `order-1001` with key `cust-42` (~3 RU for ~2.5 KB).

**Support lookup by number**: point read `SO-2026-001001` in `orderIndex` (1 RU), then a point read in `sales`.

**Orders to ship** (cross-partition, runs rarely):

```sql
SELECT c.id, c.customerId, c.placedAt
FROM c
WHERE c.type = "order" AND c.status = "placed"
```

If this becomes hot, create a `shipQueue` container fed by the change feed and keyed by warehouse.

**Price changes** do not touch existing orders: the lines are snapshots. **Customer renames** do not alter past orders: the `shipTo` is also a snapshot.

### Evolution and versioning

Schema-less does not mean schema-free. Add a `schemaVersion` to items and handle older shapes in code:

```json
{ "id": "order-0001", "customerId": "cust-1", "type": "order", "schemaVersion": 1, "total": 10 }
```

Migrate lazily on read-modify-write, or in bulk through the change feed.

## Modeling checklist

1. List access patterns with rates and latency targets.
2. Choose the partition key from the most important patterns (chapter 3).
3. Embed bounded, co-read data; reference unbounded or independently changing data.
4. Co-locate related entity types with the same partition key and a `type` discriminator.
5. Denormalize snapshots freely; plan sync for mirrors using the change feed.
6. Keep items well under 2 MB, ideally under tens of KB.
7. Validate with RU measurements on realistic data.

## Key points
- Model for access patterns first; joins happen at write time through denormalization.
- Embed one-to-few data that is read together; separate items for one-to-many; reference upward for one-to-squillions.
- Never store unbounded arrays inside an item: the 2 MB limit and full-item rewrites make it costly.
- Many-to-many relationships use reference arrays, relationship items, or two copies of the data keyed from each side.
- Snapshots (order line price) must not be synced; mirrors are synced with transactional batches (same partition) or the change feed (across partitions or containers).
- Change feed handlers must be idempotent because delivery is at least once.
- Multiple entity types can share a container using a `type` discriminator and a common partition key, which enables one query and one transaction for a whole aggregate.
- Patch operations with filter predicates give safe partial updates and conditional counters.
- Keep a `schemaVersion` to evolve item shapes over time.

## Quiz
Q: Which relationship should NOT be modeled by embedding an array in the parent item?
- [ ] Order and its handful of lines
- [ ] User and two addresses
- [x] Device and its continuously arriving readings
- [ ] Product and its tags
Why: Unbounded children (one-to-squillions) would hit the 2 MB limit and make each write rewrite the whole item.

Q: What is the main benefit of storing several entity types in one container with the same partition key?
- [ ] It removes the need for indexes
- [x] A single-partition query or transactional batch can cover the whole aggregate
- [ ] It increases the item size limit
- [ ] It makes cross-partition queries free
Why: Co-located items allow one query and ACID transactions for related entities.

Q: A product price changes. What should happen to prices stored in existing order lines?
- [x] Nothing, order lines are historical snapshots
- [ ] They must be updated by the change feed
- [ ] They must be deleted
- [ ] They are updated automatically by Cosmos DB
Why: An order should reflect the price at purchase time, so these copies are snapshots, not mirrors.

Q: How do you keep a denormalized copy in another container up to date?
- [ ] Foreign key constraints
- [ ] Database triggers that run on every container
- [x] A change feed processor with an idempotent handler
- [ ] Setting strong consistency
Why: The change feed provides an ordered, at-least-once stream of changes for asynchronous propagation.

Q: What happens to an item that exceeds 2 MB?
- [ ] It is automatically split
- [ ] It is stored but not indexed
- [x] The write is rejected
- [ ] It is moved to Blob Storage
Why: 2 MB is a hard item size limit; large content belongs in Blob Storage with a reference.

Q: Why use a patch with a filter predicate on a stock counter?
- [ ] To bypass the RU charge
- [ ] To make the update cross-partition
- [x] To apply a partial update only if a condition such as onHand >= 1 holds, safely under concurrency
- [ ] To change the partition key
Why: Patch with a predicate performs a conditional atomic update on the server and returns 412 if the condition fails.
