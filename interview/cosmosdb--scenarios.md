### Your API returns intermittent 429 errors although the container averages 30 percent RU utilization. What do you do?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/request-units -->
Observe: Azure Monitor shows 429s on a fraction of requests, yet the overall Normalized RU Consumption chart looks comfortable. Splitting that metric by PartitionKeyRangeId reveals one range pinned at 100 percent while others idle.

Diagnose: a hot partition. Check partition key statistics in diagnostic logs to find the key values receiving the most traffic or storage; common causes are low-cardinality keys, time-based keys or one very large tenant.

Fix: short term, cache hot reads and smooth bursty writes through a queue. Properly, redesign the key: add a hash bucket suffix, use a synthetic key, or adopt hierarchical partition keys. Create a new container with the new key and migrate with the change feed or a data migration job, then switch traffic. Do not simply raise RU/s, as the extra throughput is spread across partitions and the hot one stays limited.

Prevent: load test with realistic key distribution, alert on per-partition normalized RU above about 80 percent, and review keys during design.

### The monthly Cosmos DB bill doubled after a new feature launched. How do you investigate and cut cost?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/optimize-cost-throughput -->
Observe: Cost Management shows the increase under throughput, not storage. RU consumption metrics show write-heavy traffic on one container and several costly queries.

Diagnose: pull request charges from diagnostic logs and group by operation. Typically you find a few causes: default indexing of every property on write-heavy data, cross-partition queries without the partition key, queries run instead of point reads, and RU/s left at a load-test peak.

Fix: apply an opt-in indexing policy for the write-heavy container, replace id lookups with point reads, add the partition key to queries, add composite indexes where sorting costs a lot, and switch to autoscale if utilization averages below about two thirds of peak. Consider reserved capacity for the steady baseline and the integrated cache for repeated reads.

Prevent: set budgets and alerts, record RU per operation in code reviews and load tests, and review capacity after each release.

### Users in Europe see stale data after updating their profile on a multi-region account. How do you troubleshoot?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/consistency-levels -->
Observe: a user saves a profile, the next page load shows old values. It happens only sometimes, and mostly when requests hit different app instances.

Diagnose: the account default is session consistency, which guarantees read-your-writes only within the same session token. Separate stateless instances each create their own client session, so a read from instance B does not carry the token from the write on instance A. Also check whether the client reads from a different region than the write and whether the request overrides consistency to eventual.

Fix: flow the session token. Return `ItemResponse.Headers.Session` to the client or store it in a cookie, and pass it in `ItemRequestOptions.SessionToken` on later reads. If users do not need cross-device freshness, alternatively read from the write region for that flow, or use bounded staleness for tighter lag bounds.

Prevent: document the consistency contract per feature, and test with multiple instances and regions.

### A large tenant's data approaches the 20 GB logical partition limit. What are your options?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/hierarchical-partition-keys -->
Observe: writes for the tenant begin failing with a partition full error, or storage per key shows a value close to 20 GB while other tenants are small.

Diagnose: the container is keyed on tenantId, which gives locality but caps each tenant at one logical partition. The largest tenant outgrew the cap.

Fix: migrate to hierarchical partition keys such as tenantId then userId (or documentType), which allow a tenant's data to span many physical partitions while keeping prefix queries targeted at the tenant. Because partition keys cannot change in place, create a new container with the hierarchical key and copy data using the change feed processor or a migration tool, dual write briefly, then cut over. An alternative is a synthetic key that adds a bucket, at the cost of fan-out reads for that tenant, or moving the tenant to a dedicated container.

Prevent: monitor logical partition size per key, alert at around 60 to 70 percent, and plan for tenant growth in design.

### Downstream search index is out of sync with Cosmos DB after you delete items. What happened?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/change-feed -->
Observe: items removed from Cosmos DB still appear in search results, while updates propagate correctly through a change feed Azure Function.

Diagnose: the change feed in the default latest-version mode does not record deletes. The function never receives an event for removed items. Check also for TTL expirations, which behave the same way.

Fix: switch to soft deletes. Update the item with `deleted: true` and a short `ttl`; the function sees the update, removes the entry from the index, and TTL later removes the item physically. If the all-versions-and-deletes mode is available for your account, you can consume delete events directly. Reindex once to remove existing orphans by comparing ids.

Prevent: make the delete path a documented part of the change feed contract, keep handlers idempotent since delivery is at least once, and add a periodic reconciliation job comparing counts between systems.

### A bulk import job finishes slowly and throttles production traffic. How do you fix it?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/best-practice-dotnet -->
Observe: the nightly import takes hours, the API's p95 latency spikes during it, and 429s appear in both the job and the API.

Diagnose: the job issues sequential or unbounded parallel writes against the same container as production. Default indexing inflates write cost per item, and the data may arrive sorted by partition key, hammering one partition at a time.

Fix: enable bulk mode on the client (`AllowBulkExecution`), which batches and adapts to rate limits. Randomize or interleave input order so load spreads across partitions. Temporarily exclude unneeded paths from indexing, or load into a staging container then switch. Run during low traffic, and, for the duration only, raise autoscale max RU/s. Use a separate client with lower priority if priority-based execution is available, so production requests take precedence.

Prevent: define an ingestion budget in RU/s, test with production-sized data, and monitor normalized RU during runs.

### After enabling a private endpoint, the application cannot connect to Cosmos DB. How do you diagnose it?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/how-to-configure-private-endpoints -->
Observe: connection timeouts or 403 errors appear right after public access was disabled. Connections from the developer workstation still work through the portal.

Diagnose: first check DNS. From the app's network, resolve the account hostname; it should return a private IP within the endpoint subnet through the `privatelink.documents.azure.com` zone. A public IP indicates the private DNS zone is missing, not linked to the app's VNet, or custom DNS servers do not forward to Azure DNS. If you use several regions, regional hostnames need records too. Then verify the app runs inside or is integrated with the VNet (for example App Service regional VNet integration), and that NSG rules allow outbound traffic. A 403 often means the request arrives from an address that the firewall rejects.

Fix: link the zone, add missing A records, correct DNS forwarding, and add VNet integration.

Prevent: manage private endpoint, DNS and networking in infrastructure as code and test connectivity from the real hosting environment.

### Production data was deleted by a faulty release. How do you recover?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/online-backup-and-restore -->
Observe: a deployment ran a cleanup routine that deleted a container's items. The deletions have replicated to all regions.

Diagnose: replication does not protect against logical deletion. Recovery depends on the backup mode. With continuous backup you can restore to a timestamp just before the release. With periodic backup you must raise a support request, and the latest snapshot may be hours old.

Fix: stop the faulty job, record the exact time of the incident, and restore into a new account at that point in time (self-service for continuous mode). Validate the data, then either repoint the application or copy the missing items back into the original container with a migration tool, preserving ids. Reapply any writes after the restore point from logs or the change feed of the original account.

Prevent: use continuous backup for critical accounts, resource locks and RBAC so deployment identities cannot delete containers, and rehearse restores twice a year.

### Point reads are fast but a product search query takes seconds and costs hundreds of RUs. What do you change?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/query/getting-started -->
Observe: the query filters on `CONTAINS(LOWER(c.name), @term)` plus a category and sorts by price, without the partition key. The query metrics show many documents retrieved and few returned.

Diagnose: the function on a property and the missing partition key force a cross-partition scan, and the sort needs an index that is absent. Substring search is not what the transactional index is designed for.

Fix: add the partition key filter where the access pattern allows it. For case-insensitive matching, use a computed property for the lowercase name and index it, or use full-text search features where available. Add a composite index on category and price for the filter and ORDER BY. Project only required fields and use continuation tokens. For true free-text or fuzzy search, feed Azure AI Search from the change feed.

Prevent: review query metrics and RU charge for each new query, and check index metrics in tests.

### A change feed processor falls behind and the lease container shows many partitions with no owner. What is going on?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/change-feed-processor -->
Observe: the estimator reports growing lag, processing is slower than ingest, and some leases show no active owner or are repeatedly stolen.

Diagnose: check instance health and count. Each lease corresponds to a physical partition and is held by one instance, so with fewer instances than leases each instance handles several, and a crashed instance leaves leases waiting until expiry. If handlers are slow, every batch holds a lease longer; a poison item that throws repeatedly stalls its partition because the batch is retried. Also check the lease container has enough RUs, and that instance names are unique.

Fix: scale out instances up to the lease count, make handlers faster or asynchronous, add error handling that sends failing items to a dead-letter store and continues, and provision the lease container adequately. Tune `WithMaxItems` and poll interval.

Prevent: monitor the lag with the estimator, alert on growth, and keep handlers idempotent.

### You must migrate a container to a new partition key with no downtime. How do you plan it?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/container-copy -->
Observe: the current key causes hot partitions, and since the key cannot be modified in place, you need a second container.

Diagnose and plan: choose the new key by analyzing query patterns and distribution; create the target container with the right indexing policy, throughput and TTL settings.

Fix, in phases: first, copy existing data using the portal container copy job or a change feed based migration. Second, keep the target in sync by reading the source change feed from the start timestamp and applying updates, which also handles writes during the copy. Third, validate by comparing counts and sampling item hashes. Fourth, switch reads to the new container behind a feature flag, then writes, or dual-write briefly and cut over. Keep the old container for a rollback period, then delete.

Remember that deletes are not in the default change feed, so use soft deletes during migration. Prevent repeating this by validating keys against load tests early.

### Developers keep a primary account key in app settings and it leaked to a repository. What do you do?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/how-to-grant-data-plane-access -->
Observe: a secret scanner reports the account key in a public repository, and diagnostic logs may show unfamiliar client IPs.

Diagnose: with the key anyone can read and write all data, and key access bypasses RBAC. Treat the key as compromised and check logs for access from unknown addresses during the exposure window.

Fix: regenerate the affected key immediately, using the secondary key first to keep the app running, then rotate the other. Update consumers, remove the secret from history, and review diagnostic logs for suspicious activity. Then move to Microsoft Entra ID: assign managed identities the built-in Data Contributor or a custom role at the narrowest scope, change the code to use `DefaultAzureCredential`, and set `disableLocalAuth` to true so keys stop working altogether.

Prevent: enforce Azure Policy denying local authentication, enable secret scanning and push protection, restrict network access with private endpoints, and enable Defender for Cosmos DB alerts.
