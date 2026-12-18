<!-- part: Cloud and Operations -->
# Observability: Logs, Metrics and Traces
> Observability means being able to understand a system's internal state from its outputs, using logs, metrics and traces correlated into one picture.

## Monitoring versus observability
**Monitoring** watches for known failure modes using predefined dashboards and alerts ("CPU above 90 percent"). **Observability** is the ability to ask new questions about behaviour you did not anticipate ("why are requests from tenant 42 slow only on Tuesdays?") without deploying new code. In distributed systems, where a single request crosses a dozen services and queues, failures are emergent and novel, so observability is a design requirement, not an add-on.

The three classic signals, often called the three pillars:

```mermaid
flowchart TD
    O["Observability"] --> L["Logs: what happened"]
    O --> M["Metrics: how much and how often"]
    O --> T["Traces: where time went across services"]
    L -. "trace id" .-> T
    M -. "exemplars" .-> T
```

Their power comes from **correlation**: from a metric alert to the traces that explain it, to the logs in the slow span.

## Logs
A log is a timestamped record of a discrete event. Use them for detail and forensics.

**Structured logging:** emit key-value data (JSON), not free text, so logs can be queried and aggregated.

```csharp
// Message template: properties stay structured, not interpolated into text
_logger.LogInformation("Order {OrderId} placed by {CustomerId} total {Total}",
    order.Id, order.CustomerId, order.Total);
```

```python
import structlog
log = structlog.get_logger()
log.info("order_placed", order_id=order.id, customer_id=order.customer_id, total=order.total)
```

Best practices:
- **Levels with meaning:** Debug, Information, Warning, Error, Critical. Errors should be actionable; do not log expected conditions as errors.
- **Include context:** correlation or trace ID, tenant, user ID (a pseudonym where required), service name, version, environment.
- **Never log secrets or sensitive personal data:** passwords, tokens, card numbers; redact at the logging layer.
- **Log at boundaries and decisions,** not every line; avoid noisy loops.
- **Centralise:** ship logs to a platform (Azure Log Analytics, Elastic, Grafana Loki, Splunk) rather than reading files on servers.
- **Control cost:** sampling, retention tiers and dropping debug logs in production by default; log volume is often the largest observability bill.
- **Log once:** catching, logging and re-throwing at every layer duplicates entries.

## Metrics
A metric is a numeric measurement aggregated over time. Metrics are cheap to store and fast to query, making them ideal for dashboards, trends and alerting.

**Types:**
- **Counter:** only increases (requests served, errors).
- **Gauge:** goes up and down (queue length, memory).
- **Histogram:** distribution of values in buckets (latency), enabling percentiles. Use percentiles (p50, p95, p99), not averages, which hide tail latency.

**Frameworks for choosing what to measure:**
- **RED** for services: **R**ate, **E**rrors, **D**uration.
- **USE** for resources: **U**tilisation, **S**aturation, **E**rrors.
- **Four golden signals** (Google SRE): latency, traffic, errors, saturation.

**Cardinality warning:** each unique combination of label values creates a time series. Labels like `user_id` or `request_id` explode storage and cost. Use bounded values (route template, status class, region), and put high-cardinality detail in traces and logs.

```python
from opentelemetry import metrics
meter = metrics.get_meter("orders")
orders_placed = meter.create_counter("orders_placed")
latency = meter.create_histogram("checkout_duration_ms")

orders_placed.add(1, {"channel": "web"})
latency.record(elapsed_ms, {"channel": "web"})
```

Business metrics (orders per minute, payment success rate, queue age of the oldest message) are as important as technical ones; they detect problems that infrastructure metrics miss.

## Traces
A **distributed trace** follows one request through all services. It is a tree of **spans**; each span records an operation with start time, duration, attributes and status. A **trace ID** is shared by all spans, and each span has a parent span ID.

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gateway
    participant O as Orders
    participant D as Database
    participant B as Service Bus
    C->>G: "Request (trace id T1 created)"
    G->>O: "span: orders.create (traceparent T1)"
    O->>D: "span: SQL insert"
    D-->>O: "ok"
    O->>B: "span: publish OrderPlaced (T1 in message properties)"
    O-->>G: "202"
    G-->>C: "202"
```

**Context propagation:** the trace context travels in HTTP headers using the **W3C Trace Context** standard (`traceparent`, `tracestate`) and in message properties across queues, so asynchronous flows stay linked. Without propagation, traces break at every boundary.

Traces answer "where was the time spent?" and "which downstream call failed?". They are the best tool for finding latency and dependency problems in microservices. Because tracing every request is costly, use **sampling**: head-based (decide at the start, e.g. 10 percent), tail-based (keep all slow or errored traces, decided after completion, usually in a collector) or adaptive.

## OpenTelemetry
**OpenTelemetry (OTel)** is the CNCF standard for vendor-neutral instrumentation: APIs, SDKs and the **Collector** for logs, metrics and traces. Instrument once, export anywhere (Azure Monitor, Grafana, Datadog, Jaeger, Honeycomb). Auto-instrumentation libraries cover HTTP, gRPC, databases and messaging; add manual spans for business operations. Azure Monitor and Application Insights now have OpenTelemetry-based distros for .NET, Java, Node.js and Python, making OTel the recommended path.

```csharp
builder.Services.AddOpenTelemetry()
    .UseAzureMonitor()                              // exports to Application Insights
    .WithTracing(t => t.AddSource("Orders"))
    .WithMetrics(m => m.AddMeter("orders"));

static readonly ActivitySource Source = new("Orders");
using var activity = Source.StartActivity("ReserveStock");
activity?.SetTag("order.id", orderId);
```

```mermaid
flowchart LR
    A["App with OTel SDK"] --> C["OTel Collector"]
    B["Another service"] --> C
    C --> AM["Azure Monitor"]
    C --> G["Grafana stack"]
```

The collector can filter, sample, enrich and route telemetry, keeping applications free of vendor specifics.

## From signals to action
- **SLIs, SLOs and error budgets:** an SLI is a measured indicator (percentage of requests under 300 ms), an SLO a target (99.9 percent monthly), and the error budget is the allowed failure. Alert on **SLO burn rate**, not on every blip, so alerts reflect user impact.
- **Alerting principles:** alert on symptoms (user-visible failures) rather than causes; every alert should be actionable and have a runbook; prefer fewer, high-signal alerts; route by severity.
- **Dashboards:** a service overview with RED metrics, dependency health, queue depths and deployments markers; link to traces and logs.
- **Health and synthetic monitoring:** availability tests exercise key journeys from outside.
- **Correlation IDs:** return the trace or request ID in error responses so support can find the exact trace.
- **Deployment markers and feature flag state** help connect changes to incidents.
- **Profiling and real-user monitoring** extend the picture to code hot spots and browser experience; continuous profiling is a growing fourth signal.

## Design considerations
- Instrument from the start; retrofitting across many services is painful.
- Standardise naming, attributes and log fields across teams (semantic conventions).
- Treat telemetry as data with cost and privacy implications.
- Observe asynchronous systems: measure queue depth, age of oldest message, consumer lag and dead-letter counts, not just HTTP.
- Own your observability pipeline's reliability: it must work during an outage.

**Real-world example.** Checkout latency alerts fire when the SLO burn rate rises. The on-call engineer opens the dashboard: p99 latency is up for one region. Following an exemplar link to a slow trace, they see the inventory span waiting on a SQL query; logs correlated by trace ID show a missing index after a deployment, visible as a deployment marker. They roll back, and the burn rate recovers. Without correlated signals, this would have taken hours.

## Key points
- Observability lets you investigate unknown problems; monitoring checks for known ones.
- Logs give detail, metrics give trends and alerts, traces show cross-service flow.
- Use structured logs with correlation IDs and never log secrets.
- Prefer histograms and percentiles; beware high-cardinality metric labels.
- Propagate W3C trace context through HTTP and messages so traces stay connected.
- OpenTelemetry is the vendor-neutral standard; Application Insights supports it.
- Define SLIs and SLOs and alert on burn rate; make alerts actionable.
- Instrument early, standardise conventions and watch queues in asynchronous systems.

## Quiz
Q: Why prefer percentiles to averages for latency?
- [ ] Averages are expensive to compute
- [x] Averages hide slow tail requests that affect real users
- [ ] Percentiles are always lower

Why: p95 and p99 reveal worst-case experience that a mean smooths away.

Q: What links spans across services and queues into one trace?
- [ ] The server hostname
- [x] A propagated trace context such as the W3C traceparent header or message property
- [ ] The log file name

Why: Passing the trace ID and parent span ID at each hop lets backends stitch the trace together.

Q: Why avoid labels such as user_id on metrics?
- [x] High cardinality creates huge numbers of time series and cost
- [ ] Metrics cannot have labels
- [ ] It breaks counters

Why: Each unique label combination is a separate series; use traces or logs for high-cardinality detail.

Q: What does OpenTelemetry provide?
- [ ] A proprietary monitoring database
- [ ] A replacement for logging levels
- [x] A vendor-neutral standard for instrumenting and exporting logs, metrics and traces

Why: It lets you instrument once and send telemetry to any compatible backend.
