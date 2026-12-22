<!-- part: Architecture Fundamentals & Patterns -->
# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)
> From your notes · System Design Interview · Qwen · updated 5 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A 44-section blueprint combining Clean Architecture, microservices and event-driven design on Azure; the reliability core is outbox on the producer, inbox and idempotency on the consumer, and sagas across services.

```mermaid
flowchart LR
    C["Client"] --> GW["API Gateway / APIM"]
    GW --> S1["Order service"]
    GW --> S2["Payment service"]
    S1 --> OB[("Outbox table")]
    OB --> BUS["Azure Service Bus"]
    BUS --> S2
    BUS --> S3["Inventory service"]
    S2 --> IN[("Inbox table")]
    S1 --> KV["Key Vault and App Config"]
```

### Key points
- **Clean Architecture**: Domain, Application, Infrastructure, API layers with inward dependencies.
- **Transactional outbox**: write the event in the same DB transaction as the state change, then publish it.
- **Inbox and idempotency**: consumers record processed message ids so redelivery is harmless.
- **Saga**: coordinates multi-service workflows with compensating actions instead of distributed transactions.
- **Service Bus vs Event Hubs vs Event Grid**: commands/events with guarantees vs high-volume streams vs reactive notifications.
- **Key Vault and App Configuration**: secrets and feature flags live outside the code.
- **Resilience**: retries with backoff, timeouts, circuit breakers, dead-letter queues.
- **Hosting**: Container Apps or AKS for services, Functions for light event handlers.
- **Observability**: logs, metrics and distributed tracing with correlation ids.

### Quick example
```csharp
// Transactional outbox: one commit for state + event
await using var tx = await db.Database.BeginTransactionAsync(ct);
db.Orders.Add(order);
db.Outbox.Add(new OutboxMessage(
    Guid.NewGuid(), "OrderPlaced", JsonSerializer.Serialize(new { order.Id })));
await db.SaveChangesAsync(ct);
await tx.CommitAsync(ct);
// a background publisher later sends pending outbox rows to Service Bus
```

> [!TIP]
> Say "at-least-once delivery plus idempotent consumers" rather than claiming exactly-once messaging.
<!-- visual:end -->

## Complete Architecture Document  
## Clean Architecture + Microservices + Event-Driven Architecture with .NET Core and Azure

This is a complete, detailed design guide for building a modern .NET application using:

1. **Clean Architecture**
2. **Microservices Architecture**
3. **Event-Driven Architecture**
4. **Azure cloud services**
5. **Efficient communication and data transfer**
6. **Production-ready configuration, security, monitoring, and deployment**

This document is written as a practical blueprint you can use for real systems such as e-commerce, finance, logistics, healthcare, SaaS platforms, booking systems, and enterprise applications.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

1. [High-Level Vision](#1-high-level-vision)
2. [Architecture Principles](#2-architecture-principles)
3. [Reference Architecture Overview](#3-reference-architecture-overview)
4. [Clean Architecture in .NET](#4-clean-architecture-in-net)
5. [Microservices Architecture in .NET](#5-microservices-architecture-in-net)
6. [Event-Driven Architecture](#6-event-driven-architecture)
7. [Choosing Azure Services](#7-choosing-azure-services)
8. [Communication Patterns](#8-communication-patterns)
9. [Efficient Data Transfer](#9-efficient-data-transfer)
10. [Clean Architecture Project Structure in .NET](#10-clean-architecture-project-structure-in-net)
11. [Domain Layer Design](#11-domain-layer-design)
12. [Application Layer Design](#12-application-layer-design)
13. [Infrastructure Layer Design](#13-infrastructure-layer-design)
14. [API Layer Design](#14-api-layer-design)
15. [Microservice Example: Order, Payment, Inventory, Notification](#15-microservice-example-order-payment-inventory-notification)
16. [Eventual Consistency and Data Integrity](#16-eventual-consistency-and-data-integrity)
17. [Transactional Outbox Pattern](#17-transactional-outbox-pattern)
18. [Inbox Pattern and Idempotency](#18-inbox-pattern-and-idempotency)
19. [Saga Pattern and Process Manager](#19-saga-pattern-and-process-manager)
20. [Azure Service Bus Integration](#20-azure-service-bus-integration)
21. [Azure Event Hubs Integration](#21-azure-event-hubs-integration)
22. [Azure Event Grid Integration](#22-azure-event-grid-integration)
23. [Azure SQL, PostgreSQL, Cosmos DB, and Redis](#23-azure-sql-postgresql-cosmos-db-and-redis)
24. [Azure Key Vault and Configuration Management](#24-azure-key-vault-and-configuration-management)
25. [Azure App Configuration and Feature Flags](#25-azure-app-configuration-and-feature-flags)
26. [Identity and Security](#26-identity-and-security)
27. [Networking and Private Connectivity](#27-networking-and-private-connectivity)
28. [Observability: Logging, Metrics, Tracing](#28-observability-logging-metrics-tracing)
29. [Resilience, Retries, Timeouts, Circuit Breakers](#29-resilience-retries-timeouts-circuit-breakers)
30. [API Gateway and API Management](#30-api-gateway-and-api-management)
31. [Hosting Options: App Service, Container Apps, AKS, Functions](#31-hosting-options-app-service-container-apps-aks-functions)
32. [DevOps, CI/CD, Infrastructure as Code](#32-devops-cicd-infrastructure-as-code)
33. [Testing Strategy](#33-testing-strategy)
34. [Performance and Scalability](#34-performance-and-scalability)
35. [Messaging Best Practices](#35-messaging-best-practices)
36. [Database Best Practices](#36-database-best-practices)
37. [Error Handling and Dead-Letter Handling](#37-error-handling-and-dead-letter-handling)
38. [Versioning and Contract Management](#38-versioning-and-contract-management)
39. [Disaster Recovery and High Availability](#39-disaster-recovery-and-high-availability)
40. [Cost Optimization](#40-cost-optimization)
41. [Common Anti-Patterns](#41-common-anti-patterns)
42. [Recommended Production Design Checklist](#42-recommended-production-design-checklist)
43. [Recommended .NET Libraries](#43-recommended-net-libraries)
44. [Final Recommended Architecture](#44-final-recommended-architecture)

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

The goal is to design a system that is:

- Maintainable
- Testable
- Scalable
- Resilient
- Secure
- Cloud-native
- Event-driven where useful
- Loosely coupled
- Efficient in communication and data transfer
- Easy to deploy and monitor
- Ready for production

A strong architecture usually combines three major ideas:

## Clean Architecture

Clean Architecture is used inside each service or application to keep the code organized and independent from frameworks, databases, and external systems.

## Microservices Architecture

Microservices divide the system into independent business services, such as:

- Order Service
- Payment Service
- Inventory Service
- Customer Service
- Notification Service

Each microservice owns its own data and logic.

## Event-Driven Architecture

Event-Driven Architecture allows services to communicate asynchronously using events.

Examples:

- `OrderCreated`
- `PaymentCompleted`
- `InventoryReserved`
- `ShipmentDispatched`

This reduces direct dependencies and improves scalability.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use these principles as the foundation of your design.

## 2.1 Keep business logic independent

Business rules should live in the Domain and Application layers, not in controllers, Azure SDKs, EF Core, or infrastructure code.

## 2.2 Depend on abstractions

High-level modules should not depend on low-level modules. Both should depend on abstractions.

Example:

```csharp
public interface IOrderRepository
{
    Task<Order?> GetByIdAsync(Guid orderId, CancellationToken cancellationToken = default);
}
```

The Application layer uses `IOrderRepository`, not `OrderDbContext`.

## 2.3 Use one database per microservice

Each microservice should own its data.

Avoid this:

```text
Order Service
Payment Service
Inventory Service
        |
      Shared Database
```

Prefer this:

```text
Order Service     -> Order Database
Payment Service   -> Payment Database
Inventory Service -> Inventory Database
```

## 2.4 Prefer asynchronous communication for integration

Use asynchronous events for business processes that do not need immediate responses.

Example:

```text
Order Service publishes OrderCreated
Inventory Service consumes OrderCreated
Payment Service consumes OrderCreated
Notification Service consumes OrderCreated
```

## 2.5 Use synchronous communication only when necessary

Use HTTP/gRPC when the caller needs an immediate answer.

Examples:

- Get product details
- Check price
- Validate coupon
- Query order status

## 2.6 Design for failure

Assume:

- Networks fail
- Databases become slow
- Services restart
- Messages duplicate
- Dependencies time out
- Cloud services throttle requests

Therefore design:

- Retries
- Timeouts
- Idempotency
- Dead-letter queues
- Circuit breakers
- Health checks
- Monitoring
- Graceful degradation

## 2.7 Keep messages small

Messages should usually contain:

- Event identifier
- Event type
- Event version
- Business key
- Timestamp
- Correlation ID
- Causation ID
- Minimal required payload

Avoid sending huge objects.

Use the Claim Check pattern for large payloads.

## 2.8 Use versioning from day one

Version:

- APIs
- Events
- Messages
- Contracts
- Database migration strategy

Example:

```text
OrderCreated.v1
OrderCreated.v2
```

## 2.9 Make consumers idempotent

Messages may be delivered more than once.

Consumers must safely process the same message multiple times without side effects.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Below is a recommended high-level Azure architecture.

```text
                            +---------------------+
                            |   Web / Mobile /    |
                            |   Partner Clients   |
                            +----------+----------+
                                       |
                                       v
                            +---------------------+
                            |   Azure Front Door  |
                            |   WAF / CDN / TLS   |
                            +----------+----------+
                                       |
                                       v
                            +---------------------+
                            |  Azure API Management|
                            |  Auth, Rate Limiting |
                            +----------+----------+
                                       |
              +------------------------+------------------------+
              |                        |                        |
              v                        v                        v
     +----------------+       +----------------+       +----------------+
     | Order API      |       | Product API    |       | Customer API   |
     | .NET / ASP.NET |       | .NET / ASP.NET |       | .NET / ASP.NET |
     +-------+--------+       +-------+--------+       +-------+--------+
             |                        |                        |
             v                        v                        v
     +----------------+       +----------------+       +----------------+
     | Order DB       |       | Product DB     |       | Customer DB    |
     | SQL/PostgreSQL |       | SQL/Cosmos     |       | SQL/PostgreSQL |
     +----------------+       +----------------+       +----------------+

             |--------------------------------------------------|
             |                                                  |
             v                                                  v
     +---------------------+                         +---------------------+
     | Transactional Outbox|                         | Integration Events  |
     +----------+----------+                         +----------+----------+
                |                                               |
                v                                               v
     +-------------------------------------------------------------+
     |                  Azure Service Bus Topics                   |
     |                                                             |
     |  orders.events   payments.events   inventory.events         |
     +------+-------------------+---------------------+------------+
            |                   |                     |
            v                   v                     v
   +----------------+  +----------------+   +------------------+
   | Inventory      |  | Payment        |   | Notification     |
   | Service Worker |  | Service Worker |   | Service Worker   |
   +----------------+  +----------------+   +------------------+

             |--------------------------------------------------|
             |                                                  |
             v                                                  v
     +---------------------+                         +---------------------+
     | Redis Cache         |                         | Read Models / Query |
     +---------------------+                         | DB / Cosmos / SQL   |
                                                    +---------------------+

     +-------------------------------------------------------------+
     | Cross-cutting Azure services                                |
     |                                                             |
     | Azure Key Vault                                             |
     | Azure App Configuration                                     |
     | Application Insights / Log Analytics                        |
     | Azure Monitor                                               |
     | Container Registry                                          |
     | Container Apps or AKS                                       |
     | Managed Identity                                            |
     | Private Endpoints                                           |
     +-------------------------------------------------------------+
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Clean Architecture divides an application into layers.

The dependency rule is:

```text
Outer layers can depend on inner layers.
Inner layers cannot depend on outer layers.
```

A common layer structure:

```text
Domain
Application
Infrastructure
Presentation / API
```

## 4.1 Layer diagram

```text
+--------------------------------------+
|        Presentation / API            |
| Controllers, Minimal APIs, Workers   |
+--------------------------------------+
                 |
                 v
+--------------------------------------+
|             Application              |
| Use Cases, Commands, Queries, DTOs   |
+--------------------------------------+
                 |
                 v
+--------------------------------------+
|              Domain                  |
| Entities, Value Objects, Domain Rules|
+--------------------------------------+

+--------------------------------------+
|            Infrastructure            |
| EF Core, Azure, Service Bus, Email   |
+--------------------------------------+
```

Infrastructure usually implements interfaces defined by Application.

## 4.2 Layer responsibilities

### Domain Layer

Contains core business rules.

Examples:

- `Order`
- `Customer`
- `Payment`
- `Money`
- `Address`
- `OrderStatus`
- Domain events

It should not depend on:

- ASP.NET Core
- EF Core
- Azure SDKs
- HTTP
- Databases

### Application Layer

Contains use cases.

Examples:

- `CreateOrderCommand`
- `CancelOrderCommand`
- `GetOrderByIdQuery`
- `ReserveInventoryCommand`
- `ProcessPaymentCommand`

It defines interfaces such as:

```csharp
public interface IOrderRepository
{
    Task<Order?> GetByIdAsync(Guid orderId, CancellationToken cancellationToken = default);
    Task AddAsync(Order order, CancellationToken cancellationToken = default);
}
```

### Infrastructure Layer

Contains technical implementations.

Examples:

- EF Core DbContext
- Repository implementations
- Azure Service Bus publisher
- Azure Blob Storage client
- Email provider
- External HTTP clients
- Caching implementation

### Presentation Layer

Contains entry points.

Examples:

- ASP.NET Core Web API controllers
- Minimal APIs
- gRPC services
- Background workers
- Azure Functions
- Service Bus consumers

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Microservices are independently deployable services organized around business capabilities.

## 5.1 Example microservices

For an e-commerce system:

```text
Catalog Service
Customer Service
Basket Service
Order Service
Payment Service
Inventory Service
Shipping Service
Notification Service
Reporting Service
Identity Service
```

Each service should own:

- Business logic
- Database
- Events
- API contracts
- Deployment pipeline
- Monitoring
- Team ownership if possible

## 5.2 When to use microservices

Use microservices when you have:

- Multiple teams
- Independent scaling needs
- Different technology requirements
- Complex deployment requirements
- High availability needs
- Clear business boundaries

Do not start with many microservices if:

- You have a small team
- Requirements are unclear
- Domain boundaries are not understood
- You do not have DevOps maturity
- You do not have monitoring maturity

A good approach:

```text
Modular Monolith first
Then split into microservices when boundaries become clear
```

But even in a modular monolith, you can use Clean Architecture and event-driven communication internally.

## 5.3 Microservice independence

Each microservice should be independently:

- Developed
- Tested
- Deployed
- Scaled
- Versioned
- Monitored

Avoid:

```text
Order Service -> Inventory Service -> Payment Service -> Customer Service -> Order Service
```

This creates a distributed monolith.

## 5.4 Database per service

Recommended:

```text
Order Service -> Azure SQL Database: orders-db
Inventory Service -> Azure SQL Database: inventory-db
Payment Service -> Azure SQL Database: payments-db
```

For cost savings in early stages, you can use one SQL server with separate databases:

```text
SQL Server
  orders-db
  inventory-db
  payments-db
```

Later, separate them physically if needed.

## 5.5 Service boundaries

Use Domain-Driven Design concepts:

- Bounded Context
- Aggregate
- Entity
- Value Object
- Domain Event
- Integration Event

Example bounded contexts:

```text
Orders
Payments
Inventory
Shipping
Customers
Notifications
```

A good microservice boundary usually matches a bounded context.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Event-Driven Architecture means services communicate by producing and consuming events.

## 6.1 What is an event?

An event represents something that happened.

Examples:

```text
OrderCreated
OrderCancelled
PaymentApproved
PaymentFailed
InventoryReserved
InventoryReservationFailed
CustomerRegistered
InvoiceGenerated
ShipmentDispatched
```

## 6.2 Event types

### Domain Event

A domain event is meaningful inside one bounded context.

Example:

```text
OrderCreatedDomainEvent
```

It is usually not exposed directly to other services.

### Integration Event

An integration event is published to other services.

Example:

```text
OrderCreatedIntegrationEvent
```

It has a stable contract and version.

## 6.3 Event message structure

Use a consistent envelope.

Example JSON:

```json
{
  "id": "8d1b4c7e-6f1d-4a8e-b3f2-9f7c6e5d4a3b",
  "source": "order-service",
  "type": "OrderCreated.v1",
  "time": "2026-08-05T10:30:00Z",
  "subject": "order/12345",
  "correlationId": "6a2f6c1e-5e63-4f5d-8f5e-7d8a9b0c1d2e",
  "causationId": "3e4f5a6b-7c8d-4e9f-a0b1-c2d3e4f5a6b7",
  "data": {
    "orderId": "12345",
    "customerId": "98765",
    "totalAmount": 250.00,
    "currency": "USD",
    "items": [
      {
        "productId": "P-100",
        "quantity": 2,
        "unitPrice": 100.00
      },
      {
        "productId": "P-200",
        "quantity": 1,
        "unitPrice": 50.00
      }
    ]
  }
}
```

## 6.4 Important metadata

Every event should include:

```text
id
source
type
time
subject
correlationId
causationId
version
contentType
data
```

### id

Unique message identifier.

Used for idempotency.

### correlationId

Tracks the entire business flow.

Example:

```text
Customer places order
Order service publishes event
Inventory service consumes event
Payment service consumes event
Notification service consumes event
```

All share the same `correlationId`.

### causationId

Tracks the immediate cause.

Example:

```text
OrderCreated causes InventoryReserved
InventoryReserved causes PaymentRequested
```

## 6.5 Choreography vs Orchestration

### Choreography

Services react to events independently.

```text
OrderCreated
    -> Inventory Service reserves stock
    -> Payment Service requests payment
    -> Notification Service sends email
```

Advantages:

- Simple for small flows
- Loosely coupled

Disadvantages:

- Harder to understand when flow becomes complex
- Business process is distributed

### Orchestration

A central process manager coordinates the flow.

```text
Order Saga
    -> Tell Inventory to reserve
    -> Tell Payment to charge
    -> Confirm or cancel
```

Advantages:

- Easier to understand complex flows
- Easier to compensate failures

Disadvantages:

- Introduces coordinator
- Coordinator must be highly available

Recommended:

```text
Use choreography for simple flows.
Use orchestration or saga pattern for complex long-running flows.
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Azure provides several services that can be used together.

## 7.1 Hosting options

| Service | Best For |
|---|---|
| Azure App Service | Simple web APIs and web apps |
| Azure Container Apps | Modern microservices, serverless containers, scale-to-zero, Dapr support |
| Azure Kubernetes Service | Full Kubernetes control, advanced platform needs |
| Azure Functions | Event-driven small functions, triggers, serverless |
| Azure WebJobs | Background jobs inside App Service |

### Recommended default for .NET microservices

For many teams:

```text
Azure Container Apps
```

Why:

- Kubernetes-like benefits
- Less operational burden
- HTTP and non-HTTP workloads
- Built-in autoscaling
- Dapr integration
- Service discovery inside environment
- Simpler than AKS

Use AKS if:

- You need advanced networking
- You need custom node configuration
- You need multi-tenant platform control
- You already have Kubernetes expertise
- You need high-density workloads

Use Azure Functions if:

- You need simple event handlers
- You want consumption-based scaling
- Workload is short-lived
- You do not need full API service hosting

## 7.2 Messaging options

| Service | Best For |
|---|---|
| Azure Service Bus | Enterprise messaging, queues, topics, sessions, dead-letter, transactions, FIFO ordering with sessions |
| Azure Event Hubs | High-throughput telemetry, streaming, log ingestion, event streaming |
| Azure Event Grid | Reactive routing, Azure resource events, CloudEvents, low-latency pub/sub |
| Azure Storage Queue | Simple queue, low cost, basic scenarios |
| Azure SignalR Service | Real-time push to web/mobile clients |

### Recommended default for microservice integration events

```text
Azure Service Bus Topics and Subscriptions
```

Use Service Bus when:

- Business messages need reliability
- You need dead-letter queues
- You need sessions for ordering
- You need transactions
- You need competing consumers
- You need retries and poison message handling

Use Event Hubs when:

- You have high-volume telemetry
- You need streaming
- You need partition-based scale
- You need capture to storage
- You need replay capability

Use Event Grid when:

- You react to Azure resource events
- You need simple event routing
- You use CloudEvents
- You need filtering by subject or event type
- You connect Azure services

## 7.3 Data services

| Service | Best For |
|---|---|
| Azure SQL Database | Relational data, transactions, reporting, familiar SQL |
| Azure Database for PostgreSQL Flexible Server | PostgreSQL workloads, open-source compatibility |
| Azure Cosmos DB | Low-latency NoSQL, global distribution, flexible schema |
| Azure Cache for Redis | Caching, session state, rate limiting, distributed locks |
| Azure Blob Storage | Files, documents, images, large payloads |
| Azure Table Storage | Cheap key-value storage |

## 7.4 Security and configuration services

| Service | Purpose |
|---|---|
| Azure Key Vault | Secrets, certificates, keys |
| Azure App Configuration | Central configuration and feature flags |
| Microsoft Entra ID | Identity, authentication, authorization |
| Managed Identity | Passwordless access to Azure services |
| Azure Private Link | Private access to Azure PaaS services |

## 7.5 Observability services

| Service | Purpose |
|---|---|
| Application Insights | Application performance monitoring |
| Azure Monitor | Metrics, alerts, dashboards |
| Log Analytics | Central logs and queries |
| OpenTelemetry | Vendor-neutral tracing, metrics, logs |
| Azure Monitor OpenTelemetry Distro | Easy .NET OpenTelemetry integration |

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Microservices communicate in several ways.

## 8.1 Synchronous request/response

### HTTP/REST

Used when response is needed immediately.

Example:

```http
GET /api/orders/12345
```

Good for:

- Queries
- Validation
- Simple integrations
- Public APIs

### gRPC

Used for internal service-to-service communication.

Advantages:

- Binary protocol
- Strong contracts
- High performance
- HTTP/2
- Streaming support
- Better for internal APIs

Use gRPC when:

- Services are internal
- Performance matters
- Contracts are strongly typed
- You control producer and consumer

### GraphQL

Useful for API aggregation.

Example:

```text
Client asks for:
Order
Customer
Products
Payments
```

GraphQL can reduce over-fetching.

But do not make GraphQL the main internal communication method for all microservices unless you understand the complexity.

## 8.2 Asynchronous messaging

### Queue

One producer, one competing consumer.

```text
Producer -> Queue -> Consumer
```

Use for:

- Background jobs
- Work distribution

### Topic and Subscription

One publisher, many subscribers.

```text
Producer -> Topic
              |
              +--> Subscription A -> Consumer A
              +--> Subscription B -> Consumer B
              +--> Subscription C -> Consumer C
```

Use for integration events.

### Event Streaming

High-volume ordered partitions.

```text
Producer -> Event Hub Partition 0
Producer -> Event Hub Partition 1
Producer -> Event Hub Partition 2
```

Use for telemetry, logs, clickstream, IoT.

## 8.3 Communication decision guide

| Requirement | Recommended Option |
|---|---|
| Immediate query response | HTTP/gRPC |
| Internal high-performance RPC | gRPC |
| Decouple services | Service Bus Topic |
| Background task | Service Bus Queue |
| Ordered processing per aggregate | Service Bus Sessions |
| High-throughput telemetry | Event Hubs |
| Azure resource events | Event Grid |
| Real-time client updates | SignalR |
| Long-running workflow | Durable Functions, Logic Apps, Saga |

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Efficient communication is not only about speed. It is also about reducing unnecessary data, retries, failures, and coupling.

## 9.1 Send only required data

Bad:

```json
{
  "order": {
    "internalDatabaseId": 1001,
    "rowVersion": "AAAAAAAAB2Q=",
    "auditCreatedBy": "system",
    "auditUpdatedBy": "system",
    "customer": {
      "email": "user@example.com",
      "passwordHash": "..."
    }
  }
}
```

Good:

```json
{
  "orderId": "12345",
  "customerId": "98765",
  "totalAmount": 250.00,
  "currency": "USD",
  "items": [
    {
      "productId": "P-100",
      "quantity": 2
    }
  ]
}
```

## 9.2 Use DTOs, not domain entities

Never expose domain entities directly.

Use:

```csharp
public sealed record OrderCreatedIntegrationEvent(
    Guid OrderId,
    Guid CustomerId,
    decimal TotalAmount,
    string Currency,
    IReadOnlyList<OrderItemDto> Items);
```

## 9.3 Use pagination

For queries returning collections, always paginate.

Prefer keyset pagination for large datasets.

Example:

```http
GET /api/orders?pageSize=50&cursor=2026-08-05T10:30:00Z_12345
```

Avoid:

```http
GET /api/orders?page=100000
```

## 9.4 Use projections

Return only fields required by the client.

Example:

```csharp
var orders = await dbContext.Orders
    .AsNoTracking()
    .Where(x => x.CustomerId == customerId)
    .Select(x => new OrderSummaryDto
    {
        OrderId = x.Id,
        Status = x.Status,
        TotalAmount = x.TotalAmount,
        CreatedAt = x.CreatedAt
    })
    .ToListAsync(cancellationToken);
```

## 9.5 Use caching

Use Azure Cache for Redis for:

- Product details
- Configuration
- Frequently accessed queries
- Session data
- Rate limiting
- Tokens
- Read models

Example cache key:

```text
product:{productId}:v1
order:summary:{customerId}:v1
```

Use cache invalidation carefully.

Recommended patterns:

- Cache-aside
- Read-through for stable data
- TTL-based expiration
- Versioned cache keys

## 9.6 Use compression

Enable HTTP compression.

For ASP.NET Core:

```csharp
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.MimeTypes = new[]
    {
        "application/json",
        "application/xml",
        "text/plain",
        "text/csv"
    };
});
```

Use Brotli where supported.

## 9.7 Use ETag and conditional requests

For read APIs, use:

```text
ETag
If-None-Match
Last-Modified
If-Modified-Since
```

This reduces bandwidth.

## 9.8 Use gRPC for internal chatty calls

If services call each other frequently, gRPC is usually better than JSON REST.

Benefits:

- Smaller payload with Protobuf
- Faster serialization
- Strong typing
- Bidirectional streaming

## 9.9 Use Claim Check pattern for large payloads

Service Bus messages should be small.

If you need to transfer large data:

1. Store file in Blob Storage
2. Publish message with Blob URI
3. Consumer downloads Blob URI

Example:

```json
{
  "eventId": "abc",
  "documentType": "invoice-pdf",
  "blobUri": "https://storage.blob.core.windows.net/invoices/123.pdf",
  "size": 2048576
}
```

Use SAS token or managed identity access.

## 9.10 Use batching

When calling databases or external APIs, batch operations where possible.

Examples:

- Insert multiple rows
- Fetch multiple records by IDs
- Send multiple messages in one batch

But avoid huge batches that cause lock contention or timeouts.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

A recommended solution structure for one microservice:

```text
OrderService.sln

src/
  OrderService.Domain/
  OrderService.Application/
  OrderService.Infrastructure/
  OrderService.Api/
  OrderService.Contracts/

tests/
  OrderService.Domain.Tests/
  OrderService.Application.Tests/
  OrderService.Infrastructure.Tests/
  OrderService.Api.Tests/
  OrderService.IntegrationTests/
```

## 10.1 Project dependency rules

```text
OrderService.Domain
    -> no dependencies

OrderService.Application
    -> OrderService.Domain

OrderService.Infrastructure
    -> OrderService.Application
    -> OrderService.Domain

OrderService.Api
    -> OrderService.Application
    -> OrderService.Infrastructure
    -> OrderService.Contracts

OrderService.Contracts
    -> minimal dependencies
```

## 10.2 Why use a Contracts project?

The Contracts project contains:

- Integration event DTOs
- API request/response DTOs
- Shared message contracts

Example:

```text
OrderService.Contracts/
  Events/
    OrderCreatedV1.cs
    OrderCancelledV1.cs
  Commands/
    CreateOrderRequest.cs
  Responses/
    OrderResponse.cs
```

Other services may reference only the Contracts package, not your domain or infrastructure code.

For stronger decoupling, use schema registry or AsyncAPI instead of shared .NET assemblies.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

The Domain layer contains business behavior.

## 11.1 Example Order entity

```csharp
namespace OrderService.Domain.Orders;

public class Order
{
    public Guid Id { get; private set; }
    public Guid CustomerId { get; private set; }
    public OrderStatus Status { get; private set; }
    public decimal TotalAmount { get; private set; }
    public string Currency { get; private set; } = "USD";
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private readonly List<OrderItem> _items = new();
    public IReadOnlyCollection<OrderItem> Items => _items.AsReadOnly();

    private Order()
    {
    }

    public static Order Create(Guid customerId, string currency)
    {
        return new Order
        {
            Id = Guid.NewGuid(),
            CustomerId = customerId,
            Status = OrderStatus.Draft,
            Currency = currency,
            CreatedAtUtc = DateTime.UtcNow
        };
    }

    public void AddItem(Guid productId, int quantity, decimal unitPrice)
    {
        if (quantity <= 0)
            throw new DomainException("Quantity must be greater than zero.");

        if (unitPrice < 0)
            throw new DomainException("Unit price cannot be negative.");

        var existing = _items.FirstOrDefault(x => x.ProductId == productId);

        if (existing is not null)
        {
            existing.IncreaseQuantity(quantity);
        }
        else
        {
            _items.Add(OrderItem.Create(Id, productId, quantity, unitPrice));
        }

        RecalculateTotal();
    }

    public void Submit()
    {
        if (!_items.Any())
            throw new DomainException("Order cannot be submitted without items.");

        if (Status != OrderStatus.Draft)
            throw new DomainException("Only draft orders can be submitted.");

        Status = OrderStatus.Submitted;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    private void RecalculateTotal()
    {
        TotalAmount = _items.Sum(x => x.Quantity * x.UnitPrice);
    }
}
```

## 11.2 Domain rules

Domain rules should be enforced inside entities.

Examples:

- Order cannot be submitted without items
- Quantity must be greater than zero
- Payment cannot be captured if not authorized
- Inventory cannot be reserved if stock is insufficient

## 11.3 Domain events

Domain events represent something that happened inside the domain.

Example:

```csharp
public sealed record OrderSubmittedDomainEvent(
    Guid OrderId,
    Guid CustomerId,
    decimal TotalAmount,
    string Currency,
    DateTime OccurredAtUtc);
```

Domain events are usually not published directly to Azure Service Bus.

They are converted to integration events at the boundary.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

The Application layer coordinates use cases.

## 12.1 CQRS

Use CQRS to separate commands and queries.

```text
Command -> changes state
Query -> reads state
```

Examples:

```text
CreateOrderCommand
SubmitOrderCommand
CancelOrderCommand

GetOrderByIdQuery
GetOrdersByCustomerQuery
```

## 12.2 Command example

```csharp
public sealed record CreateOrderCommand(
    Guid CustomerId,
    string Currency,
    IReadOnlyList<CreateOrderItemDto> Items);
```

## 12.3 Command handler example

```csharp
public sealed class CreateOrderCommandHandler
{
    private readonly IOrderRepository _orderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateOrderCommandHandler(
        IOrderRepository orderRepository,
        IUnitOfWork unitOfWork)
    {
        _orderRepository = orderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<OrderDto> Handle(
        CreateOrderCommand command,
        CancellationToken cancellationToken = default)
    {
        var order = Order.Create(command.CustomerId, command.Currency);

        foreach (var item in command.Items)
        {
            order.AddItem(item.ProductId, item.Quantity, item.UnitPrice);
        }

        order.Submit();

        await _orderRepository.AddAsync(order, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return OrderDto.FromDomain(order);
    }
}
```

You can use MediatR:

```csharp
public sealed record CreateOrderCommand(...) : IRequest<OrderDto>;
```

## 12.4 Validation

Use FluentValidation.

Example:

```csharp
public sealed class CreateOrderCommandValidator : AbstractValidator<CreateOrderCommand>
{
    public CreateOrderCommandValidator()
    {
        RuleFor(x => x.CustomerId).NotEmpty();
        RuleFor(x => x.Currency).NotEmpty().Length(3);
        RuleFor(x => x.Items).NotEmpty();

        RuleForEach(x => x.Items).ChildRules(item =>
        {
            item.RuleFor(x => x.ProductId).NotEmpty();
            item.RuleFor(x => x.Quantity).GreaterThan(0);
            item.RuleFor(x => x.UnitPrice).GreaterThanOrEqualTo(0);
        });
    }
}
```

## 12.5 Application interfaces

Define interfaces in Application:

```csharp
public interface IOrderRepository
{
    Task<Order?> GetByIdAsync(Guid orderId, CancellationToken cancellationToken = default);
    Task AddAsync(Order order, CancellationToken cancellationToken = default);
}

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

public interface IIntegrationEventPublisher
{
    Task PublishAsync(IntegrationEvent integrationEvent, CancellationToken cancellationToken = default);
}
```

Infrastructure implements them.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Infrastructure implements technical concerns.

## 13.1 EF Core DbContext

```csharp
public sealed class OrderDbContext : DbContext
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public OrderDbContext(DbContextOptions<OrderDbContext> options)
        : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(OrderDbContext).Assembly);
    }
}
```

## 13.2 EF Core configuration example

```csharp
public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.ToTable("Orders");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .ValueGeneratedNever();

        builder.Property(x => x.Currency)
            .HasMaxLength(3)
            .IsRequired();

        builder.Property(x => x.TotalAmount)
            .HasPrecision(18, 2);

        builder.Property(x => x.Status)
            .HasConversion<string>()
            .HasMaxLength(50);

        builder.HasMany(x => x.Items)
            .WithOne()
            .HasForeignKey(x => x.OrderId);
    }
}
```

## 13.3 Repository implementation

```csharp
public sealed class OrderRepository : IOrderRepository
{
    private readonly OrderDbContext _dbContext;

    public OrderRepository(OrderDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Order?> GetByIdAsync(Guid orderId, CancellationToken cancellationToken = default)
    {
        return await _dbContext.Orders
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == orderId, cancellationToken);
    }

    public async Task AddAsync(Order order, CancellationToken cancellationToken = default)
    {
        await _dbContext.Orders.AddAsync(order, cancellationToken);
    }
}
```

## 13.4 Azure Service Bus publisher

```csharp
public sealed class ServiceBusIntegrationEventPublisher : IIntegrationEventPublisher
{
    private readonly ServiceBusSender _sender;
    private readonly ILogger<ServiceBusIntegrationEventPublisher> _logger;

    public ServiceBusIntegrationEventPublisher(
        ServiceBusSender sender,
        ILogger<ServiceBusIntegrationEventPublisher> logger)
    {
        _sender = sender;
        _logger = logger;
    }

    public async Task PublishAsync(IntegrationEvent integrationEvent, CancellationToken cancellationToken = default)
    {
        var payload = JsonSerializer.Serialize(integrationEvent, integrationEvent.GetType());

        var message = new ServiceBusMessage(payload)
        {
            MessageId = integrationEvent.Id.ToString(),
            Subject = integrationEvent.Subject,
            ContentType = "application/json",
            SessionId = integrationEvent.PartitionKey,
            ApplicationProperties =
            {
                ["eventType"] = integrationEvent.Type,
                ["correlationId"] = integrationEvent.CorrelationId,
                ["causationId"] = integrationEvent.CausationId,
                ["source"] = integrationEvent.Source
            }
        };

        await _sender.SendMessageAsync(message, cancellationToken);

        _logger.LogInformation(
            "Published integration event {EventType} with id {EventId}",
            integrationEvent.Type,
            integrationEvent.Id);
    }
}
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use ASP.NET Core Web API.

You can use:

- Controllers
- Minimal APIs

Minimal APIs are concise and performant. Controllers are more structured.

## 14.1 Program.cs example

```csharp
using Azure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Azure;

var builder = WebApplication.CreateBuilder(args);

var credential = new DefaultAzureCredential();

builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddDbContext<OrderDbContext>(options =>
{
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("OrdersDatabase"),
        sql =>
        {
            sql.EnableRetryOnFailure(
                maxRetryCount: 5,
                maxRetryDelay: TimeSpan.FromSeconds(10),
                errorNumbersToAdd: null);
        });
});

builder.Services.AddAzureClients(azure =>
{
    azure.UseCredential(credential);

    azure.AddServiceBusClientWithNamespace(
        builder.Configuration["ServiceBus:Namespace"]);
});

builder.Services.AddScoped<IOrderRepository, OrderRepository>();
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();

var app = builder.Build();

app.UseExceptionHandler();
app.UseHttpsRedirection();

app.MapControllers();

app.MapHealthChecks("/health/live");
app.MapHealthChecks("/health/ready");

app.Run();
```

## 14.2 Controller example

```csharp
[ApiController]
[Route("api/orders")]
public sealed class OrdersController : ControllerBase
{
    private readonly IMediator _mediator;

    public OrdersController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpPost]
    public async Task<ActionResult<OrderDto>> Create(
        CreateOrderCommand command,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.OrderId }, result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<OrderDto>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOrderByIdQuery(id), cancellationToken);
        return result is null ? NotFound() : Ok(result);
    }
}
```

## 14.3 Use ProblemDetails for errors

Return standardized errors:

```json
{
  "type": "https://example.com/errors/validation-error",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "customerId": ["CustomerId is required."]
  }
}
```

Do not expose stack traces to clients.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Let’s design a complete business flow.

## 15.1 Business process

```text
1. Customer places order
2. Order Service creates order
3. Order Service publishes OrderCreated
4. Inventory Service reserves stock
5. Payment Service processes payment
6. Order Service confirms or cancels order
7. Notification Service sends email
8. Read model updates order status
```

## 15.2 Event flow

```text
Order Service
    publishes: OrderCreated.v1

Inventory Service
    consumes: OrderCreated.v1
    publishes: InventoryReserved.v1 or InventoryReservationFailed.v1

Payment Service
    consumes: InventoryReserved.v1
    publishes: PaymentCompleted.v1 or PaymentFailed.v1

Order Service
    consumes: PaymentCompleted.v1 or PaymentFailed.v1
    publishes: OrderConfirmed.v1 or OrderCancelled.v1

Notification Service
    consumes: OrderConfirmed.v1
    sends email
```

## 15.3 Service Bus topology

```text
Topic: orders.events
    Subscription: inventory-service
    Subscription: payment-service
    Subscription: notification-service
    Subscription: reporting-service

Topic: inventory.events
    Subscription: order-service
    Subscription: payment-service

Topic: payments.events
    Subscription: order-service
    Subscription: notification-service
```

## 15.4 Message metadata

Every message should include:

```text
MessageId
Subject
SessionId
CorrelationId
CausationId
EventType
EventVersion
Source
ContentType
```

Example:

```csharp
message.MessageId = eventId.ToString();
message.Subject = $"order/{orderId}";
message.SessionId = orderId.ToString();
message.ApplicationProperties["eventType"] = "OrderCreated.v1";
message.ApplicationProperties["correlationId"] = correlationId;
```

## 15.5 Ordering

If events for the same order must be processed in order, use Service Bus sessions.

Set:

```csharp
SessionId = orderId.ToString();
```

Then use session-aware processor.

Important:

- Sessions guarantee order per session ID
- Sessions reduce throughput compared to non-session entities
- Use sessions only when ordering per aggregate is required

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

In microservices, you cannot usually use one distributed transaction across services.

Avoid two-phase commit across services.

Use eventual consistency.

## 16.1 Local transaction

Inside one service:

```text
Save business data
Save outbox message
Commit local database transaction
```

This ensures the event is stored even if publishing fails.

## 16.2 Cross-service consistency

Across services:

```text
Order Service saves order and publishes OrderCreated
Inventory Service consumes event and updates inventory
Payment Service consumes event and processes payment
```

If something fails, use compensation.

Example:

```text
Payment failed
    -> Cancel order
    -> Release inventory
    -> Notify customer
```

## 16.3 Idempotency is mandatory

Every consumer must handle duplicate messages.

Use:

```text
MessageId
Business key
Inbox table
```

Example:

```sql
CREATE TABLE InboxMessages
(
    MessageId NVARCHAR(100) PRIMARY KEY,
    ProcessedAtUtc DATETIME2 NOT NULL
);
```

Before processing:

```text
If MessageId already processed:
    complete message
Else:
    process
    insert MessageId
    save transaction
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

The Transactional Outbox pattern solves this problem:

```text
Business data saved successfully
But event publish fails
```

or

```text
Event published successfully
But database save fails
```

## 17.1 How it works

```text
1. Start database transaction
2. Save business entity
3. Save integration event into Outbox table
4. Commit transaction
5. Background publisher reads Outbox table
6. Publisher sends event to Service Bus
7. Publisher marks Outbox message as sent
```

## 17.2 Outbox table

```sql
CREATE TABLE OutboxMessages
(
    Id UNIQUEIDENTIFIER PRIMARY KEY,
    EventType NVARCHAR(200) NOT NULL,
    Payload NVARCHAR(MAX) NOT NULL,
    OccurredAtUtc DATETIME2 NOT NULL,
    ProcessedAtUtc DATETIME2 NULL,
    RetryCount INT NOT NULL DEFAULT 0,
    Error NVARCHAR(MAX) NULL,
    CorrelationId NVARCHAR(100) NULL,
    Subject NVARCHAR(200) NULL,
    SessionId NVARCHAR(100) NULL
);
```

Add index:

```sql
CREATE INDEX IX_OutboxMessages_ProcessedAtUtc
ON OutboxMessages (ProcessedAtUtc);
```

## 17.3 Outbox message entity

```csharp
public sealed class OutboxMessage
{
    public Guid Id { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string Payload { get; set; } = string.Empty;
    public DateTime OccurredAtUtc { get; set; }
    public DateTime? ProcessedAtUtc { get; set; }
    public int RetryCount { get; set; }
    public string? Error { get; set; }
    public string? CorrelationId { get; set; }
    public string? Subject { get; set; }
    public string? SessionId { get; set; }
}
```

## 17.4 Save event in same transaction

```csharp
await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

dbContext.Orders.Add(order);

var integrationEvent = new OrderCreatedIntegrationEvent(
    order.Id,
    order.CustomerId,
    order.TotalAmount,
    order.Currency,
    order.Items.Select(x => new OrderItemDto(x.ProductId, x.Quantity, x.UnitPrice)).ToList());

var outboxMessage = new OutboxMessage
{
    Id = Guid.NewGuid(),
    EventType = "OrderCreated.v1",
    Payload = JsonSerializer.Serialize(integrationEvent),
    OccurredAtUtc = DateTime.UtcNow,
    CorrelationId = correlationId,
    Subject = $"order/{order.Id}",
    SessionId = order.Id.ToString()
};

dbContext.OutboxMessages.Add(outboxMessage);

await dbContext.SaveChangesAsync(cancellationToken);
await transaction.CommitAsync(cancellationToken);
```

## 17.5 Background publisher

The publisher polls Outbox.

```csharp
public sealed class OutboxProcessor : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<OutboxProcessor> _logger;

    public OutboxProcessor(
        IServiceScopeFactory scopeFactory,
        ILogger<OutboxProcessor> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();

                var dbContext = scope.ServiceProvider.GetRequiredService<OrderDbContext>();
                var publisher = scope.ServiceProvider.GetRequiredService<ServiceBusSender>();

                var messages = await dbContext.OutboxMessages
                    .Where(x => x.ProcessedAtUtc == null)
                    .OrderBy(x => x.OccurredAtUtc)
                    .Take(20)
                    .ToListAsync(stoppingToken);

                foreach (var message in messages)
                {
                    var serviceBusMessage = new ServiceBusMessage(message.Payload)
                    {
                        MessageId = message.Id.ToString(),
                        ContentType = "application/json",
                        Subject = message.Subject,
                        SessionId = message.SessionId,
                        ApplicationProperties =
                        {
                            ["eventType"] = message.EventType,
                            ["correlationId"] = message.CorrelationId
                        }
                    };

                    await publisher.SendMessageAsync(serviceBusMessage, stoppingToken);

                    message.ProcessedAtUtc = DateTime.UtcNow;
                }

                await dbContext.SaveChangesAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error while processing outbox messages.");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }
}
```

## 17.6 Outbox guarantees

The outbox gives:

```text
At-least-once publishing
```

Therefore consumers must be idempotent.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

The Inbox pattern prevents duplicate processing.

## 18.1 Inbox table

```sql
CREATE TABLE InboxMessages
(
    MessageId NVARCHAR(100) PRIMARY KEY,
    EventType NVARCHAR(200) NOT NULL,
    ProcessedAtUtc DATETIME2 NOT NULL,
    PayloadHash NVARCHAR(100) NULL
);
```

## 18.2 Consumer logic

```csharp
public async Task ProcessMessageAsync(ServiceBusReceivedMessage message, CancellationToken cancellationToken)
{
    var messageId = message.MessageId;

    await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

    var alreadyProcessed = await dbContext.InboxMessages
        .AnyAsync(x => x.MessageId == messageId, cancellationToken);

    if (alreadyProcessed)
    {
        await transaction.CommitAsync(cancellationToken);
        return;
    }

    var domainAction = Deserialize(message.Body);

    // Perform business logic

    dbContext.InboxMessages.Add(new InboxMessage
    {
        MessageId = messageId,
        EventType = message.ApplicationProperties["eventType"]?.ToString() ?? string.Empty,
        ProcessedAtUtc = DateTime.UtcNow
    });

    await dbContext.SaveChangesAsync(cancellationToken);
    await transaction.CommitAsync(cancellationToken);
}
```

## 18.3 Use business idempotency when possible

MessageId may change in some scenarios.

Prefer business keys when available.

Example:

```text
PaymentId
OrderId
ReservationId
```

Use:

```text
IdempotencyKey = OrderId + EventType + OperationVersion
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

For complex flows, use a saga or process manager.

## 19.1 Example Order Saga

```text
OrderCreated
    -> Reserve inventory
    -> Process payment
    -> Confirm order
```

If payment fails:

```text
PaymentFailed
    -> Release inventory
    -> Cancel order
    -> Notify customer
```

## 19.2 Saga state

Store saga state in a database.

Example:

```sql
CREATE TABLE OrderSagas
(
    OrderId UNIQUEIDENTIFIER PRIMARY KEY,
    Status NVARCHAR(50) NOT NULL,
    InventoryReserved BIT NOT NULL,
    PaymentProcessed BIT NOT NULL,
    UpdatedAtUtc DATETIME2 NOT NULL,
    RetryCount INT NOT NULL DEFAULT 0
);
```

## 19.3 Saga statuses

```text
Started
InventoryReserved
PaymentRequested
PaymentCompleted
Completed
Cancelled
Compensating
Compensated
Failed
```

## 19.4 Compensation

Compensation is an action that undoes a previous step.

Examples:

| Step | Compensation |
|---|---|
| Reserve inventory | Release inventory |
| Capture payment | Refund payment |
| Create shipment | Cancel shipment |
| Send notification | Send correction notification |

## 19.5 When to use saga

Use saga when:

- Process has multiple steps
- Steps can fail independently
- Business requires compensation
- You need visibility into long-running flow

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Azure Service Bus is the recommended messaging service for enterprise microservice communication.

## 20.1 Core concepts

### Queue

```text
Producer -> Queue -> Competing consumers
```

### Topic

```text
Producer -> Topic -> Multiple subscriptions
```

### Subscription

Each subscription receives a copy of the message.

### Dead-letter queue

Stores messages that cannot be processed.

### Sessions

Enable FIFO ordering per session ID.

## 20.2 Namespace design

Example:

```text
sb-orders-prod-weu.servicebus.windows.net
```

Naming:

```text
sb-{app}-{env}-{region}
```

Example:

```text
sb-ecommerce-prod-weu
```

## 20.3 Topics and subscriptions

Example:

```text
Topic: orders.events

Subscriptions:
    inventory-service
    payment-service
    notification-service
    reporting-service
```

Each subscription can have filters.

Example filter:

```text
eventType = 'OrderCreated.v1'
```

## 20.4 Use managed identity

Avoid connection strings if possible.

Use:

```csharp
var client = new ServiceBusClient(
    "sb-ecommerce-prod-weu.servicebus.windows.net",
    new DefaultAzureCredential(),
    new ServiceBusClientOptions
    {
        RetryOptions = new ServiceBusRetryOptions
        {
            Mode = ServiceBusRetryMode.Exponential,
            MaxRetries = 5,
            Delay = TimeSpan.FromSeconds(1),
            MaxDelay = TimeSpan.FromSeconds(10)
        }
    });
```

## 20.5 Register Service Bus client

```csharp
builder.Services.AddSingleton(sp =>
{
    var configuration = sp.GetRequiredService<IConfiguration>();

    var serviceBusNamespace = configuration["ServiceBus:Namespace"]
        ?? throw new InvalidOperationException("ServiceBus:Namespace is missing.");

    return new ServiceBusClient(
        serviceBusNamespace,
        new DefaultAzureCredential(),
        new ServiceBusClientOptions
        {
            RetryOptions = new ServiceBusRetryOptions
            {
                Mode = ServiceBusRetryMode.Exponential,
                MaxRetries = 5,
                Delay = TimeSpan.FromSeconds(1),
                MaxDelay = TimeSpan.FromSeconds(10)
            }
        });
});

builder.Services.AddSingleton(sp =>
{
    var client = sp.GetRequiredService<ServiceBusClient>();
    return client.CreateSender("orders.events");
});
```

## 20.6 Service Bus consumer worker

```csharp
public sealed class OrderEventConsumer : BackgroundService
{
    private readonly ServiceBusClient _client;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<OrderEventConsumer> _logger;
    private ServiceBusProcessor? _processor;

    public OrderEventConsumer(
        ServiceBusClient client,
        IServiceScopeFactory scopeFactory,
        ILogger<OrderEventConsumer> logger)
    {
        _client = client;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _processor = _client.CreateProcessor(
            "orders.events",
            "inventory-service",
            new ServiceBusProcessorOptions
            {
                AutoCompleteMessages = false,
                MaxConcurrentCalls = 10,
                PrefetchCount = 20,
                ReceiveMode = ServiceBusReceiveMode.PeekLock,
                MaxAutoLockRenewalDuration = TimeSpan.FromMinutes(5)
            });

        _processor.ProcessMessageAsync += HandleMessageAsync;
        _processor.ProcessErrorAsync += HandleErrorAsync;

        await _processor.StartProcessingAsync(stoppingToken);
    }

    private async Task HandleMessageAsync(ProcessMessageEventArgs args)
    {
        using var scope = _scopeFactory.CreateScope();

        try
        {
            var handler = scope.ServiceProvider.GetRequiredService<IOrderCreatedEventHandler>();

            var body = args.Message.Body.ToString();

            await handler.HandleAsync(body, args.Message.MessageId, args.CancellationToken);

            await args.CompleteMessageAsync(args.Message, args.CancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process Service Bus message.");

            await args.AbandonMessageAsync(args.Message, cancellationToken: args.CancellationToken);
        }
    }

    private Task HandleErrorAsync(ProcessErrorEventArgs args)
    {
        _logger.LogError(
            args.Exception,
            "Service Bus error. Source: {ErrorSource}",
            args.ErrorSource);

        return Task.CompletedTask;
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        if (_processor is not null)
        {
            await _processor.StopProcessingAsync(cancellationToken);
            await _processor.DisposeAsync();
        }

        await base.StopAsync(cancellationToken);
    }
}
```

## 20.7 Important Service Bus settings

| Setting | Recommendation |
|---|---|
| `MaxConcurrentCalls` | Tune based on CPU, DB capacity, latency |
| `PrefetchCount` | Use small to moderate prefetch, test carefully |
| `MaxDeliveryCount` | Set low enough to move poison messages to DLQ |
| `LockDuration` | Increase if processing takes longer |
| `MaxAutoLockRenewalDuration` | Use for long-running processing |
| Duplicate detection | Enable when possible |
| Dead-lettering | Always monitor |
| Sessions | Use only when ordering per key is required |

## 20.8 Dead-letter queue

Every Service Bus queue or subscription has a dead-letter queue.

Common reasons:

```text
MaxDeliveryCount exceeded
Message expired
Filter evaluation failed
Processing failed repeatedly
```

You must create a dead-letter consumer or alert.

Example alert:

```text
DeadLetterCount > 0 for more than 5 minutes
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use Event Hubs for high-scale streaming.

## 21.1 Use cases

- Telemetry
- IoT events
- Clickstream
- Log ingestion
- Metrics
- Change data capture streams

## 21.2 Event Hubs concepts

```text
Event Hub
    Partition 0
    Partition 1
    Partition 2
    Partition 3
```

Producers send events using a partition key.

Consumers read using consumer groups and checkpoints.

## 21.3 Partition key

Use a stable business key.

Example:

```text
customerId
deviceId
orderId
```

Partition count determines maximum parallelism.

## 21.4 Checkpointing

Use Blob Storage for checkpoints.

```csharp
var processor = new EventProcessorClient(
    blobContainerClient,
    EventHubConsumerClient.DefaultConsumerGroupName,
    eventHubClient);
```

Checkpoint regularly but not too frequently.

## 21.5 Event Hubs vs Service Bus

| Requirement | Service Bus | Event Hubs |
|---|---|---|
| Business messaging | Yes | Limited |
| Dead-letter queue | Yes | Limited |
| Sessions/ordering per key | Yes | Partition ordering |
| High throughput streaming | Moderate | Excellent |
| Replay | Limited | Yes with retention |
| Transactions | Yes | Limited |

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use Event Grid for event routing and Azure resource events.

## 22.1 Use cases

- Blob created events
- Resource group events
- Custom application events
- Serverless reaction to changes
- Routing events to Functions, Service Bus, Event Hubs, Webhooks

## 22.2 CloudEvents

Event Grid supports CloudEvents.

Example:

```json
{
  "id": "123",
  "source": "order-service",
  "type": "OrderCreated.v1",
  "subject": "order/123",
  "time": "2026-08-05T10:00:00Z",
  "data": {}
}
```

## 22.3 Filtering

Event Grid supports:

```text
Subject begins with
Subject ends with
Number in
String contains
Event type
```

Example:

```text
subject begins with "orders/"
eventType = "OrderCreated.v1"
```

## 22.4 Dead-letter

Event Grid can send failed events to Blob Storage.

Use this for debugging and replay.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 23.1 Azure SQL Database

Use when:

- Data is relational
- Transactions are important
- Reporting is needed
- Team knows SQL Server

Best practices:

- Use separate databases per microservice
- Use contained database users
- Use managed identity authentication
- Use private endpoints
- Enable automatic tuning if appropriate
- Monitor DTU/vCore/CPU
- Use indexes carefully
- Use read replicas if needed

EF Core example:

```csharp
services.AddDbContext<OrderDbContext>(options =>
{
    options.UseSqlServer(connectionString, sql =>
    {
        sql.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(10),
            errorNumbersToAdd: null);
    });
});
```

## 23.2 Azure Database for PostgreSQL Flexible Server

Use when:

- You prefer PostgreSQL
- You need extensions
- You want open-source compatibility

Best practices:

- Use zone-redundant high availability for production
- Use private endpoints
- Use managed identity where possible
- Monitor connection count
- Use PgBouncer if connection churn is high

## 23.3 Azure Cosmos DB

Use when:

- Low latency is critical
- Global distribution is needed
- Schema is flexible
- You need high horizontal scale

Common APIs:

- NoSQL
- MongoDB
- Cassandra
- Gremlin
- Table

### Partition key design

Partition key is critical.

Good examples:

```text
customerId
tenantId
orderId
```

Bad examples:

```text
random GUID
timestamp only
```

Avoid hot partitions.

### When to use Cosmos DB

Use Cosmos DB if:

- You need single-digit millisecond reads
- You need multi-region writes or reads
- You have high scale NoSQL workloads

Do not use Cosmos DB just because it is popular if your data is strongly relational.

## 23.4 Azure Cache for Redis

Use Redis for:

- Cache
- Session
- Rate limiting
- Distributed locks
- Leaderboards
- Temporary state

Example cache key:

```text
product:{productId}:v1
```

Use TTL:

```csharp
await cache.SetAsync(
    key,
    value,
    new DistributedCacheEntryOptions
    {
        AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10)
    });
```

Important:

- Cache invalidation is hard
- Do not cache data that must always be fresh unless you have a strategy
- Use versioned cache keys

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Never store secrets in:

- Source code
- appsettings.json in repository
- environment variables in plain text if avoidable
- container images
- deployment scripts

Use Azure Key Vault.

## 24.1 What to store in Key Vault

Store:

- Connection strings
- Client secrets
- API keys
- Certificates
- Encryption keys
- SAS keys if needed

Prefer managed identity over secrets whenever possible.

## 24.2 Configuration priority

Recommended order:

```text
appsettings.json
appsettings.{Environment}.json
User secrets for local development
Azure App Configuration
Environment variables
Azure Key Vault
```

For secrets, Key Vault should override normal configuration.

## 24.3 Add Key Vault in ASP.NET Core

```csharp
builder.Configuration.AddAzureKeyVault(
    new Uri(builder.Configuration["KeyVault:Endpoint"]!),
    new DefaultAzureCredential());
```

Example appsettings:

```json
{
  "KeyVault": {
    "Endpoint": "https://kv-ecommerce-prod-weu.vault.azure.net/"
  }
}
```

## 24.4 Secret naming

Use double dash or colon-compatible names depending on hosting.

For .NET configuration:

```text
ConnectionStrings--OrdersDatabase
```

Key Vault secret names cannot use colon, so use double dash.

Example:

```text
ConnectionStrings--OrdersDatabase
```

## 24.5 Use managed identity roles

Assign managed identity:

```text
Key Vault Secrets User
```

Do not give excessive permissions.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Azure App Configuration centralizes settings.

Use it for:

- Environment-specific settings
- Feature flags
- Non-secret configuration
- Dynamic configuration
- Key Vault references

## 25.1 Example settings

```text
OrderService:MaxRetryCount = 5
InventoryService:ReservationTimeoutMinutes = 10
PaymentService:SupportedCurrencies = USD,EUR,GBP
```

## 25.2 Feature flags

Use feature flags to deploy safely.

Examples:

```text
EnableNewPricingEngine
EnableAsyncInventoryReservation
EnableEnhancedOrderNotifications
```

Use Microsoft.FeatureManagement:

```csharp
builder.Services.AddFeatureManagement();
```

Example:

```csharp
if (featureManager.IsEnabledAsync("EnableNewPricingEngine").Result)
{
    // New logic
}
else
{
    // Old logic
}
```

## 25.3 Configuration refresh

Use refreshable configuration for App Configuration.

This allows changing settings without redeploying.

But be careful:

- Not all settings can change safely at runtime
- Connection strings usually require restart
- Feature flags are good for runtime changes

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Security must be built into the architecture.

## 26.1 Authentication

Use Microsoft Entra ID for:

- User authentication
- Application authentication
- Service-to-service authentication
- API protection

Common flows:

- OpenID Connect for web apps
- OAuth 2.0 authorization code flow with PKCE for SPA/mobile
- Client credentials flow for service-to-service
- On-behalf-of flow if needed

## 26.2 JWT validation

For APIs:

```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration, "AzureAd");
```

Validate:

```text
issuer
audience
scope
roles
lifetime
signature
```

## 26.3 Authorization

Use policies.

Example:

```csharp
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("OrderWriter", policy =>
        policy.RequireClaim("scope", "orders.write"));
});
```

Controller:

```csharp
[Authorize(Policy = "OrderWriter")]
[HttpPost]
public async Task<ActionResult<OrderDto>> Create(...)
```

## 26.4 Managed Identity

Use Managed Identity for Azure service access.

Benefits:

- No secrets
- Automatic rotation
- RBAC integration
- Better auditability

Use managed identity for:

- Azure SQL
- Azure Service Bus
- Azure Storage
- Key Vault
- App Configuration
- Event Hubs
- Event Grid
- Container Registry

## 26.5 Least privilege RBAC

Assign only required roles.

Examples:

| Service | Role |
|---|---|
| Service Bus publisher | Azure Service Bus Data Sender |
| Service Bus consumer | Azure Service Bus Data Receiver |
| Key Vault reader | Key Vault Secrets User |
| App Configuration reader | App Configuration Data Reader |
| Container Registry pull | AcrPull |
| Monitoring | Monitoring Metrics Publisher |

## 26.6 Encryption

Use:

- TLS 1.2 or higher in transit
- Azure storage encryption at rest
- SQL Transparent Data Encryption
- Cosmos DB encryption at rest
- Customer-managed keys if required
- Double encryption where supported

## 26.7 API security

Apply:

- Rate limiting
- Throttling
- Input validation
- CORS restrictions
- WAF
- JWT validation
- IP restrictions if needed
- Request size limits
- Timeouts
- Anti-replay where needed

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use private networking for production.

## 27.1 Recommended network design

```text
Virtual Network
    subnet-app
    subnet-data
    subnet-messaging
    subnet-private-endpoints
```

## 27.2 Private Endpoints

Use Private Endpoints for:

- Azure SQL
- PostgreSQL
- Key Vault
- Storage
- Service Bus
- Event Hubs
- Event Grid
- Cosmos DB
- Container Registry
- App Configuration

This disables public access and uses private IP.

## 27.3 Disable public network access

For PaaS services:

```text
Public network access = Disabled
or
Public network access = Enabled only from selected networks
```

Prefer disabled with Private Endpoints.

## 27.4 DNS

Private Endpoints require private DNS zones.

Examples:

```text
privatelink.database.windows.net
privatelink.servicebus.windows.net
privatelink.vaultcore.azure.net
privatelink.blob.core.windows.net
```

## 27.5 Ingress and load balancing

Use:

- Azure Front Door for global external entry
- Application Gateway for regional WAF and L7 routing
- API Management for API governance
- Internal load balancer for internal APIs
- Container Apps ingress or AKS ingress for service exposure

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Production systems must be observable.

## 28.1 Use OpenTelemetry

Use OpenTelemetry for:

- Traces
- Metrics
- Logs

Azure Monitor supports OpenTelemetry.

Example:

```csharp
builder.Services.AddOpenTelemetry()
    .WithTracing(tracing =>
    {
        tracing
            .AddAspNetCoreInstrumentation()
            .AddHttpClientInstrumentation()
            .AddAzureMonitorTraceExporter();
    })
    .WithMetrics(metrics =>
    {
        metrics
            .AddAspNetCoreInstrumentation()
            .AddHttpClientInstrumentation()
            .AddAzureMonitorMetricExporter();
    });
```

## 28.2 Structured logging

Use `ILogger`.

Good:

```csharp
_logger.LogInformation(
    "Order {OrderId} created for customer {CustomerId}",
    orderId,
    customerId);
```

Bad:

```csharp
_logger.LogInformation($"Order {orderId} created");
```

Use structured properties.

## 28.3 Correlation ID

Generate or accept correlation ID at API entry.

Example middleware:

```csharp
app.Use(async (context, next) =>
{
    var correlationId = context.Request.Headers["X-Correlation-Id"].FirstOrDefault()
                        ?? Guid.NewGuid().ToString();

    context.Items["CorrelationId"] = correlationId;

    using (_logger.BeginScope(new Dictionary<string, object>
    {
        ["CorrelationId"] = correlationId
    }))
    {
        await next();
    }
});
```

Pass correlation ID to Service Bus:

```csharp
message.ApplicationProperties["correlationId"] = correlationId;
```

## 28.4 Distributed tracing

Use W3C trace context.

Headers:

```text
traceparent
tracestate
```

Azure SDKs and ASP.NET Core support tracing.

## 28.5 Metrics to monitor

### API metrics

```text
Request rate
Latency p50, p95, p99
Error rate
Dependency duration
Dependency failure rate
Throttling count
```

### Service Bus metrics

```text
Active message count
Dead-letter message count
Incoming messages
Outgoing messages
Server errors
Listener latency
```

### Database metrics

```text
CPU
DTU
Connections
Query duration
Deadlocks
Blocking
Failed logins
```

### Redis metrics

```text
Cache hit ratio
Cache miss ratio
Latency
Evicted keys
Memory usage
```

## 28.6 Alerts

Create alerts for:

```text
API error rate > threshold
p99 latency > threshold
Dead-letter count > 0
Queue length increasing
Database CPU high
Failed dependency calls
Pod/container restarts
Health check failures
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Distributed systems fail. Design for it.

## 29.1 Use Polly / Microsoft.Extensions.Http.Resilience

For HTTP clients:

```csharp
builder.Services.AddHttpClient("InventoryApi")
    .AddStandardResilienceHandler(options =>
    {
        options.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(10);
        options.AttemptTimeout.Timeout = TimeSpan.FromSeconds(3);
        options.Retry.MaxRetryAttempts = 3;
    });
```

## 29.2 Timeout

Always set timeouts.

Example:

```csharp
httpClient.Timeout = TimeSpan.FromSeconds(10);
```

Do not leave infinite timeouts.

## 29.3 Retry

Retry only idempotent operations.

Safe to retry:

```text
GET
PUT
DELETE if idempotent
POST with idempotency key
```

Unsafe:

```text
POST without idempotency key
```

Use exponential backoff:

```text
1s
2s
4s
8s
```

Add jitter.

## 29.4 Circuit breaker

Stop calling a failing dependency temporarily.

States:

```text
Closed
Open
HalfOpen
```

Use circuit breaker for:

- External APIs
- Databases
- Messaging dependencies
- Downstream services

## 29.5 Bulkhead

Limit concurrent calls.

Example:

```text
Max parallel calls to Payment API = 20
```

Prevents one dependency from consuming all resources.

## 29.6 Graceful degradation

If a dependency fails, return partial data when possible.

Example:

```text
Product page loads product details
Recommendations fail
Page still loads product details
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use an API gateway for external traffic.

## 30.1 Azure API Management

Use Azure API Management for:

- Authentication
- Authorization
- Rate limiting
- Throttling
- Caching
- Request validation
- Transformation
- API versioning
- Developer portal
- Analytics

## 30.2 API Management policies

Example use cases:

```text
Validate JWT
Check subscription key
Limit requests per user
Transform request/response
Cache response
Retry backend
```

## 30.3 Do not put business logic in gateway

Gateway should handle cross-cutting concerns.

Business logic belongs in microservices.

Bad:

```text
API Management calculates order total
```

Good:

```text
Order Service calculates order total
```

## 30.4 Backend for Frontend

If you have web, mobile, and partner clients, consider BFF pattern.

```text
Web BFF
Mobile BFF
Partner API
```

Each BFF adapts APIs for a client type.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 31.1 Azure App Service

Best for:

- Simple APIs
- Small teams
- Fast deployment
- Minimal infrastructure management

Limitations:

- Less flexible for complex microservice environments
- Less control over networking and scaling compared to Kubernetes

## 31.2 Azure Container Apps

Best default for many microservice systems.

Features:

- Containers
- HTTP ingress
- Internal services
- Autoscaling
- KEDA-based scaling
- Secrets
- Managed environment
- Dapr support
- Revisions and traffic splitting

Recommended for:

- Microservices
- Workers
- Event consumers
- Internal APIs

## 31.3 Azure Kubernetes Service

Best for:

- Advanced platform engineering
- High-density workloads
- Custom networking
- Complex multi-service environments
- Existing Kubernetes investment

Requires more operational maturity.

## 31.4 Azure Functions

Best for:

- Event-driven triggers
- Short-lived processing
- Serverless scale
- Simple integration logic

Can be used for:

- Service Bus triggers
- Event Hub triggers
- Blob triggers
- Timer functions
- Durable Functions workflows

## 31.5 Recommended hosting pattern

For a microservice system:

```text
APIs -> Azure Container Apps
Workers -> Azure Container Apps or Azure Functions
Scheduled jobs -> Azure Functions Timer or Container Apps jobs
Event processors -> Azure Functions or Container Apps workers
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use automated deployment.

## 32.1 Source control structure

```text
src/
tests/
infra/
docs/
.github/workflows/
```

or

```text
src/
tests/
infra/
docs/
azure-pipelines/
```

## 32.2 CI pipeline steps

```text
1. Restore
2. Build
3. Unit tests
4. Integration tests
5. Code coverage
6. Static analysis
7. Docker build
8. Docker push
9. Infrastructure validation
10. Deploy to dev
11. Smoke tests
12. Deploy to staging
13. Approval
14. Deploy to production
```

## 32.3 Dockerfile example

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY . .
RUN dotnet restore OrderService.sln
RUN dotnet publish src/OrderService.Api/OrderService.Api.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app .
ENTRYPOINT ["dotnet", "OrderService.Api.dll"]
```

## 32.4 Infrastructure as Code

Use:

- Bicep
- Terraform

Recommended Azure resources:

```text
Resource group
Virtual network
Subnets
Private DNS zones
Private endpoints
Key Vault
App Configuration
Container Registry
Log Analytics workspace
Application Insights
Container Apps environment
Service Bus namespace
Topics
Subscriptions
SQL server
Databases
Redis cache
Storage account
Front Door
API Management
```

## 32.5 Environment strategy

Use environments:

```text
dev
test
staging
production
```

Each environment should have:

- Separate resource group
- Separate Key Vault
- Separate App Configuration
- Separate databases
- Separate messaging namespaces
- Separate monitoring workspace if needed

## 32.6 Naming convention

Example:

```text
rg-{app}-{env}-{region}
sb-{app}-{env}-{region}
kv-{app}-{env}-{region}
acr{app}{env}{region}
sql-{app}-{env}-{region}
aca-{app}-{env}-{region}
ai-{app}-{env}-{region}
```

Example:

```text
rg-ecommerce-prod-weu
sb-ecommerce-prod-weu
kv-ecommerce-prod-weu
sql-ecommerce-prod-weu
aca-ecommerce-prod-weu
```

## 32.7 Database migrations

Use EF Core migrations.

Recommended:

```text
Apply migrations in deployment pipeline
or
Run migration job before deployment
```

Important:

- Make migrations backward compatible
- Use expand/contract pattern
- Do not break old version while deploying

Example expand/contract:

```text
1. Add column
2. Deploy new code
3. Backfill data
4. Use new column
5. Remove old column later
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use multiple testing levels.

## 33.1 Unit tests

Test:

- Domain logic
- Application handlers
- Validators
- Mappers
- Pure functions

Do not unit test:

- EF Core queries directly unless in-memory acceptable
- Azure SDKs
- HTTP framework internals

## 33.2 Integration tests

Test:

- API endpoints
- Database access
- Service Bus publishing
- Message consumption
- Configuration loading

Use:

- Testcontainers
- Azurite
- Local SQL
- Service Bus emulator if available
- WebApplicationFactory

## 33.3 Contract tests

Test message and API contracts.

Use:

- Pact
- Contract files
- Schema validation
- AsyncAPI tests

Ensure:

- Producer does not break consumers
- Consumer can handle expected schema
- Version changes are compatible

## 33.4 End-to-end tests

Test full flow:

```text
Create order
Publish event
Inventory processes
Payment processes
Order confirmed
Notification sent
```

Run in staging environment.

## 33.5 Load tests

Use:

- k6
- JMeter
- Locust

Test:

- API throughput
- Database performance
- Queue processing speed
- Service Bus consumer concurrency
- Redis latency
- Downstream API limits

## 33.6 Chaos testing

Simulate:

- Network delay
- Dependency failure
- Database timeout
- Message poison
- Pod restart
- CPU pressure

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 34.1 Scale independently

Each microservice should scale independently.

Example:

```text
Order API needs 5 replicas
Payment worker needs 20 replicas
Notification worker needs 2 replicas
```

## 34.2 Autoscaling

Scale based on:

```text
CPU
Memory
HTTP request queue
Service Bus queue length
Event Hub lag
Custom metrics
```

Container Apps and AKS with KEDA can scale on Service Bus queue length.

Example KEDA concept:

```text
Scale payment-worker when queue length > 100
```

## 34.3 Connection pooling

Use connection pooling for databases.

EF Core and ADO.NET pool connections by default.

Do not open and close connections manually unnecessarily.

## 34.4 Use async correctly

Use:

```csharp
await repository.GetByIdAsync(id, cancellationToken);
```

Do not block:

```csharp
repository.GetByIdAsync(id).Result
```

Avoid:

```text
.Result
.Wait()
Thread.Sleep in async code
```

## 34.5 Use AsNoTracking for read queries

```csharp
var orders = await dbContext.Orders
    .AsNoTracking()
    .ToListAsync(cancellationToken);
```

## 34.6 Avoid over-fetching

Use projections.

```csharp
.Select(x => new OrderSummaryDto
{
    OrderId = x.Id,
    Status = x.Status
})
```

## 34.7 Use indexes

Create indexes for:

- Foreign keys
- Filtering columns
- Sorting columns
- Query predicates
- Partition keys in Cosmos DB

## 34.8 Use read models

For complex queries, create materialized read models.

Example:

```text
Write model: Order relational tables
Read model: OrderSummary in Cosmos DB or SQL view
```

Update read model from events.

## 34.9 Use caching

Cache stable data:

- Product catalog
- Configuration
- Customer profile
- Feature flags

Do not cache highly volatile data without invalidation strategy.

## 34.10 Use background processing

Do not make API request wait for slow operations.

Example:

```text
API creates order quickly
Heavy processing happens via events
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 35.1 Keep messages small

Prefer:

```text
IDs
Business keys
Minimal state
```

Avoid:

```text
Full entity graph
Large binaries
Sensitive data
```

## 35.2 Use Claim Check for large data

Store large data in Blob Storage.

Send URI in message.

## 35.3 Use message versioning

```text
OrderCreated.v1
OrderCreated.v2
```

## 35.4 Use idempotent consumers

Always.

## 35.5 Use dead-letter queues

Monitor them.

Do not ignore dead-letter messages.

## 35.6 Use retries carefully

Retries should be finite.

After retries, move to dead-letter.

## 35.7 Do not rely on exactly-once

Design for:

```text
At-least-once delivery
Idempotent processing
```

This is safer.

## 35.8 Preserve trace context

Pass:

```text
traceparent
correlationId
causationId
```

## 35.9 Avoid sensitive data in messages

Do not put:

```text
Passwords
Credit card numbers
Secrets
Personal sensitive data unless required and protected
```

If required:

- Encrypt payload
- Minimize data
- Follow compliance rules

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 36.1 One database per service

Avoid cross-service joins.

If you need data from another service:

```text
Call API
or
Subscribe to events and build local read model
```

## 36.2 Do not share tables

Sharing tables creates coupling.

Avoid:

```text
Order Service reads Payment table directly
```

Use events or API.

## 36.3 Use transactions locally

Inside a microservice, use ACID transactions.

Example:

```text
Save order
Save order items
Save outbox message
```

All in one transaction.

## 36.4 Use optimistic concurrency

Use row version or concurrency token.

Example:

```csharp
builder.Property(x => x.RowVersion).IsRowVersion();
```

Handle:

```csharp
DbUpdateConcurrencyException
```

## 36.5 Use soft delete carefully

Soft delete can simplify audit but complicates queries.

If used:

```text
IsDeleted bool
DeletedAtUtc DateTime?
```

Use global query filters:

```csharp
builder.HasQueryFilter(x => !x.IsDeleted);
```

## 36.6 Use UTC time

Store:

```text
DateTime.UtcNow
```

Avoid local time in database.

## 36.7 Use decimal for money

```csharp
decimal TotalAmount
```

Do not use float/double for money.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 37.1 Classify errors

### Transient errors

Retry.

Examples:

- Network timeout
- SQL transient fault
- Service Bus throttling
- HTTP 429
- HTTP 503

### Permanent errors

Do not retry forever.

Examples:

- Invalid message format
- Missing required field
- Business rule violation
- Unknown entity

## 37.2 Retry transient errors

Use Polly or built-in resilience.

## 37.3 Dead-letter permanent errors

Move message to DLQ.

Log:

```text
MessageId
EventType
Payload
Error
StackTrace
Timestamp
```

## 37.4 Poison message handling

For messages that repeatedly fail:

```text
Move to dead-letter queue
Store in poison message table
Alert operations team
Provide admin API to inspect/replay
```

## 37.5 Do not lose messages

Use:

```text
PeekLock
Manual complete
DLQ
```

Do not use `ReceiveAndDelete` unless you accept message loss.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 38.1 API versioning

Use URL versioning or header versioning.

Example:

```text
/api/v1/orders
/api/v2/orders
```

URL versioning is simple and visible.

## 38.2 Event versioning

Use event type version.

```text
OrderCreated.v1
OrderCreated.v2
```

## 38.3 Backward compatibility rules

For events:

```text
Add optional fields = safe
Remove fields = breaking
Rename fields = breaking
Change type = breaking
Change meaning = breaking
```

For APIs:

```text
Add optional request field = usually safe
Remove response field = breaking
Change field type = breaking
Change validation rules = can be breaking
```

## 38.4 Use AsyncAPI

Document events with AsyncAPI.

Include:

- Event name
- Version
- Schema
- Transport
- Headers
- Idempotency
- Ordering
- Ownership

## 38.5 Use OpenAPI

Document HTTP APIs.

Include:

- Endpoints
- DTOs
- Authentication
- Error responses
- Versioning
- Examples

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 39.1 Availability zones

Use zone-redundant services when available.

Examples:

- SQL zone redundant
- PostgreSQL zone redundant HA
- Event Hubs zone redundant
- Service Bus Premium zone redundant
- AKS node pools across zones

## 39.2 Geo-replication

Use when RPO/RTO requires it.

Examples:

- Azure SQL failover groups
- Cosmos DB multi-region
- Storage geo-replication
- Service Bus geo-disaster recovery
- Event Hubs geo-disaster recovery

## 39.3 Backup strategy

Backup:

- Databases
- Storage
- Configuration
- Secrets metadata
- IaC state
- Event schemas
- API contracts

## 39.4 Recovery objectives

Define:

```text
RPO: maximum data loss acceptable
RTO: maximum downtime acceptable
```

Example:

```text
RPO = 5 minutes
RTO = 30 minutes
```

## 39.5 Chaos and failover tests

Test:

```text
Region failover
Database failover
Service Bus failover
Pod failure
Node failure
Dependency outage
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

## 40.1 Choose correct SKU

Do not use Premium SKU if Standard is enough.

Examples:

- Service Bus Standard vs Premium
- Event Hubs Standard vs Premium/Dedicated
- SQL DTU vs vCore
- Redis Basic/Standard/Premium
- API Management Developer/Standard/Premium

## 40.2 Use autoscaling

Scale down during low traffic.

Use:

- Container Apps scale-to-zero
- Functions consumption plan
- AKS cluster autoscaler
- SQL serverless if appropriate

## 40.3 Use caching

Reduce database load and cost.

## 40.4 Use compression

Reduce bandwidth.

## 40.5 Use retention policies

Log Analytics can become expensive.

Set retention:

```text
Hot retention
Cold/archive retention
Delete old logs
```

## 40.6 Monitor cost by service

Use Azure Cost Management.

Tag resources:

```text
environment
application
team
cost-center
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Avoid these mistakes.

## 41.1 Shared database

Multiple services writing to the same database creates coupling.

## 41.2 Distributed monolith

Services that must be deployed together are not microservices.

## 41.3 Chatty synchronous calls

```text
A calls B
B calls C
C calls D
D calls E
```

This creates latency and fragility.

Prefer async events where possible.

## 41.4 Publishing domain entities as events

Do not expose EF entities.

Use integration contracts.

## 41.5 No idempotency

Duplicate messages will happen.

## 41.6 Infinite retries

This hides failures and blocks queues.

## 41.7 Ignoring dead-letter queues

Dead-letter queues are not optional.

## 41.8 Storing secrets in source code

Never.

## 41.9 No observability

If you cannot trace a request across services, you cannot operate production.

## 41.10 Event sourcing without need

Event sourcing is powerful but complex.

Use it only if:

- Audit is critical
- Replay is required
- Temporal queries are required
- Team understands event sourcing

Otherwise use CRUD + events.

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use this checklist before production.

## Architecture

- [ ] Clean Architecture layers are respected
- [ ] Domain has no infrastructure dependencies
- [ ] Application layer contains use cases
- [ ] Each microservice owns its data
- [ ] No shared database tables
- [ ] Events are versioned
- [ ] APIs are versioned
- [ ] Bounded contexts are clear
- [ ] Service boundaries match business capabilities

## Communication

- [ ] Async events used for decoupling
- [ ] gRPC used for internal high-performance calls where appropriate
- [ ] REST used for public/query APIs where appropriate
- [ ] Messages are small
- [ ] Claim Check used for large payloads
- [ ] Correlation ID is propagated
- [ ] Causation ID is propagated
- [ ] Trace context is propagated

## Messaging

- [ ] Service Bus topics/subscriptions designed
- [ ] Dead-letter queues monitored
- [ ] Idempotent consumers implemented
- [ ] Inbox pattern used
- [ ] Outbox pattern used
- [ ] Message IDs are unique
- [ ] Event schema is documented
- [ ] Retry policy is finite
- [ ] Poison message process exists
- [ ] Ordering requirements are handled

## Data

- [ ] Database indexes reviewed
- [ ] Projections used for queries
- [ ] Pagination implemented
- [ ] Read models used where needed
- [ ] Caching strategy defined
- [ ] Cache invalidation defined
- [ ] Concurrency control implemented
- [ ] UTC timestamps used
- [ ] Decimal used for money
- [ ] Migrations are backward compatible

## Security

- [ ] Managed Identity used
- [ ] Key Vault used for secrets
- [ ] No secrets in code
- [ ] RBAC least privilege applied
- [ ] Private Endpoints used
- [ ] Public access disabled
- [ ] JWT validation configured
- [ ] Authorization policies defined
- [ ] Rate limiting configured
- [ ] WAF configured where needed

## Observability

- [ ] OpenTelemetry configured
- [ ] Application Insights configured
- [ ] Structured logging implemented
- [ ] Distributed tracing implemented
- [ ] Metrics exposed
- [ ] Alerts configured
- [ ] Dashboards created
- [ ] Health checks implemented
- [ ] Dead-letter alerts configured
- [ ] Dependency failure alerts configured

## Resilience

- [ ] Timeouts configured
- [ ] Retries configured
- [ ] Circuit breakers configured
- [ ] Bulkhead limits configured
- [ ] Graceful degradation implemented
- [ ] Health endpoints implemented
- [ ] Graceful shutdown implemented

## DevOps

- [ ] CI pipeline exists
- [ ] CD pipeline exists
- [ ] Infrastructure as Code exists
- [ ] Environments separated
- [ ] Secrets managed per environment
- [ ] Container images scanned
- [ ] Database migration strategy defined
- [ ] Rollback strategy defined
- [ ] Smoke tests automated
- [ ] Release approvals configured

## Testing

- [ ] Unit tests exist
- [ ] Integration tests exist
- [ ] Contract tests exist
- [ ] End-to-end tests exist
- [ ] Load tests exist
- [ ] Failure tests exist
- [ ] Security tests exist

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

Use stable, well-supported libraries.

## Core

```text
ASP.NET Core
.NET Worker Service
Azure SDK for .NET
Entity Framework Core
Microsoft.Extensions.Hosting
Microsoft.Extensions.Http
Microsoft.Extensions.Logging
Microsoft.Extensions.Configuration
```

## Architecture and application

```text
MediatR
FluentValidation
Mapperly or AutoMapper
Ardalis.Specification optional
```

## Azure

```text
Azure.Identity
Azure.Messaging.ServiceBus
Azure.Messaging.EventHubs
Azure.Messaging.EventGrid
Azure.Storage.Blobs
Azure.Data.AppConfiguration
Azure.Security.KeyVault.Secrets
Microsoft.Extensions.Azure
Azure.Monitor.OpenTelemetry.AspNetCore
```

## Resilience

```text
Polly
Microsoft.Extensions.Http.Resilience
```

## Observability

```text
OpenTelemetry
OpenTelemetry.Instrumentation.AspNetCore
OpenTelemetry.Instrumentation.Http
Azure Monitor OpenTelemetry distro
Serilog optional
```

## API

```text
Swashbuckle.AspNetCore
NSwag optional
Asp.Versioning.Http
Microsoft.Identity.Web
```

## Testing

```text
xUnit
NUnit optional
FluentAssertions
Moq or NSubstitute
Testcontainers
Microsoft.AspNetCore.Mvc.Testing
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

For most production .NET systems on Azure, the recommended architecture is:

```text
Frontend / Mobile / Partner
        |
Azure Front Door
        |
Azure API Management
        |
ASP.NET Core APIs hosted in Azure Container Apps
        |
Clean Architecture inside each service
        |
Database per service using Azure SQL or PostgreSQL
        |
Redis for cache
        |
Transactional Outbox pattern
        |
Azure Service Bus Topics
        |
Event consumers hosted as Worker Services or Azure Functions
        |
Saga/Process Manager for complex workflows
        |
Read models for query optimization
        |
Application Insights + OpenTelemetry
        |
Key Vault + App Configuration
        |
Managed Identity
        |
Private Endpoints
        |
Infrastructure as Code with Bicep or Terraform
        |
GitHub Actions or Azure DevOps pipelines
```

## Recommended default stack

```text
Language/Framework: .NET 8 LTS or .NET 10 LTS
API: ASP.NET Core Minimal APIs or Controllers
Internal RPC: gRPC
Messaging: Azure Service Bus
Streaming: Azure Event Hubs when needed
Azure events: Azure Event Grid
Relational data: Azure SQL or PostgreSQL Flexible
NoSQL: Cosmos DB only when needed
Cache: Azure Cache for Redis
Secrets: Azure Key Vault
Configuration: Azure App Configuration
Identity: Microsoft Entra ID
Service authentication: Managed Identity
Hosting: Azure Container Apps
Monitoring: Application Insights + Azure Monitor + OpenTelemetry
IaC: Bicep or Terraform
CI/CD: GitHub Actions or Azure DevOps
```

---

# Complete Architecture Document — Clean, Microservices & Event-Driven with .NET (Qwen)

The most promising and production-safe way to design this system is:

1. **Use Clean Architecture inside every service.**  
   Keep business logic independent from Azure, EF Core, and ASP.NET.

2. **Use microservices only when business boundaries are clear.**  
   If unsure, start with a modular monolith and split later.

3. **Use event-driven communication for integration between services.**  
   Use Azure Service Bus topics for reliable business events.

4. **Use Transactional Outbox.**  
   This prevents data and event inconsistency.

5. **Use idempotent consumers.**  
   Duplicate messages are normal in distributed systems.

6. **Use Azure Managed Identity.**  
   Avoid connection strings and secrets where possible.

7. **Use Key Vault and App Configuration.**  
   Separate secrets from application settings.

8. **Use Private Endpoints.**  
   Do not expose databases or messaging services publicly.

9. **Use OpenTelemetry and Application Insights.**  
   You must be able to trace a request across services.

10. **Design for failure.**  
   Use retries, timeouts, dead-letter queues, circuit breakers, and compensation logic.

If you follow this architecture, your .NET Azure system will be maintainable, scalable, secure, and ready for production complexity.

<!-- examples:start -->
## More examples & practice

The note lists ETags, keyset pagination, Event Hubs partition keys, saga state, event metadata and dead-letter handling as bullet points. These examples show the code and the wire-level result for each.

### Example 1 — ETag and conditional GET with a minimal API
Section 9.7 names `ETag` and `If-None-Match` but shows no code. The server derives an ETag from the row version. A client that already has the current version gets an empty `304` instead of the full body.
```csharp
app.MapGet("/api/products/{id:int}", async (int id, HttpContext ctx, AppDbContext db, CancellationToken ct) =>
{
    var product = await db.Products.AsNoTracking()
        .Where(p => p.Id == id)
        .Select(p => new ProductDto(p.Id, p.Name, p.Price, p.RowVersion))
        .FirstOrDefaultAsync(ct);

    if (product is null) return Results.NotFound();

    var etag = $"\"{Convert.ToBase64String(product.RowVersion)}\"";   // ETags are quoted strings
    ctx.Response.Headers.ETag = etag;

    if (ctx.Request.Headers.IfNoneMatch == etag)
        return Results.StatusCode(StatusCodes.Status304NotModified);

    return Results.Ok(new { product.Id, product.Name, product.Price });
});

public record ProductDto(int Id, string Name, decimal Price, byte[] RowVersion);
```
```text
GET /api/products/7
-> 200 OK
   ETag: "AAAAAAAAB9E="
   {"id":7,"name":"Keyboard","price":49.90}

GET /api/products/7
If-None-Match: "AAAAAAAAB9E="
-> 304 Not Modified   (no body)
```
**Why it matters:** The query still runs, but the response body is not sent, which saves bandwidth for large or frequently polled resources.

### Example 2 — Keyset pagination instead of `?page=100000`
Section 9.3 recommends a cursor but shows only a URL. This endpoint returns the next page with `WHERE` on the last row seen, so the cost does not grow with the page number.
```csharp
app.MapGet("/api/orders", async (AppDbContext db, CancellationToken ct,
    int pageSize = 50, DateTime? afterCreatedAt = null, int? afterId = null) =>
{
    pageSize = Math.Clamp(pageSize, 1, 100);

    var query = db.Orders.AsNoTracking();
    if (afterCreatedAt is not null && afterId is not null)
    {
        query = query.Where(o => o.CreatedAt < afterCreatedAt
                              || (o.CreatedAt == afterCreatedAt && o.Id < afterId));
    }

    var items = await query
        .OrderByDescending(o => o.CreatedAt).ThenByDescending(o => o.Id)
        .Take(pageSize)
        .Select(o => new OrderSummaryDto(o.Id, o.CreatedAt, o.TotalAmount))
        .ToListAsync(ct);

    var last = items.LastOrDefault();
    return Results.Ok(new
    {
        items,
        next = last is null || items.Count < pageSize
            ? null
            : $"/api/orders?pageSize={pageSize}&afterCreatedAt={last.CreatedAt:O}&afterId={last.Id}"
    });
});

public record OrderSummaryDto(int Id, DateTime CreatedAt, decimal TotalAmount);
```
```sql
-- Support the query with a matching index
CREATE INDEX IX_Orders_CreatedAt_Id ON Orders (CreatedAt DESC, Id DESC);
```
```text
GET /api/orders?pageSize=2
{"items":[{"id":903,...},{"id":902,...}],
 "next":"/api/orders?pageSize=2&afterCreatedAt=2026-08-05T10:30:00.0000000Z&afterId=902"}
```
**Why it matters:** `OFFSET 5000000` makes SQL Server read and skip five million rows. A keyset `WHERE` seeks straight to the right place through the index.

### Example 3 — Event Hubs: partition key on send, checkpoint on receive
Sections 21.3 and 21.4 say "use a stable key" and "checkpoint regularly". All readings from one device go to one partition, so they stay in order. The consumer checkpoints every 100 events, not every event.
```csharp
// Producer: same PartitionKey => same partition => ordered per device
await using var producer = new EventHubProducerClient(
    "myns.servicebus.windows.net", "telemetry", new DefaultAzureCredential());

using var batch = await producer.CreateBatchAsync(new CreateBatchOptions { PartitionKey = "device-17" });
batch.TryAdd(new EventData(BinaryData.FromString("{\"deviceId\":\"device-17\",\"temp\":21.4}")));
batch.TryAdd(new EventData(BinaryData.FromString("{\"deviceId\":\"device-17\",\"temp\":21.9}")));
await producer.SendAsync(batch);

// Consumer: checkpoints stored in Blob Storage
var blobs = new BlobContainerClient(
    new Uri("https://mystorage.blob.core.windows.net/checkpoints"), new DefaultAzureCredential());
var processor = new EventProcessorClient(blobs, EventHubConsumerClient.DefaultConsumerGroupName,
    "myns.servicebus.windows.net", "telemetry", new DefaultAzureCredential());

var sinceCheckpoint = new ConcurrentDictionary<string, int>();   // per partition

processor.ProcessEventAsync += async args =>
{
    Console.WriteLine($"[{args.Partition.PartitionId}] {args.Data.EventBody}");
    var count = sinceCheckpoint.AddOrUpdate(args.Partition.PartitionId, 1, (_, n) => n + 1);
    if (count >= 100)
    {
        await args.UpdateCheckpointAsync(args.CancellationToken);
        sinceCheckpoint[args.Partition.PartitionId] = 0;
    }
};
processor.ProcessErrorAsync += args => { Console.Error.WriteLine(args.Exception); return Task.CompletedTask; };

await processor.StartProcessingAsync();
await Task.Delay(TimeSpan.FromMinutes(1));
await processor.StopProcessingAsync();
```
```text
[2] {"deviceId":"device-17","temp":21.4}
[2] {"deviceId":"device-17","temp":21.9}
```
**Why it matters:** After a restart, the processor resumes from the last checkpoint. Events since then are read again, so handlers still need to tolerate duplicates.

### Example 4 — Saga state and compensation handlers
Section 19 gives the `OrderSagas` table and the status list. This shows the handlers that move the row through `Compensating` to `Cancelled` when payment fails, and ignore duplicate events.
```csharp
public class OrderSaga
{
    public Guid OrderId { get; set; }
    public string Status { get; set; } = "Started";
    public bool InventoryReserved { get; set; }
    public bool PaymentProcessed { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}

public class OrderSagaHandlers(OrderDbContext db)
{
    public async Task OnInventoryReservedAsync(Guid orderId, CancellationToken ct)
    {
        var saga = await db.OrderSagas.FindAsync([orderId], ct);
        if (saga is null || saga.Status != "Started") return;          // duplicate or late event

        saga.InventoryReserved = true;
        saga.Status = "InventoryReserved";
        saga.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task OnPaymentFailedAsync(Guid orderId, CancellationToken ct)
    {
        var saga = await db.OrderSagas.FindAsync([orderId], ct);
        if (saga is null || saga.Status is "Compensating" or "Cancelled") return;   // idempotent

        saga.Status = "Compensating";
        saga.UpdatedAtUtc = DateTime.UtcNow;

        if (saga.InventoryReserved)   // compensation only for steps that really happened
            db.Outbox.Add(new OutboxMessage(Guid.NewGuid(), "ReleaseInventory",
                JsonSerializer.Serialize(new { orderId })));

        await db.SaveChangesAsync(ct);   // state change + command in one transaction (outbox)
    }

    public async Task OnInventoryReleasedAsync(Guid orderId, CancellationToken ct)
    {
        var saga = await db.OrderSagas.FindAsync([orderId], ct);
        if (saga is null || saga.Status != "Compensating") return;

        saga.Status = "Cancelled";
        saga.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }
}
```
```text
OrderId  Status             InventoryReserved  PaymentProcessed
-------  -----------------  -----------------  ----------------
7c1e...  Started            0                  0
7c1e...  InventoryReserved  1                  0      <- OnInventoryReserved
7c1e...  Compensating       1                  0      <- OnPaymentFailed (ReleaseInventory queued)
7c1e...  Cancelled          1                  0      <- OnInventoryReleased
```
**Why it matters:** Each handler checks the current status first, so a redelivered event cannot push the saga backwards or run compensation twice.

### Example 5 — Event envelope with correlation and causation ids
Section 6.4 says every event needs `id`, `correlationId` and `causationId`. This shows how a consumer builds the next event so the whole business flow can be traced.
```csharp
public record EventEnvelope<T>(
    Guid Id, string Source, string Type, DateTime Time, string Subject,
    Guid CorrelationId, Guid CausationId, T Data)
{
    // Create the NEXT event in the chain: same correlation id, causation = the event we just handled
    public static EventEnvelope<TNext> Caused<TNext>(
        EventEnvelope<T> cause, string source, string type, string subject, TNext data) =>
        new(Guid.NewGuid(), source, type, DateTime.UtcNow, subject,
            cause.CorrelationId, cause.Id, data);
}

public static class EnvelopeExtensions
{
    public static ServiceBusMessage ToMessage<T>(this EventEnvelope<T> e) =>
        new(JsonSerializer.Serialize(e))
        {
            MessageId = e.Id.ToString(),                 // used for duplicate detection and inbox checks
            CorrelationId = e.CorrelationId.ToString(),
            Subject = e.Type,
            ApplicationProperties = { ["causationId"] = e.CausationId.ToString() }
        };
}

// Inventory service, after reserving stock for OrderCreated:
var reserved = EventEnvelope<OrderCreatedData>.Caused(
    orderCreated, "inventory-service", "InventoryReserved.v1", $"order/{orderId}",
    new InventoryReservedData(orderId));
await sender.SendMessageAsync(reserved.ToMessage());
```
```text
OrderCreated.v1      id=A  correlationId=C  causationId=(request id)
InventoryReserved.v1 id=B  correlationId=C  causationId=A
PaymentRequested.v1  id=D  correlationId=C  causationId=B
```
**Why it matters:** Searching logs for correlation id `C` shows the whole flow. Following `causationId` shows which event triggered which.

### Example 6 — Re-submitting dead-lettered messages after a fix
Section 20.8 says you must have a dead-letter consumer or alert. After the bug is fixed, this small tool moves messages from the subscription's dead-letter queue back to the topic.
```csharp
await using var client = new ServiceBusClient("orders-ns.servicebus.windows.net", new DefaultAzureCredential());

var dlqReceiver = client.CreateReceiver("orders.events", "inventory-service",
    new ServiceBusReceiverOptions { SubQueue = SubQueue.DeadLetter });
var sender = client.CreateSender("orders.events");

var resubmitted = 0;
while (true)
{
    var batch = await dlqReceiver.ReceiveMessagesAsync(maxMessages: 20, maxWaitTime: TimeSpan.FromSeconds(3));
    if (batch.Count == 0) break;

    foreach (var dead in batch)
    {
        Console.WriteLine($"{dead.MessageId}: {dead.DeadLetterReason}");
        await sender.SendMessageAsync(new ServiceBusMessage(dead));   // copy body and properties
        await dlqReceiver.CompleteMessageAsync(dead);                 // remove from the DLQ
        resubmitted++;
    }
}
Console.WriteLine($"Resubmitted {resubmitted} messages");
```
```text
8d1b...: MaxDeliveryCountExceeded
2f90...: MaxDeliveryCountExceeded
Resubmitted 2 messages
```
> [!WARNING]
> Resubmitting is a new send, so the idempotent consumer (inbox) must still dedupe by `MessageId`. Fix the cause first, or the messages will dead-letter again.

**Why it matters:** Dead-lettering protects the main flow, but the messages are only saved if someone can safely replay them.

### Practice
1. Change Example 2 so the cursor uses only the order `Id` (assume ids always increase with time). What is the `WHERE` clause?
   **Answer:** `query.Where(o => o.Id < afterId)` with `OrderByDescending(o => o.Id)`. It is simpler and needs only the clustered key.
2. A client sends `If-None-Match: "AAAAAAAAB9E="` but the product was edited. What does Example 1 return?
   **Answer:** `200 OK` with the full body and a new `ETag`, because the row version changed and the values no longer match.
3. In Example 4, `PaymentFailed` is delivered twice. What stops a second `ReleaseInventory` message?
   **Answer:** After the first run the status is `Compensating`, so the guard `saga.Status is "Compensating" or "Cancelled"` returns early.
<!-- examples:end -->
