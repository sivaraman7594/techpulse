<!-- part: Interview Q&A -->
# System Design Interview
> From your notes · System Design Interview · updated 24 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Architect-level .NET full stack Q&A: platform history, security, performance, integration, microservices, CQRS, CI/CD and a BookMyShow ticket-booking system design.

```mermaid
flowchart LR
    ROOT["Architect Q&A"] --> P["Platform: Framework, Core, 5/6"]
    ROOT --> S["Security: OAuth2, JWT, RBAC"]
    ROOT --> F["Performance: async, caching"]
    ROOT --> I["Integration: REST, gRPC, queues"]
    ROOT --> A["Architecture: microservices, CQRS"]
    ROOT --> D["Delivery: CI/CD, monitoring"]
    ROOT --> SD["System design: ticket booking"]
```

### Key points
- **.NET unification**: .NET 5+ merges Framework and Core into one cross-platform platform.
- **Security**: OIDC/OAuth2, claims or role policies, input validation, Data Protection API.
- **Performance**: async I/O, Span and Memory, caching (memory or Redis), profiling first.
- **Integration**: HttpClient and gRPC, queues via MassTransit, Polly for resilience.
- **Microservices**: bounded contexts, gateway, sagas for consistency.
- **CQRS**: MediatR with a separate read store; accept eventual consistency.
- **CI/CD**: build, test, scan, deploy with blue-green and rollback.
- **Operations**: Application Insights, structured logging, feature flags.
- **Booking design**: the core problem is preventing double-booking under concurrency.

### Quick example
```csharp
// Prevent double-booking with optimistic concurrency (EF Core)
public class Seat { public int Id { get; set; } public bool Booked { get; set; }
                    [Timestamp] public byte[] RowVersion { get; set; } }
// SaveChangesAsync throws DbUpdateConcurrencyException if another user booked first
// -> return 409 Conflict and ask the user to pick another seat
```

> [!TIP]
> In the ticket-booking question, lead with the seat-hold with expiry plus atomic booking, then scale and caching.
<!-- visual:end -->

### Core .NET Concepts for Architect-Level Interviews

Here are some key architect-level interview questions focused on .NET full stack development. These cover foundational differences, features, and best practices, drawn from advanced discussions in the field. I've included detailed answers with explanations and examples where relevant.

1. **Can you explain the differences between .NET Framework, .NET Core, and .NET 5/6?**  
   **Answer:** .NET Framework is the original Windows-centric platform for building desktop, web, and server applications, with a large class library but limited cross-platform support. .NET Core is a modular, open-source, cross-platform (Windows, macOS, Linux) rewrite, emphasizing performance and lightweight deployment. .NET 5/6 unifies them into a single framework, adding features like improved performance, C# enhancements, and support for modern workloads (e.g., cloud-native apps). For migration, focus on advantages like containerization with Docker in .NET 6 for scalable microservices.

2. **What are the key features introduced in .NET 6, and how do they benefit full stack development?**  
   **Answer:** .NET 6 includes hot reload for faster code changes without restarts, C# 10 features (e.g., global usings, file-scoped namespaces), enhanced diagnostics, and better cross-platform support via .NET MAUI for UI. These benefit full stack devs by speeding up iteration (e.g., editing Blazor components live), improving security with built-in HTTPS, and enabling unified codebases for web (ASP.NET Core), mobile, and desktop apps, reducing context-switching in large-scale projects.

3. **How do you handle security concerns in .NET full stack applications?**  
   **Answer:** Implement authentication with IdentityServer or ASP.NET Core Identity (OAuth2/OpenID Connect), authorization via RBAC or claims-based policies, and input validation to prevent XSS/SQL injection using Data Annotations or FluentValidation. For full stack, secure APIs with JWT tokens and frontend with HTTPS/CSRF protection in frameworks like Angular or Blazor. Use encryption (e.g., ASP.NET Core Data Protection API) for sensitive data. Regularly audit with tools like OWASP ZAP and keep dependencies updated via NuGet.

4. **What are some advanced techniques for optimizing performance in .NET applications?**  
   **Answer:** Use async/await for non-blocking I/O in ASP.NET Core controllers, minimize allocations with Span<T>/Memory<T> for memory efficiency, implement caching (e.g., IMemoryCache or Redis via StackExchange.Redis), and parallelize tasks with Parallel.ForEach or PLINQ. Profile with dotnet-trace or Visual Studio Profiler. In full stack scenarios, optimize frontend bundling with Webpack in ASP.NET + JS frameworks, and use Entity Framework Core's compiled queries for database performance.

5. **How would you integrate a .NET application with legacy systems or third-party APIs?**  
   **Answer:** Use REST/gRPC for APIs (HttpClient in .NET), message queues like RabbitMQ (via MassTransit) for async integration, or ETL tools like Azure Data Factory. For legacy, wrap in adapters (e.g., WCF for SOAP). Ensure resilience with Polly for retries/circuit breakers. In full stack, expose integrations via secure endpoints for frontend consumption, handling errors gracefully with global exception handlers.

### Architecture and Design Patterns

These questions delve into architectural decisions, patterns, and best practices for scalable .NET full stack systems.

6. **How would you approach designing a microservices architecture using .NET?**  
   **Answer:** Define bounded contexts for services using Domain-Driven Design (DDD), build with ASP.NET Core for APIs, communicate via gRPC/REST or events (e.g., Azure Service Bus). Use API Gateway (Ocelot) for routing, Docker/Kubernetes for deployment, and observability with Prometheus/Grafana. Address challenges like data consistency with Saga patterns or eventual consistency. For full stack, integrate frontend monoliths (e.g., Blazor) with backend services via API calls.

7. **Can you explain the CQRS pattern and how it can be implemented in a .NET application?**  
   **Answer:** CQRS separates command (write) and query (read) operations for optimization. In .NET, use MediatR for handling commands/queries, Entity Framework Core for writes (e.g., SQL Server), and a read-optimized store like Cosmos DB or Redis for queries. Combine with Event Sourcing via libraries like EventFlow. Benefits include scalability in high-read apps; challenges like eventual consistency are mitigated with projections. In full stack, queries feed frontend views efficiently.

8. **What are the considerations for building cross-platform applications with .NET?**  
   **Answer:** Use .NET MAUI for unified UI across mobile/desktop, Blazor for web (server/WebAssembly), and shared libraries for business logic. Handle platform differences with conditional compilation (#if), test with xUnit on multiple OS, and deploy via CI/CD (GitHub Actions). Challenges include UI inconsistencies; mitigate with adaptive layouts. For full stack, ensure backend APIs (ASP.NET Core) are platform-agnostic.

9. **How do you approach implementing CI/CD pipelines for .NET projects?**  
   **Answer:** Use Azure DevOps or GitHub Actions: build with dotnet build, test via dotnet test, deploy to Azure App Service/IIS. Include security scans (SonarQube) and artifact publishing. For full stack, bundle frontend (e.g., npm build for Angular) in the pipeline. Emphasize blue-green deployments for zero-downtime and rollback strategies.

10. **What are some best practices for maintaining and evolving .NET applications in production?**  
    **Answer:** Monitor with Application Insights for metrics/logs, implement structured logging (Serilog), scale horizontally with Azure App Service, and update via feature flags (LaunchDarkly). Handle upgrades by testing in staging. For full stack, use A/B testing for UI changes and ensure database migrations (EF Core) are idempotent.

### System Design Questions

Architect-level interviews often include system design scenarios. Here's a key one based on your example of BookMyShow ticket booking, adapted for .NET full stack.

11. **How would you design a ticket booking system like BookMyShow using .NET full stack technologies?**  
    **Answer:** This is a classic system design question focusing on scalability, concurrency, and integration. Below is a high-level design tailored to .NET.

    **Functional Requirements:** Users select cities/movies, view showtimes/seats, book tickets, make payments, and receive notifications. Ensure FIFO allocation and no double-booking.

    **Non-Functional Requirements:** Handle high concurrency (e.g., 10K+ users), low latency (<200ms), high availability (99.99%), secure transactions, and responsiveness across devices.

    **High-Level Architecture:**  
    - **Microservices-Based:** Use ASP.NET Core for backend services (e.g., UserService, MovieService, BookingService). Communicate via gRPC for efficiency or REST.  
    - **Frontend:** Blazor WebAssembly for interactive UI (seat maps, real-time updates via SignalR) or Angular integrated with ASP.NET APIs.  
    - **Load Balancer:** Azure Application Gateway or Nginx to distribute traffic.  
    - **API Gateway:** Ocelot for routing and auth.  
    - **Caching:** Redis (StackExchange.Redis) for movie lists, seat availability, and session data to reduce DB hits.  
    - **Database:** SQL Server (via EF Core) for structured data (users, bookings, seats – sharded by city); Cosmos DB for unstructured (movie reviews, trailers).  
    - **Message Queue:** RabbitMQ (MassTransit) for async tasks like notifications and PDF generation.  
    - **Payments:** Integrate Stripe/PayPal via their .NET SDKs, ensuring PCI compliance.  
    - **Notifications:** Use Twilio for SMS/email, triggered asynchronously.  
    - **Search:** Elasticsearch.NET for querying movies by genre/city.  
    - **Logging/Monitoring:** Serilog + Application Insights for observability.

    **Low-Level Design and Workflow:**  
    1. User selects city/movie via frontend; API fetches from cache/DB.  
    2. Show seat map: Query available seats (stored in DB with status: Available/Locked/Booked).  
    3. Seat selection: Lock seats in Redis with TTL (e.g., 10 min) using distributed locks (RedLock) to handle concurrency – prevents race conditions.  
    4. Proceed to payment: Create temp booking, integrate payment gateway. On success, update DB atomically (transactions via EF Core).  
    5. Confirmation: Generate QR code (ZXing.Net), send via queue to notification service.  
    6. Handle failures: Use Polly for retries on payment/DB ops.

    **Scalability Considerations:** Horizontal scaling of services in Kubernetes, auto-scaling based on metrics. Use CDN (Azure CDN) for static assets like trailers.

    **Key Challenges and Solutions:**  
    - **Concurrency:** Redis locking + optimistic concurrency in DB (row versioning).  
    - **High Traffic:** Caching + async processing; handle spikes with circuit breakers.  
    - **Security:** JWT auth, HTTPS, input sanitization.  
    - **Integration with Theatres:** Use APIs or direct DB sync (if affiliated); fallback to polling for real-time updates.

    This design ensures robustness for a full stack .NET app, drawing from real-world patterns in high-traffic systems.

For more questions, explore trends like serverless (Azure Functions) or ML integration (ML.NET) in .NET architectures.
