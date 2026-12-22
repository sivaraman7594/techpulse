<!-- part: Practice -->
# Architecture Decisions and Trade-offs
> Good architecture is a record of reasoned trade-offs: quality attributes set the goals, ADRs capture the decisions and the C4 model communicates the result.

## Architecture is trade-offs
Every architectural choice gains something and costs something. Neal Ford and Mark Richards put it as the first law of software architecture: everything is a trade-off. The architect's job is not to find the "best" design but the *least worst* one for these specific constraints, and to make the reasoning visible.

Architecture is commonly defined as the decisions that are hard to change. That is why architects invest early in data models, service boundaries, security and integration styles, and defer reversible decisions (library choices, UI frameworks) with YAGNI (Chapter 2). Prefer **reversible, "two-way door" decisions made quickly**, and take time over **irreversible "one-way door" decisions**.

```mermaid
flowchart TD
    R["Requirements and constraints"] --> Q["Quality attributes"]
    Q --> O["Options and trade-offs"]
    O --> D["Decision"]
    D --> A["ADR recorded"]
    A --> V["Validate: prototypes, fitness functions"]
    V --> R
```

**How it flows — deciding fast or slow by reversibility**

```mermaid
flowchart TD
  DQ["Decision needed<br/>e.g. ORM, message schema, cloud"]:::input --> RV{"Easy to reverse?<br/>days, behind an interface"}:::logic
  RV -->|yes, two-way door| FAST["Decide quickly<br/>pick, note it, move on"]:::step
  RV -->|no, one-way door| OPT["Generate 2-3 real options<br/>include do nothing"]:::step
  OPT --> EV["Evaluate vs quality attributes<br/>evidence, matrix, spike"]:::logic
  EV --> CL{"Options within<br/>about 10 percent?"}:::logic
  CL -->|yes| REV["Choose the more reversible<br/>option"]:::step
  CL -->|no| TOP["Choose the best scorer"]:::step
  REV --> ADR["Write ADR<br/>assumptions and review date"]:::data
  TOP --> ADR
  FAST --> DONE["Implement"]:::output
  ADR --> DONE
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Cheap, reversible choices are made quickly. Irreversible ones get real options, evidence and an ADR, and near-ties are broken by picking the option that is easier to undo.

## Quality attributes
Functional requirements say what the system does; **quality attributes** (non-functional requirements, "-ilities") say how well. They drive architecture far more than features do. Common ones:

- **Performance:** latency, throughput, resource use.
- **Scalability:** handling growth in users or data; elasticity.
- **Availability and reliability:** uptime, fault tolerance, recoverability (RTO and RPO).
- **Security:** confidentiality, integrity, access control, compliance.
- **Maintainability and evolvability:** ease of change, modularity, testability.
- **Deployability:** frequency and safety of releases.
- **Observability and operability:** how well you can run and diagnose it.
- **Usability, accessibility, interoperability, portability, cost.**

They conflict. Strong consistency hurts availability and latency across regions; extreme security adds friction; high flexibility costs simplicity; low cost limits redundancy. Prioritise: nobody can maximise all, so pick the top three to five for this system, and say what you will sacrifice.

**Make them measurable with quality attribute scenarios:** *source, stimulus, artifact, environment, response, response measure.* "When 10,000 users submit orders in one minute during a sale (stimulus, environment), the order API (artifact) continues accepting orders (response) with p95 latency under 500 ms and no lost orders (measure)." A vague goal like "must be fast" cannot drive a design or be tested.

**Fitness functions** (evolutionary architecture) are automated checks that guard attributes: load tests with latency budgets, architecture tests that enforce layer rules, dependency checks, security scans, SLO monitoring. They turn aspirations into build failures.

**How it flows — from quality attribute to fitness function**

```mermaid
flowchart LR
  QA["Quality attribute<br/>performance under a sale"]:::input --> SC["Scenario with measure<br/>10,000 orders per minute, p95 under 500 ms"]:::logic
  SC --> FF["Fitness function<br/>k6 load test, architecture test"]:::step
  FF --> CI["Runs in CI and on schedule<br/>every pull request"]:::step
  CI --> R{"Threshold met?"}:::logic
  R -->|yes| OK["Build passes<br/>architecture preserved"]:::output
  R -->|no| FL["Build fails<br/>fix code or revisit decision"]:::warn
  FL --> ADR["New or superseding ADR<br/>if the assumption changed"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A vague attribute becomes a measurable scenario, then an automated check that can fail the build. A failure either fixes the code or, if the assumption changed, triggers a new decision record.

```python
# A simple fitness function: domain must not import infrastructure
import ast, pathlib

def test_domain_has_no_infrastructure_imports():
    for f in pathlib.Path("src/domain").rglob("*.py"):
        tree = ast.parse(f.read_text())
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module and node.module.startswith("infrastructure"):
                raise AssertionError(f"{f} imports infrastructure")
```

## Making trade-off decisions
A practical method:
1. **State the problem and constraints** (budget, team skills, deadlines, regulations, existing systems).
2. **Identify the driving quality attributes.**
3. **Generate at least two or three real options,** including "do nothing" or the simplest thing.
4. **Evaluate each against the attributes** with evidence: benchmarks, spikes, vendor limits, team experience. A lightweight weighted decision matrix helps but do not trust false precision.
5. **Identify risks and reversibility;** prototype the riskiest assumption (a spike).
6. **Decide, record, revisit** when assumptions change.

Be alert to cognitive traps: resume-driven development (choosing technology to learn it), cargo-culting what big companies do (they have different problems), the "second system" effect, anchoring on the first idea, and ignoring operational costs and the team's ability to run the result. **Conway's Law** reminds us that systems mirror the communication structure of the organisation; align team boundaries with architecture boundaries (the "inverse Conway manoeuvre").

## Architecture Decision Records (ADRs)
An **ADR** is a short document capturing one significant decision, its context and consequences. Michael Nygard popularised the format. They answer the question every new team member asks: "why on earth did we do it this way?"

Store ADRs in the repository (`docs/adr/0007-use-service-bus-for-order-events.md`), reviewed through pull requests, numbered sequentially, immutable once accepted: if the decision changes, write a new ADR that supersedes the old one, and mark the status.

**Common template:**
```markdown
# 7. Use Azure Service Bus for order events

Date: 2026-03-14
Status: Accepted (supersedes ADR 3)

## Context
Order, billing and shipping must react to order changes without tight coupling.
We need dead-lettering, sessions for per-order ordering, and managed operations.
Team has no Kafka experience. Expected load: 200 messages per second peak.

## Decision
We will use Azure Service Bus topics with one subscription per consuming service.

## Alternatives considered
- Kafka / Event Hubs: higher throughput and replay, but more operational overhead and weaker per-message DLQ semantics.
- Direct HTTP calls: simpler, but couples availability and slows the order API.

## Consequences
+ Decoupled services, built-in retries and dead-lettering.
- Consumers must be idempotent; at-least-once delivery.
- No replay of history; analytics will use a separate pipeline.
- Vendor lock-in to Azure messaging APIs, mitigated by a thin abstraction.
```

**How it flows — the life of an ADR**

```mermaid
flowchart LR
  NEED["Significant decision<br/>costly to reverse"]:::input --> PR["Draft ADR as pull request<br/>status Proposed"]:::step
  PR --> RVW{"Team review<br/>what would make this wrong?"}:::logic
  RVW -->|changes requested| PR
  RVW -->|approved| AC["Merge<br/>status Accepted, in docs/adr"]:::data
  AC --> IM["Implement<br/>and watch assumptions"]:::step
  IM --> TR{"Review date or trigger hit?<br/>volume, cost, team"}:::logic
  TR -->|still valid| IM
  TR -->|assumption changed| NW["Write new ADR<br/>supersedes the old one"]:::step
  NW --> OLD["Old ADR marked Superseded<br/>history kept"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
An ADR is proposed and reviewed like code, then becomes immutable once accepted. When assumptions change, a new ADR supersedes it rather than rewriting history.

**Good ADRs** are short (one page), honest about downsides, list alternatives rejected and why, and state their status (proposed, accepted, deprecated, superseded). Write them for decisions that are costly to reverse, affect several teams, or that people will later question. Do not write one for every library choice. Tools: `adr-tools`, Log4brains, or plain Markdown. Variants include **MADR** (Markdown Architectural Decision Records) and Y-statements ("In the context of X, facing Y, we decided Z, to achieve A, accepting B").

## The C4 model
The **C4 model** (Simon Brown) provides a simple hierarchy of diagrams at four zoom levels, using a small set of abstractions: person, software system, container, component, code. A "container" here is a separately runnable or deployable unit (web app, API, database, function app), not necessarily a Docker container.

1. **Level 1, System Context:** your system as a box, surrounded by users and external systems. Audience: everyone, including non-technical.
2. **Level 2, Container:** the applications and data stores that make up the system, and how they communicate; includes technology choices. Audience: technical people. Often the most useful diagram.
3. **Level 3, Component:** the major building blocks inside one container (controllers, services, repositories). Draw only for important containers.
4. **Level 4, Code:** class diagrams; usually generated or skipped.

Supplementary diagrams: **system landscape**, **dynamic** (sequence-like flows) and **deployment** (infrastructure nodes).

```mermaid
flowchart TD
    Customer["Customer (person)"] --> Shop["Online Shop (system)"]
    Shop --> Pay["Payment Provider (external)"]
    Shop --> Mail["Email Service (external)"]
```

```mermaid
flowchart LR
    U["Customer"] --> W["Web App: React"]
    W --> A["Orders API: ASP.NET Core"]
    A --> D[("Orders DB: Azure SQL")]
    A --> B["Service Bus"]
    B --> N["Notifier: Azure Functions"]
    N --> E["Email Service (external)"]
```

**Rules of good C4 diagrams:** give every element a name, type and short description; label every relationship with its purpose and technology ("Submits orders using HTTPS/JSON"); include a title and legend; keep to one abstraction level per diagram. Define models as code with **Structurizr DSL** or use PlantUML or Mermaid so that diagrams live in the repository and update with the system. Notice that arrows and abstractions are consistent, unlike free-form "boxes and lines" that mean different things to different readers.

## Documenting and communicating
- **Arc42** gives a lightweight documentation template (context, building blocks, runtime view, deployment, cross-cutting concepts, decisions, risks).
- **Docs as code:** Markdown in the repo, built in CI, reviewed like code.
- **Tailor to audience:** executives need context and cost; developers need containers, contracts and flows; operators need deployment and runbooks.
- **Architecture reviews** (ATAM-style, or lightweight "tech design reviews") surface risks and sensitivity points early.
- **Keep it alive:** stale documentation is worse than none; automate where possible.

**Real-world example.** A team debating Kafka versus Service Bus wrote down quality attributes (operational simplicity, per-message dead-lettering, 200 messages per second), compared the options in a one-page ADR and chose Service Bus. Two years later, an analytics need for replay emerged; the ADR's recorded trade-off showed exactly why replay was not provided, and a new ADR added Event Hubs for analytics only, superseding part of the first. A C4 container diagram in the repo showed both paths.

## Going deeper

### Turning quality attributes into a utility tree
A **utility tree** (from ATAM) breaks vague attributes into concrete scenarios and ranks each by business importance (H, M, L) and technical difficulty (H, M, L). The scenarios ranked (H, H) deserve prototypes and the first ADRs.

```text
Utility
├── Performance
│   ├── Checkout API p95 < 500 ms at 300 rps sale peak          (H, M)
│   └── Search results < 200 ms for 95 percent of queries       (M, M)
├── Availability
│   ├── Zone failure: no order loss, recovery < 5 min           (H, H)
│   └── Region failure: RTO 1 h, RPO 5 min                      (M, H)
├── Security
│   └── Cross-tenant data access impossible even with app bug   (H, M)
├── Modifiability
│   └── New payment provider added in < 2 weeks, no core change (M, M)
└── Cost
    └── Idle dev environments cost < 10 percent of prod         (L, L)
```

The (H, H) availability scenario is where you spend design effort: zone-redundant services, outbox, idempotent consumers. A (L, L) item is a note, not a project.

### A weighted decision matrix that avoids false precision
```text
Decision: messaging backbone          Weights chosen BEFORE scoring
Criterion                  Weight   Service Bus   Event Hubs   Storage Queues
Per-message DLQ and retry     5         5             2             3
Replay of history             2         1             5             1
Ops simplicity (our team)     4         4             3             5
Throughput at 200 msg/s       2         5             5             4
Ordering per entity           3         5             3             1
Cost at our volume            2         3             3             5
Weighted total                         ?             ?             ?
```
Service Bus: 25 + 2 + 16 + 10 + 15 + 6 = 74. Event Hubs: 10 + 10 + 12 + 10 + 9 + 6 = 57. Storage Queues: 15 + 2 + 20 + 8 + 3 + 10 = 58. The matrix is a conversation tool, not an oracle: run a **sensitivity check** (what if replay weight were 5?) and discuss the result; if two options are within about 10 percent, the matrix says "tie", so pick the more reversible one.

### An ADR in the MADR style, plus a Y-statement
The chapter shows the Nygard template. MADR adds explicit drivers and per-option pros and cons, which is better when several options were close.

```markdown
# 12. Store order aggregates in Cosmos DB

* Status: accepted
* Deciders: orders team, platform architect
* Date: 2026-09-02
* Technical story: ORD-481

## Context and problem statement
The Orders context needs single-digit-ms reads by order id for 40 million orders, multi-region reads,
and no cross-order transactions. How do we store the Order aggregate?

## Decision drivers
* Read latency p95 under 20 ms in two regions
* One aggregate per transaction (no cross-aggregate joins needed)
* Team has strong SQL skills and little Cosmos experience
* Budget: under 3,000 EUR per month at launch

## Considered options
* Azure SQL with read replicas
* Cosmos DB (NoSQL API), partition key tenantId + orderId
* PostgreSQL Flexible Server with logical replication

## Decision outcome
Chosen: "Cosmos DB", because multi-region reads with session consistency meet the latency driver
without cross-region replication code.

### Positive consequences
* Aggregate is one document, atomic write, ETag concurrency
### Negative consequences
* Reporting needs a change-feed pipeline to the warehouse
* RU cost tied to partition key discipline; training needed

## Pros and cons of the options
### Azure SQL with read replicas
* Good, because the team knows it, and reporting is trivial
* Bad, because cross-region read replicas lag and geo-routing is our code

## Links
* Supersedes none; relates to ADR 9 (database per service)
* Review date: 2027-03-01
```

Y-statement version for a smaller choice: "In the context of the order API, facing a need for idempotent retries, we decided to require an Idempotency-Key header on POST and store results for 24 hours, to achieve safe client retries, accepting an extra table and key-handling code."

A **review date** field is an underused feature: decisions get a built-in trigger to be rechecked, so assumptions (volume, team size, pricing) are tested instead of fossilising.

### Fitness functions in both stacks
Architecture rules should fail the build. In C#, NetArchTest expresses layering and dependency rules:

```csharp
[Fact]
public void Domain_does_not_depend_on_infrastructure()
{
    var result = Types.InAssembly(typeof(Order).Assembly)
        .That().ResideInNamespace("Shop.Domain")
        .ShouldNot().HaveDependencyOnAny("Shop.Infrastructure", "Microsoft.EntityFrameworkCore")
        .GetResult();
    Assert.True(result.IsSuccessful, string.Join(", ", result.FailingTypeNames ?? []));
}

[Fact]
public void Controllers_do_not_use_repositories_directly()
{
    var result = Types.InAssembly(typeof(Program).Assembly)
        .That().HaveNameEndingWith("Controller")
        .ShouldNot().HaveDependencyOn("Shop.Infrastructure.Persistence").GetResult();
    Assert.True(result.IsSuccessful);
}
```

Operational fitness functions run against the live system, for example a scheduled k6 test asserting p95 under budget, or an Azure Policy that denies public network access on storage accounts:

```bash
az policy assignment create --name deny-public-storage \
  --policy "b2982f36-99f2-4db5-8eff-283140c09693" \
  --scope /subscriptions/$SUB --params '{"effect":{"value":"Deny"}}'
```

```bash
# CI: fail the build if the ADR index is out of date or a decision lacks a status
for f in docs/adr/[0-9]*.md; do
  grep -qiE "^\*? ?Status:" "$f" || { echo "missing status: $f"; exit 1; }
done
```

### C4 as code with Structurizr DSL
One model produces several consistent views, which solves the "boxes and arrows drift" problem.

```text
workspace "Online Shop" {
  model {
    customer = person "Customer"
    mail = softwareSystem "Email Service" "Sends order mails" "External"
    shop = softwareSystem "Online Shop" {
      web = container "Web App" "SPA" "React"
      api = container "Orders API" "Order commands and queries" "ASP.NET Core"
      db  = container "Orders DB" "Order aggregates" "Azure SQL" "Database"
      bus = container "Service Bus" "Order events" "Azure Service Bus"
      notifier = container "Notifier" "Sends mails on OrderPlaced" "Azure Functions"
    }
    customer -> web "Places orders using" "HTTPS"
    web -> api "Calls" "HTTPS/JSON"
    api -> db "Reads and writes" "TDS"
    api -> bus "Publishes OrderPlaced via outbox" "AMQP"
    bus -> notifier "Delivers OrderPlaced" "AMQP"
    notifier -> mail "Sends email using" "HTTPS"
  }
  views {
    systemContext shop { include * autolayout lr }
    container shop { include * autolayout lr }
    styles { element "Database" { shape cylinder } element "External" { background #999999 } }
  }
}
```

```bash
docker run --rm -v "$PWD":/usr/local/structurizr structurizr/cli export -workspace workspace.dsl -format mermaid
```
Export in CI and publish to the docs site so a changed relationship updates every diagram that shows it.

### Failure scenarios in decision-making
1. **Decision by loudest voice.** Fix: require at least two real options and one named downside in every ADR; reviewers ask "what would make this wrong?"
2. **ADR written after the fact.** The record becomes a justification. Write it as a proposal in the pull request *before* implementation; discussion happens in the review.
3. **Assumptions silently expire.** "200 msg/s" became 4,000. Include assumptions and a review date; a fitness function (an alert on message rate crossing 50 percent of the assumed ceiling) triggers re-evaluation.
4. **Diagrams rot.** A diagram that cannot be generated from code or reviewed in a PR will drift; mark hand-drawn ones with a date and owner.
5. **Resume-driven choice.** Check: would we pick this if nobody had to learn it? Does the team have on-call capacity to run it?

### Reversibility rating
| Decision | Door type | Cost to reverse | Approach |
|---|---|---|---|
| Programming language per service | Mostly one-way for that service | Rewrite | Decide with care, limit the variety |
| Message contract (event schema) | One-way once consumers exist | Coordinated migration | Versioning policy, schema registry |
| Choice of ORM | Two-way if behind a repository | Days to weeks | Decide quickly |
| Cloud provider | One-way in practice | Months | Decide on strategic grounds, not portability dreams |
| Database engine for a bounded context | Mostly one-way | Months, data migration | Prototype, ADR |
| Feature-flag library | Two-way | Hours | Pick any |

### Numbers and rules of thumb
- An ADR is typically 200 to 500 words; if it takes a page and a half, you are writing a design document, which is fine, but link it.
- Aim for roughly one ADR per team per month on an actively evolving system; far more means over-documenting, far fewer means invisible decisions.
- A spike to de-risk an assumption: 1 to 3 days with a stated question and a stop condition.
- C4: most systems need level 1 and 2 plus a handful of level 3 diagrams; level 4 is almost never worth drawing by hand.
- Review architecture risks at a regular cadence (quarterly) and at triggers: 10 times load, a new compliance regime, a team reorganisation.

### Senior-interview angles
- "Tell me about a decision you got wrong." Choose a real example, name the assumption that failed, how you detected it and what the ADR and fitness function changed afterwards.
- "How do you decide between two close options?" Choose the more reversible, run a time-boxed spike on the riskiest assumption, and record a review date.
- "How do you get buy-in without authority?" Write the proposal as an ADR, invite objections in the PR, and show data from a prototype.
- "Where does Conway's Law bite?" Four teams building a three-tier system produce four-ish modules; align team boundaries with bounded contexts before drawing the architecture.
- "How much architecture upfront?" Enough to settle the one-way doors that the top quality attributes depend on (last responsible moment for the rest).

## Key points
- Everything in architecture is a trade-off; aim for the least-worst option for your context.
- Focus on hard-to-reverse decisions and decide reversible ones quickly.
- Quality attributes, not features, drive architecture; make them measurable with scenarios.
- Fitness functions automate checks for quality attributes in CI and operations.
- Evaluate real alternatives with evidence and prototype the riskiest assumptions.
- ADRs record context, decision, alternatives and consequences; store them with the code and supersede rather than edit.
- C4 offers four zoom levels: context, container, component, code; containers diagrams are often the most valuable.
- Keep diagrams and documents as code, tailored to audiences and reviewed regularly.

## Quiz
Q: Which statement best describes architectural decision-making?
- [ ] Choose the technology with the most features
- [x] Choose the least-worst option given the quality attributes and constraints, and record why
- [ ] Always pick the newest approach

Why: Every choice has costs, so reasoning against priorities is what matters.

Q: What should an ADR do when the decision later changes?
- [ ] Be edited to hide the old decision
- [x] Be superseded by a new ADR that references it
- [ ] Be deleted

Why: ADRs are a history; a new record preserves the reasoning for both decisions.

Q: What does a C4 Level 2 diagram show?
- [ ] Class-level code detail
- [ ] Only the users and external systems
- [x] The containers (applications and data stores) that make up the system and their interactions

Why: The container diagram shows the high-level technical building blocks and technology choices.

Q: What is a fitness function?
- [x] An automated check that guards an architectural quality attribute
- [ ] A function that calculates employee performance
- [ ] A UML diagram type

Why: Fitness functions such as load tests or dependency rules keep the architecture from drifting.

Q: What is the main value of a review date or recorded assumptions in an ADR?
- [ ] It lets the ADR be edited later without a new record
- [x] It gives a trigger to re-test the assumptions (volume, cost, team) so the decision does not silently become wrong
- [ ] It replaces the need for alternatives

Why: Decisions rest on assumptions that change, and a review trigger makes that check deliberate.

Q: Two options score within a few percent of each other in a weighted decision matrix. What is a sensible next step?
- [ ] Trust the higher number because the matrix is precise
- [x] Treat it as a tie, run a sensitivity check, and prefer the more reversible option after a short spike on the riskiest assumption
- [ ] Choose the newest technology

Why: Scores are subjective inputs, so near-ties should be broken by reversibility and evidence rather than false precision.
