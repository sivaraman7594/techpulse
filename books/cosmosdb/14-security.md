<!-- part: Operations -->
# Security
> Secure Cosmos DB by removing keys in favor of Entra ID RBAC and managed identities, closing the network with private endpoints, and layering encryption and auditing on top.

## The security layers

| Layer | Controls |
|-------|----------|
| Identity | Account keys, resource tokens, Entra ID data-plane RBAC |
| Network | Public access toggle, IP firewall, virtual network rules, private endpoints |
| Data at rest | Service-managed keys, customer-managed keys (CMK) |
| Data in use | Always Encrypted (client-side encryption) |
| Transit | TLS 1.2 or higher always |
| Audit | Diagnostic logs, activity log, Defender for Cosmos DB |

```mermaid
flowchart LR
    APP["App with managed identity"] -->|"token"| AAD["Microsoft Entra ID"]
    APP -->|"private link"| PE["Private endpoint"]
    PE --> ACC["Cosmos DB account"]
    ACC --> KV["Key Vault CMK"]
    ACC --> LOG["Log Analytics audit"]
```

## Keys versus Entra ID RBAC

Every account has two **primary/secondary read-write keys** and two read-only keys. A key grants **full control of all data** in the account and cannot be scoped to a container, a user or an action. Keys leak into config files, logs and laptops. Entra ID (formerly Azure AD) RBAC gives per-identity, per-scope permissions, with audit and revocation.

| Aspect | Account keys | Entra ID data-plane RBAC |
|--------|--------------|--------------------------|
| Granularity | Whole account | Account, database or container scope |
| Identity in audit logs | None (just "key") | The principal |
| Rotation | Manual (regenerate, redeploy) | Automatic tokens, no secrets |
| Revocation | Regenerate the key, break all users | Remove the role assignment |
| Management operations | Not possible with keys via data plane roles | Control plane RBAC separate |

You can **disable key-based authentication** account-wide once everyone is on RBAC:

```bash
az cosmosdb update -n myacct -g rg-data --disable-local-auth true
```

Note: with local auth disabled, the Data Explorer in the portal and some older tools that use keys stop working for data access, and the SDK must use `TokenCredential`.

## Data-plane roles and assignments

Control-plane roles (Owner, Contributor, Cosmos DB Account Reader) manage the account, but **do not** grant data access. Data access uses Cosmos DB's own built-in roles, assigned with `az cosmosdb sql role assignment`.

| Built-in role | Id | Allows |
|---------------|----|--------|
| Cosmos DB Built-in Data Reader | `00000000-0000-0000-0000-000000000001` | Read items, query, read change feed, read metadata |
| Cosmos DB Built-in Data Contributor | `00000000-0000-0000-0000-000000000002` | Read plus create, replace, upsert, delete items, execute sprocs |

```bash
ACCOUNT=myacct
RG=rg-data
PRINCIPAL_ID=$(az identity show -g rg-app -n id-orders-api --query principalId -o tsv)
SCOPE=$(az cosmosdb show -n $ACCOUNT -g $RG --query id -o tsv)

# Contributor on one container only
az cosmosdb sql role assignment create \
  --account-name $ACCOUNT --resource-group $RG \
  --role-definition-id 00000000-0000-0000-0000-000000000002 \
  --principal-id $PRINCIPAL_ID \
  --scope "$SCOPE/dbs/shop/colls/orders"

# Reader on the whole database
az cosmosdb sql role assignment create \
  --account-name $ACCOUNT --resource-group $RG \
  --role-definition-id 00000000-0000-0000-0000-000000000001 \
  --principal-id $PRINCIPAL_ID \
  --scope "$SCOPE/dbs/shop"

az cosmosdb sql role assignment list --account-name $ACCOUNT --resource-group $RG -o table
```

### Custom role definitions

Define least-privilege roles from specific data actions:

```json
{
  "RoleName": "OrdersWriterNoDelete",
  "Type": "CustomRole",
  "AssignableScopes": ["/"],
  "Permissions": [{
    "DataActions": [
      "Microsoft.DocumentDB/databaseAccounts/readMetadata",
      "Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers/items/read",
      "Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers/items/create",
      "Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers/items/replace",
      "Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers/executeQuery"
    ]
  }]
}
```

```bash
az cosmosdb sql role definition create -a myacct -g rg-data --body @role-orders-writer.json
```

**How it flows — an Entra ID authorised request**

```mermaid
flowchart LR
  A["App with managed identity<br/>DefaultAzureCredential"]:::input --> B["Request token from Entra ID<br/>scope cosmos.azure.com"]:::step
  B --> C["Bearer token<br/>cached about 1 hour"]:::data
  C --> D["SDK call to Cosmos DB<br/>Authorization header"]:::step
  D --> E{"Role assignment covers<br/>this data action and scope?"}:::logic
  E -->|yes| F["Operation executes<br/>principal logged in diagnostics"]:::output
  E -->|no| G["403 Forbidden<br/>for example missing readMetadata"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
No secret is stored: the identity proves itself to Entra ID, and Cosmos DB checks the token against its own role assignments for the exact action and scope.

`readMetadata` is required by every SDK (to read account and container metadata). Forgetting it yields a 403 even though item permissions exist, which is a very common mistake. Sprocs need `.../storedProcedures/execute`, and the change feed needs `readChangeFeed`.

Creating databases and containers is a control-plane operation. With RBAC, your app's identity cannot call `create_container_if_not_exists`. Create resources via Bicep or Terraform at deployment, and have the app use `get_container_client`.

## Managed identity in code

A managed identity (system-assigned on the App Service, Function or Container App, or user-assigned) removes secrets completely.

```python
# Python
import os
from azure.identity import DefaultAzureCredential, ManagedIdentityCredential
from azure.cosmos import CosmosClient

# local dev: az login or VS Code sign-in; in Azure: managed identity
credential = DefaultAzureCredential()
# user-assigned identity explicitly:
# credential = ManagedIdentityCredential(client_id=os.environ["AZURE_CLIENT_ID"])

client = CosmosClient(os.environ["COSMOS_ENDPOINT"], credential=credential)
container = client.get_database_client("shop").get_container_client("orders")
print(container.read_item("o-1001", "c-42")["status"])
```

```csharp
// .NET
using Azure.Identity;
using Microsoft.Azure.Cosmos;

var credential = new DefaultAzureCredential();
var client = new CosmosClient("https://myacct.documents.azure.com:443/", credential,
    new CosmosClientOptions { ApplicationRegion = Regions.WestEurope });
var container = client.GetContainer("shop", "orders");
```

Handy details:

- `DefaultAzureCredential` tries environment variables, workload identity, managed identity, then developer tools. In production you can use a specific credential to avoid slow probing chains.
- The SDK caches and refreshes the token (valid about an hour). Use one credential instance for the process lifetime.
- Grant your own developer identity the Data Contributor role on a dev account, so you can run the same code locally.
- Azure Functions bindings and triggers support identity connections (`Connection__accountEndpoint`, see chapter 10).

Bicep for the role assignment, so it is part of the deployment:

```text
resource roleAssign 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-05-15' = {
  parent: cosmos
  name: guid(cosmos.id, apiIdentity.id, 'contributor')
  properties: {
    roleDefinitionId: '${cosmos.id}/sqlRoleDefinitions/00000000-0000-0000-0000-000000000002'
    principalId: apiIdentity.properties.principalId
    scope: '${cosmos.id}/dbs/shop/colls/orders'
  }
}
```

### Resource tokens

For untrusted clients (a mobile app) a middle tier can mint a **resource token**: a time-limited (1 to 24 hours) token scoped to a partition key or document, built from a user and permission object. It is useful for per-user access without a proxy, but most designs today put an API in front and use RBAC for the API.

## Network security

### Public access and IP firewall

```bash
# allow only specific public IPs and Azure portal
az cosmosdb update -n myacct -g rg-data --ip-range-filter "20.50.10.4,203.0.113.0/24" --enable-virtual-network true

# turn off public network access entirely
az cosmosdb update -n myacct -g rg-data --public-network-access DISABLED
```

Firewall rules are for simple cases and limited sets of IPs. They do not protect against a compromised app inside the allowed range.

### Virtual network service endpoints

Allow a specific subnet (with the `Microsoft.AzureCosmosDB` service endpoint) while the public endpoint stays reachable but filtered by the VNet rule:

```bash
az cosmosdb network-rule add -n myacct -g rg-data --virtual-network vnet-app --subnet snet-api
```

### Private endpoints (Private Link)

A private endpoint gives the account a **private IP in your VNet**. Traffic stays on the Microsoft backbone, never touching the public internet, and you can set public access to disabled. One private endpoint per sub-resource API and region, and you need a private DNS zone.

```bash
az network private-endpoint create \
  --name pe-cosmos-sql --resource-group rg-app \
  --vnet-name vnet-app --subnet snet-private \
  --private-connection-resource-id $(az cosmosdb show -n myacct -g rg-data --query id -o tsv) \
  --group-id Sql --connection-name cosmos-sql

az network private-dns zone create -g rg-app -n privatelink.documents.azure.com
az network private-dns link vnet create -g rg-app -n link-app \
  --zone-name privatelink.documents.azure.com --virtual-network vnet-app --registration-enabled false
az network private-endpoint dns-zone-group create -g rg-app \
  --endpoint-name pe-cosmos-sql --name default \
  --private-dns-zone privatelink.documents.azure.com --zone-name documents
```

**How it flows — reaching Cosmos DB through a private endpoint**

```mermaid
flowchart LR
  A["App in VNet<br/>myacct.documents.azure.com"]:::input --> B["VNet DNS lookup"]:::step
  B --> C{"Private DNS zone linked?<br/>privatelink.documents.azure.com"}:::logic
  C -->|yes| D["Resolves to private IP<br/>10.0.2.5"]:::data
  D --> E["Private endpoint NIC<br/>Microsoft backbone"]:::step
  E --> F["Cosmos DB account<br/>public access disabled"]:::data
  C -->|no| G["Resolves to public IP<br/>blocked or insecure path"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Everything hinges on DNS. If the private zone is not linked to the VNet, the name still resolves to the public address and the private endpoint is never used.

Pitfalls:

- With a multi-region account you need **a private DNS record per region** (`myacct-westeurope.documents.azure.com`), the zone group handles it when created for the account.
- Resolve the name from the app: `nslookup myacct.documents.azure.com` must return a private IP (10.x), not a public IP. A very common failure is a missing DNS link.
- In direct mode the app also connects to the replica IPs through the endpoint; make sure NSG and firewall rules allow the ports.
- The Azure portal Data Explorer works from a browser in a network that can reach the private IP.

## Customer-managed keys (CMK)

By default, data is encrypted at rest with Microsoft-managed keys (AES-256). With CMK, you add a second layer, wrapping the account's data encryption key with a key in **your Azure Key Vault**, for regulation or key control.

```bash
az keyvault create -n kv-cosmos-prod -g rg-sec --enable-purge-protection true --enable-rbac-authorization false
az keyvault key create --vault-name kv-cosmos-prod -n cosmos-cmk --kty RSA --size 3072

az cosmosdb create -n myacct2 -g rg-data \
  --locations regionName=westeurope failoverPriority=0 \
  --key-uri https://kv-cosmos-prod.vault.azure.net/keys/cosmos-cmk
```

Rules to remember:

- CMK must be configured **at account creation or by a supported migration**; check the current docs for enabling it on an existing account.
- The Key Vault needs **soft delete and purge protection**. The Cosmos DB first-party identity (or your managed identity) needs `get`, `wrapKey`, `unwrapKey` permissions.
- If you revoke the key or delete it, the account becomes **inaccessible**. Monitor the key and automate rotation. Use a versionless key URI to allow auto-rotation.
- The key applies to the whole account, including backups, and analytical store (chapter 16), the latter needing a separate configuration step.

## Always Encrypted for Cosmos DB

CMK protects data at rest on the service side, but the service can still see plaintext. **Client-side encryption** (Always Encrypted) encrypts selected properties **before they leave the client**, so Cosmos DB, administrators and Microsoft never see plaintext. The decrypt keys live in your Key Vault.

How it works (.NET SDK with `Microsoft.Azure.Cosmos.Encryption`):

1. Create a **client encryption key (CEK)** in the database. It is wrapped by a customer master key in Key Vault.
2. Define an **encryption policy** on the container, listing paths, the encryption type and the CEK id.
3. The SDK encrypts those paths on write and decrypts on read, transparently.

**How it flows — client-side encryption (Always Encrypted)**

```mermaid
flowchart LR
  A["App writes item<br/>ssn = 123-45-6789"]:::input --> B["SDK encryption layer<br/>reads container policy"]:::step
  B --> C["Fetch CEK<br/>unwrap with Key Vault master key"]:::step
  C --> D["Encrypt /ssn and /salary<br/>AES-256, never sent as plaintext"]:::logic
  D --> E["Cosmos DB stores ciphertext<br/>service never sees plaintext"]:::data
  E --> F["Read returns ciphertext"]:::data
  F --> G["SDK decrypts with CEK<br/>app sees plaintext"]:::output
  D -.-> H["Deterministic type<br/>equality filter allowed"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Encryption and decryption happen inside the client SDK. The service, its administrators and Microsoft only ever hold ciphertext, and the keys stay in your Key Vault.

```csharp
using Microsoft.Azure.Cosmos;
using Microsoft.Azure.Cosmos.Encryption;
using Azure.Identity;
using Azure.Security.KeyVault.Keys.Cryptography;
using Azure.Core;

var credential = new DefaultAzureCredential();
var keyResolver = new KeyResolver(credential);                 // Azure.Security.KeyVault.Keys.Cryptography
var client = new CosmosClient(endpoint, credential).WithEncryption(keyResolver, KeyEncryptionKeyResolverName.AzureKeyVault);

Database db = (await client.CreateDatabaseIfNotExistsAsync("hr")).Database;

await db.CreateClientEncryptionKeyAsync(
    "cek1", DataEncryptionKeyAlgorithm.AeadAes256CbcHmacSha256,
    new EncryptionKeyWrapMetadata(KeyEncryptionKeyResolverName.AzureKeyVault, "akvKey",
        "https://kv-cosmos-prod.vault.azure.net/keys/master/", EncryptionAlgorithm.RsaOaep.ToString()));

var policy = new List<ClientEncryptionIncludedPath>
{
    new() { Path = "/ssn", ClientEncryptionKeyId = "cek1",
            EncryptionType = EncryptionType.Deterministic,
            EncryptionAlgorithm = DataEncryptionKeyAlgorithm.AeadAes256CbcHmacSha256 },
    new() { Path = "/salary", ClientEncryptionKeyId = "cek1",
            EncryptionType = EncryptionType.Randomized,
            EncryptionAlgorithm = DataEncryptionKeyAlgorithm.AeadAes256CbcHmacSha256 },
};
await db.DefineContainer("employees", "/department")
        .WithClientEncryptionPolicy().WithIncludedPath(policy[0]).WithIncludedPath(policy[1]).Attach()
        .CreateAsync();
```

| Type | Equality filters | Leaks |
|------|------------------|-------|
| Deterministic | Yes (`WHERE c.ssn = @v` works, the SDK encrypts the parameter) | Same plaintext gives same ciphertext (pattern leaks) |
| Randomized | No | Nothing about equality |

Limitations: the **partition key and `id`** paths cannot be encrypted (except with specific hierarchical designs), encrypted properties cannot be used in range filters, ORDER BY or aggregates, the policy is fixed on creation, and only SDKs that implement it (.NET, Java) apply it. Pick a few truly sensitive fields, not the whole document.

## Auditing and threat detection

Cosmos DB has two audit trails:

- **Activity log** (control plane): who changed firewall rules, keys, throughput. Always on.
- **Resource logs** via diagnostic settings (data plane): `DataPlaneRequests`, `QueryRuntimeStatistics`, `ControlPlaneRequests`, `PartitionKeyStatistics`. Send them to Log Analytics (setup in chapter 15).

KQL that answers "who read or wrote what" needs the resource-specific tables:

```kusto
CDBDataPlaneRequests
| where TimeGenerated > ago(24h)
| where OperationName in ("Create", "Replace", "Delete", "Upsert")
| summarize writes = count(), ru = sum(RequestCharge) by AuthenticationType = tostring(parse_json(tostring(AadAppObjectId))), OperationName
| order by writes desc
```

```kusto
CDBControlPlaneRequests
| where TimeGenerated > ago(7d)
| where OperationName has_any ("Keys", "Firewall", "VirtualNetwork", "PrivateEndpoint")
| project TimeGenerated, OperationName, Caller = tostring(parse_json(Properties).Caller), IPAddress = CallerIPAddress
```

With Entra ID auth the data-plane logs record the principal in `AadAppObjectId`/`AadPrincipalId` fields (check your table schema for the exact column), so you get per-identity audit. **Microsoft Defender for Azure Cosmos DB** adds anomaly detection (unusual access location, SQL injection attempts, suspicious key listing). Enable it per subscription or account.

## Hardening checklist

1. Disable local (key) authentication, use managed identities with least-privilege roles.
2. Create resources by infrastructure code, so apps do not need control plane rights.
3. Disable public network access, use private endpoints and private DNS.
4. Keep `readMetadata` in every custom role.
5. Use CMK if required by compliance, with purge protection and rotation monitoring.
6. Use client-side encryption for truly sensitive fields (SSN, card data), designed with the query needs in mind.
7. Send resource logs to Log Analytics, alert on key listing and firewall changes.
8. If you must keep keys, store them in Key Vault and rotate with the secondary key (regenerate the one not in use).
9. Apply Azure Policy to deny accounts with local auth or public access.
10. Never put an account key in client-side code or source control.

## Key points
- Account keys grant full account access and cannot be scoped; prefer Entra ID RBAC and disable local auth when possible.
- Built-in data roles are Data Reader (...001) and Data Contributor (...002), assigned at account, database or container scope with `az cosmosdb sql role assignment create`.
- Control-plane roles do not grant data access, and the app identity needs `readMetadata` in custom roles.
- With RBAC the app cannot create databases or containers, so provision them with Bicep or Terraform.
- Use managed identity with `DefaultAzureCredential`, share one credential instance, no secrets in config.
- Private endpoints plus private DNS plus disabled public access is the strongest network posture; check that the DNS name resolves to a private IP.
- Customer-managed keys wrap the data key with your Key Vault key; revoking it makes the account inaccessible.
- Always Encrypted encrypts chosen properties on the client, with deterministic type for equality filters and randomized for maximum protection; partition key and id cannot be encrypted.
- Audit with diagnostic logs in Log Analytics and the activity log; add Defender for Cosmos DB for threat detection.

## Quiz
Q: Why does a Contributor role on the Azure subscription not let an app read items with Entra ID?
- [ ] Contributor is read-only
- [x] Control-plane roles do not include Cosmos DB data-plane actions, which need Cosmos DB built-in or custom roles
- [ ] Entra ID cannot be used with Cosmos DB
- [ ] Items require a resource token

Why: Data access is governed by separate Cosmos DB SQL role assignments.

Q: Which role id is Cosmos DB Built-in Data Contributor?
- [ ] 00000000-0000-0000-0000-000000000001
- [x] 00000000-0000-0000-0000-000000000002
- [ ] 00000000-0000-0000-0000-000000000003
- [ ] 00000000-0000-0000-0000-000000000010

Why: ...001 is the Data Reader and ...002 is the Data Contributor.

Q: An app using RBAC gets 403 on startup while calling `create_container_if_not_exists`. What is the cause?
- [ ] Wrong region
- [ ] Firewall is full
- [x] Database and container creation are control-plane operations that data-plane roles do not permit
- [ ] The key expired

Why: Provision containers with infrastructure as code and have the app only get the container client.

Q: What happens if you disable or delete the Key Vault key used for CMK?
- [ ] The account falls back to Microsoft-managed keys
- [x] The account becomes inaccessible until the key is restored
- [ ] Only new writes fail
- [ ] Backups are deleted

Why: The data encryption key cannot be unwrapped without the customer key.

Q: Which encryption type allows equality filters on an encrypted property?
- [ ] Randomized
- [x] Deterministic
- [ ] Neither, encrypted fields cannot be queried
- [ ] Both

Why: Deterministic encryption produces identical ciphertext for identical plaintext, allowing equality matches, at the cost of leaking patterns.

Q: After creating a private endpoint, the app still connects over a public IP. What do you check first?
- [ ] The consistency level
- [ ] The indexing policy
- [x] Private DNS zone `privatelink.documents.azure.com` linked to the VNet, so the account name resolves to a private IP
- [ ] The number of RUs

Why: Without proper DNS resolution, traffic does not use the private endpoint.
