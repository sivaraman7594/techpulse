<!-- part: System Design Interviews -->
# System Design Interview Set 2 — High-Traffic Real-Time Systems (BookMyShow Style)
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

<!-- examples:start -->
## More examples & practice

The four designs (hotel, e-commerce, ride-sharing, social feed) are described by their parts. These examples show one concrete piece of each: room inventory, a Redis cart, driver search, live tracking, feed fan-out and rate limiting.

### Example 1 — Hotel: never oversell a room for a date range
Booking.com-style inventory is easiest to protect when you store one row per room type per night. A stay of 3 nights decrements 3 rows inside one transaction, and a row version makes two guests fighting for the last room fail safely.
```csharp
public class RoomNight
{
    public int RoomTypeId { get; set; }
    public DateOnly Date { get; set; }
    public int Remaining { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}
public class Reservation
{
    public Guid Id { get; set; }
    public int RoomTypeId { get; set; }
    public DateOnly CheckIn { get; set; }
    public DateOnly CheckOut { get; set; }
    public Guid GuestId { get; set; }
}

// OnModelCreating: modelBuilder.Entity<RoomNight>().HasKey(n => new { n.RoomTypeId, n.Date });

public static async Task<bool> TryReserveAsync(
    HotelDb db, int roomTypeId, DateOnly checkIn, DateOnly checkOut, Guid guestId, CancellationToken ct)
{
    await using var tx = await db.Database.BeginTransactionAsync(ct);

    var nights = await db.RoomNights
        .Where(n => n.RoomTypeId == roomTypeId && n.Date >= checkIn && n.Date < checkOut)
        .ToListAsync(ct);

    int expected = checkOut.DayNumber - checkIn.DayNumber;
    if (nights.Count != expected || nights.Any(n => n.Remaining < 1))
        return false;                                  // sold out for at least one night

    foreach (var n in nights) n.Remaining--;
    db.Reservations.Add(new Reservation
    {
        Id = Guid.NewGuid(), RoomTypeId = roomTypeId, CheckIn = checkIn, CheckOut = checkOut, GuestId = guestId
    });

    try
    {
        await db.SaveChangesAsync(ct);                 // fails if another guest changed any night meanwhile
        await tx.CommitAsync(ct);
        return true;
    }
    catch (DbUpdateConcurrencyException)
    {
        return false;                                  // lost the race: show "just sold out"
    }
}
```
```text
Room type 5 has Remaining = 1 on 2026-07-10 and 2026-07-11
Guest A and Guest B both read Remaining = 1
Guest A SaveChanges -> OK        (Remaining = 0, RowVersion changes)
Guest B SaveChanges -> DbUpdateConcurrencyException -> returns false
```
**Why it matters:** this is the "optimistic locking in EF Core" from the note, shown for date ranges, which is where hotel systems differ from seat booking.

### Example 2 — E-commerce: a Redis cart that expires on its own
The note keeps carts in Redis keyed by user and syncs to the database at checkout. A Redis hash per user (field = SKU, value = quantity) makes "add item" a single atomic command.
```csharp
public sealed class CartStore(IConnectionMultiplexer redis)
{
    private IDatabase Db => redis.GetDatabase();
    private static string Key(string userId) => $"cart:{userId}";

    public async Task AddAsync(string userId, string sku, int qty)
    {
        await Db.HashIncrementAsync(Key(userId), sku, qty);       // atomic, creates the field if missing
        await Db.KeyExpireAsync(Key(userId), TimeSpan.FromDays(7)); // abandoned carts clean themselves
    }

    public async Task<Dictionary<string, int>> GetAsync(string userId)
    {
        var entries = await Db.HashGetAllAsync(Key(userId));
        return entries.ToDictionary(e => (string)e.Name!, e => (int)e.Value);
    }

    public Task RemoveAsync(string userId, string sku) => Db.HashDeleteAsync(Key(userId), sku);
    public Task ClearAsync(string userId) => Db.KeyDeleteAsync(Key(userId));   // after the order is created
}

// app.MapPost("/cart/{sku}", async (string sku, int qty, ClaimsPrincipal u, CartStore cart) =>
// {
//     await cart.AddAsync(u.FindFirstValue(ClaimTypes.NameIdentifier)!, sku, qty);
//     return Results.NoContent();
// });
```
```text
Add("u1","SKU-100",2); Add("u1","SKU-200",1); Add("u1","SKU-100",1)
GetAsync("u1") -> { "SKU-100": 3, "SKU-200": 1 }
```
**Why it matters:** two browser tabs adding the same item do not overwrite each other, because `HINCRBY` is atomic.

### Example 3 — Ride-sharing: find the nearest drivers with Redis geo commands
The matching service must answer "who is within 5 km of this rider?" in milliseconds. Redis stores coordinates in a sorted set and searches by radius.
```csharp
public sealed class DriverLocationStore(IConnectionMultiplexer redis)
{
    private const string Key = "drivers:blr";            // one geo set per city = natural partition
    private IDatabase Db => redis.GetDatabase();

    public Task UpdateAsync(string driverId, double lng, double lat) =>
        Db.GeoAddAsync(Key, lng, lat, driverId);          // longitude first, then latitude

    public async Task<IReadOnlyList<(string DriverId, double Km)>> NearbyAsync(
        double lng, double lat, double radiusKm, int count)
    {
        var hits = await Db.GeoSearchAsync(
            Key, lng, lat, new GeoSearchCircle(radiusKm, GeoUnit.Kilometers),
            count, order: Order.Ascending);               // closest first (needs Redis 6.2+)

        return hits.Select(h => (h.Member.ToString(), h.Distance ?? 0)).ToList();
    }
}
```
The same thing in `redis-cli`:
```bash
GEOADD drivers:blr 77.6000 12.9750 d1 77.5800 12.9600 d2 77.6200 12.9900 d3
GEOSEARCH drivers:blr FROMLONLAT 77.5946 12.9716 BYRADIUS 5 km ASC COUNT 3 WITHDIST
```
```text
1) 1) "d1"
   2) "0.70"
2) 1) "d2"
   2) "2.04"
3) 1) "d3"
   2) "3.43"
```
(Redis prints more decimals; distances are rounded here.)

> [!WARNING]
> A geo set has no per-member expiry. A driver who closes the app stays in the set. Keep a separate `driver:{id}:seen` key with a 30-second TTL and ignore drivers whose key is gone, or remove them with `ZREM`.

### Example 4 — Ride-sharing: push live location to the rider with SignalR
Once a driver is matched, the rider's app must see the car move. A SignalR group per trip means only the two people on that trip receive the updates.
```csharp
[Authorize]
public class TripHub(ITripAccess access) : Hub
{
    public async Task JoinTrip(string tripId)
    {
        // Never trust the client: check that this user is the rider or driver of the trip
        if (!await access.IsParticipantAsync(tripId, Context.UserIdentifier!))
            throw new HubException("Not your trip");

        await Groups.AddToGroupAsync(Context.ConnectionId, $"trip:{tripId}");
    }

    // Called by the driver app every few seconds
    public Task SendLocation(string tripId, double lat, double lng) =>
        Clients.OthersInGroup($"trip:{tripId}")
               .SendAsync("LocationUpdated", new { tripId, lat, lng, at = DateTimeOffset.UtcNow });
}

public interface ITripAccess { Task<bool> IsParticipantAsync(string tripId, string userId); }

// Program.cs
// builder.Services.AddSignalR().AddStackExchangeRedis(redisConnectionString);  // lets many servers share groups
// app.MapHub<TripHub>("/hubs/trip");
```
**Why it matters:** the Redis backplane is what makes this work when MatchingService runs on many pods; without it a rider connected to pod 1 would never get updates sent from pod 2.

### Example 5 — Social feed: hybrid fan-out for normal users and celebrities
The note says "fan-out on write" with a "hybrid model". Writing a post into 50 million timelines is too slow, so large accounts are skipped at write time and merged in at read time.
```csharp
public record PostCreated(long PostId, long AuthorId);

public interface IFollowerStore
{
    Task<long> CountAsync(long authorId);
    IAsyncEnumerable<IReadOnlyList<long>> StreamFollowerIdsAsync(long authorId, int batchSize, CancellationToken ct);
    Task<IReadOnlyList<long>> GetFollowedCelebritiesAsync(long userId);
}

public class FanOutConsumer(IConnectionMultiplexer redis, IFollowerStore followers) : IConsumer<PostCreated>
{
    private const long CelebrityThreshold = 100_000;
    private const int TimelineLength = 800;

    public async Task Consume(ConsumeContext<PostCreated> ctx)
    {
        var msg = ctx.Message;
        if (await followers.CountAsync(msg.AuthorId) > CelebrityThreshold)
            return;                                          // celebrities: followers pull at read time

        var db = redis.GetDatabase();
        await foreach (var batch in followers.StreamFollowerIdsAsync(msg.AuthorId, 500, ctx.CancellationToken))
        {
            await Task.WhenAll(batch.Select(async followerId =>
            {
                var key = $"timeline:{followerId}";
                await db.ListLeftPushAsync(key, msg.PostId);
                await db.ListTrimAsync(key, 0, TimelineLength - 1);   // keep only the newest 800
            }));
        }
    }
}

public class FeedReader(IConnectionMultiplexer redis, IFollowerStore followers, IPostRepository posts)
{
    public async Task<IReadOnlyList<long>> GetFeedAsync(long userId, int count)
    {
        var db = redis.GetDatabase();
        var pushed = (await db.ListRangeAsync($"timeline:{userId}", 0, count - 1)).Select(v => (long)v);

        var celebs = await followers.GetFollowedCelebritiesAsync(userId);
        var pulled = await posts.LatestIdsByAuthorsAsync(celebs, count);

        // Post ids are time-ordered (snowflake style), so sorting by id sorts by time
        return pushed.Concat(pulled).Distinct().OrderByDescending(id => id).Take(count).ToList();
    }
}

public interface IPostRepository { Task<IReadOnlyList<long>> LatestIdsByAuthorsAsync(IEnumerable<long> authorIds, int count); }
```
```text
Author with 300 followers posts   -> 300 Redis list pushes (fan-out on write)
Author with 5 million followers   -> 0 pushes; each reader merges that author's latest posts when loading the feed
```
**Why it matters:** this is the answer to "what if a celebrity posts?", which interviewers ask almost every time.

### Example 6 — Rate limiting at the edge with the built-in ASP.NET Core middleware
The e-commerce design lists "rate limiting with ASP.NET middleware". Since .NET 7 it is built in. This token bucket allows short bursts but a steady 10 requests per second per user.
```csharp
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
    {
        // one bucket per signed-in user, or per IP for anonymous callers
        var key = ctx.User.Identity?.IsAuthenticated == true
            ? ctx.User.Identity.Name!
            : ctx.Connection.RemoteIpAddress?.ToString() ?? "anonymous";

        return RateLimitPartition.GetTokenBucketLimiter(key, _ => new TokenBucketRateLimiterOptions
        {
            TokenLimit = 20,                               // burst size
            TokensPerPeriod = 10,                          // refill rate
            ReplenishmentPeriod = TimeSpan.FromSeconds(1),
            QueueLimit = 0,
            AutoReplenishment = true
        });
    });

    o.OnRejected = (ctx, _) =>
    {
        if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            ctx.HttpContext.Response.Headers.RetryAfter = ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString();
        return ValueTask.CompletedTask;
    };
});

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();      // after authentication so the user name is known
```
```text
21st request inside one second -> HTTP/1.1 429 Too Many Requests
                                  Retry-After: 1
```
> [!TIP]
> In-process limiters count per server. With many instances, put the global limit in the API gateway (Azure API Management or Front Door) and keep this one as a safety net.

### Practice
1. In Example 1, how do you stop a guest from booking `checkOut` earlier than `checkIn`?
   **Answer:** validate before the transaction.
   ```csharp
   if (checkOut <= checkIn) return false;   // or return Results.BadRequest(...) in the endpoint
   ```
2. Write the Redis command to see the distance between two drivers.
   **Answer:**
   ```bash
   GEODIST drivers:blr d1 d2 km
   ```
3. A user adds the same product from two devices at the same moment. Why is the cart total still correct?
   **Answer:** `HashIncrementAsync` maps to `HINCRBY`, which Redis runs atomically, so both quantities are added instead of one overwriting the other.
<!-- examples:end -->
