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
    C->>G: Request (trace id T1 created)
    G->>O: span: orders.create (traceparent T1)
    O->>D: span: SQL insert
    D-->>O: ok
    O->>B: span: publish OrderPlaced (T1 in message properties)
    O-->>G: 202
    G-->>C: 202
```

**How it flows — trace context across HTTP and a queue**

```mermaid
flowchart LR
  CL["Client request<br/>no trace yet"]:::input --> GW["Gateway<br/>create trace id T1, root span"]:::step
  GW -->|traceparent header| API["Orders API<br/>child span orders.create"]:::step
  API --> DB[("SQL insert<br/>child span")]:::data
  API --> INJ["inject()<br/>traceparent into message properties"]:::logic
  INJ --> Q["Service Bus message<br/>carries T1"]:::data
  Q --> EXT["extract() in consumer<br/>continue trace T1"]:::logic
  EXT --> WK["Worker span<br/>orders process"]:::step
  WK --> BK["Backend shows one trace<br/>gateway to worker"]:::output
  INJ -.->|missing inject| BR["Broken trace<br/>new id at the queue"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
One trace id is created at the edge and handed on at every hop. HTTP libraries do this automatically, but across a queue you must inject it on send and extract it on receive.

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

**How it flows — telemetry through the collector with tail sampling**

```mermaid
flowchart LR
  APP["Services with OTel SDK<br/>spans, metrics, logs via OTLP"]:::input --> ML["memory_limiter<br/>protect the collector"]:::step
  ML --> SC["Scrub attributes<br/>delete Authorization header"]:::step
  SC --> TS{"Tail sampling<br/>wait 10 s for full trace"}:::logic
  TS -->|status ERROR| KEEP["Keep trace"]:::data
  TS -->|slower than 1 s| KEEP
  TS -->|other| PR{"Random 5%?"}:::logic
  PR -->|yes| KEEP
  PR -->|no| DROP["Drop trace<br/>saves cost"]:::warn
  KEEP --> EXP["Export<br/>Azure Monitor or Grafana"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The collector waits until a trace is complete, then keeps every error and slow trace plus a small random sample of healthy ones. Sensitive attributes are removed before anything leaves.

## From signals to action
- **SLIs, SLOs and error budgets:** an SLI is a measured indicator (percentage of requests under 300 ms), an SLO a target (99.9 percent monthly), and the error budget is the allowed failure. Alert on **SLO burn rate**, not on every blip, so alerts reflect user impact.

**How it flows — from SLO alert to root cause**

```mermaid
flowchart LR
  SLI["SLI measured<br/>% requests under 300 ms"]:::data --> BR{"Burn rate over 14.4<br/>in 1 h and 5 min windows?"}:::logic
  BR -->|no| QT["No page<br/>slow burn becomes a ticket"]:::output
  BR -->|yes| PG["Page on-call<br/>runbook linked"]:::warn
  PG --> DB["Dashboard RED metrics<br/>p99 up in one region"]:::step
  DB --> EX["Exemplar link<br/>open a slow trace"]:::step
  EX --> SP["Slow span found<br/>inventory SQL query"]:::logic
  SP --> LG["Logs by trace id<br/>missing index after deploy"]:::data
  LG --> RB["Roll back deployment<br/>burn rate recovers"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
An alert fires only when user impact would exhaust the error budget quickly. The responder then follows correlated signals from metric to trace to log until the cause is found.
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

## Going deeper

### OpenTelemetry in FastAPI, end to end
The chapter shows the .NET one-liner and a metrics snippet. This is a complete Python setup with tracing, metrics, log correlation and Azure Monitor export.

```python
import logging
from fastapi import FastAPI
from opentelemetry import trace, metrics
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.trace.sampling import ParentBased, TraceIdRatioBased
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
from opentelemetry.instrumentation.asyncpg import AsyncPGInstrumentor
from opentelemetry.instrumentation.logging import LoggingInstrumentor

resource = Resource.create({
    "service.name": "orders-api", "service.version": "2026.12.3",
    "deployment.environment": "prod"})

provider = TracerProvider(resource=resource,
                          sampler=ParentBased(TraceIdRatioBased(0.1)))   # 10 percent head sampling
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint="http://otel-collector:4317")))
trace.set_tracer_provider(provider)

app = FastAPI()
FastAPIInstrumentor.instrument_app(app, excluded_urls="health/.*")       # no spans for probes
HTTPXClientInstrumentor().instrument()
AsyncPGInstrumentor().instrument()
LoggingInstrumentor().instrument(set_logging_format=True)                # adds trace_id and span_id to log records

tracer = trace.get_tracer("orders")

@app.post("/orders")
async def place(cmd: PlaceOrder):
    with tracer.start_as_current_span("orders.place") as span:
        span.set_attribute("order.channel", cmd.channel)
        try:
            return await handle(cmd)
        except Exception as e:
            span.record_exception(e)
            span.set_status(trace.StatusCode.ERROR)
            raise
```

If your backend is Application Insights directly (no collector), replace the exporter block with `configure_azure_monitor(connection_string=..., sampling_ratio=0.1)` from `azure-monitor-opentelemetry`. In .NET the equivalent is `UseAzureMonitor()` plus `.ConfigureResource(r => r.AddService("orders-api"))` and `AddHttpClientInstrumentation()` and `AddSqlClientInstrumentation()`.

### Propagating context through Service Bus
HTTP is instrumented automatically; messages often are not, and this is exactly where traces break. Inject on send and extract on receive.

```python
from opentelemetry.propagate import inject, extract
from opentelemetry.trace import SpanKind

async def publish(sender, event: dict):
    with tracer.start_as_current_span("orders publish", kind=SpanKind.PRODUCER) as span:
        props = {}
        inject(props)                                    # writes traceparent (and tracestate)
        span.set_attribute("messaging.system", "servicebus")
        await sender.send_messages(ServiceBusMessage(json.dumps(event), application_properties=props))

async def consume(msg):
    ctx = extract({k.decode() if isinstance(k, bytes) else k: v
                   for k, v in (msg.application_properties or {}).items()})
    with tracer.start_as_current_span("orders process", context=ctx, kind=SpanKind.CONSUMER):
        await handle(msg)
```

```csharp
// .NET: Azure.Messaging.ServiceBus emits Diagnostic-Id and links automatically when tracing is enabled
AppContext.SetSwitch("Azure.Experimental.EnableActivitySource", true);
builder.Services.AddOpenTelemetry().WithTracing(t => t.AddSource("Azure.*").AddSource("Orders"));
```

For a fan-out (one message creating a batch job) use span **links** instead of making the batch a child of one message.

### Collector pipeline with tail sampling
```yaml
receivers:
  otlp: { protocols: { grpc: {}, http: {} } }
processors:
  memory_limiter: { check_interval: 1s, limit_mib: 800 }
  tail_sampling:
    decision_wait: 10s
    policies:
      - { name: errors,  type: status_code, status_code: { status_codes: [ERROR] } }
      - { name: slow,    type: latency,     latency: { threshold_ms: 1000 } }
      - { name: sample,  type: probabilistic, probabilistic: { sampling_percentage: 5 } }
  attributes/scrub:
    actions: [ { key: http.request.header.authorization, action: delete } ]
  batch: {}
exporters:
  azuremonitor: { connection_string: "${env:APPLICATIONINSIGHTS_CONNECTION_STRING}" }
service:
  pipelines:
    traces:  { receivers: [otlp], processors: [memory_limiter, attributes/scrub, tail_sampling, batch], exporters: [azuremonitor] }
    metrics: { receivers: [otlp], processors: [memory_limiter, batch], exporters: [azuremonitor] }
```

This keeps every error and every trace slower than one second, plus 5 percent of the rest. Tail sampling needs all spans of a trace to reach the same collector instance, so put a load-balancing exporter in front when you run several.

### Infrastructure: Log Analytics and workspace-based Application Insights
```bicep
resource law 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-orders-${env}'
  location: location
  properties: { sku: { name: 'PerGB2018' }, retentionInDays: 30, workspaceCapping: { dailyQuotaGb: 20 } }
}
resource ai 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-orders-${env}'
  location: location
  kind: 'web'
  properties: { Application_Type: 'web', WorkspaceResourceId: law.id, IngestionMode: 'LogAnalytics' }
}
```
A daily cap protects the bill but also drops telemetry when reached, possibly during the incident you most need data for; prefer budget alerts and sampling, and use the cap as a backstop.

### Questions answered with KQL
```kusto
// 1. p95 latency and failure rate per operation, last hour
requests
| where timestamp > ago(1h)
| summarize p95 = percentile(duration, 95), failed = countif(success == false), total = count() by operation_Name
| extend failure_pct = round(100.0 * failed / total, 2)
| order by p95 desc

// 2. Follow one trace across every service
union requests, dependencies, traces, exceptions
| where operation_Id == "4bf92f3577b34da6a3ce929d0e0e4736"
| project timestamp, itemType, cloud_RoleName, name, message, duration, success
| order by timestamp asc

// 3. Which dependency is slow after the last deploy?
dependencies
| where timestamp > ago(30m)
| summarize p99 = percentile(duration, 99), calls = count() by target, type
| order by p99 desc

// 4. Dead-letter growth per queue (platform metrics)
AzureMetrics
| where MetricName == "DeadletteredMessages"
| summarize max(Maximum) by Resource, bin(TimeGenerated, 5m)
```

### SLO burn-rate alerting, with the arithmetic
An SLO of 99.9 percent over 30 days gives an error budget of 0.1 percent, about 43 minutes of full outage. **Burn rate** is the observed error rate divided by the budget rate. A burn rate of 1 consumes the budget exactly over the 30-day window; a burn rate of 14.4 would consume it in about 50 hours, which is 2 percent of the monthly budget every hour.

| Alert | Window (long and short) | Burn rate | Budget consumed | Action |
|---|---|---|---|---|
| Fast burn | 1 h and 5 min | 14.4 | 2 percent in 1 h | Page now |
| Medium burn | 6 h and 30 min | 6 | 5 percent in 6 h | Page |
| Slow burn | 3 d and 6 h | 1 | 10 percent in 3 d | Ticket |

Two windows (a long one for significance, a short one so the alert resets fast after recovery) are what stop flapping. With a 0.1 percent budget, a 14.4 burn rate means an error ratio above 1.44 percent sustained for an hour.

### Failure scenarios and what the telemetry shows
1. **Orders get slow only for tenant 42.** Metrics show nothing (tenant is not a label by design). A trace query filtered on span attribute `tenant.id = 42` reveals a SQL span doing a table scan: high-cardinality detail lives in traces.
2. **Consumers stop but the API looks healthy.** HTTP RED metrics are green. The queue-age gauge climbs and the burn-rate alert for "order confirmed within 60 s" fires, which is why asynchronous SLIs are measured end to end.
3. **A log line includes a bearer token.** A processor in the collector deletes known attributes, but the real fix is a logging filter; add a CI test that greps captured logs for `Bearer `.
4. **Telemetry cost doubles overnight.** Check `union * | summarize sum(_BilledSize) by $table`; a debug flag or a new metric label with unbounded values is the usual cause.
5. **Traces broken at the queue.** Spans show separate trace ids on each side; the cause is missing `traceparent` in message properties, fixed with the inject and extract code above.

### Choosing what to use
| Need | Choice | Note |
|---|---|---|
| Fastest start on Azure | Azure Monitor OpenTelemetry distro to Application Insights | Least moving parts |
| Multi-cloud or portability | OTel SDK to Collector to several backends | Collector to operate |
| Rich metrics, dashboards, open source | Prometheus plus Grafana (Azure Managed Prometheus and Managed Grafana) | PromQL skills needed |
| Kubernetes platform signals | Container insights plus managed Prometheus | Cost control for logs |
| Profiling | Application Insights Profiler, Pyroscope | Fourth signal |

### Numbers and rules of thumb
- Histogram buckets for latency: roughly 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000 ms; align one bucket boundary with your SLO threshold.
- A metric series costs roughly the same whether it has one data point or thousands; 10 routes by 5 status classes by 3 regions is 150 series, fine; adding a 100,000-value label is not.
- Keep log retention hot for 30 days, archive to cheaper storage after that; traces 7 to 30 days.
- Sample healthy traces at 1 to 10 percent; keep all errors and slow traces.
- Alert count: if the on-call gets more than about two actionable pages per shift, tune before adding more.

### Senior-interview angles
- "What is the difference between a metric and a trace attribute?" A metric label multiplies stored series so must be bounded; a span attribute is stored per span so can be high cardinality.
- "How do you debug a latency regression after a release?" Compare p99 by dependency before and after the deployment marker, open exemplar traces, check span durations for the changed code path.
- "Head versus tail sampling?" Head is cheap and cannot know the outcome; tail keeps errors and slow traces but needs buffering and routing by trace id.
- "How do you make the observability stack itself reliable?" Separate workspace or backend for platform health, a synthetic probe that alerts if telemetry stops arriving (absence alerts), and no dependency of the collector on the systems it observes.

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

Q: Why do traces often break at a message queue, and how is it fixed?
- [ ] Queues drop trace data by design; nothing can be done
- [x] The trace context is not carried automatically; inject traceparent into message properties on send and extract it on receive
- [ ] Spans cannot be created in consumers

Why: Context propagation over HTTP is usually automatic, but messaging often needs explicit inject and extract steps.

Q: With a 99.9 percent monthly SLO, what does a burn rate of 14.4 sustained for one hour represent?
- [ ] Nothing, because it is below the SLO
- [x] About 2 percent of the monthly error budget, which is why it is a page-now alert
- [ ] The whole budget in one hour

Why: Burn rate is the observed error rate divided by the budget rate, and 14.4 for one hour of a 30-day window consumes 2 percent of the budget.
