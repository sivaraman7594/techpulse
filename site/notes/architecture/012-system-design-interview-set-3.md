<!-- part: System Design Interviews -->
# System Design Interview Set 3 — Uber, Amazon & Other Architect Scenarios
> From your notes · System Design Interview · updated 24 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four more architect-level system designs, led by a Netflix-style streaming platform; the key idea is to push heavy delivery to a CDN with adaptive bitrate and keep metadata, personalization and billing in separate services.

```mermaid
flowchart LR
    AD["Admin upload"] --> BL["Blob Storage"]
    BL --> ENC["Encoding job: HLS and DASH"]
    ENC --> CDN["CDN edge"]
    ENC --> META[("Cosmos DB metadata")]
    CL["Client player"] --> CDN
    CL --> CAT["Catalog service"]
    CAT --> META
    CL -->|"progress events"| PB["Playback service via queue"]
    PB --> REC["Recommendations in Redis"]
```

### Key points
- **Adaptive bitrate**: HLS or DASH manifests let players switch quality as bandwidth changes.
- **CDN and Front Door**: global edge caching keeps start time and latency low.
- **Cosmos DB**: high-read metadata and profiles, partitioned by region.
- **SQL Server**: billing and subscriptions that need transactions.
- **Recommendations**: offline training (ML.NET) with top-N results cached in Redis.
- **Async playback progress**: queued so resume-across-devices never blocks streaming.
- **SignalR**: pushes continue-watching and playback sync.
- **DRM**: encryption handled by the media pipeline; JWT claims guard profiles.

### Quick example
```csharp
app.MapPost("/playback/progress", async (Progress p, IPublishEndpoint bus) =>
{
    await bus.Publish(p);          // fire and forget through the queue
    return Results.Accepted();     // 202 Accepted, client does not wait for storage
});
public record Progress(Guid UserId, Guid VideoId, int Seconds);
```

> [!TIP]
> For streaming designs, say that video bytes never pass through your API servers; they flow from the CDN.
<!-- visual:end -->

Here are four more architect-level system design interview questions, similar in scope and depth to the previous ones (e.g., BookMyShow, Uber, Amazon). Each is tailored for .NET full stack architects, emphasizing scalable, production-ready designs using ASP.NET Core, EF Core, Azure integrations, Blazor/.NET MAUI/Angular frontends, microservices, caching, messaging, and real-time features. I've included functional/non-functional requirements, high-level architecture, workflow, .NET-specific implementations, and key challenges/solutions.

1. **How would you design a video streaming platform like Netflix using .NET full stack technologies?**  
   **Answer:** This focuses on content ingestion, adaptive streaming, recommendations, global delivery, and multi-device playback with high concurrency.

   **Functional Requirements:** Users browse/search content, watch videos with adaptive bitrate, resume across devices, get personalized recommendations, manage profiles, and view subtitles/ratings. Admins upload/encode content and manage metadata.

   **Non-Functional Requirements:** Support millions of concurrent streams, <2s start time, 99.99% availability, low-latency global delivery, secure DRM, and personalized low-latency recommendations.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core for services (e.g., CatalogService, StreamingService, RecommendationService, UserService). gRPC for internal low-latency calls.  
   - **Frontend:** Blazor WebAssembly for web (interactive catalogs, player controls) or .NET MAUI for cross-platform mobile/desktop apps; integrate video player (e.g., Video.js or custom with HTML5 + SignalR for metadata).  
   - **Load Balancer/CDN:** Azure Front Door + Azure CDN for global edge caching and routing.  
   - **API Gateway:** Azure API Management or Ocelot for auth, rate limiting, and analytics.  
   - **Caching:** Redis for session data, metadata, and recommendation caches.  
   - **Database:** Cosmos DB (EF Core Cosmos provider) for metadata/profiles (high read throughput); SQL Server for billing/subscriptions.  
   - **Message Queue:** Azure Event Hubs or Service Bus (MassTransit) for ingestion pipelines and notifications.  
   - **Video Storage/Encoding:** Azure Blob Storage for raw/transcoded videos; Azure Media Services for encoding (HLS/DASH adaptive streaming), DRM (PlayReady/Widevine), and thumbnails.  
   - **Recommendations:** ML.NET for offline training on user watch history; serve via lightweight API or pre-computed in Redis.  
   - **Real-Time Features:** SignalR for live chat (if added) or playback status sync.  
   - **Monitoring/Logging:** Azure Application Insights + Serilog for telemetry.

   **Low-Level Design and Workflow:**  
   1. Content upload: Admin uploads to Blob → triggers Azure Media Services encoding job → generates adaptive manifests (HLS/DASH) → stores metadata in Cosmos DB.  
   2. Browse/search: Frontend queries CatalogService → pulls from Elasticsearch.NET (for full-text search) or Cosmos DB + Redis cache.  
   3. Playback: Client requests manifest from CDN → streams segments; player reports progress to PlaybackService (async via queue) for resume/resume across devices.  
   4. Recommendations: Background job aggregates watch events → ML.NET model predicts → caches top-N per user in Redis.  
   5. Profile sync: SignalR hub pushes "continue watching" updates.  
   6. Billing: Integrate Stripe .NET SDK for subscriptions; use webhooks for events.

   **Scalability Considerations:** Auto-scale services in AKS; CDN edge caching for videos; sharding Cosmos DB by region.

   **Key Challenges and Solutions:**  
   - **Global Latency:** CDN + multi-region Azure deployment; adaptive bitrate via Media Services.  
   - **DRM/Security:** Media Services handles encryption; JWT auth + claims for profile access.  
   - **Recommendation Accuracy:** Hybrid (collaborative filtering + content-based) with ML.NET; A/B test via feature flags.  
   - **Peak Load (new releases):** Pre-warm CDN; circuit breakers with Polly.

2. **How would you design an Instagram-like social media photo/video sharing platform using .NET full stack technologies?**  
   **Answer:** Emphasizes feed generation, media uploads, stories, likes/comments, and real-time interactions in a read-heavy system.

   **Functional Requirements:** Users post photos/videos, follow others, view personalized feeds/stories, like/comment, explore trends, direct messages, and notifications.

   **Non-Functional Requirements:** Handle 500M+ DAU, <500ms feed load, high write throughput for uploads, real-time updates, and global low latency.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core for FeedService, MediaService, NotificationService, MessagingService. Event-driven with Azure Event Grid.  
   - **Frontend:** Blazor WebAssembly for web feeds or .NET MAUI for mobile; use SignalR for real-time likes/comments/stories.  
   - **Load Balancer:** Azure Application Gateway.  
   - **API Gateway:** Azure API Management.  
   - **Caching:** Redis for hot feeds, stories (TTL-based), and user sessions.  
   - **Database:** Cassandra (DataStax .NET driver) or Cosmos DB for timelines/feeds (high write); SQL Server for users/relationships.  
   - **Media Storage:** Azure Blob Storage + CDN for images/videos; Azure Functions for resizing/thumbnails.  
   - **Message Queue:** RabbitMQ or Azure Service Bus for fan-out (push model for feeds).  
   - **Search/Explore:** Elasticsearch.NET for hashtags/locations.  
   - **Notifications:** Azure Notification Hubs for push.  
   - **Logging/Monitoring:** Application Insights.

   **Low-Level Design and Workflow:**  
   1. Post upload: Client uploads media to Blob → triggers resize job → stores metadata in DB → fan-out to followers' timelines via queue (push for active users).  
   2. Feed load: Hybrid model — pull recent from Redis + push pre-computed for older; merge in FeedService.  
   3. Stories: Ephemeral in Redis (24h TTL); SignalR for live viewer count.  
   4. Likes/Comments: Async updates via queue; optimistic UI with SignalR broadcast.  
   5. DMs: Real-time via SignalR hub + persistent storage in Cosmos DB.  
   6. Explore: Query Elasticsearch for trending content.

   **Scalability Considerations:** Sharded timelines by user ID; read replicas; serverless Functions for media processing.

   **Key Challenges and Solutions:**  
   - **Fan-out Bottleneck:** Hybrid push-pull; limit fan-out depth.  
   - **Real-Time Consistency:** SignalR + eventual consistency.  
   - **Media Bandwidth:** CDN + compression; lazy loading.  
   - **Abuse/Moderation:** ML.NET for auto-flagging; queue-based review.

3. **How would you design a payment gateway system like Stripe or PayPal using .NET full stack technologies?**  
   **Answer:** Focuses on secure transactions, fraud detection, webhooks, subscriptions, and multi-currency support.

   **Functional Requirements:** Process card/bank payments, handle subscriptions/refunds, support 3D Secure, webhooks for merchants, fraud checks, and reporting.

   **Non-Functional Requirements:** PCI DSS compliance, <1s transaction latency, 99.999% uptime, high TPS, auditability, and global currencies.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core for PaymentService, FraudService, WebhookService.  
   - **Frontend:** Secure hosted pages (Blazor or Angular) or tokenization via JS SDK.  
   - **API Gateway:** Azure API Management with strict auth.  
   - **Caching:** Redis for rate limits and session tokens.  
   - **Database:** SQL Server (EF Core) with encryption; audit logs in immutable store.  
   - **Message Queue:** Azure Service Bus for async processing (settlements, notifications).  
   - **Payments Integration:** Stripe .NET SDK or custom bank APIs; tokenization via vault.  
   - **Fraud Detection:** ML.NET models + third-party (e.g., Sift) integration.  
   - **Notifications:** Webhooks (outbound via HttpClient) + inbound processing.  
   - **Security/Compliance:** Azure Key Vault for secrets; HSM if needed.  
   - **Monitoring:** Application Insights + custom metrics for fraud rates.

   **Low-Level Design and Workflow:**  
   1. Tokenization: Client SDK sends card → gateway tokenizes → returns token.  
   2. Charge: Merchant calls API with token → validate → charge via Stripe → store transaction idempotently.  
   3. 3DS/Authentication: Redirect flow or frictionless via SDK.  
   4. Subscriptions: Recurring billing via Stripe; handle failures with retries (Polly).  
   5. Webhooks: Inbound endpoint verifies signature → processes async → idempotent handling.  
   6. Refunds/Disputes: API calls + queue for reconciliation.

   **Scalability Considerations:** Horizontal scaling; async processing; regional deployments.

   **Key Challenges and Solutions:**  
   - **PCI Compliance:** Never store raw cards; use tokenization + vault.  
   - **Idempotency:** Unique request IDs + DB checks.  
   - **Fraud:** Real-time scoring with ML.NET; rules engine.  
   - **Reconciliation:** Daily batch jobs for bank settlements.

4. **How would you design a food delivery platform like Zomato/Swiggy using .NET full stack technologies?**  
   **Answer:** Covers restaurant listing, order placement, real-time tracking, payments, and ratings in a location-aware system.

   **Functional Requirements:** Search restaurants, view menus, place orders, track delivery, make payments, rate/review, and partner dashboards.

   **Non-Functional Requirements:** Handle peak lunch/dinner surges, <5min ETA accuracy, real-time tracking, high availability.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core for OrderService, RestaurantService, DeliveryService.  
   - **Frontend:** .NET MAUI for mobile apps; Blazor for web.  
   - **Load Balancer:** Azure Front Door.  
   - **API Gateway:** Ocelot.  
   - **Caching:** Redis for menus, availability.  
   - **Database:** SQL Server for orders; Cosmos DB for geospatial restaurant data.  
   - **Message Queue:** Azure Service Bus for order events.  
   - **Payments:** Razorpay/Stripe .NET SDK.  
   - **Maps/Tracking:** Azure Maps + SignalR for live driver location.  
   - **Notifications:** Azure Notification Hubs.  
   - **Search:** Elasticsearch.NET.

   **Low-Level Design and Workflow:**  
   1. Search: Geo-query Cosmos DB + Elasticsearch.  
   2. Order: Cart in Redis → checkout → payment → create order → assign driver via matching.  
   3. Tracking: Driver app pushes location to SignalR; calculate ETA.  
   4. Delivery completion: Update status → queue rating request.  
   5. Surge/Pricing: Dynamic rules in background job.

   **Scalability Considerations:** City-based sharding; auto-scaling.

   **Key Challenges and Solutions:**  
   - **Real-Time Tracking:** SignalR + geospatial indexes.  
   - **Order Concurrency:** Distributed locks in Redis.  
   - **Peak Handling:** Queue buffering; priority queues.

These designs align with modern .NET practices and cloud-native principles. Let me know if you'd like deeper dives into any specific part (e.g., CQRS/Event Sourcing integration or deployment patterns)!

<!-- examples:start -->
## More examples & practice

The note lists the building blocks of four big systems. These examples show the code and data behind five of those blocks: an adaptive-bitrate manifest, direct-to-Blob uploads, idempotent payments, webhook verification and nearest-driver selection.

### Example 1 — Streaming: what adaptive bitrate really looks like, and a signed play URL
The player does not download one big file. It downloads a small text manifest that lists the same video in several qualities, then picks one per segment depending on bandwidth. This is an HLS master playlist.
```text
#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2"
360p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"
1080p/index.m3u8
```
Your API never serves video bytes. It only checks the subscription and returns a short-lived signed CDN address.
```csharp
public record CdnOptions(string BaseUrl, string SigningKey);

app.MapGet("/videos/{id:guid}/play", async (
    Guid id, ClaimsPrincipal user, IEntitlementService entitlements, IOptions<CdnOptions> cdn) =>
{
    if (!await entitlements.CanWatchAsync(user.FindFirstValue("sub")!, id))
        return Results.StatusCode(StatusCodes.Status402PaymentRequired);

    long expires = DateTimeOffset.UtcNow.AddMinutes(5).ToUnixTimeSeconds();
    string path = $"/videos/{id}/master.m3u8";

    // Token format depends on your CDN; this shows the idea: HMAC over path + expiry
    byte[] mac = HMACSHA256.HashData(
        Encoding.UTF8.GetBytes(cdn.Value.SigningKey),
        Encoding.UTF8.GetBytes($"{path}|{expires}"));
    string sig = Convert.ToHexString(mac).ToLowerInvariant();

    return Results.Ok(new { manifestUrl = $"{cdn.Value.BaseUrl}{path}?exp={expires}&sig={sig}" });
}).RequireAuthorization();

public interface IEntitlementService { Task<bool> CanWatchAsync(string userId, Guid videoId); }
```
```json
{ "manifestUrl": "<cdn-base>/videos/0b6c.../master.m3u8?exp=1767225600&sig=9f2c41..." }
```
**Why it matters:** this is the "video bytes never pass through your API servers" tip in code. The API stays small and cheap, the CDN does the heavy lifting.

### Example 2 — Photo sharing: upload straight to Blob Storage with a user delegation SAS
Uploading a 20 MB photo through your API wastes its bandwidth and memory. The API hands the client a short-lived write-only link and the client uploads to Blob Storage directly. A blob-created event then starts the resize function.
```csharp
using Azure.Identity;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Azure.Storage.Sas;

public sealed class UploadUrlService(IConfiguration config)
{
    private readonly BlobServiceClient _service = new(
        new Uri($"https://{config["Storage:Account"]}.blob.core.windows.net"),
        new DefaultAzureCredential());                 // managed identity in Azure, no account key

    public async Task<Uri> CreateUploadUrlAsync(string userId, CancellationToken ct)
    {
        var start = DateTimeOffset.UtcNow.AddMinutes(-2);   // allow for clock skew
        var expiry = DateTimeOffset.UtcNow.AddMinutes(10);
        UserDelegationKey key = await _service.GetUserDelegationKeyAsync(start, expiry, ct);

        var blob = _service.GetBlobContainerClient("uploads")
                           .GetBlobClient($"{userId}/{Guid.NewGuid():N}.jpg");

        var sas = new BlobSasBuilder
        {
            BlobContainerName = "uploads",
            BlobName = blob.Name,
            Resource = "b",
            StartsOn = start,
            ExpiresOn = expiry
        };
        sas.SetPermissions(BlobSasPermissions.Create | BlobSasPermissions.Write);

        var uri = new BlobUriBuilder(blob.Uri)
        {
            Sas = sas.ToSasQueryParameters(key, _service.AccountName)
        };
        return uri.ToUri();
    }
}

// app.MapPost("/media/upload-url", async (ClaimsPrincipal u, UploadUrlService svc, CancellationToken ct) =>
//     Results.Ok(new { uploadUrl = await svc.CreateUploadUrlAsync(u.FindFirstValue("sub")!, ct) }));
```
```text
Client: PUT <uploadUrl>   (headers: x-ms-blob-type: BlockBlob, Content-Type: image/jpeg)  -> 201 Created
Blob Storage -> Event Grid -> Azure Function "Resize" -> thumbnails written to the "media" container
```
> [!IMPORTANT]
> Keep the SAS short-lived and limited to one blob with create/write only. A long-lived container SAS leaked from a mobile app is a common security finding.

### Example 3 — Payments: an idempotent charge endpoint
The note says "Idempotency: unique request IDs + DB checks". If a mobile client times out and retries, the customer must not be charged twice. The key is saved first (unique primary key), then the charge runs.
```csharp
public class IdempotencyRecord
{
    public string Key { get; set; } = "";          // primary key
    public string RequestHash { get; set; } = "";
    public int StatusCode { get; set; }            // 0 = still in progress
    public string ResponseBody { get; set; } = "";
}
public record ChargeRequest(string Token, long AmountMinor, string Currency);

app.MapPost("/payments", async (
    HttpContext http, ChargeRequest req, PaymentsDb db, IPaymentProcessor processor, CancellationToken ct) =>
{
    var key = http.Request.Headers["Idempotency-Key"].ToString();
    if (string.IsNullOrWhiteSpace(key))
        return Results.BadRequest(new { error = "Idempotency-Key header is required" });

    var hash = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(req)));

    var existing = await db.Idempotency.FindAsync(new object[] { key }, ct);
    if (existing is not null)
    {
        if (existing.RequestHash != hash)
            return Results.UnprocessableEntity(new { error = "Key was used with a different request" });
        if (existing.StatusCode == 0)
            return Results.Conflict(new { error = "A request with this key is still in progress" });

        http.Response.Headers["Idempotent-Replayed"] = "true";
        return Results.Text(existing.ResponseBody, "application/json", Encoding.UTF8, existing.StatusCode);
    }

    var record = new IdempotencyRecord { Key = key, RequestHash = hash };
    db.Idempotency.Add(record);
    try { await db.SaveChangesAsync(ct); }              // unique key: only one concurrent request gets past here
    catch (DbUpdateException) { return Results.Conflict(new { error = "A request with this key is still in progress" }); }

    try
    {
        var payment = await processor.ChargeAsync(req, ct);
        record.StatusCode = StatusCodes.Status201Created;
        record.ResponseBody = JsonSerializer.Serialize(payment);
        await db.SaveChangesAsync(ct);
        return Results.Text(record.ResponseBody, "application/json", Encoding.UTF8, record.StatusCode);
    }
    catch
    {
        db.Idempotency.Remove(record);                  // let the client retry the same key after a failure
        await db.SaveChangesAsync(CancellationToken.None);
        throw;
    }
});
```
```text
POST /payments  Idempotency-Key: 7a1f...   -> 201 Created   {"id":"pay_1","status":"succeeded"}
POST /payments  Idempotency-Key: 7a1f...   -> 201 Created   {"id":"pay_1","status":"succeeded"}   Idempotent-Replayed: true
POST /payments  Idempotency-Key: 7a1f...   (different amount) -> 422 Unprocessable Entity
```
**Why it matters:** the customer is charged once no matter how many times the client retries, which is exactly what Stripe-style APIs promise.

### Example 4 — Payments: verify an inbound webhook signature
The note says the webhook endpoint "verifies signature". Anyone can POST to a public URL, so you check an HMAC of the raw body and reject old timestamps (replay attacks). The scheme below mirrors the common `t=...,v1=...` header style.
```csharp
app.MapPost("/webhooks/psp", async (HttpRequest req, IOptions<WebhookOptions> opts, IPublishEndpoint bus) =>
{
    using var reader = new StreamReader(req.Body, Encoding.UTF8);
    string body = await reader.ReadToEndAsync();           // must be the RAW body, not re-serialized JSON

    // Header example: X-Signature: t=1767225600,v1=3f9a...
    string? t = null, v1 = null;
    foreach (var part in req.Headers["X-Signature"].ToString().Split(','))
    {
        var kv = part.Split('=', 2);
        if (kv.Length != 2) continue;
        if (kv[0] == "t") t = kv[1];
        else if (kv[0] == "v1") v1 = kv[1];
    }
    if (t is null || v1 is null || !long.TryParse(t, out long timestamp))
        return Results.BadRequest();

    if (Math.Abs(DateTimeOffset.UtcNow.ToUnixTimeSeconds() - timestamp) > 300)
        return Results.BadRequest(new { error = "Timestamp too old" });

    byte[] expected = HMACSHA256.HashData(
        Encoding.UTF8.GetBytes(opts.Value.Secret),
        Encoding.UTF8.GetBytes($"{t}.{body}"));

    byte[] provided;
    try { provided = Convert.FromHexString(v1); }
    catch (FormatException) { return Results.BadRequest(); }

    if (!CryptographicOperations.FixedTimeEquals(expected, provided))   // constant-time compare
        return Results.Unauthorized();

    await bus.Publish(new WebhookReceived(body));          // process asynchronously, answer fast
    return Results.Ok();
});

public record WebhookOptions { public string Secret { get; init; } = ""; }
public record WebhookReceived(string Body);
```
**Why it matters:** answer 200 quickly and process from the queue. If the handler is slow the sender retries, and you also need the idempotent handling from Example 3 for the duplicates.

### Example 5 — Food delivery: choose the nearest driver and estimate the ETA
The note says "ETA accuracy" and "driver matching". The core of it is a distance function. This is plain C# you can run as a console app.
```csharp
static double ToRad(double deg) => deg * Math.PI / 180.0;

static double HaversineKm(double lat1, double lon1, double lat2, double lon2)
{
    const double EarthRadiusKm = 6371.0;
    double dLat = ToRad(lat2 - lat1), dLon = ToRad(lon2 - lon1);
    double a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
               Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2)) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
    return 2 * EarthRadiusKm * Math.Asin(Math.Sqrt(a));
}

var restaurant = (Lat: 12.9716, Lng: 77.5946);
var drivers = new[]
{
    new Driver("D1", 12.9750, 77.6000),
    new Driver("D2", 12.9600, 77.5800),
    new Driver("D3", 12.9900, 77.6200),
};

const double AverageCityKmh = 25;
foreach (var d in drivers.OrderBy(d => HaversineKm(restaurant.Lat, restaurant.Lng, d.Lat, d.Lng)))
{
    double km = HaversineKm(restaurant.Lat, restaurant.Lng, d.Lat, d.Lng);
    Console.WriteLine($"{d.Id}: {km:F2} km, ETA {km / AverageCityKmh * 60:F1} min");
}

record Driver(string Id, double Lat, double Lng);   // types go after top-level statements
```
```text
D1: 0.70 km, ETA 1.7 min
D2: 2.04 km, ETA 4.9 min
D3: 3.43 km, ETA 8.2 min
```
**Why it matters:** straight-line distance is only a first filter. In production, take the 5 nearest by straight line, then ask Azure Maps for real road ETAs for just those 5.

### Practice
1. Why does the master playlist in Example 1 list `BANDWIDTH` for each stream?
   **Answer:** the player measures its download speed and switches to the highest stream whose bandwidth fits, then switches again if the network changes.
2. In Example 3, what happens if the server crashes after the key is saved but before the charge finishes?
   **Answer:** the record stays with `StatusCode = 0`, so retries get 409. Add a timestamp and a cleanup job (or treat records older than a few minutes as failed) so the client can retry.
3. Change Example 5 to ignore drivers farther than 3 km.
   **Answer:**
   ```csharp
   var nearby = drivers.Where(d => HaversineKm(restaurant.Lat, restaurant.Lng, d.Lat, d.Lng) <= 3.0);
   ```
<!-- examples:end -->
