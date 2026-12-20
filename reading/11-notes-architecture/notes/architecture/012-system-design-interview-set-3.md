<!-- part: Interview Q&A -->
# System Design Interview Set 3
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
