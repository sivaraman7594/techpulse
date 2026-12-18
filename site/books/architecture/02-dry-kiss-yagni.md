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
