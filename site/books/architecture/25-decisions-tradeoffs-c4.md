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
