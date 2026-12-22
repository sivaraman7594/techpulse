<!-- part: Operations -->
# Backup, Restore and Monitoring
> Pick periodic or continuous backup for your recovery needs, then watch normalized RU consumption, 429s and latency through Azure Monitor, diagnostic logs, KQL and alerts.

## Backup modes

Cosmos DB takes backups automatically, with no impact on throughput. You choose the mode when creating the account and can migrate from periodic to continuous (one way).

| | Periodic (default) | Continuous (7 or 30 days) |
|--|--------------------|----------------------------|
| Granularity | Snapshots every N minutes (default 240) | Per-second point in time |
| Retention | Default 8 hours (2 copies), up to 720 hours | 7 days (Tier 7) or 30 days (Tier 30) |
| Restore | Open a support ticket | Self-service via portal, CLI, PowerShell |
| Restore target | Always a new account | Always a new account |
| Restore granularity | Whole account | Account, database, container, or deleted resources |
| Storage | Free up to 2 copies | Billed per GB per month, plus restore cost |
| Extra features | None | Required for all-versions-and-deletes change feed, Synapse Link and mirroring with some modes |
| Multi-region write accounts | Supported | Supported |

Restores never overwrite the source account. They create a **new account**, and you then repoint the app or copy data back.

### Configuring periodic backup

```bash
az cosmosdb create -n myacct -g rg-data --locations regionName=westeurope \
  --backup-policy-type Periodic \
  --backup-interval 240 --backup-retention 24 --backup-redundancy Geo
```

Backup storage redundancy options are Local, Zone and Geo. Geo lets you restore into another region if the original is down.

### Configuring continuous backup

```bash
# new account
az cosmosdb create -n myacct -g rg-data --locations regionName=westeurope \
  --backup-policy-type Continuous --continuous-tier Continuous30Days

# migrate existing periodic account (one-way)
az cosmosdb update -n myacct -g rg-data --backup-policy-type Continuous --continuous-tier Continuous7Days

# change tier later
az cosmosdb update -n myacct -g rg-data --continuous-tier Continuous30Days
```

Migration is online and takes a while for big accounts, with no downtime. Once on continuous you cannot go back to periodic.

## Point-in-time restore (PITR)

```mermaid
flowchart LR
    A["Source account continuous backup"] --> B["Pick timestamp UTC"]
    B --> C["Restore request"]
    C --> D["New account restored"]
    D --> E["Validate data"]
    E --> F["Repoint app or copy back"]
```

### List restorable resources, then restore

```bash
# which accounts can be restored (includes deleted accounts)
az cosmosdb restorable-database-account list --account-name myacct -o table

# what was in the account at a time
az cosmosdb sql restorable-database list \
  --location westeurope --instance-id <instance-id> -o table
az cosmosdb sql restorable-container list \
  --location westeurope --instance-id <instance-id> --database-rid <db-rid> -o table

# full account restore to 2026-12-01 10:30 UTC
az cosmosdb restore \
  --target-database-account-name myacct-restored \
  --account-name myacct \
  --restore-timestamp 2026-12-01T10:30:00Z \
  --location westeurope \
  --resource-group rg-data

# only one database and container
az cosmosdb restore \
  --target-database-account-name myacct-restored2 \
  --account-name myacct \
  --restore-timestamp 2026-12-01T10:30:00Z \
  --location westeurope --resource-group rg-data \
  --databases-to-restore name=shop collections=orders collections=customers
```

Restoring a deleted container or database works the same way (use a timestamp before the delete). The restored account has the same settings as the source at that time, except networking, firewall, private endpoints, role assignments and diagnostic settings, which you must reconfigure. A restore is not instant; large accounts take minutes to hours, and you only pay for the new account's storage and throughput once running.

### Runbook for "someone deleted the orders container at 14:05"

1. Note the time of the delete from the activity log or `CDBControlPlaneRequests`.
2. Restore to 14:04 UTC into a new account, restoring only `shop/orders`.
3. Validate row counts and spot check documents.
4. Either point the application to the restored account, or copy data back to the original account with the change feed or a data migration tool (Azure Data Factory, a custom script).
5. Re-apply RBAC and network settings, delete the temporary account.

For periodic backup the equivalent is a support request with an hour of delay and no choice of the time.

**How it flows — recovering a deleted container**

```mermaid
flowchart TD
  A["Container orders deleted<br/>at 14:05 UTC"]:::warn --> B{"Backup mode"}:::logic
  B -->|Continuous| C["az cosmosdb restore<br/>timestamp 14:04, only shop/orders"]:::step
  B -->|Periodic| P["Support ticket<br/>latest snapshot, no time choice"]:::warn
  C --> D["New account myacct-restored<br/>data only, no network or RBAC"]:::data
  P --> D
  D --> E["Validate<br/>row counts and spot checks"]:::logic
  E --> F["Repoint app, or copy data back<br/>change feed or Data Factory"]:::step
  F --> G["Re-apply RBAC and private endpoints<br/>delete temporary account"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A restore never touches the original account. It builds a new one at the chosen moment, you verify it, then either switch the app over or copy the lost data back.

## Azure Monitor metrics

Metrics are free, retained for 93 days, and collected at one-minute granularity. The most important ones:

| Metric | Why it matters | Alert guidance |
|--------|----------------|----------------|
| Normalized RU Consumption | Max RU use of any partition range as 0-100 percent | Above 80 percent sustained means skew or under-provisioning |
| Total Request Units | Total RU consumed | Cost trending, split by operation type |
| Total Requests (split by StatusCode) | Rate of 200, 404, 429, 5xx | 429 above a threshold |
| Server Side Latency | Service time | P99 above your SLO |
| ProvisionedThroughput / AutoscaleMaxThroughput | Configured capacity | Capacity changes |
| DataUsage / IndexUsage | Storage | Growth, 50 GB per physical partition scaling |
| ReplicationLatency | Cross-region lag | Rises before failover issues |
| ServerSideLatencyDirect/Gateway | Mode-specific latency | Diagnostics |
| MongoRequests, CassandraRequests | Other APIs | n/a for NoSQL |

**Normalized RU consumption** is the key metric. It equals the highest RU/s used by any single physical partition divided by that partition's share of provisioned RU/s. If it shows 100 percent while overall RU use is 30 percent, one hot partition is throttling you. Split it by `PartitionKeyRangeId` to find which one.

**How it flows — from an alert to the hot partition**

```mermaid
flowchart LR
  A["Alert fires<br/>NormalizedRU max above 80% for 15 min"]:::warn --> B{"Total RU also high?"}:::logic
  B -->|yes| C["Under-provisioned<br/>raise RU/s or autoscale max"]:::output
  B -->|no, total about 30%| D["Skew suspected<br/>split metric by PartitionKeyRangeId"]:::step
  D --> E["Query CDBPartitionKeyRUConsumption<br/>top keys by RU"]:::step
  E --> F["One key dominates<br/>hot logical partition"]:::data
  F --> G["Fix: better or hierarchical key<br/>stopgap: redistribute RU/s"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The metric tells you something is saturated, the split by partition range tells you whether it is a capacity or a skew problem, and the logs name the offending key.

Read metrics from the CLI:

```bash
ID=$(az cosmosdb show -n myacct -g rg-data --query id -o tsv)

az monitor metrics list --resource $ID --metric "NormalizedRUConsumption" \
  --aggregation Maximum --interval PT5M --offset 6h -o table

# 429s by collection
az monitor metrics list --resource $ID --metric "TotalRequests" \
  --filter "StatusCode eq '429' and CollectionName eq '*'" \
  --aggregation Count --interval PT1M --offset 1h -o table
```

## Diagnostic settings

Metrics tell you that something is wrong; logs tell you who and what. Enable **diagnostic settings** to ship resource logs to a Log Analytics workspace (also to a storage account or Event Hubs). Choose **resource-specific** destination tables (`CDB*` tables) rather than the legacy `AzureDiagnostics` table, because they are cleaner and cheaper to query.

```bash
WS=$(az monitor log-analytics workspace show -g rg-ops -n law-prod --query id -o tsv)

az monitor diagnostic-settings create \
  --name cosmos-diag --resource $ID --workspace $WS \
  --export-to-resource-specific true \
  --logs '[
    {"category":"DataPlaneRequests","enabled":true},
    {"category":"QueryRuntimeStatistics","enabled":true},
    {"category":"PartitionKeyStatistics","enabled":true},
    {"category":"PartitionKeyRUConsumption","enabled":true},
    {"category":"ControlPlaneRequests","enabled":true}
  ]' \
  --metrics '[{"category":"Requests","enabled":true}]'
```

| Category | Table | Content |
|----------|-------|---------|
| DataPlaneRequests | `CDBDataPlaneRequests` | Every data operation with RU, duration, status, region |
| QueryRuntimeStatistics | `CDBQueryRuntimeStatistics` | Query text (obfuscated parameters per setting), planning metrics |
| PartitionKeyStatistics | `CDBPartitionKeyStatistics` | Storage size by logical partition key (top 3 per physical partition) |
| PartitionKeyRUConsumption | `CDBPartitionKeyRUConsumption` | RUs per logical partition key per second |
| ControlPlaneRequests | `CDBControlPlaneRequests` | Account changes |
| MongoRequests, CassandraRequests | | Other APIs |

**How it flows — diagnostics from request to alert**

```mermaid
flowchart LR
  A["Data plane request<br/>every read, write, query"]:::input --> B["Diagnostic settings<br/>categories enabled"]:::step
  B --> C["Log Analytics workspace<br/>CDB* resource-specific tables"]:::data
  C --> D["KQL query<br/>throttled % per 5 min"]:::logic
  D --> E{"Above threshold?"}:::logic
  E -->|yes| F["Scheduled log alert<br/>action group pages on-call"]:::warn
  E -->|no| G["Dashboard only"]:::output
  A -.->|volume too high| H["Sample, Basic Logs plan<br/>or enable temporarily"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Logs flow from the account into Log Analytics, KQL turns them into signals, and alert rules decide who gets paged. Because every request is logged, volume and cost need managing.

Cost warning: `DataPlaneRequests` logs **every** request. A busy account can produce hundreds of GB per day. Use a Basic Logs table plan, a sampling strategy, or enable the category only while investigating. Query text logging (`QueryRuntimeStatistics`) is off by default and has to be enabled with `az cosmosdb update --enable-... ` or the portal's "Log query text" option.

## KQL samples

All queries run in the Log Analytics workspace (Logs blade). Table names below are the resource-specific ones.

### Top RU consumers by operation and status

```kusto
CDBDataPlaneRequests
| where TimeGenerated > ago(1h)
| summarize requests = count(), totalRU = sum(RequestCharge), avgRU = avg(RequestCharge), p95ms = percentile(DurationMs, 95)
          by OperationName, CollectionName, StatusCode
| order by totalRU desc
| take 20
```

### Most expensive individual queries

```kusto
CDBQueryRuntimeStatistics
| where TimeGenerated > ago(24h)
| join kind=inner (
    CDBDataPlaneRequests
    | where TimeGenerated > ago(24h)
    | project ActivityId, RequestCharge, DurationMs, CollectionName
  ) on $left.ActivityId == $right.ActivityId
| summarize executions = count(), totalRU = sum(RequestCharge), avgRU = avg(RequestCharge), maxRU = max(RequestCharge)
          by QueryText
| order by totalRU desc
| take 10
```

If the join is empty, check that query text logging is enabled and that the correlation column is named `ActivityId` in your table version.

### Throttling (429) over time

```kusto
CDBDataPlaneRequests
| where TimeGenerated > ago(6h)
| summarize total = count(), throttled = countif(StatusCode == 429)
          by bin(TimeGenerated, 5m), CollectionName
| extend throttledPct = round(100.0 * throttled / total, 2)
| where throttled > 0
| order by TimeGenerated desc
```

### Which logical partition keys are hot

```kusto
CDBPartitionKeyRUConsumption
| where TimeGenerated > ago(1h)
| summarize totalRU = sum(RequestCharge) by CollectionName, PartitionKey, PartitionKeyRangeId
| order by totalRU desc
| take 20
```

A single key at the top consuming a majority of RU is the textbook hot partition. The fix is a better key, hierarchical keys, splitting that tenant's data, or caching (chapter 13).

### Storage per logical partition (approaching the 20 GB limit)

```kusto
CDBPartitionKeyStatistics
| where TimeGenerated > ago(1d)
| summarize sizeKb = max(SizeKb) by CollectionName, PartitionKey
| extend sizeGb = round(sizeKb / 1024.0 / 1024.0, 2)
| order by sizeGb desc
| take 20
```

A logical partition is limited to 20 GB; alert early if a key crosses 10 GB.

### Latency by region and operation

```kusto
CDBDataPlaneRequests
| where TimeGenerated > ago(1h)
| summarize p50 = percentile(DurationMs, 50), p99 = percentile(DurationMs, 99), requests = count()
          by Region = tostring(Region), OperationName
| order by p99 desc
```

### Slow requests with client details

```kusto
CDBDataPlaneRequests
| where TimeGenerated > ago(1h) and DurationMs > 100
| project TimeGenerated, OperationName, CollectionName, PartitionKey, RequestCharge, DurationMs, StatusCode, UserAgent, ClientIpAddress
| order by DurationMs desc
| take 50
```

The `UserAgent` column identifies the SDK and version, which helps you find clients running old SDKs without current resilience features.

## Alerts

Use **metric alerts** for fast signals (one-minute evaluation) and **log alerts** (scheduled KQL) for richer conditions.

```bash
# alert when normalized RU consumption > 80% for 15 minutes
az monitor metrics alert create -n cosmos-high-ru -g rg-ops \
  --scopes $ID \
  --condition "max NormalizedRUConsumption > 80" \
  --window-size 15m --evaluation-frequency 5m \
  --severity 2 --action ag-oncall \
  --description "Possible hot partition or underprovisioned throughput"

# alert on any 429 burst
az monitor metrics alert create -n cosmos-throttling -g rg-ops --scopes $ID \
  --condition "total TotalRequests > 100 where StatusCode includes 429" \
  --window-size 5m --evaluation-frequency 1m --severity 2 --action ag-oncall
```

Log alert on throttling percentage:

```bash
az monitor scheduled-query create -n cosmos-429-rate -g rg-ops \
  --scopes $WS --severity 2 --evaluation-frequency 5m --window-size 15m \
  --condition "count 'Throttled' > 0" \
  --condition-query Throttled="CDBDataPlaneRequests | where StatusCode == 429 | summarize n=count() by bin(TimeGenerated,5m) | where n > 500" \
  --action-groups ag-oncall
```

Recommended alert set:

| Alert | Condition | Action |
|-------|-----------|--------|
| Hot partition or capacity | Normalized RU max above 80 percent for 15 minutes | Investigate partition keys, raise RU or autoscale max |
| Throttling | 429 above 1 percent of requests for 5 minutes | Same as above |
| Latency | Server side latency P99 above SLO | Check regions and query shapes |
| Storage | DataUsage growth, key above 10 GB | Plan partitioning or TTL |
| Replication | ReplicationLatency above 10 seconds | Check regional health |
| Availability | Service availability metric below 100 percent | Check service health |
| Control plane | Failover, key regeneration, firewall changes | Security review |
| Backup | Continuous backup restore completed or failed | Ops follow-up |
| Cost | Autoscale at max for hours, or budget threshold | FinOps review |

Add **Azure Service Health** alerts for regional incidents, because those warn you before your own metrics move.

### Autoscale and the "is it only a spike" question

Normalized RU of 100 percent for a few seconds with SDK retries absorbing 429s is normal in provisioned mode and often not worth a page. Page only when throttling is sustained or when the application's own failure rate rises (client-side metrics such as HTTP 429 surfaced after retries, or 503s).

## Application-level observability

Add client-side signals, because the service view does not include network time:

```python
import time, logging
from azure.cosmos import exceptions

log = logging.getLogger("cosmos")

def traced(op_name, fn, *a, **kw):
    t = time.perf_counter()
    try:
        r = fn(*a, **kw)
        return r
    except exceptions.CosmosHttpResponseError as e:
        log.error("cosmos %s failed status=%s sub=%s activity=%s", op_name, e.status_code, e.sub_status,
                  e.headers.get("x-ms-activity-id"))
        raise
    finally:
        ru = container.client_connection.last_response_headers.get("x-ms-request-charge")
        log.info("cosmos %s ms=%.1f ru=%s", op_name, (time.perf_counter() - t) * 1000, ru)
```

OpenTelemetry: the .NET SDK (3.36 and later) emits distributed traces and metrics when enabled through `CosmosClientOptions.CosmosClientTelemetryOptions` (`DisableDistributedTracing = false`), and the Python SDK integrates with `azure-core-tracing-opentelemetry`. Correlate slow application traces with the `x-ms-activity-id` found in diagnostics.

## Key points
- Periodic backup is the default, with restore through a support ticket; continuous backup gives per-second PITR with self-service restores for 7 or 30 days.
- Restores always create a new account; networking, RBAC and diagnostics must be re-applied.
- Migrating periodic to continuous is online and one-way.
- Normalized RU consumption is the most important metric: 100 percent with low overall usage signals a hot partition.
- Diagnostic settings to Log Analytics (resource-specific tables) provide per-request RU, latency, status, partition keys and query text.
- DataPlaneRequests logging can be very costly on busy accounts; sample, use basic logs, or enable temporarily.
- Use KQL on `CDBDataPlaneRequests`, `CDBPartitionKeyRUConsumption` and `CDBPartitionKeyStatistics` for top RU consumers, throttling and hot or large partitions.
- Alert on sustained normalized RU, 429 rate, latency, storage per partition key and control-plane changes, and add Service Health alerts.
- Combine service metrics with client-side logs of RU charge, activity id and diagnostics.

## Quiz
Q: Which backup mode supports self-service restore to any second within the retention window?
- [ ] Periodic
- [x] Continuous
- [ ] Both equally
- [ ] Neither, restores always need a support ticket

Why: Continuous backup enables point-in-time restore via portal, CLI and PowerShell.

Q: Where does a Cosmos DB restore put the data?
- [ ] Over the original container
- [ ] Into a new container in the same account
- [x] Into a new account
- [ ] Into a Blob Storage archive

Why: Restores never overwrite the source; they create a new account.

Q: Normalized RU consumption shows 100 percent while total RU use is 25 percent of provisioned. What is likely?
- [ ] Autoscale is broken
- [x] One physical partition is hot because of a skewed partition key
- [ ] The account is serverless
- [ ] Backups are running

Why: The metric reports the maximum across partition ranges, so one saturated range pegs it at 100.

Q: Which table lets you find which logical partition keys consume the most RUs?
- [ ] `CDBControlPlaneRequests`
- [x] `CDBPartitionKeyRUConsumption`
- [ ] `AzureActivity`
- [ ] `CDBQueryRuntimeStatistics` only

Why: It records RU consumption per logical partition key.

Q: Why prefer resource-specific tables for diagnostics?
- [ ] They are required for metrics
- [x] They have typed columns and are easier and cheaper to query than the legacy AzureDiagnostics table
- [ ] They disable logging cost
- [ ] They enable continuous backup

Why: Dedicated `CDB*` tables give a cleaner schema than the shared legacy table.

Q: A restored account is missing private endpoints and RBAC assignments. Why?
- [ ] The restore is incomplete and must be repeated
- [x] Networking, role assignments and diagnostic settings are not restored and must be reconfigured
- [ ] They are restored only on periodic backup
- [ ] They were disabled by the source account

Why: A restore recreates data and core settings, but not these environment-specific configurations.
