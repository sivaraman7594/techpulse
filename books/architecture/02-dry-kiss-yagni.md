<!-- part: Principles -->
# DRY, KISS and YAGNI
> Three pragmatic principles that fight duplication, needless complexity and speculative features.

## The pragmatic trio
SOLID tells you how to structure code; DRY, KISS and YAGNI tell you how much structure to write at all. They are the counterweights to over-engineering. Teams that master SOLID but ignore these three often end up with frameworks nobody asked for, five layers of indirection for a CRUD screen, and abstractions that fit one use case only.

All three are heuristics about cost. Code costs money to write, read, test and maintain. Every line, abstraction and option must earn its place.

```mermaid
flowchart TD
    A["New requirement"] --> B{"Needed now?"}
    B -- "No" --> C["YAGNI: do not build it"]
    B -- "Yes" --> D{"Simplest design works?"}
    D -- "Yes" --> E["KISS: ship the simple one"]
    D -- "No" --> F{"Same knowledge repeated?"}
    F -- "Yes" --> G["DRY: unify the knowledge"]
    F -- "No" --> E
```

## DRY: Don't Repeat Yourself
**Intent:** every piece of knowledge should have a single, unambiguous, authoritative representation in the system. This comes from *The Pragmatic Programmer* by Hunt and Thomas.

The key word is *knowledge*, not *text*. Two code blocks that look the same but represent different business rules are not duplication. Two places that encode the same tax rate, the same validation rule or the same database schema are.

**Problem it solves:** when a rule lives in five places, a change requires five edits, and the sixth one you forget becomes a production bug.

**Forms of duplication:**
- Code: copied logic, parallel `if` chains.
- Data: constants and magic strings repeated across files.
- Schema: the same shape declared in database, API contract, DTO and UI.
- Documentation: comments that restate code and drift from it.

**Remedies:** extract a function, a constant or a class; generate code from a single schema (OpenAPI, protobuf, database migrations); use configuration rather than copies.

```python
# Duplicated knowledge: VAT rate in two places
def price_with_vat(net):   return net * 1.20
def invoice_line_total(n): return n * 1.20

# Single source of truth
VAT_RATE = 0.20
def with_vat(net): return net * (1 + VAT_RATE)
```

**The wrong kind of DRY:** merging two similar but unrelated pieces of code creates coupling. If one needs to change for its own reasons, you add a flag or parameter, then another, until the shared function is a tangle of conditionals. Sandi Metz's advice applies: duplication is far cheaper than the wrong abstraction. A common rule of thumb is the Rule of Three: tolerate duplication twice, extract on the third occurrence, when the shape of the abstraction has become clear.

**Across services:** in microservices, strict DRY across service boundaries (a shared library of domain types) couples deployments. Duplicating a small DTO is often the better trade.

**How it flows — Rule of Three**

```mermaid
flowchart LR
  A["1st occurrence<br/>CSV export written"]:::input --> B["2nd occurrence<br/>Excel export copied and tweaked"]:::step
  B --> C["3rd occurrence<br/>JSON export needed"]:::step
  C --> D{"Same knowledge<br/>and same reason to change?"}:::logic
  D -->|yes| E["Extract abstraction<br/>Exporter plus shared MaskingRule"]:::data
  D -->|no| F["Keep separate<br/>duplication is cheaper"]:::step
  E --> G["Shape is now clear<br/>low risk of wrong abstraction"]:::output
  B -.->|merge too early| W["Flag-laden helper<br/>wrong abstraction"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Tolerate duplication until a third case reveals the real shape, then extract only if the pieces share knowledge and change for the same reasons.

## KISS: Keep It Simple
**Intent:** prefer the simplest design that satisfies the requirements. Simplicity here means fewer moving parts and concepts, not fewer lines of code or cleverness.

**Problem it solves:** clever code is expensive to read. Most of a system's lifetime is spent being read and modified by people who did not write it, often months later and under pressure.

Signs of violation:
- A design pattern applied where a function would do.
- Reflection, metaprogramming or custom DSLs for a one-off task.
- Generic frameworks with a single consumer.
- A microservice, queue and cache for an application with 50 users.

```csharp
// Too clever
var result = items.Aggregate(new Dictionary<string, int>(), (d, i) =>
    { d[i.Key] = d.GetValueOrDefault(i.Key) + i.Qty; return d; });

// Simple and readable
var result = new Dictionary<string, int>();
foreach (var item in items)
    result[item.Key] = result.GetValueOrDefault(item.Key) + item.Qty;
```

Neither is wrong, but the second is easier to debug with a breakpoint. KISS is context-sensitive: a simple solution for a distributed, regulated problem is more complex than a simple solution for a weekend script.

**Complexity budget.** Treat complexity as a limited resource. Spend it on the parts of the system that differentiate your business (the core domain) and keep the rest boring: use a standard framework, a managed database and proven libraries.

## YAGNI: You Aren't Gonna Need It
**Intent:** do not add functionality until it is necessary. It originates from Extreme Programming.

**Problem it solves:** speculative features have costs even if never used: the cost of building them, of carrying them (more code to test and understand), of delaying other work, and of being wrong, because requirements usually turn out different from what you guessed.

Typical violations:
- Plugin systems with no second plugin.
- Configuration options nobody requested.
- Database columns and API fields "for the future".
- Multi-tenant or multi-region support for a pre-launch product.

**What YAGNI is not.** It does not say "ignore design" or "skip tests". It says do not build *features and generality* before they are needed. Keeping the design clean and well tested makes later change cheap, which is exactly what allows you to defer decisions. It also does not forbid thinking about hard-to-reverse decisions (data models, public API contracts, security boundaries) early. Those are the cases where deferral is costly, so architecture work focuses on them and leaves easily reversible choices for later. Chapter 25 returns to this through Architecture Decision Records.

```mermaid
flowchart LR
    A["Speculative feature"] --> B["Build cost"]
    A --> C["Carry cost"]
    A --> D["Delay cost"]
    A --> E["Cost of being wrong"]
```

**How it flows — YAGNI decision loop**

```mermaid
flowchart TD
  R["Feature idea<br/>multi-tenant support 'for later'"]:::input --> Q1{"Required by a<br/>current user story?"}:::logic
  Q1 -->|no| DEF["Defer<br/>keep design clean and tested"]:::step
  Q1 -->|yes| Q2{"Hard to reverse later?<br/>data model, public API, security"}:::logic
  Q2 -->|yes| EARLY["Decide early<br/>record an ADR"]:::data
  Q2 -->|no| BUILD["Build the simplest version<br/>KISS"]:::step
  DEF --> REAL["Real need appears<br/>second variant or customer"]:::input
  REAL --> REF["Refactor towards it<br/>tests make this cheap"]:::step
  REF --> OUT["Feature shipped<br/>with known requirements"]:::output
  BUILD --> OUT
  EARLY --> OUT
  DEF -.->|if built anyway| WASTE["Build, carry, delay<br/>and wrong-guess costs"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Only irreversible choices are made early; everything else waits until a real requirement arrives, when refactoring is cheap.

## How they interact
The three principles balance each other and SOLID:

- **DRY vs KISS.** Removing duplication through a clever generic helper may make the code harder to understand. Prefer clarity unless duplicated knowledge is truly at risk of drifting.
- **DRY vs YAGNI.** Do not abstract two similar things in advance; wait until duplication is real.
- **SOLID vs YAGNI.** OCP encourages extension points, but YAGNI says add the extension point when the second variant appears. Refactoring toward the abstraction later is cheap in well-tested code.
- **KISS vs scalability.** Design for the load you have plus a reasonable margin, not for a hypothetical million users. Measure before optimising.

A real-world example: a startup builds an order-export feature. The first version writes a CSV in one function. When the customer asks for Excel, the team copies the function and tweaks it (acceptable duplication). When a third format arrives, they see the shared shape and extract an `Exporter` abstraction with three implementations. They did not build a plugin architecture on day one, nor did they leave three diverging copy-pasted functions forever.

## Practical checklist
1. Before adding code, ask: is this required by a current user story?
2. Before adding an abstraction, ask: how many concrete cases do I have today?
3. Before extracting shared code, ask: do these pieces change for the same reasons?
4. Before adding a technology, ask: can the current stack do this adequately?
5. After writing, ask: could a new teammate understand this in five minutes?

## Going deeper

### DRY before and after: the wrong abstraction
The chapter warns against the wrong kind of DRY; here is how it actually grows. Two report exports look alike, so someone merges them.

```python
# BEFORE: "DRY" merged two things that change for different reasons
def export(rows, fmt, include_header=True, mask_pii=False, legacy_dates=False, partner=None):
    out = []
    if include_header and fmt == "csv":
        out.append("id,email,created")
    for r in rows:
        email = "***" if mask_pii else r.email
        created = r.created.strftime("%d/%m/%y") if legacy_dates else r.created.isoformat()
        if partner == "acme":
            out.append(f"{r.id};{email}")
        elif fmt == "csv":
            out.append(f"{r.id},{email},{created}")
        else:
            out.append(f'{{"id":{r.id},"email":"{email}"}}')
    return "\n".join(out)
```

Every caller passes a different flag mix, and no one dares touch it. The repair is to inline back into two honest functions, then extract only the genuinely shared knowledge.

```python
# AFTER: shared knowledge (PII masking) is single-sourced; the rest stays separate
def masked(email: str) -> str:               # the one rule that must never drift
    name, _, domain = email.partition("@")
    return name[:1] + "***@" + domain

def export_csv(rows, mask=False):
    yield "id,email,created"
    for r in rows:
        yield f"{r.id},{masked(r.email) if mask else r.email},{r.created.isoformat()}"

def export_partner_acme(rows):
    for r in rows:
        yield f"{r.id};{masked(r.email)}"
```

The same cleanup in C#: replace the boolean parameters (control coupling) with two methods or a small options record.

```csharp
// BEFORE: flag arguments hide two behaviours behind one name
string Format(Order o, bool forEmail, bool includeTax) { ... }

// AFTER: names reveal intent; shared piece extracted once
string FormatForEmail(Order o) => Header(o) + Lines(o) + TaxLine(o);
string FormatForLedger(Order o) => Header(o) + Lines(o);
static string Lines(Order o) => string.Join("\n", o.Lines.Select(l => $"{l.Sku} x{l.Qty}"));
```

### KISS before and after: patterns used as decoration
```python
# BEFORE: a factory, a strategy and an abstract base for a single greeting
class GreetingStrategy(ABC):
    @abstractmethod
    def greet(self, name): ...
class EnglishGreeting(GreetingStrategy):
    def greet(self, name): return f"Hello {name}"
class GreetingFactory:
    @staticmethod
    def create(lang): return {"en": EnglishGreeting}[lang]()

# AFTER: a function. Add structure when a second language is a real requirement
def greet(name: str) -> str:
    return f"Hello {name}"
```

Python's first-class functions, C# delegates (`Func<T,R>`) and Java lambdas make many GoF classes unnecessary. Reaching for a class hierarchy first is the most common KISS violation among developers who just learned patterns.

### YAGNI before and after: the speculative column
```csharp
// BEFORE: built for imaginary future customers
public class Customer
{
    public Guid Id { get; set; }
    public string Name { get; set; }
    public string? SecondaryName { get; set; }      // "might need"
    public Dictionary<string, string> Custom { get; set; } = new(); // "flexibility"
    public string TenantId { get; set; } = "default"; // multi-tenancy "later"
}

// AFTER: today's requirement, with a migration path when reality arrives
public record Customer(Guid Id, string Name);
```
Adding a column later with an EF Core or Django migration is cheap. Removing a public API field that clients already consume is not, which is why the chapter's hard-to-reverse exception exists.

### Where these ideas show up in real frameworks
| Idea | Example |
|---|---|
| DRY | Django models generate forms, admin and migrations from one declaration; FastAPI derives validation, OpenAPI and docs from one Pydantic model; ASP.NET Core derives Swagger from controller signatures |
| DRY pitfalls | Shared "common" NuGet or PyPI packages across microservices causing lock-step upgrades |
| KISS | Django's "batteries included" monolith; ASP.NET Core minimal APIs for small endpoints; SQLite in production for low-traffic sites |
| YAGNI | Spring Boot starters and auto-configuration that add only what you reference; `dotnet new web` with an empty pipeline |
| Rule of Three | Language libraries add a helper to the standard library only after many users reinvent it (for example `itertools.batched`, added to Python 3.12 after years of recipes) |

```mermaid
classDiagram
    class OrderExporter {
        <<interface>>
        +export(orders)
    }
    class CsvExporter
    class ExcelExporter
    class MaskingRule {
        +mask(email)
    }
    OrderExporter <|.. CsvExporter
    OrderExporter <|.. ExcelExporter
    CsvExporter --> MaskingRule
    ExcelExporter --> MaskingRule
```
The diagram shows the end state of the chapter's export example: the interface appeared at the third format, and the one rule that must never drift (masking) is shared, while formatting stays per class.

### Variations
- **WET (write everything twice)** and the **AHA** principle (avoid hasty abstractions) are softened DRY: wait for evidence.
- **DRY for data, not code:** generating clients from an OpenAPI document removes duplication that no refactor could.
- **Incidental versus essential duplication:** the same regular expression for an email in the browser and server is a duplicated rule, but unavoidable without code generation; mitigate with shared test vectors.
- **KISS at system scale:** a modular monolith is often the simplest architecture that still allows later extraction (Chapter 13).

### Pitfalls and when they become anti-patterns
- DRY turns into the **God helper**: a `CommonUtils` with 40 flags. Symptom: boolean parameters and callers who pass `None` for most arguments.
- KISS turns into **naive simplicity**: skipping idempotency, validation or timeouts because they feel "complex". Those are essential complexity, not accidental.
- YAGNI turns into **no design at all**: hard-coding provider names across the code base, then paying for a rewrite. Keep seams at boundaries that are hard to reverse.
- Over-applying all three together yields copy-pasted code with no tests; the principles assume a safety net of automated tests and refactoring.

### Comparison with neighbouring ideas
| Concept | Shared goal | Key difference |
|---|---|---|
| DRY | Single source of knowledge | Targets duplication; can add coupling |
| Rule of Three | Timing of DRY | A heuristic for when, not whether |
| YAGNI | Avoid speculative work | Concerns features and generality, not code hygiene |
| Premature optimisation | Avoid speculative effort | Concerns performance specifically |
| Over-engineering | Result of ignoring KISS/YAGNI | A symptom, not a principle |
| Refactoring | Enables deferring decisions | The mechanism that makes YAGNI safe |

### Senior interview angles
- "Tell me about a time DRY hurt you." Describe a shared library or flag-laden helper and the cost of untangling it.
- "How do you decide between duplicating a DTO across services and sharing a library?" Weigh deployment coupling against drift; usually duplicate and use consumer-driven contract tests.
- "Is adding a repository interface with one implementation a YAGNI violation?" It depends: justified at a test or vendor seam, wasteful as ritual.
- "How do you keep YAGNI from becoming an excuse for short-sighted design?" Identify the reversibility of each decision and invest early only in the irreversible ones.
- "Is `if/else` really simpler than a strategy?" Count the variants and rate of change; one or two variants stay as branches.

## Key points
- DRY is about duplicated knowledge, not merely similar-looking text.
- The wrong abstraction costs more than duplication; apply the Rule of Three.
- KISS means the simplest design that works, judged by reader effort.
- YAGNI rejects speculative features because they carry build, carry and delay costs.
- YAGNI does not excuse poor design or skipping tests; clean code is what makes deferral safe.
- Reserve early thought for hard-to-reverse decisions such as data models and public contracts.
- These principles temper SOLID and patterns to prevent over-engineering.

## Quiz
Q: What does DRY primarily target?
- [ ] Identical lines of text anywhere in the codebase
- [x] Duplicated knowledge or business rules
- [ ] Every function longer than ten lines

Why: DRY is about a single authoritative representation of knowledge, not textual similarity.

Q: Why is merging two similar but unrelated code blocks risky?
- [ ] It always makes the code run slower
- [x] It couples things that change for different reasons
- [ ] It breaks the compiler's type inference

Why: The shared function accumulates flags and conditionals as each use diverges.

Q: Which is an example of a YAGNI violation?
- [ ] Writing a unit test before a feature
- [ ] Extracting a duplicated tax rate into a constant
- [x] Building a plugin system when only one implementation exists

Why: Generality built before a second use case is speculative and carries cost.

Q: What does KISS mean by simple?
- [ ] The fewest possible lines of code
- [x] Few concepts and moving parts that are easy to understand
- [ ] Using only the newest language features

Why: Simplicity is measured by reader effort, not by code length or cleverness.

Q: A helper has grown boolean parameters such as legacy_dates and mask_pii that each caller sets differently. What is the best remedy?
- [ ] Add more flags so every caller is covered
- [x] Inline it back into separate functions and extract only the knowledge that is truly shared
- [ ] Move it to a shared package used by all services

Why: Flag arguments reveal a wrong abstraction, and undoing it is cheaper than extending it.

Q: Which decision is the best candidate for early design effort despite YAGNI?
- [ ] The colour of a button
- [ ] The name of a private helper
- [x] The shape of a public API contract consumed by external clients

Why: Hard-to-reverse choices are costly to defer, whereas easily reversible ones can wait.
