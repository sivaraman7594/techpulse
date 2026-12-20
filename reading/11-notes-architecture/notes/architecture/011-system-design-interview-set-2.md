<!-- part: Interview Q&A -->
# System Design Interview set 2
> From your notes · System Design Interview · updated 24 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four high-concurrency system designs for .NET architects, starting with a Booking.com-style hotel system; the recurring theme is gateway plus microservices plus cache, with locks and optimistic concurrency preventing overbooking.

```mermaid
flowchart LR
    U["Client"] --> LB["Load balancer"]
    LB --> GW["API Gateway"]
    GW --> SE["Search service"]
    GW --> BK["Booking service"]
    SE --> ES["Elasticsearch and Redis"]
    BK --> RL["Redis room lock, 15 min"]
    BK --> SQL[("SQL Server bookings")]
    BK --> SB["Service Bus"]
    SB --> NT["Email and notifications"]
```

### Key points
- **Requirements first**: state functional and non-functional targets (users, latency, availability).
- **Microservices**: search, booking and user services behind a gateway.
- **Redis**: caches availability and provides time-boxed distributed locks.
- **Hybrid storage**: SQL Server for transactional bookings, Cosmos DB for reviews and metadata.
- **Elasticsearch**: fuzzy search across locations and amenities.
- **Service Bus**: async work such as confirmation emails.
- **Payments**: use a provider SDK and keep card data off your servers for PCI.
- **Inventory consistency**: optimistic locking plus Redis locks.
- **Scale**: AKS autoscaling and partitioning by region.

### Quick example
```csharp
// Hold a room for 15 minutes using a Redis lock-style key
var held = await redis.StringSetAsync($"hold:room:{roomId}", userId,
    TimeSpan.FromMinutes(15), When.NotExists);
// held == true  -> proceed to payment
// held == false -> someone else holds it, show "unavailable"
```

> [!TIP]
> Always explain what happens when the hold expires or payment fails; that is where designs usually have gaps.
<!-- visual:end -->

### Additional System Design Interview Questions for .NET Architects

Here are four more architect-level system design interview questions, inspired by high-traffic, real-time applications similar to the BookMyShow ticket booking system. Each focuses on .NET full stack development, incorporating technologies like ASP.NET Core, Blazor or Angular for frontend, Entity Framework Core (EF Core), Azure services, and patterns for scalability. I've provided detailed answers with functional/non-functional requirements, high-level architecture, workflow, key .NET implementations, and challenges/solutions.

1. **How would you design a hotel booking system like Booking.com using .NET full stack technologies?**  
   **Answer:** This system handles room searches, reservations, payments, and reviews in a high-concurrency environment, similar to ticket booking but with inventory management across properties.

   **Functional Requirements:** Users search hotels by location/date/amenities, view availability/pricing, book rooms, process payments, manage cancellations, and leave reviews. Admins manage listings and promotions.

   **Non-Functional Requirements:** Support 5K+ concurrent users, <300ms latency, 99.9% availability, secure payments, and multi-device responsiveness.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core APIs for services (e.g., SearchService, BookingService, UserService). Use gRPC for inter-service communication or REST.  
   - **Frontend:** Blazor Server for real-time updates (e.g., availability via SignalR) or Angular with ASP.NET-hosted APIs for dynamic UIs like interactive maps.  
   - **Load Balancer:** Azure Load Balancer for traffic distribution.  
   - **API Gateway:** Ocelot or Azure API Management for auth and routing.  
   - **Caching:** Redis (via StackExchange.Redis) for availability data and search results.  
   - **Database:** SQL Server with EF Core for bookings (sharded by region); Cosmos DB for reviews and hotel metadata.  
   - **Message Queue:** Azure Service Bus (MassTransit integration) for async tasks like email confirmations.  
   - **Payments:** Integrate Stripe .NET SDK, with PCI-compliant handling.  
   - **Search:** Elasticsearch.NET for fuzzy searches on locations/amenities.  
   - **Notifications:** SendGrid or Twilio for confirmations.  
   - **Logging/Monitoring:** Serilog + Azure Application Insights.

   **Low-Level Design and Workflow:**  
   1. User searches: Frontend calls API; service queries Elasticsearch/cache, returns results with dynamic pricing (e.g., via rules engine).  
   2. View details: Fetch from Cosmos DB; use SignalR for real-time availability updates.  
   3. Booking: Lock rooms in Redis (distributed locks) for 15 mins to prevent overbooking; create reservation in SQL Server transactionally.  
   4. Payment: Redirect to gateway; on success, update status and queue notification.  
   5. Cancellation: Refund via gateway, unlock inventory, and update cache.  
   6. Reviews: Post-booking, store in Cosmos DB; aggregate ratings with background jobs.

   **Scalability Considerations:** Auto-scale services in Azure Kubernetes Service (AKS); use database partitioning for global hotels.

   **Key Challenges and Solutions:**  
   - **Inventory Consistency:** Optimistic locking in EF Core + Redis for concurrency.  
   - **Peak Seasons:** Circuit breakers with Polly; caching to offload DB.  
   - **Security:** JWT for auth, HTTPS, and input validation.  
   - **Integration:** Webhooks for partner hotel systems.

2. **How would you design an e-commerce platform like Amazon using .NET full stack technologies?**  
   **Answer:** This involves product catalogs, shopping carts, orders, recommendations, and logistics in a massively scalable setup.

   **Functional Requirements:** Product search/browsing, cart management, checkout, payments, order tracking, reviews, and seller dashboards.

   **Non-Functional Requirements:** Handle 10K+ TPS, <100ms search latency, high availability, personalized experiences, and global distribution.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core for services (e.g., CatalogService, OrderService, RecommendationService). Event-driven with Azure Event Grid.  
   - **Frontend:** Blazor WebAssembly for fast, interactive carts/recommendations or React with ASP.NET APIs.  
   - **Load Balancer:** Azure Front Door for global routing.  
   - **API Gateway:** Azure API Management for versioning and security.  
   - **Caching:** Redis for sessions, product details, and carts.  
   - **Database:** SQL Server (EF Core) for orders (sharded by user); Cosmos DB for products/reviews; Polyglot persistence.  
   - **Message Queue:** Kafka (via Confluent.Kafka .NET) or Azure Service Bus for order processing.  
   - **Payments/Logistics:** Stripe for payments; integrate ShipStation API for shipping.  
   - **Search/Recommendations:** Elasticsearch for search; ML.NET for personalized suggestions based on user data.  
   - **Notifications:** Azure Notification Hubs for order updates.  
   - **Logging/Monitoring:** ELK Stack with .NET integrations.

   **Low-Level Design and Workflow:**  
   1. Product search: Frontend queries API; service uses Elasticsearch with filters/sorting.  
   2. Add to cart: Store in Redis (user-keyed); sync to DB on checkout.  
   3. Checkout: Validate inventory (distributed locks), process payment, create order in transaction.  
   4. Order fulfillment: Queue events for warehouse/shipping; update status via SignalR for real-time tracking.  
   5. Recommendations: Background job with ML.NET models trained on purchase data.  
   6. Reviews: Moderate with queues; aggregate for product scores.

   **Scalability Considerations:** Serverless options like Azure Functions for recommendations; CDN for images.

   **Key Challenges and Solutions:**  
   - **Data Consistency:** Saga pattern for distributed transactions across services.  
   - **High Traffic:** Auto-scaling in AKS; rate limiting with ASP.NET Middleware.  
   - **Personalization:** Caching user profiles; A/B testing with feature flags.  
   - **Fraud Detection:** Integrate third-party services with .NET clients.

3. **How would you design a ride-sharing system like Uber using .NET full stack technologies?**  
   **Answer:** Focuses on real-time matching, ETA, tracking, and payments in a location-based, high-concurrency app.

   **Functional Requirements:** Rider requests rides, driver matching, real-time tracking, payments, ratings, and surge pricing.

   **Non-Functional Requirements:** <1s matching latency, handle 1M+ users, geo-redundancy, secure location data.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core for RiderService, DriverService, MatchingService. gRPC for low-latency comms.  
   - **Frontend:** .NET MAUI for mobile apps (cross-platform); Blazor for web dashboard.  
   - **Load Balancer:** Azure Traffic Manager for geo-routing.  
   - **API Gateway:** Ocelot with auth.  
   - **Caching:** Redis for driver locations (geo-indexed).  
   - **Database:** Cosmos DB (EF Core Cosmos provider) for geospatial queries; SQL Server for trips.  
   - **Message Queue:** Azure Event Hubs for real-time events.  
   - **Payments:** PayPal .NET SDK.  
   - **Maps/Location:** Azure Maps SDK for ETAs; SignalR for live tracking.  
   - **Notifications:** Firebase via .NET client for push.  
   - **Logging/Monitoring:** Application Insights with custom metrics.

   **Low-Level Design and Workflow:**  
   1. Ride request: App sends location; MatchingService queries Redis for nearby drivers using geospatial indexes.  
   2. Matching: Assign driver, lock in Redis; notify via SignalR.  
   3. Tracking: Stream locations to SignalR hub; calculate ETA with Azure Maps.  
   4. Completion: Process payment, queue ratings.  
   5. Surge: Background job analyzes demand in Redis, adjusts prices.  
   6. Ratings: Aggregate in Cosmos DB for driver scores.

   **Scalability Considerations:** Partition by city; scale MatchingService horizontally.

   **Key Challenges and Solutions:**  
   - **Real-Time Data:** WebSockets/SignalR for updates; eventual consistency.  
   - **Geo-Scaling:** Sharding by region; fallback matching.  
   - **Safety:** Background checks via APIs; encrypt locations.  
   - **Outages:** Circuit breakers; offline mode in apps.

4. **How would you design a social media feed system like Twitter/X using .NET full stack technologies?**  
   **Answer:** Emphasizes timelines, posts, likes, and trends in a write-heavy, read-optimized platform.

   **Functional Requirements:** Post content, follow users, view feeds, like/retweet, search trends, and notifications.

   **Non-Functional Requirements:** 100M+ DAU, <200ms feed load, high write throughput, content moderation.

   **High-Level Architecture:**  
   - **Microservices-Based:** ASP.NET Core for FeedService, PostService, NotificationService. Fan-out on write for feeds.  
   - **Frontend:** Blazor for web (real-time via SignalR); .NET MAUI for mobile.  
   - **Load Balancer:** Azure Application Gateway.  
   - **API Gateway:** Azure API Management.  
   - **Caching:** Redis for timelines and hot trends.  
   - **Database:** Cassandra (via .NET driver) for timelines; SQL Server for users/posts.  
   - **Message Queue:** RabbitMQ for fan-out and notifications.  
   - **Search:** Elasticsearch for trends/hashtags.  
   - **Notifications:** Azure Notification Hubs.  
   - **Logging/Monitoring:** Seq + Application Insights.

   **Low-Level Design and Workflow:**  
   1. Post creation: Store in DB; fan-out to followers' timelines in queue.  
   2. Feed load: Pull from Redis (hybrid push-pull for efficiency).  
   3. Likes/Retweets: Update counters atomically; notify via SignalR.  
   4. Trends: Aggregate in Elasticsearch; query for top.  
   5. Search: Real-time indexing.  
   6. Moderation: Queue for ML.NET-based review.

   **Scalability Considerations:** Sharded timelines; read replicas.

   **Key Challenges and Solutions:**  
   - **Feed Generation:** Hybrid model to balance writes/reads.  
   - **Virality:** Caching hot posts; rate limits.  
   - **Privacy:** Claims-based auth in ASP.NET.  
   - **Abuse:** CAPTCHA and monitoring.

These designs draw from common patterns in .NET ecosystems for building robust, scalable applications. Practice by adapting them to specific constraints like budget or tech stacks.
